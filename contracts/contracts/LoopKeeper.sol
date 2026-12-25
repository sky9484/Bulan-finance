// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EnumerableSet} from "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @dev The parts of Venus this contract uses. Dollars have 18 places.
interface IVenus {
    function approvedDelegates(address owner, address helper) external view returns (bool);
    function markets(address market) external view returns (bool listed, uint256 lends);
    /// @dev How far your loans are from the point where Venus sells your savings, in dollars.
    function getAccountLiquidity(address who) external view returns (uint256 code, uint256 left, uint256 short);
    /// @dev How much more you could borrow, in dollars. You can only take out savings your loans don't need.
    function getBorrowingPower(address who) external view returns (uint256 code, uint256 left, uint256 short);
    /// @param kind 0: the share of a coin's worth you may borrow. 1: the share your loans may reach before Venus sells it.
    function getEffectiveLtvFactor(address who, address market, uint8 kind) external view returns (uint256);
    function oracle() external view returns (address);
}
interface IVenusPrices { function getUnderlyingPrice(address market) external view returns (uint256); }
/// @dev A market answers with a code, and anything but 0 means no.
interface IVenusMarket {
    function underlying() external view returns (address);
    function accrueInterest() external returns (uint256 code);
    function getAccountSnapshot(address who) external view returns (uint256 code, uint256 tokens, uint256 owed, uint256 rate);
    function redeemUnderlyingBehalf(address who, uint256 amount) external returns (uint256 code);
    function repayBorrowBehalf(address who, uint256 amount) external returns (uint256 code);
}

/// @title LoopKeeper: makes a loan on Venus smaller before Venus would sell what backs it, while its owner is away.
/// @notice There is no owner, no admin, no upgrade and no fee, and it holds nothing between transactions. It can't borrow, and it
///         can't send your coins to anyone else: it has no function for either. All it can do is sell some of the one coin you
///         named and pay back the one loan you named, once the coin's price is as close to a forced sale as you said, and only
///         until it's as far away again as you said. Anyone may call `trim`: your rule decides what happens, not the caller.
contract LoopKeeper is ReentrancyGuard {
    using SafeERC20 for IERC20;
    using EnumerableSet for EnumerableSet.AddressSet;

    /// @param coin    The Venus market of the coin you saved. Only this one is ever sold.
    /// @param until   The rule ends by itself.
    /// @param going   Until when it may finish what it started.
    /// @param loan    The Venus market you owe. Only this one is ever paid back.
    /// @param act     It may act once the coin only has to fall this much more before Venus sells it, in hundredths of a percent.
    /// @param goal    It stops once the coin would have to fall this much again.
    /// @param maxLoss The most a sale may lose against Venus's own price, in hundredths of a percent.
    struct Rule { address coin; uint40 until; uint40 going; address loan; uint16 act; uint16 goal; uint16 maxLoss; }
    enum Why { Ready, NotWatched, Ended, NoPermission, NoLoan, Safe, TooLate, NoPrice }
    /// @param most How much of the coin may be sold now, in its smallest units.
    /// @param room How far the coin can still fall before Venus sells it, in hundredths of a percent. Over 10,000 when other savings cover the loan.
    struct Look { Why why; uint256 most; uint256 room; }

    uint256 public constant LONGEST = 365 days;
    uint256 public constant MOST_LOSS = 300; // 3%
    uint256 public constant LEAST_ACT = 200;
    uint256 public constant LEAST_GAP = 100;
    uint256 public constant MOST_GOAL = 9_500;
    /// @dev Venus only lets out what your loans don't need, so getting back to the goal can take a few rounds.
    uint256 public constant TO_FINISH = 1 hours;
    /// @dev This near the goal is near enough.
    uint256 public constant CLOSE = 100; // 1%
    uint256 private constant ALL = 10_000;
    uint256 private constant ONE = 1e18;

    IVenus public immutable venus;
    /// @dev The only contract it ever sells through. What comes back is checked against Venus's own price every time.
    address public immutable swapper;

    mapping(address who => Rule) public rules;
    EnumerableSet.AddressSet private _all;

    event Watching(address indexed who, address indexed coin, address indexed loan, uint40 until, uint16 act, uint16 goal, uint16 maxLoss);
    event Stopped(address indexed who);
    event Trimmed(address indexed who, address indexed coin, uint256 sold, address indexed loan, uint256 paid, uint256 roomBefore, uint256 roomAfter, address by);

    error WrongContracts();
    error WrongMarkets();
    error BadRule();
    error NotNow(Why why);
    error NotThatMuch(uint256 most);
    error SwapFailed();
    error CostsTooMuch(uint256 least, uint256 got);
    error NoBetter();
    error VenusSaidNo(uint256 code);

    constructor(IVenus venus_, address swapper_) {
        if (swapper_.code.length == 0 || venus_.oracle() == address(0)) revert WrongContracts();
        venus = venus_;
        swapper = swapper_;
    }

    // ---------- your rule ----------

    /// @notice Let this contract make your loan smaller, within limits you set. Call it again to change them. Venus has to know too: `updateDelegate`.
    function watch(address coin, address loan, uint40 until, uint16 act, uint16 goal, uint16 maxLoss) external nonReentrant {
        (bool known,) = venus.markets(coin);
        (bool known2,) = venus.markets(loan);
        if (!known || !known2 || coin == loan) revert WrongMarkets();
        if (until <= block.timestamp || until > block.timestamp + LONGEST || act < LEAST_ACT || goal < act + LEAST_GAP || goal > MOST_GOAL || maxLoss == 0 || maxLoss > MOST_LOSS) revert BadRule();
        rules[msg.sender] = Rule(coin, until, 0, loan, act, goal, maxLoss);
        _all.add(msg.sender);
        emit Watching(msg.sender, coin, loan, until, act, goal, maxLoss);
    }

    /// @notice End your rule at once.
    function stop() external nonReentrant {
        if (rules[msg.sender].coin == address(0)) revert NotNow(Why.NotWatched);
        _forget(msg.sender);
    }

    /// @notice Anyone may clear away a rule that has ended.
    function clear(address who) external nonReentrant {
        Rule memory r = rules[who];
        if (r.coin == address(0)) revert NotNow(Why.NotWatched);
        if (r.until >= block.timestamp) revert NotNow(Why.Safe);
        _forget(who);
    }

    function _forget(address who) private {
        delete rules[who];
        _all.remove(who);
        emit Stopped(who);
    }

    // ---------- making the loan smaller ----------

    /// @notice Sell some of the coin and pay back the loan with it. Works for anyone, but only when `look` says so, and never for more than it says.
    /// @param sell How much of the coin, in its smallest units.
    /// @param swap What to tell the swap contract, which has the coin by then. It must send what it buys here.
    function trim(address who, uint256 sell, bytes calldata swap) external nonReentrant returns (uint256 paid) {
        Rule memory r = rules[who];
        if (r.coin == address(0)) revert NotNow(Why.NotWatched);
        // Interest up to this second, so every figure below is today's.
        _yes(IVenusMarket(r.coin).accrueInterest());
        _yes(IVenusMarket(r.loan).accrueInterest());
        Look memory k = _look(who, r);
        if (k.why != Why.Ready) revert NotNow(k.why);
        if (sell == 0 || sell > k.most) revert NotThatMuch(k.most);

        uint256 got = _sell(who, r, sell, swap);
        IERC20 money = IERC20(IVenusMarket(r.loan).underlying());
        (, uint256 owed) = _account(r.loan, who);
        paid = Math.min(got, owed);
        money.forceApprove(r.loan, paid);
        _yes(IVenusMarket(r.loan).repayBorrowBehalf(who, paid));
        money.forceApprove(r.loan, 0);
        // Anything past what you owe goes home to you.
        if (got > paid) money.safeTransfer(who, got - paid);

        uint256 room = paid == owed ? ALL : _look(who, r).room;
        if (room <= k.room) revert NoBetter();
        // The hour starts when the coin was close, and nothing after that makes it longer.
        if (room + CLOSE >= r.goal) rules[who].going = 0;
        else if (k.room <= r.act) rules[who].going = uint40(block.timestamp + TO_FINISH);
        emit Trimmed(who, r.coin, sell, r.loan, paid, k.room, room, msg.sender);
    }

    /// @dev Out of your savings and through the swap. What comes back must be worth it, at Venus's own prices.
    function _sell(address who, Rule memory r, uint256 sell, bytes calldata swap) private returns (uint256 got) {
        IERC20 coin = IERC20(IVenusMarket(r.coin).underlying());
        IERC20 money = IERC20(IVenusMarket(r.loan).underlying());
        uint256 coins = coin.balanceOf(address(this));
        uint256 had = money.balanceOf(address(this));
        _yes(IVenusMarket(r.coin).redeemUnderlyingBehalf(who, sell));
        coin.safeTransfer(swapper, coin.balanceOf(address(this)) - coins);
        (bool ok,) = swapper.call(swap);
        if (!ok) revert SwapFailed();
        got = money.balanceOf(address(this)) - had;
        uint256 least = _least(sell, r);
        if (got == 0 || got < least) revert CostsTooMuch(least, got);
        // If the swap gave some of the coin back, that's yours too.
        coins = coin.balanceOf(address(this)) - coins;
        if (coins > 0) coin.safeTransfer(who, coins);
    }

    /// @dev What this much of the coin must bring in: the same worth at Venus's own prices, less the most you allow.
    function _least(uint256 sell, Rule memory r) private view returns (uint256) {
        IVenusPrices prices = IVenusPrices(venus.oracle());
        uint256 worth = Math.mulDiv(sell, prices.getUnderlyingPrice(r.coin), prices.getUnderlyingPrice(r.loan));
        return Math.mulDiv(worth, ALL - r.maxLoss, ALL, Math.Rounding.Ceil);
    }

    function _yes(uint256 code) private pure { if (code != 0) revert VenusSaidNo(code); }

    // ---------- reading ----------

    /// @notice Whether a loan may be made smaller right now, by selling how much, and how far the coin is from a forced sale.
    function look(address who) public view returns (Look memory) { return _look(who, rules[who]); }

    function ready(address who) external view returns (Why) { return look(who).why; }

    /// @dev One account at one moment. `backs` is what the coin lets the loans reach before Venus sells, `left` how far they are from that. Both in dollars, like `owes`.
    struct Sums { uint256 saved; uint256 owes; uint256 price; uint256 sale; uint256 backs; uint256 left; }

    function _look(address who, Rule memory r) private view returns (Look memory k) {
        if (r.coin == address(0)) return Look(Why.NotWatched, 0, 0);
        if (block.timestamp > r.until) return Look(Why.Ended, 0, 0);
        if (!venus.approvedDelegates(who, address(this))) return Look(Why.NoPermission, 0, 0);
        Sums memory s;
        (s.saved,) = _account(r.coin, who);
        (, s.owes) = _account(r.loan, who);
        if (s.saved == 0 || s.owes == 0) return Look(Why.NoLoan, 0, 0);
        if (!_priced(who, r, s)) return Look(Why.NoPrice, 0, 0);

        // The coin can fall by the share of what it backs that isn't needed.
        k.room = s.backs == 0 ? 0 : Math.mulDiv(s.left, ALL, s.backs);
        bool finishing = block.timestamp <= r.going && k.room + CLOSE < r.goal;
        if (k.room > r.act && !finishing) { k.why = Why.Safe; return k; }

        // Selling $1 takes `sale` off what backs the loan and $1 off the loan. This much brings the coin back to the goal.
        uint256 want = Math.mulDiv(Math.mulDiv(s.backs, r.goal, ALL) - s.left, ONE, ONE - Math.mulDiv(s.sale, ALL - r.goal, ALL));
        want = Math.min(want, Math.min(s.owes, _free(who, r.coin)));
        k.most = Math.min(Math.mulDiv(want, ONE, s.price), s.saved - s.saved / 1e9 - 1);
        k.why = k.most == 0 ? Why.TooLate : Why.Ready;
    }

    /// @dev Turns the coins into dollars, at Venus's own prices. False when Venus can't say.
    function _priced(address who, Rule memory r, Sums memory s) private view returns (bool) {
        IVenusPrices prices = IVenusPrices(venus.oracle());
        uint256 code;
        s.price = prices.getUnderlyingPrice(r.coin);
        s.owes = Math.mulDiv(s.owes, prices.getUnderlyingPrice(r.loan), ONE);
        (code, s.left,) = venus.getAccountLiquidity(who);
        s.sale = venus.getEffectiveLtvFactor(who, r.coin, 1);
        s.backs = Math.mulDiv(Math.mulDiv(s.saved, s.price, ONE), s.sale, ONE);
        return code == 0 && s.price > 0 && s.owes > 0;
    }

    /// @dev How much of the coin Venus lets out right now, in dollars, less a crumb for rounding.
    function _free(address who, address coin) private view returns (uint256) {
        (uint256 code, uint256 left,) = venus.getBorrowingPower(who);
        uint256 lends = venus.getEffectiveLtvFactor(who, coin, 0);
        if (code != 0) return 0;
        return lends == 0 ? type(uint256).max : Math.mulDiv(left, ONE - 1e15, lends);
    }

    /// @dev What someone saved in a market and what they owe it, both in the coin's own smallest units.
    function _account(address market, address who) private view returns (uint256 saved, uint256 owed) {
        (uint256 code, uint256 tokens, uint256 owed_, uint256 rate) = IVenusMarket(market).getAccountSnapshot(who);
        _yes(code);
        return (Math.mulDiv(tokens, rate, ONE), owed_);
    }

    /// @notice Everyone under watch, a page at a time, for whoever runs the helper. One account nobody can read doesn't stop the rest.
    function page(uint256 from, uint256 most) external view returns (address[] memory who, Look[] memory looks) {
        uint256 all = _all.length();
        uint256 n = from >= all ? 0 : Math.min(most, all - from);
        who = new address[](n);
        looks = new Look[](n);
        for (uint256 i; i < n; ++i) {
            who[i] = _all.at(from + i);
            try this.look(who[i]) returns (Look memory k) { looks[i] = k; } catch { looks[i].why = Why.NoPrice; }
        }
    }

    function count() external view returns (uint256) { return _all.length(); }
}
