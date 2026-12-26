// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {IInvestorRegistry} from "./interfaces/ITreasury.sol";
import {IFamily} from "./Moon.sol";

interface IMoon {
    function passOn(address owner, address to, uint16 part, bool last) external;
}

/// @title Family: who gets your savings if you can't open Bulan any more.
/// @notice You name the people and their parts, and how long a silence has to be. As long as you give a sign of life now and then,
///         nothing happens. After that silence one of them can ask. Then you still have thirty days to say "I'm here". Only after
///         those days can each of them collect their own part, once their wallet has been checked.
///
///         One of them may also look after you before that. If you allowed it, the interest goes to the first who steps in after
///         {CARE} quiet moons, for the bills, while your savings stay where they are. It stops the moment you're back.
///
///         If you named nobody, or nobody comes, your savings simply stay yours, and keep earning. No time ever makes them ours.
///         You can also name a last place, such as a charity, for when nobody came for {LAST} moons.
///
///         Nothing here shows whom you named: only a fingerprint of each wallet is written down. Their own app finds it. That hides
///         it from a look, not from somebody who tries every wallet there is.
contract Family is IFamily, EIP712 {
    uint8 public constant SOONEST = 6;
    uint8 public constant LATEST = 60;
    /// @notice Quiet moons before somebody may look after the interest.
    uint8 public constant CARE = 3;
    /// @notice Quiet moons before the last place may be paid.
    uint8 public constant LAST = 24;
    uint8 public constant MOST = 8;
    bytes32 private constant HERE = keccak256("Here(address owner,uint48 at)");

    IInvestorRegistry public immutable registry;
    /// @notice How long you can still say "I'm here" after somebody asks.
    uint48 public immutable notice;
    /// @notice Seconds in one quiet moon. A real one, 29.53 days, except where a test chain needs it shorter.
    uint48 public immutable moonLength;
    address private immutable _deployer;
    IMoon public moon;

    struct Plan {
        /// @dev The last sign of life.
        uint48 seenAt;
        uint8 wait;
        bool care;
        /// @dev When somebody asked. Zero means nobody did.
        uint48 askedAt;
        address askedBy;
        address carer;
        address last;
        bytes32[] who;
        uint16[] parts;
        /// @dev One bit for each part that has been collected.
        uint8 taken;
    }
    mapping(address owner => Plan) private _plans;

    event Named(address indexed owner, bytes32[] who, uint16[] parts, uint8 wait, bool care, address last);
    event Here(address indexed owner);
    event Asked(address indexed owner, address indexed by, uint48 collectFrom);
    event LooksAfter(address indexed owner, address indexed carer);
    event Collected(address indexed owner, address indexed by, uint16 part);

    error BadPlan();
    error NotNamed(address owner, address who);
    error NotYet(uint48 from);
    error NotChecked(address who);
    error AlreadyTaken();
    error BadSignature();
    error OnlyOnce();
    error OnlyTheMoon();

    constructor(IInvestorRegistry registry_, uint48 notice_, uint48 moonLength_) EIP712("Bulan Family", "1") {
        if (address(registry_).code.length == 0 || notice_ == 0 || moonLength_ == 0) revert BadPlan();
        (registry, notice, moonLength, _deployer) = (registry_, notice_, moonLength_, msg.sender);
    }

    /// @notice Name the savings this book looks after. Works once, for the contract that made this one.
    function setMoon(IMoon moon_) external {
        if (msg.sender != _deployer || address(moon) != address(0) || address(moon_) == address(0)) revert OnlyOnce();
        moon = moon_;
    }

    /* ---------- what everyone can read ---------- */

    function planOf(address owner) external view returns (Plan memory) {
        return _plans[owner];
    }

    /// @notice The fingerprint of one person in one owner's plan.
    function fingerprint(address owner, address who) public pure returns (bytes32) {
        return keccak256(abi.encode(owner, who));
    }

    /// @notice From when somebody may ask, or zero without a plan.
    function askFrom(address owner) public view returns (uint48) {
        Plan storage p = _plans[owner];
        return p.who.length == 0 ? 0 : p.seenAt + uint48(p.wait) * moonLength;
    }

    /// @inheritdoc IFamily
    function carerOf(address owner) external view returns (address) {
        return _plans[owner].carer;
    }

    /* ---------- the owner ---------- */

    /// @notice Name your family. `who` holds their fingerprints and `parts` come to 10,000. Calling it again replaces everything.
    function name(bytes32[] calldata who, uint16[] calldata parts, uint8 wait, bool care, address last) external {
        if (who.length != parts.length || who.length > MOST || wait < SOONEST || wait > LATEST) revert BadPlan();
        uint256 sum;
        bytes32 self = fingerprint(msg.sender, msg.sender);
        for (uint256 i; i < parts.length; ++i) {
            if (parts[i] == 0 || who[i] == 0 || who[i] == self) revert BadPlan();
            for (uint256 k; k < i; ++k) if (who[k] == who[i]) revert BadPlan();
            sum += parts[i];
        }
        if ((who.length > 0 && sum != 10_000) || last == msg.sender) revert BadPlan();
        Plan storage p = _plans[msg.sender];
        if (p.taken != 0) revert AlreadyTaken();
        (p.who, p.parts, p.wait, p.care, p.last) = (who, parts, wait, care, last);
        _here(msg.sender);
        emit Named(msg.sender, who, parts, wait, care, last);
    }

    /// @notice "I'm here." The clock starts again, and whatever was asked is off.
    function here() external {
        _here(msg.sender);
    }

    /// @notice The same with a signature, so it costs the owner nothing. Anyone can bring it here.
    function hereFor(address owner, uint48 at, bytes calldata signature) external {
        // An old signature can't bring somebody back who has been quiet since, and one from the future doesn't count.
        if (at > block.timestamp || at <= _plans[owner].seenAt) revert BadSignature();
        if (!SignatureChecker.isValidSignatureNow(owner, _hashTypedDataV4(keccak256(abi.encode(HERE, owner, at))), signature)) revert BadSignature();
        _seenAt(owner, at);
    }

    /// @inheritdoc IFamily
    function seen(address owner) external {
        if (msg.sender != address(moon)) revert OnlyTheMoon();
        if (_plans[owner].taken == 0) _here(owner);
    }

    /// @notice Back after some of your family already collected? Take the rest, and start again.
    function takeRest() external {
        Plan storage p = _plans[msg.sender];
        if (p.taken == 0) revert BadPlan();
        uint16 rest = _left(p);
        delete _plans[msg.sender];
        moon.passOn(msg.sender, msg.sender, rest, true);
        emit Collected(msg.sender, msg.sender, rest);
    }

    /* ---------- the family ---------- */

    /// @notice Look after the interest of somebody who has been quiet for {CARE} moons. Only the first who steps in, and only if they allowed it.
    function lookAfter(address owner, uint256 place) external {
        Plan storage p = _named(owner, place);
        uint48 from = p.seenAt + uint48(CARE) * moonLength;
        if (!p.care || p.carer != address(0)) revert BadPlan();
        if (block.timestamp < from) revert NotYet(from);
        p.carer = msg.sender;
        emit LooksAfter(owner, msg.sender);
    }

    /// @notice Ask for the savings of somebody who has been quiet for as long as they chose. They still get their days to answer.
    function ask(address owner, uint256 place) external {
        Plan storage p = _named(owner, place);
        if (block.timestamp < askFrom(owner)) revert NotYet(askFrom(owner));
        if (p.askedAt != 0) revert AlreadyTaken();
        (p.askedAt, p.askedBy) = (uint48(block.timestamp), msg.sender);
        emit Asked(owner, msg.sender, uint48(block.timestamp) + notice);
    }

    /// @notice Collect your part. Everyone collects their own, with a checked wallet, so nobody can take somebody else's.
    function collect(address owner, uint256 place) external {
        Plan storage p = _named(owner, place);
        if (p.askedAt == 0 || block.timestamp < p.askedAt + notice) revert NotYet(p.askedAt == 0 ? askFrom(owner) : p.askedAt + notice);
        if (p.taken & (1 << place) != 0) revert AlreadyTaken();
        if (!registry.isEligible(msg.sender)) revert NotChecked(msg.sender);
        p.taken |= uint8(1 << place);
        uint16 part = p.parts[place];
        bool done = _left(p) == 0;
        if (done) delete _plans[owner];
        moon.passOn(owner, msg.sender, part, done);
        emit Collected(owner, msg.sender, part);
    }

    /// @notice If nobody came for {LAST} moons, and the owner named a last place, send what's left there. Anyone can press it.
    function sendToLast(address owner) external {
        Plan storage p = _plans[owner];
        uint48 from = p.seenAt + uint48(LAST > p.wait ? LAST : p.wait) * moonLength + notice;
        address to = p.last;
        if (to == address(0)) revert BadPlan();
        if (block.timestamp < from || (p.askedAt != 0 && block.timestamp < p.askedAt + 2 * notice)) revert NotYet(from);
        uint16 rest = _left(p);
        delete _plans[owner];
        moon.passOn(owner, to, rest, true);
        emit Collected(owner, to, rest);
    }

    /* ---------- small parts ---------- */

    function _named(address owner, uint256 place) private view returns (Plan storage p) {
        p = _plans[owner];
        if (place >= p.who.length || p.who[place] != fingerprint(owner, msg.sender)) revert NotNamed(owner, msg.sender);
    }

    /// @dev The parts nobody has collected yet.
    function _left(Plan storage p) private view returns (uint16 rest) {
        rest = 10_000;
        for (uint256 i; i < p.parts.length; ++i) if (p.taken & (1 << i) != 0) rest -= p.parts[i];
    }

    function _here(address owner) private {
        _seenAt(owner, uint48(block.timestamp));
    }

    function _seenAt(address owner, uint48 at) private {
        Plan storage p = _plans[owner];
        if (p.taken != 0) revert AlreadyTaken();
        (p.seenAt, p.askedAt, p.askedBy, p.carer) = (at, 0, address(0), address(0));
        emit Here(owner);
    }
}
