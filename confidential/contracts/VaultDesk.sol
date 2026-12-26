// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint16, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {IERC7984Receiver} from "@openzeppelin/confidential-contracts/interfaces/IERC7984Receiver.sol";
import {SealedShares} from "./SealedShares.sol";
import {SealedUSDT} from "./SealedUSDT.sol";

/// @title VaultDesk: put money in a vault, or take it out, without showing how much.
/// @notice Send sealed USDT to go in, or sealed shares to come out. Both kinds of order share one batch. When it closes, the desk adds
///         everything up while it is still sealed and lets the two sides pay each other: money from people coming in goes to people
///         going out, and their shares go the other way. Only the difference is opened, and only the difference touches the vault.
///         Then everyone collects their own part, sealed again. The vault is an ordinary ERC-4626 vault and knows nothing about this.
///
///         What the public learns from a batch: who took part, in which direction, one difference, and the price. Not anyone's amount,
///         and not how much changed hands.
///
///         The same rules as our fund desks keep a small batch from giving someone away:
///         1. It stays open for `window` seconds after its first order.
///         2. It needs `minOrders` different wallets.
///         3. Empty or tiny orders don't count, and nobody can tell which ones they were, because the count is encrypted too. If too few
///            are real, zero opens and everyone can take their own back.
///
///         There is no owner, no fee, no switch and no upgrade. What this can't stop: someone who controls every other order in a batch
///         can subtract their own and learn the last one.
contract VaultDesk is ZamaBscConfig, ReentrancyGuardTransient, IERC7984Receiver {
    using SafeERC20 for IERC20;

    /// @notice No desk can be created with a smaller crowd than this.
    uint16 public constant FEWEST_ORDERS = 3;
    /// @notice Prices are sealed USDT for one sealed share, with twelve decimals.
    uint64 public constant ONE = 1e12;
    /// @notice If the vault's price moves by more than one part in this many between closing and finishing, nobody is made to trade at it.
    uint64 public constant DRIFT = 100;

    SealedUSDT public immutable money;
    SealedShares public immutable shares;
    IERC4626 public immutable vault;
    /// @notice How long a batch stays open after its first order, in seconds.
    uint48 public immutable window;
    /// @notice If the vault keeps refusing for this long, a batch is called off and everyone can take their own back.
    uint48 public immutable patience;
    /// @notice Real orders a batch needs before anything can open.
    uint16 public immutable minOrders;
    /// @notice The smallest order that counts as real: sealed USDT or sealed shares, six decimals.
    uint64 public immutable minOrder;

    enum State {
        Open,
        Closing,
        Done,
        Off
    }

    /// @dev Everything about a batch that everyone can see.
    struct Info {
        uint48 firstOrderAt;
        uint48 closedAt;
        uint32 wallets;
        uint32 goingIn;
        uint32 goingOut;
        State state;
        /// @dev The vault's own price when the batch closed. The two sides pay each other at this price.
        uint64 price;
        /// @dev What a share cost people coming in, and what it paid people going out. A minute of interest can sit between them.
        uint64 inPrice;
        uint64 outPrice;
        /// @dev The only amounts that ever open, and at most one of them isn't zero: USDT that went into the vault, or shares that left it.
        uint64 movedIn;
        uint64 movedOut;
    }

    struct Sealed {
        euint64 money;
        euint64 shares;
        euint16 real;
        bytes32 openMoney;
        bytes32 openShares;
    }

    struct Order {
        euint64 money;
        euint64 shares;
        ebool real;
        bool here;
    }

    /// @notice The batch that takes orders now. The first one is 1.
    uint256 public current = 1;
    mapping(uint256 id => Info) private _info;
    mapping(uint256 id => Sealed) private _sealed;
    mapping(uint256 id => mapping(address who => Order)) private _orders;

    event Joined(uint256 indexed id, address indexed who, bool goingIn);
    event Left(uint256 indexed id, address indexed who);
    event Closed(uint256 indexed id, uint32 wallets, uint64 price);
    event Moved(uint256 indexed id, uint64 movedIn, uint64 movedOut, uint64 inPrice, uint64 outPrice);
    event CalledOff(uint256 indexed id);
    event Claimed(uint256 indexed id, address indexed who);

    error BadSettings();
    error NotOurCoin(address coin);
    error TooFewOrders(uint256 id, uint32 wallets, uint16 needed);
    error StillOpen(uint256 id, uint48 closesAt);
    error LastBatchNotDone(uint256 id);
    error NotReady(uint256 id, State state);
    error NothingHere(uint256 id, address who);
    error NothingToOpen(uint256 id);
    error PriceMoved(uint256 id, uint64 closingPrice, uint64 priceNow);
    error TooBig();
    error OnlyTheDesk();

    constructor(SealedUSDT money_, SealedShares shares_, uint48 window_, uint48 patience_, uint16 minOrders_, uint64 minOrder_) {
        if (window_ == 0 || patience_ == 0 || minOrders_ < FEWEST_ORDERS || minOrder_ == 0) revert BadSettings();
        IERC4626 vault_ = shares_.vault();
        if (vault_.asset() != money_.underlying()) revert BadSettings();
        (money, shares, vault, window, patience, minOrders, minOrder) = (money_, shares_, vault_, window_, patience_, minOrders_, minOrder_);
        IERC20(money_.underlying()).forceApprove(address(money_), type(uint256).max);
        IERC20(address(vault_)).forceApprove(address(shares_), type(uint256).max);
    }

    /* ---------- what everyone can read ---------- */

    function batch(uint256 id) external view returns (Info memory info, uint48 closesAt) {
        info = _info[id];
        closesAt = info.firstOrderAt == 0 ? 0 : info.firstOrderAt + window;
    }

    /// @notice Someone's order: whether it's still here, and its two sealed amounts. Only they can open those.
    function orderOf(uint256 id, address who) external view returns (bool here, euint64 money_, euint64 shares_) {
        Order storage o = _orders[id][who];
        return (o.here, o.money, o.shares);
    }

    /// @notice What Zama has to open before a closed batch can finish. Zero means there is nothing on that side.
    function toOpen(uint256 id) external view returns (bytes32 money_, bytes32 shares_) {
        return (_sealed[id].openMoney, _sealed[id].openShares);
    }

    /// @notice What the vault pays for one sealed share now, rounded down.
    function priceNow() public view returns (uint64) {
        return SafeCast.toUint64(vault.convertToAssets(uint256(ONE) * shares.rate()) / money.rate());
    }

    /* ---------- an order comes in ---------- */

    /// @dev Called by the two sealed coins when someone sends some here. USDT means going in, shares mean coming out.
    function onConfidentialTransferReceived(address, address from, euint64 amount, bytes calldata) external nonReentrant returns (ebool ok) {
        bool isMoney = msg.sender == address(money);
        if (!isMoney && msg.sender != address(shares)) revert NotOurCoin(msg.sender);
        uint256 id = current;
        Info storage info = _info[id];
        Sealed storage all = _sealed[id];
        Order storage mine = _orders[id][from];

        if (info.firstOrderAt == 0) info.firstOrderAt = uint48(block.timestamp);
        if (!mine.here) {
            mine.here = true;
            info.wallets++;
        }
        euint64 total;
        if (isMoney) {
            if (!FHE.isInitialized(mine.money)) info.goingIn++;
            total = mine.money = _plus(mine.money, amount);
            all.money = _plus(all.money, amount);
        } else {
            if (!FHE.isInitialized(mine.shares)) info.goingOut++;
            total = mine.shares = _plus(mine.shares, amount);
            all.shares = _plus(all.shares, amount);
        }
        FHE.allow(total, from);

        // Count a wallet once, when one of its sealed amounts first reaches the smallest real order.
        ebool real = FHE.ge(total, minOrder);
        ebool newlyReal = real;
        if (FHE.isInitialized(mine.real)) {
            newlyReal = FHE.and(real, FHE.not(mine.real));
            real = FHE.or(real, mine.real);
        }
        FHE.allowThis(real);
        mine.real = real;
        all.real = FHE.isInitialized(all.real) ? FHE.add(all.real, FHE.asEuint16(newlyReal)) : FHE.asEuint16(newlyReal);
        FHE.allowThis(all.real);

        emit Joined(id, from, isMoney);
        ok = FHE.asEbool(true);
        FHE.allowTransient(ok, msg.sender);
    }

    /// @notice Changed your mind? Take your whole order back while the batch is still open.
    function takeBack() external nonReentrant {
        uint256 id = current;
        Order memory o = _take(id, msg.sender);
        Info storage info = _info[id];
        Sealed storage all = _sealed[id];
        if (FHE.isInitialized(o.money)) info.goingIn--;
        if (FHE.isInitialized(o.shares)) info.goingOut--;
        if (--info.wallets == 0) {
            // An empty batch starts over, and so does its clock.
            delete _info[id];
            delete _sealed[id];
        } else {
            if (FHE.isInitialized(o.money)) all.money = _minus(all.money, o.money);
            if (FHE.isInitialized(o.shares)) all.shares = _minus(all.shares, o.shares);
            all.real = FHE.sub(all.real, FHE.asEuint16(o.real));
            FHE.allowThis(all.real);
        }
        _pay(money, msg.sender, o.money);
        _pay(shares, msg.sender, o.shares);
        emit Left(id, msg.sender);
    }

    /* ---------- the batch closes ---------- */

    /// @notice Close the batch after its cut-off. Anyone can do it, so nobody has to wait for us.
    function close() external nonReentrant {
        uint256 id = current;
        Info storage info = _info[id];
        if (info.wallets < minOrders) revert TooFewOrders(id, info.wallets, minOrders);
        if (block.timestamp < info.firstOrderAt + window) revert StillOpen(id, info.firstOrderAt + window);
        // One at a time, so money that arrives for one batch can't be counted in another.
        if (_info[id - 1].state == State.Closing) revert LastBatchNotDone(id - 1);

        uint64 price = priceNow();
        // Nobody can have sent more than was ever sealed, and that's public. If all of it fits in 64 bits at this price, so do the sums.
        if ((money.inferredTotalSupply() * ONE) / price > type(uint64).max || (shares.inferredTotalSupply() * price) / ONE > type(uint64).max) revert TooBig();
        (info.state, info.closedAt, info.price) = (State.Closing, uint48(block.timestamp), price);
        current = id + 1;

        Sealed storage all = _sealed[id];
        euint64 zero = FHE.asEuint64(0);
        ebool enough = FHE.ge(all.real, minOrders);
        // At most one of these isn't zero. Both are worked out while everything is still sealed.
        euint64 more = all.money;
        euint64 fewer = all.shares;
        ebool intoVault = enough;
        ebool outOfVault = enough;
        if (info.goingIn > 0 && info.goingOut > 0) {
            euint64 owed = _times(all.shares, price, ONE); // what people going out are due, in USDT
            ebool covered = FHE.ge(all.money, owed);
            more = FHE.sub(all.money, owed);
            fewer = FHE.sub(all.shares, _times(all.money, ONE, price)); // less the shares people coming in will get
            intoVault = FHE.and(enough, covered);
            outOfVault = FHE.and(enough, FHE.not(covered));
        }
        if (info.goingIn > 0) all.openMoney = _askToOpen(money, FHE.select(intoVault, more, zero));
        if (info.goingOut > 0) all.openShares = _askToOpen(shares, FHE.select(outOfVault, fewer, zero));
        emit Closed(id, info.wallets, price);
    }

    /// @notice Finish a closed batch with what Zama opened, and Zama's proof for each side. Anyone can do it.
    function finish(uint256 id, uint64 movedIn, bytes calldata moneyProof, uint64 movedOut, bytes calldata sharesProof) external nonReentrant {
        Info storage info = _info[id];
        if (info.state != State.Closing) revert NotReady(id, info.state);
        _check(id, money, _sealed[id].openMoney, movedIn, moneyProof);
        _check(id, shares, _sealed[id].openShares, movedOut, sharesProof);
        (info.movedIn, info.movedOut, info.inPrice, info.outPrice) = (movedIn, movedOut, info.price, info.price);

        // Two zeros: too few real orders, or both sides matched to the last digit. Nobody can tell which, and everyone takes their own back.
        bool done = movedIn > 0 || movedOut > 0;
        if (done && block.timestamp <= uint256(info.closedAt) + patience) {
            this.move(id);
        } else if (done) {
            // It has waited too long already. Try once more, and if the vault still refuses, seal everything again as it was.
            try this.move(id) {}
            catch {
                done = false;
                if (movedIn > 0) money.wrap(address(this), movedIn * money.rate());
                else shares.wrap(address(this), movedOut * shares.rate());
            }
        }
        info.state = done ? State.Done : State.Off;
        if (done) emit Moved(id, movedIn, movedOut, info.inPrice, info.outPrice);
        else emit CalledOff(id);
    }

    /// @notice Send someone their part of a finished batch, or their own order back from one that was called off. Anyone can press it, and
    ///         it only ever goes to the person who sent the order.
    function claim(uint256 id, address who) external nonReentrant {
        Info storage info = _info[id];
        if (info.state != State.Done && info.state != State.Off) revert NotReady(id, info.state);
        Order memory o = _take(id, who);
        if (info.state == State.Off) {
            _pay(money, who, o.money);
            _pay(shares, who, o.shares);
        } else {
            if (FHE.isInitialized(o.money)) _pay(shares, who, _times(o.money, ONE, info.inPrice));
            if (FHE.isInitialized(o.shares)) _pay(money, who, _times(o.shares, info.outPrice, ONE));
        }
        emit Claimed(id, who);
    }

    /* ---------- how the difference moves ---------- */

    /// @dev Only the desk itself calls this. That way everything the vault does can be undone in one piece if any of it fails.
    ///
    ///      The two sides pay each other at the closing price. What's left moves in or out of the vault at its price now, and nobody may be
    ///      promised more than the desk holds. Let M and S be all the sealed USDT and shares that were sent.
    ///
    ///      In:  movedIn = M - S * price, rounded up, and it buys W shares. So the desk has S + W shares for people coming in. What they get,
    ///           M / inPrice, is at most S + movedIn / inPrice as long as inPrice >= price. That is below S + W + 1, and so whole units
    ///           can't pass S + W, as long as inPrice > movedIn / (W + 1).
    ///      Out: the mirror image. The vault pays G for movedOut shares, the desk has M + G, and outPrice stays at or below the closing price
    ///           and below (G + 1) / movedOut.
    function move(uint256 id) external {
        if (msg.sender != address(this)) revert OnlyTheDesk();
        Info storage info = _info[id];
        uint64 price = info.price;
        if (info.movedIn > 0) {
            IERC20 coin = IERC20(money.underlying());
            uint256 amount = info.movedIn * money.rate();
            coin.forceApprove(address(vault), amount);
            vault.deposit(amount, address(this));
            uint256 bought = _sealAll(shares, IERC20(address(vault)));
            info.inPrice = SafeCast.toUint64(Math.max(price, (uint256(info.movedIn) * ONE) / (bought + 1) + 1));
            if (info.inPrice > price + price / DRIFT) revert PriceMoved(id, price, info.inPrice);
        } else {
            vault.redeem(info.movedOut * shares.rate(), address(this), address(this));
            uint256 got = _sealAll(money, IERC20(money.underlying()));
            info.outPrice = SafeCast.toUint64(Math.min(price, Math.ceilDiv((got + 1) * ONE, info.movedOut) - 1));
            if (info.outPrice < price - price / DRIFT) revert PriceMoved(id, price, info.outPrice);
        }
    }

    /// @dev Seals every whole unit of a plain coin the desk holds. What's left is less than a millionth, and waits for the next batch.
    function _sealAll(ERC7984ERC20Wrapper coin, IERC20 plain) private returns (uint256 units) {
        units = plain.balanceOf(address(this)) / coin.rate();
        if (units > 0) coin.wrap(address(this), units * coin.rate());
    }

    /* ---------- small parts ---------- */

    function _plus(euint64 a, euint64 b) private returns (euint64 sum) {
        sum = FHE.isInitialized(a) ? FHE.add(a, b) : b;
        FHE.allowThis(sum);
    }

    function _minus(euint64 a, euint64 b) private returns (euint64 rest) {
        rest = FHE.sub(a, b);
        FHE.allowThis(rest);
    }

    /// @dev amount * by / over, rounded down. Worked out in 128 bits, so it can't overflow on the way.
    function _times(euint64 amount, uint64 by, uint64 over) private returns (euint64) {
        return FHE.asEuint64(FHE.div(FHE.mul(FHE.asEuint128(amount), by), over));
    }

    function _take(uint256 id, address who) private returns (Order memory o) {
        o = _orders[id][who];
        if (!o.here) revert NothingHere(id, who);
        delete _orders[id][who];
    }

    function _pay(ERC7984ERC20Wrapper coin, address to, euint64 amount) private {
        if (!FHE.isInitialized(amount)) return;
        FHE.allowTransient(amount, address(coin));
        coin.confidentialTransfer(to, amount);
    }

    /// @dev Unsealing shows an amount to everyone. This is the one place where the desk asks for that.
    function _askToOpen(ERC7984ERC20Wrapper coin, euint64 amount) private returns (bytes32) {
        FHE.allowTransient(amount, address(coin));
        return coin.unwrap(address(this), address(this), amount);
    }

    /// @dev Checks Zama's proof and brings the plain coins here. Someone else may have finished the unsealing already, which is fine.
    function _check(uint256 id, ERC7984ERC20Wrapper coin, bytes32 request, uint64 amount, bytes calldata proof) private {
        if (request == 0) {
            if (amount != 0) revert NothingToOpen(id);
        } else if (coin.unwrapRequester(request) != address(0)) {
            coin.finalizeUnwrap(request, amount, proof);
        } else {
            bytes32[] memory handles = new bytes32[](1);
            handles[0] = euint64.unwrap(coin.unwrapAmount(request));
            FHE.checkSignatures(handles, abi.encode(amount), proof);
        }
    }
}
