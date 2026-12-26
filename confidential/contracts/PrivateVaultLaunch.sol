// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {SealedShares} from "./SealedShares.sol";
import {SealedUSDT} from "./SealedUSDT.sol";
import {VaultDesk} from "./VaultDesk.sol";

/// @title PrivateVaultLaunch: gives one vault a private side, in one transaction, and remembers where it is.
/// @notice It has no other power. The vault doesn't know it, and nothing here can be changed later.
contract PrivateVaultLaunch {
    SealedShares public immutable shares;
    VaultDesk public immutable desk;

    constructor(
        IERC4626 vault,
        SealedUSDT money,
        string memory name,
        string memory symbol,
        uint48 window,
        uint48 patience,
        uint16 minOrders,
        uint64 minOrder
    ) {
        shares = new SealedShares(vault, name, symbol);
        desk = new VaultDesk(money, shares, window, patience, minOrders, minOrder);
    }
}
