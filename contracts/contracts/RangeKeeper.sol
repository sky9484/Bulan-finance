// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {EnumerableSet} from "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {TickPrice} from "./TickPrice.sol";

/// @dev The parts of PancakeSwap v3 this contract uses.
interface IPositions {
    struct MintParams {
        address token0; address token1; uint24 fee; int24 tickLower; int24 tickUpper;
        uint256 amount0Desired; uint256 amount1Desired; uint256 amount0Min; uint256 amount1Min;
        address recipient; uint256 deadline;
    }
    struct DecreaseParams { uint256 tokenId; uint128 liquidity; uint256 amount0Min; uint256 amount1Min; uint256 deadline; }
    struct CollectParams { uint256 tokenId; address recipient; uint128 amount0Max; uint128 amount1Max; }

    function factory() external view returns (address);
    function WETH9() external view returns (address);
    function ownerOf(uint256 id) external view returns (address);
    function getApproved(uint256 id) external view returns (address);
    function isApprovedForAll(address owner, address operator) external view returns (bool);
    function positions(uint256 id) external view returns (uint96, address, address token0, address token1, uint24 fee, int24 lower, int24 upper, uint128 liquidity, uint256, uint256, uint128, uint128);
    function mint(MintParams calldata p) external payable returns (uint256 id, uint128 liquidity, uint256 amount0, uint256 amount1);
    function decreaseLiquidity(DecreaseParams calldata p) external payable returns (uint256, uint256);
    function collect(CollectParams calldata p) external payable returns (uint256 amount0, uint256 amount1);
    function burn(uint256 id) external payable;
}
interface IWrapped { function deposit() external payable; function withdraw(uint256 amount) external; }
interface IPoolMaker { function getPool(address a, address b, uint24 fee) external view returns (address); }
interface IPricePool {
    function slot0() external view returns (uint160 sqrtPrice, int24 tick, uint16, uint16, uint16, uint32, bool);
    function observe(uint32[] calldata ago) external view returns (int56[] memory ticks, uint160[] memory);
    function tickSpacing() external view returns (int24);
}
interface ISwapper {
    struct ExactInputSingleParams { address tokenIn; address tokenOut; uint24 fee; address recipient; uint256 deadline; uint256 amountIn; uint256 amountOutMinimum; uint160 sqrtPriceLimitX96; }
    function factory() external view returns (address);
    function exactInputSingle(ExactInputSingleParams calldata p) external payable returns (uint256 amountOut);
}

/// @title RangeKeeper: keeps a PancakeSwap price range around today's price while its owner is away.
/// @notice There is no owner, no admin, no upgrade and no fee, and it holds nothing between transactions.
///         You choose which positions it may move, until when, how often, and the most a move may cost you.
///         Anyone may call `move`, because your rule decides what happens, not the caller. The new position
///         and any change always go to you: there is no way to name anyone else.
contract RangeKeeper is ReentrancyGuard {
    using SafeERC20 for IERC20;
    using EnumerableSet for EnumerableSet.UintSet;

    /// @param until  The rule ends by itself.
    /// @param last   When it last moved.
    /// @param maxLoss The most value one move may cost, in hundredths of a percent.
    /// @param rest   The least time between two moves, in seconds.
    /// @param spent  What all moves under this rule have cost so far, in hundredths of a percent. Together they may cost {MOVES_WORTH} times maxLoss.
    struct Rule { address owner; uint40 until; uint40 last; uint16 maxLoss; uint32 rest; uint16 spent; }
    enum Why { Ready, NotWatched, Ended, NotYoursNow, NoPermission, Empty, TooSoon, InRange, PriceJumping, NoHistory }
    struct Place { address token0; address token1; uint24 fee; int24 lower; int24 upper; uint128 liquidity; }

    uint256 public constant LONGEST = 30 days;
    uint256 public constant SHORTEST_REST = 1 hours;
    uint256 public constant MOST_LOSS = 300; // 3%
    /// @dev A price only counts if it's close to its own average over the last five minutes, so nobody can push it for one block.
    uint32 public constant LOOK_BACK = 300;
    int24 public constant MOST_JUMP = 200; // about 2%, and less for a narrow range: a quarter of its width
    /// @dev However often it moves, a rule ends once it has cost this many times the most for one move.
    uint16 public constant MOVES_WORTH = 3;

    IPositions public immutable positions;
    IPoolMaker public immutable pools;
    ISwapper public immutable swapper;
    IWrapped public immutable wrapped;

    mapping(uint256 id => Rule) public rules;
    EnumerableSet.UintSet private _ids;

    event Watching(uint256 indexed id, address indexed owner, uint40 until, uint32 rest, uint16 maxLoss);
    event Stopped(uint256 indexed id, address indexed owner);
    event Moved(uint256 indexed oldId, uint256 indexed newId, address indexed owner, int24 lower, int24 upper, address by);

    error NotYours();
    error BadRule();
    error NotNow(Why why);
    error CostsTooMuch(uint256 before, uint256 afterwards);
    error WrongContracts();

    constructor(IPositions positions_, ISwapper swapper_) {
        positions = positions_;
        swapper = swapper_;
        pools = IPoolMaker(positions_.factory());
        wrapped = IWrapped(positions_.WETH9());
        if (address(pools) == address(0) || swapper_.factory() != address(pools)) revert WrongContracts();
    }

    /// @dev Only for unwrapping change. Nobody can leave BNB here.
    receive() external payable { if (msg.sender != address(wrapped)) revert NotYours(); }

    // ---------- your rules ----------

    /// @notice Let this contract move one of your positions, within limits you set. Call it again to change them.
    function watch(uint256 id, uint40 until, uint32 rest, uint16 maxLoss) external nonReentrant {
        if (positions.ownerOf(id) != msg.sender) revert NotYours();
        if (until <= block.timestamp || until > block.timestamp + LONGEST || rest < SHORTEST_REST || maxLoss == 0 || maxLoss > MOST_LOSS) revert BadRule();
        rules[id] = Rule({owner: msg.sender, until: until, last: rules[id].owner == msg.sender ? rules[id].last : 0, maxLoss: maxLoss, rest: rest, spent: 0});
        _ids.add(id);
        emit Watching(id, msg.sender, until, rest, maxLoss);
    }

    /// @notice End your rule at once.
    function stop(uint256 id) external nonReentrant {
        if (rules[id].owner != msg.sender) revert NotYours();
        _forget(id);
    }

    /// @notice Anyone may clear away a rule that can never run again.
    function clear(uint256 id) external nonReentrant {
        Rule memory r = rules[id];
        if (r.owner == address(0) || (r.until >= block.timestamp && _ownerOf(id) == r.owner)) revert NotNow(ready(id));
        _forget(id);
    }

    function _forget(uint256 id) private {
        emit Stopped(id, rules[id].owner);
        delete rules[id];
        _ids.remove(id);
    }

    // ---------- moving ----------

    /// @notice Move a position that has left its range. Works for anyone, but only when `ready` says so.
    function move(uint256 id) external nonReentrant returns (uint256 newId) {
        Why why = ready(id);
        if (why != Why.Ready) revert NotNow(why);
        Rule memory r = rules[id];
        delete rules[id];
        _ids.remove(id);
        uint16 cost;
        (newId, cost) = _move(id, r.owner, _left(r), 0, 0);
        r.spent += cost;
        r.last = uint40(block.timestamp);
        rules[newId] = r;
        _ids.add(newId);
    }

    /// @notice Move your own position around today's price now, in range or not. Your rule, if you have one, moves along with it.
    function moveMine(uint256 id, uint16 maxLoss) external nonReentrant returns (uint256) { return _mine(id, maxLoss, 0, 0); }

    /// @notice Move your own position to prices you pick. It swaps only what the new range needs, and sends back the change.
    function moveTo(uint256 id, int24 lower, int24 upper, uint16 maxLoss) external nonReentrant returns (uint256) {
        if (lower >= upper) revert BadRule();
        return _mine(id, maxLoss, lower, upper);
    }

    function _mine(uint256 id, uint16 maxLoss, int24 lower, int24 upper) private returns (uint256 newId) {
        if (positions.ownerOf(id) != msg.sender) revert NotYours();
        if (maxLoss == 0 || maxLoss > MOST_LOSS) revert BadRule();
        Rule memory r = rules[id];
        if (r.owner != address(0)) _forget(id);
        (newId,) = _move(id, msg.sender, maxLoss, lower, upper);
        if (r.owner == msg.sender && r.until > block.timestamp) {
            r.last = uint40(block.timestamp);
            rules[newId] = r;
            _ids.add(newId);
            emit Watching(newId, r.owner, r.until, r.rest, r.maxLoss);
        }
    }

    /// @dev What one move keeps track of. `a0` and `a1` are the coins in hand.
    struct Work { uint256 a0; uint256 a1; uint256 before; uint160 fair; int24 lower; int24 upper; uint128 filled; }

    /// @dev With `lower` and `upper` the same, it keeps the width and goes around the average price, never today's. Whoever calls could
    ///      push today's price for a moment, and a range set around that would be out again as soon as they let go.
    function _move(uint256 id, address owner, uint16 maxLoss, int24 lower, int24 upper) private returns (uint256 newId, uint16 cost) {
        Place memory p = _place(id);
        if (p.liquidity == 0) revert NotNow(Why.Empty);
        IPricePool pool = IPricePool(pools.getPool(p.token0, p.token1, p.fee));
        Work memory w;
        int24 average;
        (w.fair, average) = _fair(pool, p.upper - p.lower);

        // Everything out, fees included, and the old position is gone.
        positions.decreaseLiquidity(IPositions.DecreaseParams(id, p.liquidity, 0, 0, block.timestamp));
        (w.a0, w.a1) = positions.collect(IPositions.CollectParams(id, address(this), type(uint128).max, type(uint128).max));
        positions.burn(id);
        w.before = TickPrice.worth(w.a0, w.a1, w.fair);

        if (lower == upper) {
            (w.lower, w.upper) = around(average, p.upper - p.lower, pool.tickSpacing());
        } else {
            (w.lower, w.upper) = (lower, upper);
        }
        _fit(p, w, pool);
        newId = _open(p, w, owner);

        // What counts is what the new position is worth at the average price, plus the change you get back.
        (uint256 h0, uint256 h1) = TickPrice.held(w.filled, w.fair, TickPrice.sqrtAt(w.lower), TickPrice.sqrtAt(w.upper));
        uint256 afterwards = TickPrice.worth(h0 + w.a0, h1 + w.a1, w.fair);
        if (afterwards < Math.mulDiv(w.before, 10_000 - maxLoss, 10_000)) revert CostsTooMuch(w.before, afterwards);
        if (afterwards < w.before) cost = uint16(Math.mulDiv(w.before - afterwards, 10_000, w.before, Math.Rounding.Ceil));
        emit Moved(id, newId, owner, w.lower, w.upper, msg.sender);
    }

    /// @dev The average price of the last five minutes, and only if today's price is close to it.
    function _fair(IPricePool pool, int24 width) private view returns (uint160, int24 average) {
        int24 spot;
        bool known;
        (spot, average, known) = _prices(pool);
        if (!known) revert NotNow(Why.NoHistory);
        if (_apart(spot, average) > _calm(width)) revert NotNow(Why.PriceJumping);
        return (TickPrice.sqrtAt(average), average);
    }

    /// @dev How far today's price may be from its average. In a narrow range a small push is already a big one.
    function _calm(int24 width) private pure returns (int24) { return width / 4 < MOST_JUMP ? width / 4 : MOST_JUMP; }

    /// @dev What the next move may cost: the limit for one, and never more than what's left for all of them.
    function _left(Rule memory r) private pure returns (uint16) {
        uint16 all = r.maxLoss * MOVES_WORTH;
        uint16 left = r.spent < all ? all - r.spent : 0;
        return left < r.maxLoss ? left : r.maxLoss;
    }

    /// @dev Opens the new position for its owner and sends back what didn't fit. Leaves the change in `w`.
    function _open(Place memory p, Work memory w, address owner) private returns (uint256 newId) {
        IERC20(p.token0).forceApprove(address(positions), w.a0);
        IERC20(p.token1).forceApprove(address(positions), w.a1);
        uint256 used0;
        uint256 used1;
        (newId, w.filled, used0, used1) = positions.mint(IPositions.MintParams(p.token0, p.token1, p.fee, w.lower, w.upper, w.a0, w.a1, 0, 0, owner, block.timestamp));
        IERC20(p.token0).forceApprove(address(positions), 0);
        IERC20(p.token1).forceApprove(address(positions), 0);
        (w.a0, w.a1) = (w.a0 - used0, w.a1 - used1);
        _sendBack(p.token0, owner, w.a0);
        _sendBack(p.token1, owner, w.a1);
    }

    /// @dev Change goes home. Wrapped BNB goes as plain BNB, unless its owner is a contract that won't take it.
    function _sendBack(address coin, address owner, uint256 amount) private {
        if (amount == 0) return;
        if (coin == address(wrapped)) {
            wrapped.withdraw(amount);
            (bool taken,) = owner.call{value: amount, gas: 50_000}("");
            if (taken) return;
            wrapped.deposit{value: amount}();
        }
        IERC20(coin).safeTransfer(owner, amount);
    }

    /// @dev Swaps what a picked range needs. A swap nudges the price, and near the end of a range that changes what it needs, so it
    ///      looks again and puts right what's left. Each look has far less to do than the one before.
    function _fit(Place memory p, Work memory w, IPricePool pool) private {
        for (uint256 i; i < 4; ++i) {
            (uint160 spot,,,,,,) = pool.slot0();
            (uint256 h0, uint256 h1) = TickPrice.held(1 << 100, spot, TickPrice.sqrtAt(w.lower), TickPrice.sqrtAt(w.upper));
            if (!_even(p, w, spot, TickPrice.worth(h0, 0, spot), h1)) return;
        }
    }

    /// @dev Swaps until the two coins are worth `part0` to `part1` at this price. False when they already are, to a thousandth.
    function _even(Place memory p, Work memory w, uint160 at, uint256 part0, uint256 part1) private returns (bool) {
        uint256 worth0 = TickPrice.worth(w.a0, 0, at);
        uint256 all = worth0 + w.a1;
        uint256 need = Math.mulDiv(all, part0, part0 + part1);
        uint256 gap = worth0 > need ? worth0 - need : need - worth0;
        if (gap <= all / 1000) return false;
        if (worth0 > need) {
            uint256 sell = Math.mulDiv(w.a0, gap, worth0);
            (w.a0, w.a1) = (w.a0 - sell, w.a1 + _swap(p.token0, p.token1, p.fee, sell));
        } else {
            (w.a1, w.a0) = (w.a1 - gap, w.a0 + _swap(p.token1, p.token0, p.fee, gap));
        }
        return true;
    }

    /// @dev No least amount here: the check on what the whole move costs covers it, and it's stricter.
    function _swap(address from, address to, uint24 fee, uint256 amount) private returns (uint256) {
        IERC20(from).forceApprove(address(swapper), amount);
        return swapper.exactInputSingle(ISwapper.ExactInputSingleParams(from, to, fee, address(this), block.timestamp, amount, 0, 0));
    }

    // ---------- reading ----------

    /// @notice Whether a position may be moved right now, and if not, why.
    function ready(uint256 id) public view returns (Why) {
        Rule memory r = rules[id];
        if (r.owner == address(0)) return Why.NotWatched;
        if (block.timestamp > r.until || _left(r) == 0) return Why.Ended;
        if (_ownerOf(id) != r.owner) return Why.NotYoursNow;
        if (!positions.isApprovedForAll(r.owner, address(this)) && positions.getApproved(id) != address(this)) return Why.NoPermission;
        Place memory p = _place(id);
        if (p.liquidity == 0) return Why.Empty;
        if (block.timestamp < uint256(r.last) + r.rest) return Why.TooSoon;
        (int24 spot, int24 average, bool known) = _prices(IPricePool(pools.getPool(p.token0, p.token1, p.fee)));
        if (spot >= p.lower && spot < p.upper) return Why.InRange;
        if (!known) return Why.NoHistory;
        if (_apart(spot, average) > _calm(p.upper - p.lower)) return Why.PriceJumping;
        // Its average must be out on the same side, or a quick push over the edge would be enough.
        if (spot < p.lower ? average >= p.lower : average < p.upper) return Why.InRange;
        return Why.Ready;
    }

    /// @notice Every watched position, a page at a time, for whoever runs the helper.
    function page(uint256 from, uint256 most) external view returns (uint256[] memory ids, Why[] memory whys) {
        uint256 all = _ids.length();
        uint256 n = from >= all ? 0 : Math.min(most, all - from);
        ids = new uint256[](n);
        whys = new Why[](n);
        for (uint256 i; i < n; ++i) {
            ids[i] = _ids.at(from + i);
            whys[i] = ready(ids[i]);
        }
    }

    function count() external view returns (uint256) { return _ids.length(); }

    /// @notice The range a move would choose: the same width, centred on `tick`.
    function around(int24 tick, int24 width, int24 spacing) public pure returns (int24 lower, int24 upper) {
        int24 most = (TickPrice.MAX_TICK / spacing) * spacing;
        int24 low = tick - width / 2 + spacing / 2;
        lower = (low / spacing - (low < 0 && low % spacing != 0 ? int24(1) : int24(0))) * spacing;
        if (lower < -most) lower = -most;
        if (lower > most - width) lower = most - width;
        upper = lower + width;
    }

    function _place(uint256 id) private view returns (Place memory p) {
        (,, p.token0, p.token1, p.fee, p.lower, p.upper, p.liquidity,,,,) = positions.positions(id);
    }

    function _ownerOf(uint256 id) private view returns (address) {
        try positions.ownerOf(id) returns (address a) { return a; } catch { return address(0); }
    }

    /// @dev A pool that has just traded and keeps no history can't say what its average was. That counts as "not now", never as "fine".
    function _prices(IPricePool pool) private view returns (int24 spot, int24 average, bool known) {
        (, spot,,,,,) = pool.slot0();
        uint32[] memory ago = new uint32[](2);
        ago[0] = LOOK_BACK;
        try pool.observe(ago) returns (int56[] memory t, uint160[] memory) {
            int56 moved = t[1] - t[0];
            average = int24(moved / int56(uint56(LOOK_BACK)));
            if (moved < 0 && moved % int56(uint56(LOOK_BACK)) != 0) average--;
            known = true;
        } catch { /* no history */ }
    }

    function _apart(int24 a, int24 b) private pure returns (int24) { return a > b ? a - b : b - a; }
}
