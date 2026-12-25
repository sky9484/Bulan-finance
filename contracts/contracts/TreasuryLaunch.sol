// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {FundShare} from "./FundShare.sol";
import {InvestorRegistry} from "./InvestorRegistry.sol";
import {NavOracle} from "./NavOracle.sol";
import {StableVault} from "./StableVault.sol";
import {SubscriptionRouter} from "./SubscriptionRouter.sol";

/// @title TreasuryLaunch — puts the investor list, the vault and every fund on the chain in one transaction.
/// @notice A fund is three contracts that have to be joined up: its units, its price and its router. Doing it all in one go means
///         nothing is ever left half made. When this ends, a fund's router is the only one that can make or burn its units, and
///         nobody can ever let anyone else in. Not the owner, not the manager, not us. This contract itself is empty afterwards.
contract TreasuryLaunch {
    struct Terms {
        IERC20 stable;
        address owner; // may change a fund's fee (1% at most), its trustee, who posts prices, the two limits below, and who may invest
        address manager; // signs each unit price after the opening one
        address trustee; // gets the money for units, and pays withdrawals
        address feeRecipient;
        address keeper; // pays the vault's interest and notes its rate
        uint16 feeBps;
        uint64 maxAge; // seconds a price stays usable
        uint16 maxDeltaBps; // the most one price may move
        bool selfCertify; // testnet only: anyone may confirm for themselves that they may invest
        uint256 vaultApyBps; // the rate the vault starts with, and where it came from
        string vaultSource;
    }

    struct Fund {
        string name;
        string symbol;
        uint256 openingNav;
    }

    event Launched(InvestorRegistry registry, StableVault vault);
    event FundLaunched(uint256 indexed index, string name, FundShare share, NavOracle oracle, SubscriptionRouter router);

    error ZeroAddress();

    constructor(Terms memory t, Fund[] memory funds) {
        if (t.owner == address(0) || t.manager == address(0) || t.keeper == address(0)) revert ZeroAddress();
        InvestorRegistry registry = new InvestorRegistry(t.owner, t.selfCertify);
        emit Launched(registry, new StableVault(t.stable, t.owner, t.keeper, t.vaultApyBps, t.vaultSource));
        for (uint256 i = 0; i < funds.length; ++i) _launch(t, registry, funds[i], i);
    }

    function _launch(Terms memory t, InvestorRegistry registry, Fund memory f, uint256 index) private {
        FundShare share = new FundShare(f.name, f.symbol, registry, address(this));
        NavOracle oracle = new NavOracle(t.owner, t.manager, t.maxAge, t.maxDeltaBps, f.openingNav);
        SubscriptionRouter router =
            new SubscriptionRouter(t.stable, share, oracle, registry, t.trustee, t.feeRecipient, t.feeBps, t.owner);
        share.grantRole(share.ROUTER_ROLE(), address(router));
        share.renounceRole(share.DEFAULT_ADMIN_ROLE(), address(this));
        emit FundLaunched(index, f.name, share, oracle, router);
    }
}
