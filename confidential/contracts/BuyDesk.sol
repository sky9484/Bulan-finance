// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {BatcherConfidential} from "@openzeppelin/confidential-contracts/finance/BatcherConfidential.sol";
import {IInvestorRegistry, INavOracle, ISubscriptionRouter} from "./interfaces/ITreasury.sol";
import {PrivateDesk} from "./PrivateDesk.sol";
import {SealedUSDT} from "./SealedUSDT.sol";
import {SealedUnits} from "./SealedUnits.sol";

/// @title BuyDesk: buy one fund privately. Sealed USDT goes in, sealed units come out.
/// @notice Once the day's total is open, one ordinary order goes through the fund's existing router: the trustee is paid
///         and units arrive at the price the manager signed. Everyone in the batch gets the same price.
contract BuyDesk is PrivateDesk {
    INavOracle public immutable oracle;
    IInvestorRegistry public immutable registry;

    error NotEligible(address account);

    constructor(
        SealedUSDT money,
        SealedUnits units,
        ISubscriptionRouter router_,
        uint48 window_,
        uint48 patience_,
        uint16 minOrders_,
        uint64 minOrder_
    ) BatcherConfidential(money, units) PrivateDesk(router_, window_, patience_, minOrders_, minOrder_) {
        if (money.underlying() != router_.stable() || units.underlying() != router_.share()) revert BadSettings();
        oracle = INavOracle(router_.oracle());
        registry = IInvestorRegistry(router_.registry());
    }

    function routeDescription() public pure override returns (string memory) {
        return "Buys fund units with the batch's total, at the manager's signed price.";
    }

    /// @dev Real funds check who you are once. The same approval covers public and private orders.
    function _checkMayJoin(address account) internal view override {
        if (!registry.isEligible(account)) revert NotEligible(account);
    }

    /// @dev Don't open a total for an order the fund would refuse: this reverts when the price is too old.
    function _checkReady() internal view override {
        oracle.latestNav();
    }

    function _executeRoute(uint256 batchId, uint256 total) internal override returns (ExecuteOutcome) {
        _noteTotal(batchId, total);
        uint256 amount = total * fromToken().rate();
        SafeERC20.forceApprove(IERC20(fromToken().underlying()), address(router), amount);

        if (!_outOfPatience(batchId)) {
            router.subscribe(amount, 0, _freeOrderId(batchId));
            return ExecuteOutcome.Complete;
        }
        // Waited too long already. Try once more, and if the fund still refuses, everyone gets their money back.
        try router.subscribe(amount, 0, _freeOrderId(batchId)) {
            return ExecuteOutcome.Complete;
        } catch {
            SafeERC20.forceApprove(IERC20(fromToken().underlying()), address(router), 0);
            return ExecuteOutcome.Cancel;
        }
    }
}
