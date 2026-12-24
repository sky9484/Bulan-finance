// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint16, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {BatcherConfidential} from "@openzeppelin/confidential-contracts/finance/BatcherConfidential.sol";
import {IERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/interfaces/IERC7984ERC20Wrapper.sol";
import {askApproval, ISubscriptionRouter} from "./interfaces/ITreasury.sol";

/// @title PrivateDesk: many sealed orders, one public total.
/// @notice People send a sealed amount to the desk. After the cut-off the desk adds everything up while it is still
///         sealed, and only the sum is opened. Then everyone collects their own share, sealed again.
///
///         OpenZeppelin's BatcherConfidential does the bookkeeping. On its own it lets anyone close a batch at any time,
///         and a batch with one order in it would open that person's amount. This contract adds what stops that:
///
///         1. A batch stays open for `window` seconds after its first order.
///         2. It needs `minOrders` different wallets.
///         3. Empty or tiny orders don't count, and nobody can tell which ones they were: the number of real orders is
///            itself encrypted. If too few are real, the sum that opens is zero and everyone can take their money back.
///
///         There is no owner. The rules are fixed when the contract is created, so nobody can loosen them while orders
///         wait. What this can't stop: someone who controls every other order in a batch can subtract their own amounts
///         and learn the last one. Each order needs an approved wallet, which on mainnet means a checked person.
abstract contract PrivateDesk is ZamaBscConfig, BatcherConfidential {
    /// @notice No desk can be created with a smaller crowd than this.
    uint16 public constant FEWEST_ORDERS = 3;

    ISubscriptionRouter public immutable router;
    /// @notice How long a batch stays open after its first order, in seconds.
    uint48 public immutable window;
    /// @notice After this long without finishing, a stuck batch can be sent back to everyone.
    uint48 public immutable patience;
    /// @notice Real orders a batch needs before its total can open.
    uint16 public immutable minOrders;
    /// @notice The smallest order that counts as real, in sealed units (six decimals).
    uint64 public immutable minOrder;

    struct Info {
        uint48 firstOrderAt;
        uint48 closedAt;
        uint32 wallets;
        /// @dev The only amount that ever becomes public. Zero until it opens.
        uint64 openedTotal;
    }

    mapping(uint256 batchId => Info) private _info;
    mapping(uint256 batchId => euint16) private _realOrders;
    mapping(uint256 batchId => mapping(address account => bool)) private _isIn;
    /// @dev Set only while a batch closes. See {totalDeposits}.
    euint64 private _gatedTotal;

    /// @notice Everyone can see that a total opened, and what it was.
    event TotalOpened(uint256 indexed batchId, uint64 total);

    error TooFewOrders(uint256 batchId, uint32 wallets, uint16 needed);
    error StillOpen(uint256 batchId, uint48 closesAt);
    error LastBatchNotDone(uint256 batchId);
    error NothingToReturn(uint256 batchId, address account);
    error BadSettings();

    constructor(ISubscriptionRouter router_, uint48 window_, uint48 patience_, uint16 minOrders_, uint64 minOrder_) {
        if (window_ == 0 || patience_ == 0 || minOrders_ < FEWEST_ORDERS || minOrder_ == 0) revert BadSettings();
        router = router_;
        window = window_;
        patience = patience_;
        minOrders = minOrders_;
        minOrder = minOrder_;
        askApproval(router_.registry());
    }

    /// @notice Everything public about a batch, in one call.
    function batchInfo(uint256 batchId) external view returns (BatchState state, Info memory info, uint48 closesAt) {
        info = _info[batchId];
        return (batchState(batchId), info, info.firstOrderAt == 0 ? 0 : info.firstOrderAt + window);
    }

    /// @notice Does `account` still have an order here? True until they collect it or take it back.
    /// @dev    Everyone can see who took part. Nobody can see how much.
    function isIn(uint256 batchId, address account) external view returns (bool) {
        return _isIn[batchId][account];
    }

    /// @notice Close the batch after its cut-off. Anyone can do it, so nobody has to wait for us.
    function dispatchBatch() public override nonReentrant {
        uint256 batchId = currentBatchId();
        Info storage info = _info[batchId];

        if (info.wallets < minOrders) revert TooFewOrders(batchId, info.wallets, minOrders);
        if (block.timestamp < info.firstOrderAt + window) revert StillOpen(batchId, info.firstOrderAt + window);
        // One at a time, so money that arrives for one batch can't be counted in another.
        if (batchId > 1 && batchState(batchId - 1) == BatchState.Dispatched) revert LastBatchNotDone(batchId - 1);
        _checkReady();

        info.closedAt = uint48(block.timestamp);
        ebool enough = FHE.ge(_realOrders[batchId], minOrders);
        _gatedTotal = FHE.select(enough, super.totalDeposits(batchId), FHE.asEuint64(0));
        super.dispatchBatch();
        _gatedTotal = euint64.wrap(0);
    }

    /// @notice Send someone's sealed money back from a batch that was called off. Anyone can call it, and the money only
    ///         ever goes to the person who sent it. Before the cut-off, people take their own order back with {quit}.
    function giveBack(uint256 batchId, address account) external nonReentrant returns (euint64) {
        _validateStateBitmap(batchId, _encodeStateBitmap(BatchState.Canceled));
        return _quit(batchId, account);
    }

    /// @dev While a batch closes, the total handed to OpenZeppelin's code is the gated one: the real sum if enough real
    ///      orders are in, and zero if not. Nobody is told which until it opens.
    function totalDeposits(uint256 batchId) public view override returns (euint64) {
        return FHE.isInitialized(_gatedTotal) ? _gatedTotal : super.totalDeposits(batchId);
    }

    /// @dev Twelve decimals instead of six, so a share of a large batch isn't rounded by whole cents.
    function exchangeRateDecimals() public pure override returns (uint8) {
        return 12;
    }

    function _join(address to, euint64 amount) internal override returns (euint64 joined) {
        _checkMayJoin(to);
        uint256 batchId = currentBatchId();
        euint64 before = deposits(batchId, to);

        joined = super._join(to, amount);

        Info storage info = _info[batchId];
        if (info.firstOrderAt == 0) info.firstOrderAt = uint48(block.timestamp);
        if (!_isIn[batchId][to]) {
            _isIn[batchId][to] = true;
            info.wallets++;
        }

        // Count a wallet once, when its sealed amount first reaches the smallest real order.
        ebool newlyReal = FHE.ge(deposits(batchId, to), minOrder);
        if (FHE.isInitialized(before)) newlyReal = FHE.and(newlyReal, FHE.lt(before, minOrder));
        euint16 one = FHE.asEuint16(newlyReal);
        euint16 count = _realOrders[batchId];
        count = FHE.isInitialized(count) ? FHE.add(count, one) : one;
        FHE.allowThis(count);
        _realOrders[batchId] = count;
    }

    function _claim(uint256 batchId, address account) internal override returns (euint64) {
        _isIn[batchId][account] = false;
        return super._claim(batchId, account);
    }

    function _quit(uint256 batchId, address account) internal override returns (euint64 sent) {
        if (!_isIn[batchId][account]) revert NothingToReturn(batchId, account);
        _isIn[batchId][account] = false;
        euint64 before = deposits(batchId, account);

        sent = super._quit(batchId, account);

        if (batchState(batchId) != BatchState.Pending) return sent;
        Info storage info = _info[batchId];
        info.wallets--;
        // An empty batch starts its clock again with the next order.
        if (info.wallets == 0) info.firstOrderAt = 0;

        ebool wasReal = FHE.ge(before, minOrder);
        ebool stillReal = FHE.ge(deposits(batchId, account), minOrder);
        euint16 count = FHE.sub(_realOrders[batchId], FHE.asEuint16(FHE.and(wasReal, FHE.not(stillReal))));
        FHE.allowThis(count);
        _realOrders[batchId] = count;
    }

    /// @dev Remember the opened total once. The base contract has already checked its proof.
    function _noteTotal(uint256 batchId, uint256 total) internal {
        if (_info[batchId].openedTotal != 0) return;
        _info[batchId].openedTotal = uint64(total);
        emit TotalOpened(batchId, uint64(total));
    }

    /// @dev Has this batch waited so long that it may be called off?
    function _outOfPatience(uint256 batchId) internal view returns (bool) {
        return block.timestamp > uint256(_info[batchId].closedAt) + patience;
    }

    /// @dev The router accepts each order id once, and anyone can use up an id they can guess. So take the next free one.
    function _freeOrderId(uint256 batchId) internal view returns (bytes32 id) {
        id = keccak256(abi.encode(address(this), batchId, block.timestamp));
        while (router.orderUsed(id)) id = keccak256(abi.encode(id));
    }

    /// @dev Who may place an order here.
    function _checkMayJoin(address account) internal view virtual;

    /// @dev Stop a batch from closing when the next step is sure to fail.
    function _checkReady() internal view virtual;
}
