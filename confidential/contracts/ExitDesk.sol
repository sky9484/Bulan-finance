// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {BatcherConfidential} from "@openzeppelin/confidential-contracts/finance/BatcherConfidential.sol";
import {ISubscriptionRouter} from "./interfaces/ITreasury.sol";
import {PrivateDesk} from "./PrivateDesk.sol";
import {SealedUSDT} from "./SealedUSDT.sol";
import {SealedUnits} from "./SealedUnits.sol";

/// @title ExitDesk: leave one fund privately. Sealed units go in, sealed USDT comes out.
/// @notice Funds don't pay out at once: the trustee does, after someone asks. So this takes two steps once the total is
///         open. The desk asks the router to redeem the total, and after the trustee has paid, the batch is finished.
contract ExitDesk is PrivateDesk {
    /// @notice The router's order for each batch, once it has been asked for.
    mapping(uint256 batchId => bytes32) public redemptionOf;

    event RedemptionAsked(uint256 indexed batchId, bytes32 orderId);

    error WaitingForTrustee(uint256 batchId, bytes32 orderId);

    constructor(
        SealedUnits units,
        SealedUSDT money,
        ISubscriptionRouter router_,
        uint48 window_,
        uint48 patience_,
        uint16 minOrders_,
        uint64 minOrder_
    ) BatcherConfidential(units, money) PrivateDesk(router_, window_, patience_, minOrders_, minOrder_) {
        if (money.underlying() != router_.stable() || units.underlying() != router_.share()) revert BadSettings();
    }

    function routeDescription() public pure override returns (string memory) {
        return "Redeems the batch's total fund units. The trustee pays at the manager's signed price.";
    }

    /// @dev Anyone holding units can always leave, even if their approval was removed since. Nobody gets trapped.
    function _checkMayJoin(address) internal view override {}

    /// @dev Asking to withdraw never needs a fresh price. Only paying does, and that is the trustee's step.
    function _checkReady() internal view override {}

    function _executeRoute(uint256 batchId, uint256 total) internal override returns (ExecuteOutcome) {
        bytes32 orderId = redemptionOf[batchId];
        if (orderId == 0) {
            _noteTotal(batchId, total);
            orderId = _freeOrderId(batchId);
            redemptionOf[batchId] = orderId;
            router.requestRedeem(total * fromToken().rate(), orderId);
            emit RedemptionAsked(batchId, orderId);
            return ExecuteOutcome.Partial;
        }

        (,,, ISubscriptionRouter.Status status) = router.redemptions(orderId);
        if (status == ISubscriptionRouter.Status.Settled) return ExecuteOutcome.Complete;
        if (status == ISubscriptionRouter.Status.Pending) {
            if (!_outOfPatience(batchId)) revert WaitingForTrustee(batchId, orderId);
            // The trustee never paid. Take the units back, so everyone can have theirs.
            router.cancelRedemption(orderId);
        }
        return ExecuteOutcome.Cancel;
    }
}
