// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";

/// @title AuditBook: who may ask to see, and what they asked.
/// @notice Only an auditor on this list can ask. Only the person they asked can say yes.
///
///         This contract holds no money, opens nothing and can't share anything. A yes is the person's own signature on
///         Zama's access list: these coins, this auditor, until this date. The book only looks there to see whether it
///         happened. So nobody can answer for somebody else, and that includes us.
///
///         Public: that this auditor asked this wallet, which sealed coins they asked about, why, when they looked, and how
///         it ended.
///         Never here: a name, a paper or an amount. The reason is a number from a short list, not free text, because
///         what's written on a chain about a person stays there.
///
///         There is no owner. Whoever runs the funds' investor list decides which auditors are accepted. That's their
///         only power here: they can't ask, answer or read.
contract AuditBook is ZamaBscConfig {
    enum State {
        Waiting,
        Sharing,
        Ended,
        Refused,
        NoAnswer,
        Closed
    }

    struct Auditor {
        address who;
        string name;
        bool accepted;
    }

    struct Request {
        address auditor;
        address person;
        uint48 askedAt;
        uint48 answerBy;
        /// @dev When the auditor first opened what was shared. Zero means they haven't.
        uint48 openedAt;
        /// @dev How long the auditor wants to be able to look, in seconds, counted from the yes.
        uint32 lasts;
        uint8 why;
        bool refused;
        bool closed;
        address[] coins;
    }

    struct Page {
        uint256 id;
        State state;
        /// @dev Until when all of it is shared on Zama's list, or zero while one permission is missing.
        uint64 until;
        Request request;
    }

    /// @notice The most coins one request can name, and the most requests one call returns.
    uint256 public constant MOST = 20;
    /// @notice Nobody has to answer within the hour, and nobody gets to look for longer than a month.
    uint32 public constant SHORTEST = 1 hours;
    uint32 public constant LONGEST = 30 days;

    /// @notice The funds' investor list. Its admins choose the auditors.
    IAccessControl public immutable registry;
    /// @notice How many requests there are. The first one is 1.
    uint256 public count;

    Auditor[] private _auditors;
    mapping(address who => uint256) private _place;
    mapping(uint256 id => Request) private _requests;
    mapping(address person => uint256[]) private _for;
    mapping(address auditor => uint256[]) private _by;
    mapping(address auditor => mapping(address person => uint256)) private _last;

    event AuditorSet(address indexed who, string name, bool accepted);
    event Asked(uint256 indexed id, address indexed auditor, address indexed person);
    event Refused(uint256 indexed id);
    event Opened(uint256 indexed id);
    event RequestClosed(uint256 indexed id);

    error NotYourList();
    error NotAnAuditor(address who);
    error BadRequest();
    error StillAsking(uint256 id);
    error NotYours(uint256 id);
    error AlreadyOver(uint256 id);
    error NotShared(uint256 id);

    constructor(IAccessControl registry_, address[] memory first, string[] memory names) {
        if (address(registry_).code.length == 0 || first.length != names.length) revert BadRequest();
        registry = registry_;
        for (uint256 i; i < first.length; ++i) _accept(first[i], names[i]);
    }

    /* ---------- the list ---------- */

    modifier onlyKeeper() {
        if (!isKeeper(msg.sender)) revert NotYourList();
        _;
    }

    /// @notice Whether this wallet may accept and drop auditors: it's an admin of the investor list.
    function isKeeper(address who) public view returns (bool) {
        return registry.hasRole(0x00, who);
    }

    function isAuditor(address who) public view returns (bool) {
        uint256 at = _place[who];
        return at != 0 && _auditors[at - 1].accepted;
    }

    /// @notice Everyone who was ever on the list, and whether they still are.
    function auditors() external view returns (Auditor[] memory) {
        return _auditors;
    }

    function accept(address who, string calldata name) external onlyKeeper {
        _accept(who, name);
    }

    /// @notice They can't ask any more, and what they asked is closed. A permission somebody already gave them stays on Zama's
    ///         list until it ends or that person stops it. Nobody else can.
    function drop(address who) external onlyKeeper {
        if (!isAuditor(who)) revert NotAnAuditor(who);
        Auditor storage a = _auditors[_place[who] - 1];
        a.accepted = false;
        emit AuditorSet(who, a.name, false);
    }

    function _accept(address who, string memory name) private {
        if (who == address(0) || bytes(name).length == 0 || bytes(name).length > 64) revert BadRequest();
        if (_place[who] == 0) {
            _auditors.push(Auditor(who, name, true));
            _place[who] = _auditors.length;
        } else {
            Auditor storage a = _auditors[_place[who] - 1];
            (a.name, a.accepted) = (name, true);
        }
        emit AuditorSet(who, name, true);
    }

    /* ---------- asking and answering ---------- */

    /// @notice Ask one person to share some of their sealed coins with you, for `lasts` seconds. They have `wait` seconds to answer.
    function ask(address person, address[] calldata coins, uint8 why, uint32 lasts, uint32 wait) external returns (uint256 id) {
        if (!isAuditor(msg.sender)) revert NotAnAuditor(msg.sender);
        if (person == address(0) || person == msg.sender || coins.length == 0 || coins.length > MOST) revert BadRequest();
        if (lasts < SHORTEST || lasts > LONGEST || wait < SHORTEST || wait > LONGEST) revert BadRequest();
        // One question at a time, so nobody can be buried in them.
        id = _last[msg.sender][person];
        if (id != 0) {
            (State state, ) = stateOf(id);
            if (state == State.Waiting || state == State.Sharing) revert StillAsking(id);
        }

        id = ++count;
        Request storage r = _requests[id];
        (r.auditor, r.person, r.why, r.lasts) = (msg.sender, person, why, lasts);
        (r.askedAt, r.answerBy) = (uint48(block.timestamp), uint48(block.timestamp + wait));
        for (uint256 i; i < coins.length; ++i) {
            // Zama's list also knows one special address that stands for every contract there is. It has no code, so nobody can ask for it here.
            if (coins[i].code.length == 0) revert BadRequest();
            r.coins.push(coins[i]);
        }
        _for[person].push(id);
        _by[msg.sender].push(id);
        _last[msg.sender][person] = id;
        emit Asked(id, msg.sender, person);
    }

    /// @notice Say no. A yes doesn't come here: it's your own signature on Zama's access list.
    function refuse(uint256 id) external {
        Request storage r = _requests[id];
        if (r.person != msg.sender) revert NotYours(id);
        if (r.refused || r.closed) revert AlreadyOver(id);
        r.refused = true;
        emit Refused(id);
    }

    /// @notice The auditor notes that they're looking, so the person can see that it happened, and when. Our app always does this
    ///         first. The reading itself is between the auditor and Zama and leaves nothing on a chain, so somebody who reads
    ///         without our app isn't noted here.
    function open(uint256 id) external {
        Request storage r = _requests[id];
        if (r.auditor != msg.sender) revert NotYours(id);
        if (r.openedAt != 0) revert AlreadyOver(id);
        (State state, ) = stateOf(id);
        if (state != State.Sharing) revert NotShared(id);
        // They may have said no first and changed their mind. Then the yes is what counts.
        (r.openedAt, r.refused) = (uint48(block.timestamp), false);
        emit Opened(id);
    }

    /// @notice The auditor has seen enough, or doesn't need it any more.
    function close(uint256 id) external {
        Request storage r = _requests[id];
        if (r.auditor != msg.sender) revert NotYours(id);
        if (r.closed) revert AlreadyOver(id);
        r.closed = true;
        emit RequestClosed(id);
    }

    /* ---------- reading ---------- */

    /// @notice How a request stands right now, and until when everything it asked for is shared.
    function stateOf(uint256 id) public view returns (State state, uint64 until) {
        Request storage r = _requests[id];
        if (r.askedAt == 0) revert BadRequest();
        until = type(uint64).max;
        for (uint256 i; i < r.coins.length; ++i) {
            uint64 ends = FHE.getDelegatedUserDecryptionExpirationDate(r.person, r.auditor, r.coins[i]);
            if (ends < until) until = ends;
        }
        if (r.closed || !isAuditor(r.auditor)) state = State.Closed;
        else if (until > block.timestamp) state = State.Sharing;
        else if (r.refused) state = State.Refused;
        else if (until > r.askedAt || r.openedAt != 0) state = State.Ended;
        else state = block.timestamp > r.answerBy ? State.NoAnswer : State.Waiting;
    }

    /// @notice What this person was asked, newest first.
    function requestsFor(address person) external view returns (Page[] memory) {
        return _newest(_for[person]);
    }

    /// @notice What this auditor asked, newest first.
    function requestsBy(address auditor) external view returns (Page[] memory) {
        return _newest(_by[auditor]);
    }

    function _newest(uint256[] storage ids) private view returns (Page[] memory pages) {
        uint256 length = ids.length;
        pages = new Page[](length < MOST ? length : MOST);
        for (uint256 i; i < pages.length; ++i) {
            uint256 id = ids[length - 1 - i];
            (State state, uint64 until) = stateOf(id);
            pages[i] = Page(id, state, until, _requests[id]);
        }
    }
}
