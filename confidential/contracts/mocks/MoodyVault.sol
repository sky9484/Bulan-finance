// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";

/// @dev For tests only: an ordinary ERC-4626 vault that can be told to refuse, or to lose money.
contract MoodyVault is ERC4626 {
    bool public refuses;

    error NotToday();

    constructor(IERC20 coin) ERC20("Moody Vault", "MOODY") ERC4626(coin) {}

    function setRefuses(bool on) external {
        refuses = on;
    }

    function lose(uint256 amount) external {
        IERC20(asset()).transfer(address(0xdead), amount);
    }

    function _decimalsOffset() internal pure override returns (uint8) {
        return 6;
    }

    function _deposit(address caller, address to, uint256 assets, uint256 shares) internal override {
        if (refuses) revert NotToday();
        super._deposit(caller, to, assets, shares);
    }

    function _withdraw(address caller, address to, address owner, uint256 assets, uint256 shares) internal override {
        if (refuses) revert NotToday();
        super._withdraw(caller, to, owner, assets, shares);
    }
}
