// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint16, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {IERC7984Receiver} from "@openzeppelin/confidential-contracts/interfaces/IERC7984Receiver.sol";
import {askApproval, IInvestorRegistry, ISubscriptionRouter} from "./interfaces/ITreasury.sol";
import {SealedShares} from "./SealedShares.sol";
import {SealedUnits} from "./SealedUnits.sol";
import {SealedUSDT} from "./SealedUSDT.sol";

/// @dev What the moon asks the family's book, and what it tells it.
interface IFamily {
    function seen(address owner) external;
    function carerOf(address owner) external view returns (address);
}

/// @title Moon: savings that pay everybody on the same night.
/// @notice Your savings are shares of a vault, sealed, in your name. At every full moon the interest since the last one is worked out
///         while it's still sealed, and goes where you said: it stays in, it goes to a wallet, or it buys units of a fund. Everybody
///         is paid together, so what opens is one total for each place, and never anyone's own.
///
///         Your own money is never locked. You can take any part of it out on any day, and so can nobody else, with one exception that
///         you set up yourself: the family you named in {Family}, after the silence you chose.
///
///         The fee is a part of the interest, and never of the savings. It falls while your moon fills up, and nobody can raise it.
///         It reaches the treasury as one sum for a whole payday, and only when at least {FEWEST} people paid some of it. So the
///         treasury, which can read its own balance, doesn't learn anyone's part.
///
///         There is no owner, no switch and no upgrade. What it can't stop is written in {VaultDesk} too: someone who controls every
///         other person counted in a payday can subtract their own and learn the last one's interest. That's why anybody can count
///         anybody, and why nobody can keep a person out. The bigger the crowd, the harder that is.
contract Moon is ZamaBscConfig, ReentrancyGuardTransient, IERC7984Receiver {
    using SafeERC20 for IERC20;

    /// @notice One moon, from full to full, in seconds.
    uint48 public constant MOON = 2_551_443;
    /// @notice A moon is full after this many.
    uint256 public constant FULL = 24;
    /// @notice No payday opens a total for fewer people than this.
    uint32 public constant FEWEST = 3;
    /// @notice Prices are sealed USDT for one sealed share, times 2^40. A power of two, because Zama can shift a sealed number for a
    ///         thirtieth of what dividing it costs.
    uint64 public constant ONE = 1 << 40;
    uint64 private constant BPS = 10_000;

    /// @notice Where the interest goes. From `FUND` on, each number is one fund.
    uint8 public constant STAY = 0;
    uint8 public constant WALLET = 1;
    uint8 public constant FUND = 2;

    SealedUSDT public immutable money;
    SealedShares public immutable shares;
    IERC4626 public immutable vault;
    IFamily public immutable family;
    /// @notice Gets the fee, sealed. It can't be changed.
    address public immutable treasury;
    /// @notice The part of the interest we keep, in hundredths of a percent: at the start, and once the moon is full.
    uint16 public immutable feeNew;
    uint16 public immutable feeFull;
    /// @notice The part the treasury keeps when savings pass to a family, in hundredths of a percent.
    uint16 public immutable feeFamily;
    /// @notice How long people can be counted before a payday may close without the last ones.
    uint48 public immutable counting;
    /// @notice How long a total waits for the vault and the fund to say yes before that place is called off.
    uint48 public immutable patience;
    /// @notice How long one moon takes when your own moon fills up. The same as {MOON}, except where a test chain needs it shorter.
    uint48 public immutable fills;

    struct Fund {
        SealedUnits units;
        ISubscriptionRouter router;
    }

    struct Member {
        /// @dev When this person's moon started to fill.
        uint48 since;
        /// @dev The next payday that counts them.
        uint32 next;
        uint8 goes;
        /// @dev Where in the list they are, plus one. Zero means they aren't here.
        uint32 place;
        address to;
        euint64 shares;
        /// @dev What the shares had cost when they were last looked at. Everything above it is interest.
        euint64 cost;
    }

    enum State {
        Waiting,
        Counting,
        Closing
    }
    struct Night {
        State state;
        uint48 openedAt;
        uint32 left;
        uint64 price;
        uint48 closedAt;
    }

    enum SideState {
        None,
        Opening,
        Paid,
        Off
    }
    /// @dev One place the interest goes on one payday. Everything here can be read by anyone, except what's sealed.
    struct Side {
        SideState state;
        uint32 people;
        /// @dev The one number that opens: vault shares sold for everyone who chose this place.
        uint64 opened;
        /// @dev What one of those shares became, times 2^40.
        uint64 rate;
        euint64 total;
        euint16 real;
        bytes32 request;
    }

    struct Due {
        euint64 shares;
        address to;
        uint8 side;
    }

    /// @notice The payday that comes next, or is being counted. The first one is 0.
    uint32 public current;
    uint48[] private _nights;
    Fund[] private _funds;
    address[] private _people;
    mapping(address who => Member) private _members;
    mapping(uint32 id => Night) private _night;
    mapping(uint32 id => mapping(uint8 side => Side)) private _side;
    mapping(uint32 id => mapping(address who => Due)) private _due;
    /// @dev What a person left behind when the first of their family claimed.
    mapping(address owner => euint64) private _estate;
    /// @dev Our fee in vault shares, sealed: 0 is from interest, 1 is from savings that passed to a family.
    mapping(uint8 kind => euint64) private _fees;
    /// @dev How many people hide in the fee, sealed: in this payday for the first kind, and since the last time for the second. For the
    ///      first, only people whose interest stays in count. A place's total opens, so everybody can work out the fee behind that one.
    mapping(uint8 kind => euint16) private _payers;

    event Joined(address indexed who);
    event PutIn(address indexed who, uint256 amount);
    event Changed(address indexed who, uint8 goes, address to);
    event TookOut(address indexed who, bool everything);
    event Counting(uint32 indexed id, uint64 price, uint32 people);
    event Counted(uint32 indexed id, address indexed who, uint8 side);
    event Closed(uint32 indexed id);
    event Settled(uint32 indexed id, uint8 side, uint32 people, uint64 opened, uint64 rate);
    event Paid(uint32 indexed id, address indexed who, address indexed to, uint8 side);
    event Redirected(uint32 indexed id, address indexed who, address indexed to);
    event PassedOn(address indexed owner, address indexed to, uint16 part);

    error BadSettings();
    error NotOurCoin(address coin);
    error NotHere(address who);
    error NotAPlace(uint8 goes, address to);
    error TooEarly(uint48 at);
    error NotReady(uint32 id);
    error NothingDue(uint32 id, address who);
    error OnlyTheMoon();
    error OnlyTheFamily();
    error TooBig();

    constructor(
        SealedUSDT money_,
        SealedShares shares_,
        IFamily family_,
        address treasury_,
        uint16[3] memory fees,
        uint48[3] memory times,
        uint48[] memory nights_,
        Fund[] memory funds_
    ) {
        vault = shares_.vault();
        if (vault.asset() != money_.underlying() || treasury_ == address(0) || nights_.length == 0 || times[0] == 0 || times[1] == 0 || times[2] == 0) revert BadSettings();
        // The fee may only fall, and it can never be more than a tenth of the interest, or a tenth of what a family gets.
        if (fees[0] > 1_000 || fees[1] > fees[0] || fees[2] > 1_000) revert BadSettings();
        (money, shares, family, treasury) = (money_, shares_, family_, treasury_);
        (counting, patience, fills) = (times[0], times[1], times[2]);
        (feeNew, feeFull, feeFamily) = (fees[0], fees[1], fees[2]);
        for (uint256 i; i < nights_.length; ++i) {
            if (i > 0 && nights_[i] <= nights_[i - 1]) revert BadSettings();
            _nights.push(nights_[i]);
        }
        IERC20 plain = IERC20(money_.underlying());
        plain.forceApprove(address(money_), type(uint256).max);
        plain.forceApprove(address(vault), type(uint256).max);
        IERC20(address(vault)).forceApprove(address(shares_), type(uint256).max);
        for (uint256 i; i < funds_.length; ++i) {
            (SealedUnits units, ISubscriptionRouter router) = (funds_[i].units, funds_[i].router);
            if (units.underlying() != router.share() || address(plain) != router.stable()) revert BadSettings();
            plain.forceApprove(address(router), type(uint256).max);
            IERC20(router.share()).forceApprove(address(units), type(uint256).max);
            if (!units.registry().isEligible(address(this))) askApproval(address(units.registry()));
            _funds.push(funds_[i]);
        }
    }

    /* ---------- what everyone can read ---------- */

    function nights() external view returns (uint48[] memory) {
        return _nights;
    }

    function funds() external view returns (Fund[] memory) {
        return _funds;
    }

    function people() external view returns (address[] memory) {
        return _people;
    }

    /// @notice When payday number `id` is. After the last full moon we wrote down, one follows every 29.53 days.
    function nightAt(uint32 id) public view returns (uint48) {
        uint256 last = _nights.length - 1;
        return id <= last ? _nights[id] : _nights[last] + uint48(id - last) * MOON;
    }

    /// @notice Who is here, where their interest goes, and their two sealed numbers. Only they can open those.
    function memberOf(address who) external view returns (Member memory) {
        return _members[who];
    }

    /// @notice How many full moons this person has been here. Zero for someone who isn't.
    function moonsOf(address who) public view returns (uint256) {
        uint48 since = _members[who].since;
        return since == 0 ? 0 : (block.timestamp - since) / fills;
    }

    /// @notice The part of this person's interest we keep right now, in hundredths of a percent.
    function feeOf(address who) public view returns (uint16) {
        uint256 moons = moonsOf(who);
        if (moons > FULL) moons = FULL;
        return uint16(feeNew - ((feeNew - feeFull) * moons) / FULL);
    }

    function night(uint32 id) external view returns (Night memory) {
        return _night[id];
    }

    function side(uint32 id, uint8 which) external view returns (Side memory) {
        return _side[id][which];
    }

    /// @notice What this person still has to be paid from a payday.
    function dueTo(uint32 id, address who) external view returns (Due memory) {
        return _due[id][who];
    }

    /// @notice The sealed request that opens one side's total. Zero means there is nothing to open.
    function toOpen(uint32 id, uint8 which) external view returns (bytes32) {
        bytes32 request = _side[id][which].request;
        return request == 0 ? bytes32(0) : euint64.unwrap(shares.unwrapAmount(request));
    }

    /// @notice What one sealed share is worth now, in sealed USDT, times 2^40.
    function priceNow() public view returns (uint64) {
        return SafeCast.toUint64(vault.convertToAssets(uint256(ONE) * shares.rate()) / money.rate());
    }

    /* ---------- money goes in and out ---------- */

    /// @notice Put plain USDT in. How much is public at this moment, because plain money moves. From here on it's sealed.
    function putIn(uint256 amount, uint8 goes, address to) external nonReentrant {
        _set(msg.sender, goes, to);
        IERC20 plain = IERC20(money.underlying());
        plain.safeTransferFrom(msg.sender, address(this), amount);
        uint256 got = vault.deposit(amount, address(this));
        uint256 rate = shares.rate();
        _add(msg.sender, shares.wrap(address(this), got - (got % rate)));
        emit PutIn(msg.sender, amount);
    }

    /// @dev Called by the sealed shares when somebody sends some here. This way in shows no amount at all.
    function onConfidentialTransferReceived(address, address from, euint64 amount, bytes calldata data) external nonReentrant returns (ebool ok) {
        if (msg.sender != address(shares)) revert NotOurCoin(msg.sender);
        if (data.length > 0) {
            (uint8 goes, address to) = abi.decode(data, (uint8, address));
            _set(from, goes, to);
        }
        _add(from, amount);
        ok = FHE.asEbool(true);
        FHE.allowTransient(ok, msg.sender);
    }

    /// @notice Choose where your interest goes from now on.
    function choose(uint8 goes, address to) external {
        if (_members[msg.sender].place == 0) revert NotHere(msg.sender);
        _set(msg.sender, goes, to);
        family.seen(msg.sender);
    }

    /// @notice Take some of your savings out, as sealed shares. Asking for more than you have gives you all of it.
    function takeOut(externalEuint64 amount, bytes calldata proof) external nonReentrant {
        Member storage m = _here(msg.sender);
        euint64 some = FHE.min(FHE.fromExternal(amount, proof), m.shares);
        _keep(m, msg.sender, FHE.sub(m.shares, some), FHE.sub(m.cost, FHE.min(m.cost, _times(some, priceNow()))));
        _pay(shares, msg.sender, some);
        family.seen(msg.sender);
        emit TookOut(msg.sender, false);
    }

    /// @notice Take everything out and leave. Your moon starts empty if you come back.
    function leave() external nonReentrant {
        euint64 all = _here(msg.sender).shares;
        _remove(msg.sender);
        _pay(shares, msg.sender, all);
        family.seen(msg.sender);
        emit TookOut(msg.sender, true);
    }

    /* ---------- payday ---------- */

    /// @notice Count people in for this payday. Anyone can do it once the moon is full, a few people at a time. The first call fixes the
    ///         price for everybody, and the last one closes it. Whoever left, or was counted a moment ago, is skipped, so nobody can
    ///         stop a list by counting one of its people first.
    function count(address[] calldata who) external nonReentrant {
        uint32 id = current;
        Night storage n = _night[id];
        if (n.state == State.Waiting) {
            if (block.timestamp < nightAt(id)) revert TooEarly(nightAt(id));
            // Paydays nobody pressed are over. The interest is still there, so nothing is lost.
            while (nightAt(id + 1) <= block.timestamp) ++id;
            current = id;
            n = _night[id];
            uint64 now_ = priceNow();
            // Nobody has more than was ever sealed, and that's public. If all of it fits in 64 bits at this price, so does every sum below.
            uint256 supply = shares.inferredTotalSupply();
            if ((supply * now_) / ONE > type(uint64).max) revert TooBig();
            (n.state, n.openedAt, n.price, n.left) = (State.Counting, uint48(block.timestamp), now_, uint32(_people.length));
            // Whatever wasn't sent yet stays in the pot. Only the count of people starts again.
            _payers[0] = euint16.wrap(0);
            emit Counting(id, now_, uint32(_people.length));
        }
        for (uint256 i; i < who.length; ++i) {
            Member storage m = _members[who[i]];
            if (m.place != 0 && m.next <= id) _count(id, n, m, who[i]);
        }
        if (n.left == 0) _close(id, n);
    }

    /// @notice Close a payday whose counting time is over, without the people nobody counted. They keep their interest for the next one.
    function close() external nonReentrant {
        uint32 id = current;
        Night storage n = _night[id];
        if (n.state != State.Counting) revert NotReady(id);
        if (block.timestamp <= n.openedAt + counting) revert TooEarly(n.openedAt + counting);
        _close(id, n);
    }

    /// @notice Finish one place with the total Zama opened, and Zama's proof. Anyone can do it. When the vault or the fund says no, for
    ///         example because the fund's price is too old, nothing changes and it can be tried again. Only after {patience} is the
    ///         place called off, and then everyone's interest stays in their savings.
    function settle(uint32 id, uint8 which, uint64 opened, bytes calldata proof) external nonReentrant {
        Side storage s = _side[id][which];
        if (s.state != SideState.Opening) revert NotReady(id);
        _check(s.request, opened, proof);
        s.opened = opened;
        if (opened == 0) {
            // Too few people with real interest. Everyone keeps theirs.
            s.state = SideState.Off;
        } else if (block.timestamp <= _night[id].closedAt + patience) {
            (s.rate, s.state) = (this.sell(id, which, opened), SideState.Paid);
        } else {
            try this.sell(id, which, opened) returns (uint64 rate) {
                (s.state, s.rate) = (SideState.Paid, rate);
            } catch {
                // They've had their time. Seal the shares again, as they were.
                s.state = SideState.Off;
                shares.wrap(address(this), uint256(opened) * shares.rate());
            }
        }
        emit Settled(id, which, s.people, opened, s.rate);
    }

    /// @notice Pay people their part of a payday. Anyone can press it, and it only ever goes where each person said. Whoever has nothing
    ///         coming is skipped, and so is a wallet the fund doesn't approve any more: that part waits, see {redirect}.
    function pay(uint32 id, address[] calldata who) external nonReentrant {
        for (uint256 i; i < who.length; ++i) _payOne(id, who[i]);
    }

    /// @notice Your units are ready, but the fund doesn't approve the wallet you chose any more? Name another one that it does.
    function redirect(uint32 id, address to) external {
        Due storage d = _due[id][msg.sender];
        if (!FHE.isInitialized(d.shares) || d.side < FUND) revert NothingDue(id, msg.sender);
        if (to == address(this) || !_approves(d.side, to)) revert NotAPlace(d.side, to);
        d.to = to;
        emit Redirected(id, msg.sender, to);
    }

    /// @notice Send our fee to the treasury, in sealed vault shares: 0 is from interest, 1 is from savings that passed to a family. Anyone
    ///         can press it. With fewer than {FEWEST} people behind it, what goes is zero, and the fee waits until there are more.
    function sendFees(uint8 kind) external nonReentrant {
        // In the middle of a payday the pot could hold the fee of one person, so it stays shut until the counting is over.
        if (kind == 0 && _night[current].state == State.Counting) revert NotReady(current);
        (euint64 pot, euint16 payers) = (_fees[kind], _payers[kind]);
        if (!FHE.isInitialized(pot) || !FHE.isInitialized(payers)) return;
        ebool enough = FHE.ge(payers, uint16(FEWEST));
        euint64 fee = FHE.select(enough, pot, FHE.asEuint64(0));
        (_fees[kind], _payers[kind]) = (FHE.sub(pot, fee), FHE.select(enough, FHE.asEuint16(0), payers));
        FHE.allowThis(_fees[kind]);
        FHE.allowThis(_payers[kind]);
        _pay(shares, treasury, fee);
    }

    /* ---------- a family claims ---------- */

    /// @notice Only {Family} calls this, when its rules are met: one person's part of somebody's savings, in hundredths of a percent.
    ///         `last` says that nothing more will be asked of what they left.
    function passOn(address owner, address to, uint16 part, bool last) external nonReentrant {
        if (msg.sender != address(family)) revert OnlyTheFamily();
        euint64 all = _estate[owner];
        if (!FHE.isInitialized(all)) {
            all = _here(owner).shares;
            _remove(owner);
            // One family counts once, however many of them collect.
            if (feeFamily > 0) _oneMore(1, all);
        }
        _estate[owner] = last ? euint64.wrap(0) : all;
        euint64 mine = _times(all, _bps(part));
        // Somebody who comes back for their own pays nothing.
        if (feeFamily > 0 && to != owner) {
            euint64 fee = _times(mine, _bps(feeFamily));
            _fees[1] = _plus(_fees[1], fee);
            mine = FHE.sub(mine, fee);
        }
        _pay(shares, to, mine);
        emit PassedOn(owner, to, part);
    }

    /* ---------- small parts ---------- */

    function _here(address who) private view returns (Member storage m) {
        m = _members[who];
        if (m.place == 0) revert NotHere(who);
    }

    function _set(address who, uint8 goes, address to) private {
        if (goes == STAY) to = address(0);
        else if (to == address(0) || to == address(this) || goes >= FUND + _funds.length) revert NotAPlace(goes, to);
        // Fund units only go to wallets the fund has approved. Better to hear that now than on payday.
        if (goes >= FUND && !_approves(goes, to)) revert NotAPlace(goes, to);
        Member storage m = _members[who];
        (m.goes, m.to) = (goes, to);
        emit Changed(who, goes, to);
    }

    function _approves(uint8 goes, address to) private view returns (bool) {
        return _funds[goes - FUND].units.registry().isEligible(to);
    }

    function _add(address who, euint64 amount) private {
        Member storage m = _members[who];
        euint64 value = _times(amount, priceNow());
        if (m.place == 0) {
            _people.push(who);
            m.place = uint32(_people.length);
            m.since = uint48(block.timestamp);
            // Whoever comes in while a payday is being counted is part of the next one.
            m.next = _night[current].state == State.Counting ? current + 1 : current;
            _keep(m, who, FHE.add(amount, uint64(0)), value);
            emit Joined(who);
        } else {
            _keep(m, who, FHE.add(m.shares, amount), FHE.add(m.cost, value));
        }
        family.seen(who);
    }

    function _keep(Member storage m, address who, euint64 newShares, euint64 newCost) private {
        (m.shares, m.cost) = (newShares, newCost);
        FHE.allowThis(newShares);
        FHE.allowThis(newCost);
        FHE.allow(newShares, who);
        FHE.allow(newCost, who);
    }

    function _remove(address who) private {
        Member storage m = _members[who];
        Night storage n = _night[current];
        if (n.state == State.Counting && m.next <= current) --n.left;
        address last = _people[_people.length - 1];
        _people[m.place - 1] = last;
        _members[last].place = m.place;
        _people.pop();
        delete _members[who];
    }

    /// @dev What the shares are worth above what they cost is interest. All of it is worked out while it's sealed. Our part comes off here,
    ///      in vault shares, for every place alike. So it's never paid out person by person later.
    function _count(uint32 id, Night storage n, Member storage m, address who) private {
        m.next = id + 1;
        --n.left;

        euint64 worth = FHE.max(_times(m.shares, n.price), m.cost);
        euint64 gain = _times(FHE.sub(worth, m.cost), uint64((uint256(ONE) * ONE) / n.price));
        euint64 left = m.shares;
        uint16 fee = feeOf(who);
        if (fee > 0) {
            euint64 ours = _times(gain, _bps(fee));
            _fees[0] = _plus(_fees[0], ours);
            (left, gain) = (FHE.sub(left, ours), FHE.sub(gain, ours));
        }
        address carer = family.carerOf(who);
        (uint8 goes, address to) = carer == address(0) ? (m.goes, m.to) : (WALLET, carer);
        if (goes == STAY) {
            _oneMore(0, gain);
            _keep(m, who, left, worth);
        } else {
            _keep(m, who, FHE.sub(left, gain), m.cost);
            FHE.allowThis(gain);
            FHE.allow(gain, who);
            _due[id][who] = Due(gain, to, goes);
            Side storage s = _side[id][goes];
            s.people++;
            s.total = _plus(s.total, gain);
            s.real = _plus(s.real, FHE.asEuint16(FHE.gt(gain, uint64(0))));
        }
        emit Counted(id, who, goes);
    }

    /// @dev One total is asked for each place that enough people chose. Where too few of them have real interest, the total is zero.
    function _close(uint32 id, Night storage n) private {
        (n.state, n.closedAt) = (State.Closing, uint48(block.timestamp));
        current = id + 1;
        for (uint8 which = WALLET; which < FUND + _funds.length; ++which) {
            Side storage s = _side[id][which];
            if (s.people == 0) continue;
            if (s.people < FEWEST) {
                s.state = SideState.Off;
                continue;
            }
            s.state = SideState.Opening;
            euint64 total = FHE.select(FHE.ge(s.real, uint16(FEWEST)), s.total, FHE.asEuint64(0));
            FHE.allowTransient(total, address(shares));
            s.request = shares.unwrap(address(this), address(this), total);
        }
        emit Closed(id);
    }

    /// @dev Only the moon itself calls this, so everything the vault and the fund do can be undone in one piece if any of it fails.
    function sell(uint32 id, uint8 which, uint64 opened) external returns (uint64 rate) {
        if (msg.sender != address(this)) revert OnlyTheMoon();
        uint256 got = vault.redeem(uint256(opened) * shares.rate(), address(this), address(this));
        uint256 units;
        if (which == WALLET) {
            units = got / money.rate();
            if (units > 0) money.wrap(address(this), units * money.rate());
        } else {
            Fund memory f = _funds[which - FUND];
            // Orders are first come, first served, and anyone may use up a number. So take the next free one.
            bytes32 order = keccak256(abi.encode(address(this), id, which, block.timestamp));
            while (f.router.orderUsed(order)) order = keccak256(abi.encode(order));
            uint256 bought = f.router.subscribe(got, 0, order);
            units = bought / f.units.rate();
            if (units > 0) f.units.wrap(address(this), units * f.units.rate());
        }
        // Rounded down, so everyone's parts together never come to more than what's here.
        rate = SafeCast.toUint64((units * ONE) / opened);
    }

    function _payOne(uint32 id, address who) private {
        Due memory d = _due[id][who];
        if (!FHE.isInitialized(d.shares)) return;
        Side storage s = _side[id][d.side];
        if (s.state != SideState.Paid && s.state != SideState.Off) revert NotReady(id);
        if (s.state == SideState.Paid && d.side >= FUND && !_approves(d.side, d.to)) return;
        delete _due[id][who];
        if (s.state == SideState.Paid) {
            _pay(_coin(d.side), d.to, _times(d.shares, s.rate));
            emit Paid(id, who, d.to, d.side);
        } else {
            // It stays in the savings, just as if they had chosen that. Our part is already off, so it isn't counted as interest again.
            Member storage m = _members[who];
            if (m.place != 0) _keep(m, who, FHE.add(m.shares, d.shares), FHE.add(m.cost, _times(d.shares, _night[id].price)));
            else _pay(shares, who, d.shares);
            emit Paid(id, who, who, STAY);
        }
    }

    function _coin(uint8 kind) private view returns (ERC7984ERC20Wrapper) {
        return kind == WALLET ? ERC7984ERC20Wrapper(money) : ERC7984ERC20Wrapper(_funds[kind - FUND].units);
    }

    function _plus(euint64 a, euint64 b) private returns (euint64 sum) {
        sum = FHE.isInitialized(a) ? FHE.add(a, b) : b;
        FHE.allowThis(sum);
    }

    function _plus(euint16 a, euint16 b) private returns (euint16 sum) {
        sum = FHE.isInitialized(a) ? FHE.add(a, b) : b;
        FHE.allowThis(sum);
    }

    /// @dev One if there's anything there, and zero if not. Nobody can tell which, and it's added to how many people a fee comes from.
    function _oneMore(uint8 kind, euint64 amount) private returns (euint16 real) {
        real = FHE.asEuint16(FHE.gt(amount, uint64(0)));
        _payers[kind] = _plus(_payers[kind], real);
    }

    /// @dev amount * by / 2^40, rounded down. Worked out in 128 bits, so it can't overflow on the way.
    function _times(euint64 amount, uint64 by) private returns (euint64) {
        return FHE.asEuint64(FHE.shr(FHE.mul(FHE.asEuint128(amount), uint128(by)), 40));
    }

    /// @dev Hundredths of a percent as a part of 2^40, rounded down.
    function _bps(uint16 part) private pure returns (uint64) {
        return (uint64(part) * ONE) / BPS;
    }

    function _pay(ERC7984ERC20Wrapper coin, address to, euint64 amount) private {
        FHE.allowTransient(amount, address(coin));
        coin.confidentialTransfer(to, amount);
    }

    /// @dev Checks Zama's proof and brings the plain shares here. Someone else may have finished the unsealing already, which is fine.
    function _check(bytes32 request, uint64 amount, bytes calldata proof) private {
        if (shares.unwrapRequester(request) != address(0)) {
            shares.finalizeUnwrap(request, amount, proof);
        } else {
            bytes32[] memory handles = new bytes32[](1);
            handles[0] = euint64.unwrap(shares.unwrapAmount(request));
            FHE.checkSignatures(handles, abi.encode(amount), proof);
        }
    }
}
