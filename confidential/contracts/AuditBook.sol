// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";

/// @title AuditBook: who may ask to see, and what they asked.
/// @notice Only an auditor on this list can ask. Only the person they asked can say yes.
///
///         There is one way onto the list, and it's the same for everybody, whoever they are. They apply in public, for one country,
///         and say where their licence can be checked. If that country already has an auditor, that auditor is told and has time to
///         say something first. Then whoever runs the funds' investor list says yes or no. The only ones who never applied are those
///         it started with, and anyone can read who they were. Nobody can ask anything while they wait.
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
///         There is no owner. Whoever runs the funds' investor list decides on applications, and can take an auditor off. That's
///         their only power here: they can't ask, answer or read.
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
        bool accepted;
        /// @dev Two capital letters, such as MY. The one country they're the auditor for.
        bytes2 country;
        uint48 since;
        string name;
        /// @dev Where anyone can check their licence.
        string licence;
    }

    enum Stage {
        Open,
        Accepted,
        TurnedDown,
        TakenBack
    }

    struct Application {
        address who;
        bytes2 country;
        Stage stage;
        uint48 at;
        /// @dev A yes can't come before this, unless every auditor of that country has already said something.
        uint48 decideFrom;
        string name;
        string licence;
        Remark[] remarks;
    }

    /// @dev What a current auditor says about somebody who applies. A number from a short list, for the same reason as above.
    struct Remark {
        address by;
        uint8 says;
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
        /// @dev Until when it was already shared at the moment they said no. Only a newer yes takes that back.
        uint64 had;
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
    /// @notice How long the auditors a country already has can say something before somebody new is accepted.
    uint48 public immutable notice;
    /// @notice How many requests there are. The first one is 1.
    uint256 public count;

    Auditor[] private _auditors;
    Application[] private _applications;
    /// @dev Somebody's newest application, plus one.
    mapping(address who => uint256) private _applied;
    /// @dev How many auditors a country has now.
    mapping(bytes2 country => uint256) public auditorsIn;
    mapping(address who => uint256) private _place;
    mapping(uint256 id => Request) private _requests;
    mapping(address person => uint256[]) private _for;
    mapping(address auditor => uint256[]) private _by;
    mapping(address auditor => mapping(address person => uint256)) private _last;

    event AuditorSet(address indexed who, bytes2 indexed country, string name, bool accepted);
    event Applied(uint256 indexed id, address indexed who, bytes2 indexed country, uint48 decideFrom);
    event Remarked(uint256 indexed id, address indexed by, uint8 says);
    event Decided(uint256 indexed id, Stage stage);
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
    error TellThemFirst(uint48 until);

    constructor(IAccessControl registry_, uint48 notice_, address[] memory first, bytes2[] memory countries, string[] memory names) {
        if (address(registry_).code.length == 0 || notice_ == 0 || first.length != names.length || first.length != countries.length) revert BadRequest();
        (registry, notice) = (registry_, notice_);
        for (uint256 i; i < first.length; ++i) {
            _check(countries[i], names[i], "");
            _accept(first[i], countries[i], names[i], "");
        }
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

    /// @notice Newest first, twenty at a time. Start with 0, then pass the number of the last one you got.
    function applications(uint256 before) external view returns (uint256[] memory ids, Application[] memory page) {
        uint256 end = before == 0 || before > _applications.length ? _applications.length : before - 1;
        uint256 size = end < MOST ? end : MOST;
        (ids, page) = (new uint256[](size), new Application[](size));
        for (uint256 i; i < size; ++i) (ids[i], page[i]) = (end - i, _applications[end - 1 - i]);
    }

    /// @notice Somebody's newest application, or zero.
    function applicationOf(address who) external view returns (uint256) {
        return _applied[who];
    }

    /// @notice Ask to become the auditor for a country. Anyone can, and it gives them nothing until it's accepted.
    function applyFor(bytes2 country, string calldata name, string calldata licence) external returns (uint256 id) {
        _check(country, name, licence);
        if (bytes(licence).length == 0 || isAuditor(msg.sender)) revert BadRequest();
        id = _applied[msg.sender];
        if (id != 0 && _applications[id - 1].stage == Stage.Open) revert StillAsking(id);
        Application storage a = _applications.push();
        (a.who, a.country, a.at) = (msg.sender, country, uint48(block.timestamp));
        a.decideFrom = a.at + (auditorsIn[country] == 0 ? 0 : notice);
        a.name = name;
        a.licence = licence;
        id = _applications.length;
        _applied[msg.sender] = id;
        emit Applied(id, msg.sender, country, a.decideFrom);
    }

    /// @notice An auditor of the same country says what they think of somebody who applied. Once each.
    function remark(uint256 id, uint8 says) external {
        Application storage a = _open(id);
        if (!isAuditor(msg.sender) || _auditors[_place[msg.sender] - 1].country != a.country) revert NotAnAuditor(msg.sender);
        for (uint256 i; i < a.remarks.length; ++i) if (a.remarks[i].by == msg.sender) revert AlreadyOver(id);
        a.remarks.push(Remark(msg.sender, says));
        emit Remarked(id, msg.sender, says);
    }

    /// @notice Say yes or no to an application. A yes has to wait until the country's auditors had their say.
    function decide(uint256 id, bool yes) external onlyKeeper {
        Application storage a = _open(id);
        if (yes) {
            if (block.timestamp < a.decideFrom && _said(a) < auditorsIn[a.country]) revert TellThemFirst(a.decideFrom);
            _accept(a.who, a.country, a.name, a.licence);
        }
        a.stage = yes ? Stage.Accepted : Stage.TurnedDown;
        emit Decided(id, a.stage);
    }

    /// @dev How many of the country's auditors said something. One who was dropped since doesn't speak for the others.
    function _said(Application storage a) private view returns (uint256 n) {
        for (uint256 i; i < a.remarks.length; ++i) {
            address by = a.remarks[i].by;
            if (isAuditor(by) && _auditors[_place[by] - 1].country == a.country) ++n;
        }
    }

    /// @notice Take your own application back.
    function takeBack(uint256 id) external {
        Application storage a = _open(id);
        if (a.who != msg.sender) revert NotYours(id);
        a.stage = Stage.TakenBack;
        emit Decided(id, Stage.TakenBack);
    }

    function _open(uint256 id) private view returns (Application storage a) {
        if (id == 0 || id > _applications.length) revert BadRequest();
        a = _applications[id - 1];
        if (a.stage != Stage.Open) revert AlreadyOver(id);
    }

    /// @notice They can't ask any more, and what they asked is closed. A permission somebody already gave them stays on Zama's
    ///         list until it ends or that person stops it. Nobody else can.
    function drop(address who) external onlyKeeper {
        if (!isAuditor(who)) revert NotAnAuditor(who);
        Auditor storage a = _auditors[_place[who] - 1];
        a.accepted = false;
        --auditorsIn[a.country];
        emit AuditorSet(who, a.country, a.name, false);
    }

    /// @dev A country is two capital letters. Names and links are short, because everybody has to read them.
    function _check(bytes2 country, string memory name, string memory licence) private pure {
        if (bytes(name).length == 0 || bytes(name).length > 64 || bytes(licence).length > 160) revert BadRequest();
        for (uint256 i; i < 2; ++i) if (country[i] < "A" || country[i] > "Z") revert BadRequest();
    }

    function _accept(address who, bytes2 country, string memory name, string memory licence) private {
        if (who == address(0) || isAuditor(who)) revert BadRequest();
        if (_place[who] == 0) {
            _auditors.push();
            _place[who] = _auditors.length;
        }
        _auditors[_place[who] - 1] = Auditor(who, true, country, uint48(block.timestamp), name, licence);
        ++auditorsIn[country];
        emit AuditorSet(who, country, name, true);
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
        (r.refused, r.had) = (true, _sharedUntil(r));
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
        until = _sharedUntil(r);
        // Somebody who was dropped and accepted again starts afresh. Their old questions stay closed.
        if (r.closed || !isAuditor(r.auditor) || _auditors[_place[r.auditor] - 1].since > r.askedAt) state = State.Closed;
        else if (r.refused && until == r.had) state = State.Refused;
        else if (until > block.timestamp) state = State.Sharing;
        else if (r.refused) state = State.Refused;
        else if (until > r.askedAt || r.openedAt != 0) state = State.Ended;
        else state = block.timestamp > r.answerBy ? State.NoAnswer : State.Waiting;
    }

    /// @dev Until when everything that was asked for is shared, or zero while one permission is missing.
    function _sharedUntil(Request storage r) private view returns (uint64 until) {
        until = type(uint64).max;
        for (uint256 i; i < r.coins.length; ++i) {
            uint64 ends = FHE.getDelegatedUserDecryptionExpirationDate(r.person, r.auditor, r.coins[i]);
            if (ends < until) until = ends;
        }
    }

    /// @notice The newest twenty things this person was asked, newest first.
    function requestsFor(address person) external view returns (Page[] memory) {
        return _newest(_for[person], 0);
    }

    /// @notice The newest twenty things this auditor asked, newest first.
    function requestsBy(address auditor) external view returns (Page[] memory) {
        return _newest(_by[auditor], 0);
    }

    /// @notice The twenty before those. `skip` is how many you already have, so nobody can push a question out of sight.
    function earlierFor(address person, uint256 skip) external view returns (Page[] memory) {
        return _newest(_for[person], skip);
    }

    /// @notice The same for what an auditor asked.
    function earlierBy(address auditor, uint256 skip) external view returns (Page[] memory) {
        return _newest(_by[auditor], skip);
    }

    function _newest(uint256[] storage ids, uint256 skip) private view returns (Page[] memory pages) {
        uint256 length = ids.length > skip ? ids.length - skip : 0;
        pages = new Page[](length < MOST ? length : MOST);
        for (uint256 i; i < pages.length; ++i) {
            uint256 id = ids[length - 1 - i];
            (State state, uint64 until) = stateOf(id);
            pages[i] = Page(id, state, until, _requests[id]);
        }
    }
}
