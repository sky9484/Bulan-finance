// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {IFamily} from "./Moon.sol";

interface IMoon {
    function passOn(address owner, address to, uint16 part, bool last) external;
}

/// @title Family: who gets your savings if you can't open Bulan any more.
/// @notice You name the people and their parts, and how long a silence has to be. They say yes with their own wallet, so both sides
///         know. As long as you give a sign of life now and then, nothing happens. After that silence one of them can ask. Then you
///         still have thirty days to say "I'm here". Only after those days can each of them collect their own part.
///
///         Nobody is asked for documents here. These are savings in DeFi, and the agreement is between the two of you. Units of a
///         fund are different: those are kept by a licensed manager, who follows the law on who inherits.
///
///         One of them may also look after you before that. If you allowed it, the interest goes to the first who steps in after
///         {CARE} quiet moons, for the bills, while your savings stay where they are. It stops the moment you're back.
///
///         What if everybody you named is gone too? You can name a last place: a custodian who keeps it for your children, or a
///         charity. It's paid if nobody came for as many moons more as you say. If you named no last place, your savings simply stay
///         yours, and keep earning. No time ever makes them ours.
///
///         Nothing here shows whom you named: only a fingerprint of each wallet is written down. Their own app finds it. That hides
///         it from a look, not from somebody who tries every wallet there is.
contract Family is IFamily, EIP712 {
    uint8 public constant SOONEST = 6;
    uint8 public constant LATEST = 60;
    /// @notice Quiet moons before somebody may look after the interest.
    uint8 public constant CARE = 3;
    /// @notice The fewest quiet moons more, after the family could have asked, before the last place may be paid.
    uint8 public constant LATER = 6;
    uint8 public constant MOST = 8;
    bytes32 private constant HERE = keccak256("Here(address owner,uint48 at)");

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
        /// @dev One bit for each person who said yes, and the ninth for the last place.
        uint16 accepted;
        /// @dev Quiet moons more, after the family could have asked, before the last place is paid.
        uint8 later;
    }
    mapping(address owner => Plan) private _plans;
    /// @dev Owners whose savings are being handed out, and one more than where each stands in that list.
    address[] private _handing;
    mapping(address owner => uint256) private _spot;

    event Named(address indexed owner, bytes32[] who, uint16[] parts, uint8 wait, bool care, address last, uint8 later);
    event Accepted(address indexed owner, address indexed by);
    event Here(address indexed owner);
    event Asked(address indexed owner, address indexed by, uint48 collectFrom);
    event LooksAfter(address indexed owner, address indexed carer);
    event Collected(address indexed owner, address indexed by, uint16 part);

    error BadPlan();
    error NotNamed(address owner, address who);
    error NotYet(uint48 from);
    error AlreadyTaken();
    error BadSignature();
    error OnlyOnce();
    error OnlyTheMoon();

    constructor(uint48 notice_, uint48 moonLength_) EIP712("Bulan Family", "1") {
        if (notice_ == 0 || moonLength_ == 0) revert BadPlan();
        (notice, moonLength, _deployer) = (notice_, moonLength_, msg.sender);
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

    /// @notice Owners whose savings are being handed out. They've left the list of savers, so the rest of the family, and the last place,
    ///         find them here until the last part is gone.
    function handingOut() external view returns (address[] memory) {
        return _handing;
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

    /// @notice Name your family. `who` holds their fingerprints and `parts` come to 10,000. Calling it again replaces everything,
    ///         so they say yes again too. `later` only matters with a last place.
    function name(bytes32[] calldata who, uint16[] calldata parts, uint8 wait, bool care, address last, uint8 later) external {
        if (who.length != parts.length || who.length > MOST || wait < SOONEST || wait > LATEST) revert BadPlan();
        if (last != address(0) && (later < LATER || later > LATEST)) revert BadPlan();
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
        (p.accepted, p.later) = (0, later);
        _here(msg.sender);
        emit Named(msg.sender, who, parts, wait, care, last, later);
    }

    /// @notice "I'm here." The clock starts again, and whatever was asked is off.
    function here() external {
        _here(msg.sender);
    }

    /// @notice The same with a signature, so it costs the owner nothing. Anyone can bring it here.
    function hereFor(address owner, uint48 at, bytes calldata signature) external {
        // One from the future doesn't count, and neither does one from before the last sign of life.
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
        _close(msg.sender);
        moon.passOn(msg.sender, msg.sender, rest, true);
        emit Collected(msg.sender, msg.sender, rest);
    }

    /* ---------- the family ---------- */

    /// @notice "Yes, that's me." Said once with your own wallet, so the owner knows it works and you know what to do. The last place
    ///         says it with `place` one past the last person. It shows in public that the two wallets belong together.
    function accept(address owner, uint256 place) external {
        Plan storage p = _plans[owner];
        if (place == p.who.length && p.last == msg.sender) _yes(p, owner, MOST);
        else _yes(_named(owner, place), owner, place);
    }

    /// @notice Look after the interest of somebody who has been quiet for {CARE} moons. Only the first who steps in, and only if they allowed it.
    function lookAfter(address owner, uint256 place) external {
        Plan storage p = _named(owner, place);
        uint48 from = p.seenAt + uint48(CARE) * moonLength;
        if (!p.care || p.carer != address(0)) revert BadPlan();
        if (block.timestamp < from) revert NotYet(from);
        p.carer = msg.sender;
        _yes(p, owner, place);
        emit LooksAfter(owner, msg.sender);
    }

    /// @notice Ask for the savings of somebody who has been quiet for as long as they chose. They still get their days to answer.
    function ask(address owner, uint256 place) external {
        Plan storage p = _named(owner, place);
        if (block.timestamp < askFrom(owner)) revert NotYet(askFrom(owner));
        if (p.askedAt != 0) revert AlreadyTaken();
        (p.askedAt, p.askedBy) = (uint48(block.timestamp), msg.sender);
        _yes(p, owner, place);
        emit Asked(owner, msg.sender, uint48(block.timestamp) + notice);
    }

    /// @notice Collect your part. Everyone collects their own, so nobody can take somebody else's.
    function collect(address owner, uint256 place) external {
        Plan storage p = _named(owner, place);
        if (p.askedAt == 0 || block.timestamp < p.askedAt + notice) revert NotYet(p.askedAt == 0 ? askFrom(owner) : p.askedAt + notice);
        if (p.taken & (1 << place) != 0) revert AlreadyTaken();
        p.taken |= uint8(1 << place);
        uint16 part = p.parts[place];
        bool done = _left(p) == 0;
        if (done) {
            _close(owner);
        } else if (_spot[owner] == 0) {
            _handing.push(owner);
            _spot[owner] = _handing.length;
        }
        moon.passOn(owner, msg.sender, part, done);
        emit Collected(owner, msg.sender, part);
    }

    /// @notice If nobody came for as long as the owner chose, and they named a last place, send what's left there. Anyone can press it.
    function sendToLast(address owner) external {
        Plan storage p = _plans[owner];
        uint48 from = p.seenAt + (uint48(p.wait) + p.later) * moonLength + notice;
        address to = p.last;
        if (to == address(0)) revert BadPlan();
        if (block.timestamp < from || (p.askedAt != 0 && block.timestamp < p.askedAt + 2 * notice)) revert NotYet(from);
        uint16 rest = _left(p);
        _close(owner);
        moon.passOn(owner, to, rest, true);
        emit Collected(owner, to, rest);
    }

    /* ---------- small parts ---------- */

    function _named(address owner, uint256 place) private view returns (Plan storage p) {
        p = _plans[owner];
        if (place >= p.who.length || p.who[place] != fingerprint(owner, msg.sender)) revert NotNamed(owner, msg.sender);
    }

    function _yes(Plan storage p, address owner, uint256 place) private {
        if (p.accepted & (1 << place) != 0) return;
        p.accepted |= uint16(1 << place);
        emit Accepted(owner, msg.sender);
    }

    /// @dev The plan is over, and nothing is left to hand out.
    function _close(address owner) private {
        delete _plans[owner];
        uint256 spot = _spot[owner];
        if (spot == 0) return;
        address moved = _handing[_handing.length - 1];
        _handing[spot - 1] = moved;
        _spot[moved] = spot;
        _handing.pop();
        delete _spot[owner];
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
        p.seenAt = at;
        // A signature from before the question can turn up after it. If the question would be too early by now even counted from there, it's
        // off. Otherwise it stands, and counts from when it could have been asked. If it were always wiped, whoever kept a few old
        // signatures could start the family's days again with each of them.
        uint48 could = at + uint48(p.wait) * moonLength;
        if (at >= p.askedAt || could > block.timestamp) (p.askedAt, p.askedBy) = (0, address(0));
        else if (could > p.askedAt) p.askedAt = could;
        if (block.timestamp < at + uint48(CARE) * moonLength) p.carer = address(0);
        emit Here(owner);
    }
}
