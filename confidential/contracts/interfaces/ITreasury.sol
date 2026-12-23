// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @dev The parts of the contracts already live on BNB testnet that the private desks call.
///      Sources: `contracts/contracts/`. Those contracts don't change.

interface IInvestorRegistry {
    function isEligible(address investor) external view returns (bool);
    /// @dev Works on testnet only. On mainnet the fund's compliance team approves wallets and contracts itself.
    function selfCertify() external;
}

/// @dev Fund units only go to approved holders, and these contracts hold units for other people. On testnet anyone can
///      approve themselves, so each one does it when it's created. Where that's switched off, the fund approves it later.
function askApproval(address registry) {
    try IInvestorRegistry(registry).selfCertify() {} catch {}
}

interface INavOracle {
    /// @notice Stablecoin units (18 decimals) per 1e18 fund units. Reverts when the price is missing or too old.
    function latestNav() external view returns (uint256);
}

interface ISubscriptionRouter {
    enum Status {
        None,
        Pending,
        Settled,
        Cancelled
    }

    function stable() external view returns (address);
    function share() external view returns (address);
    function oracle() external view returns (address);
    function registry() external view returns (address);
    function orderUsed(bytes32 orderId) external view returns (bool);
    function subscribe(uint256 amount, uint256 minShares, bytes32 orderId) external returns (uint256 shares);
    function requestRedeem(uint256 shares, bytes32 orderId) external;
    function cancelRedemption(bytes32 orderId) external;
    function redemptions(bytes32 orderId)
        external
        view
        returns (address investor, uint256 shares, uint64 requestedAt, Status status);
}
