// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint16, euint32, euint256, externalEuint16, externalEuint32, externalEuint256} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";

interface IChecks is IAccessControl {
    function COMPLIANCE_ROLE() external view returns (bytes32);
}

/// @title Drawer: one kind of paper, such as everybody's name.
/// @notice It holds nothing itself. It exists because Zama's access list works per contract: sharing this drawer shares this one kind
///         of paper and none of the others.
contract Drawer {
    Papers public immutable papers;
    uint8 public immutable kind;

    constructor(uint8 kind_) {
        (papers, kind) = (Papers(msg.sender), kind_);
    }

    /// @notice The sealed value. Only its owner can open it, and whoever they share this drawer with.
    function valueOf(address who) external view returns (bytes32) {
        return papers.valueOf(who, kind);
    }
}

/// @title Papers: who you are, sealed, with you holding the only key.
/// @notice You fill it in once, in the app. Each answer is sealed on your own device and lies in a drawer of its own. A checker, picked
///         by whoever runs the funds' investor list, looks once, because you shared it, and writes down only "checked, until this
///         date". No name, no number and no picture is ever kept by us, and we have no key to yours.
///
///         If an accepted auditor asks later, you share only the drawer they need. Some questions don't need the paper at all:
///         "over 18" is worked out while your birthday stays sealed, so you can share the yes without the date.
///
///         A check belongs to exactly the papers that were looked at. Change one and the check is gone.
///
///         On testnet this is only for made-up people. What's sealed on a chain stays on it, so nobody should put real papers here
///         before lawyers and auditors have agreed on how.
contract Papers is ZamaBscConfig {
    uint8 public constant NAME = 0;
    uint8 public constant BIRTHDAY = 1;
    uint8 public constant COUNTRY = 2;
    uint8 public constant NUMBER = 3;
    uint8 public constant ADULT = 4;
    uint8 public constant KINDS = 5;
    /// @dev Birthdays are days since 1 January 1900. The clock of the chain starts 25,567 days later.
    uint32 private constant BEFORE_1970 = 25_567;
    /// @dev Eighteen years, never a day short.
    uint32 private constant ADULT_DAYS = 6_575;
    uint48 public constant LONGEST = 732 days;

    struct File {
        uint48 putAt;
        /// @dev When the checker looked. They can only look once for each time you ask.
        uint48 lookedAt;
        uint48 checkedUntil;
        /// @dev Whom you asked, or who checked it.
        address checker;
        /// @dev The fingerprint of the papers that were checked.
        bytes32 seal;
    }

    IChecks public immutable registry;
    bytes32 private immutable _role;
    Drawer[5] private _drawers;
    mapping(address who => File) private _files;
    mapping(address who => bytes32[5]) private _values;
    /// @dev Everybody who ever asked this checker, once.
    mapping(address checker => address[]) private _asking;
    mapping(address checker => mapping(address who => bool)) private _knows;

    event Put(address indexed who, address indexed checker);
    event Looked(address indexed who, address indexed checker);
    event Checked(address indexed who, address indexed checker, uint48 until);
    event TurnedDown(address indexed who, address indexed checker);
    event Emptied(address indexed who);

    error NotAChecker(address who);
    error NotAsked(address who);
    error OnlyOnce(address who);
    error Changed(address who);
    error BadDate(uint48 until);

    constructor(IChecks registry_) {
        registry = registry_;
        _role = registry_.COMPLIANCE_ROLE();
        for (uint8 i; i < KINDS; ++i) _drawers[i] = new Drawer(i);
    }

    /* ---------- what everyone can read ---------- */

    function drawers() external view returns (Drawer[5] memory) {
        return _drawers;
    }

    function valueOf(address who, uint8 kind) external view returns (bytes32) {
        return _values[who][kind];
    }

    function fileOf(address who) external view returns (File memory) {
        return _files[who];
    }

    function isChecker(address who) public view returns (bool) {
        return registry.hasRole(_role, who);
    }

    /// @notice Who asked this checker, newest first, twenty at most. Whether they still wait is in {fileOf}.
    function askedOf(address checker) external view returns (address[] memory who) {
        address[] storage all = _asking[checker];
        who = new address[](all.length < 20 ? all.length : 20);
        for (uint256 i; i < who.length; ++i) who[i] = all[all.length - 1 - i];
    }

    /// @notice The fingerprint of somebody's sealed papers. It says nothing about what's in them.
    function sealOf(address who) public view returns (bytes32) {
        return keccak256(abi.encode(_values[who]));
    }

    /// @notice Until when somebody is checked, or zero.
    function checkedUntil(address who) external view returns (uint48) {
        File storage f = _files[who];
        return f.checkedUntil > block.timestamp && f.seal == sealOf(who) ? f.checkedUntil : 0;
    }

    /* ---------- the person ---------- */

    /// @notice Put your sealed papers in and ask one checker to look. Doing it again replaces everything, and any check you had ends.
    function put(
        externalEuint256 name,
        externalEuint32 birthday,
        externalEuint16 country,
        externalEuint256 number,
        bytes calldata proof,
        address checker
    ) external {
        if (!isChecker(checker)) revert NotAChecker(checker);
        euint32 born = FHE.fromExternal(birthday, proof);
        // Worked out sealed: the answer is a yes or no, and the date never opens.
        ebool adult = FHE.le(born, uint32(block.timestamp / 1 days) + BEFORE_1970 - ADULT_DAYS);
        _values[msg.sender] = [
            _text(NAME, FHE.fromExternal(name, proof)),
            _day(born),
            _country(FHE.fromExternal(country, proof)),
            _text(NUMBER, FHE.fromExternal(number, proof)),
            _yesOrNo(adult)
        ];
        _files[msg.sender] = File(uint48(block.timestamp), 0, 0, checker, 0);
        if (!_knows[checker][msg.sender]) {
            _knows[checker][msg.sender] = true;
            _asking[checker].push(msg.sender);
        }
        emit Put(msg.sender, checker);
    }

    /// @notice Empty your drawers here. Whoever you shared one with can't be shown anything new, and your check ends.
    function empty() external {
        delete _values[msg.sender];
        delete _files[msg.sender];
        emit Emptied(msg.sender);
    }

    /* ---------- the checker ---------- */

    /// @notice The checker notes that they're looking. Once for each time they were asked, and the person can see when.
    function look(address who) external {
        File storage f = _asked(who);
        if (f.lookedAt != 0) revert OnlyOnce(who);
        f.lookedAt = uint48(block.timestamp);
        emit Looked(who, msg.sender);
    }

    /// @notice "Checked, until this date." It only counts for the papers with this fingerprint, the ones the checker saw.
    function confirm(address who, bytes32 seal, uint48 until) external {
        File storage f = _asked(who);
        if (f.lookedAt == 0) revert NotAsked(who);
        if (seal != sealOf(who)) revert Changed(who);
        if (until <= block.timestamp || until > block.timestamp + LONGEST) revert BadDate(until);
        (f.seal, f.checkedUntil) = (seal, until);
        emit Checked(who, msg.sender, until);
    }

    /// @notice Not good enough, or not good any more.
    function turnDown(address who) external {
        File storage f = _asked(who);
        (f.checkedUntil, f.seal) = (0, 0);
        emit TurnedDown(who, msg.sender);
    }

    function _asked(address who) private view returns (File storage f) {
        f = _files[who];
        if (!isChecker(msg.sender)) revert NotAChecker(msg.sender);
        if (f.putAt == 0 || f.checker != msg.sender) revert NotAsked(who);
    }

    /// @dev Its owner can always open a value, and share its drawer. Nobody else is ever allowed on it, and that includes us. Zama's
    ///      library checks each sealed type by name, so there's one of these for each.
    function _text(uint8 kind, euint256 value) private returns (bytes32) {
        FHE.allow(value, msg.sender);
        FHE.allow(value, address(_drawers[kind]));
        return euint256.unwrap(value);
    }

    function _day(euint32 value) private returns (bytes32) {
        FHE.allow(value, msg.sender);
        FHE.allow(value, address(_drawers[BIRTHDAY]));
        return euint32.unwrap(value);
    }

    function _country(euint16 value) private returns (bytes32) {
        FHE.allow(value, msg.sender);
        FHE.allow(value, address(_drawers[COUNTRY]));
        return euint16.unwrap(value);
    }

    function _yesOrNo(ebool value) private returns (bytes32) {
        FHE.allow(value, msg.sender);
        FHE.allow(value, address(_drawers[ADULT]));
        return ebool.unwrap(value);
    }
}
