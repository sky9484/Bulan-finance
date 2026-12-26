// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {Certificates} from "./Certificates.sol";

/// @title SealedDollar: a dollar coin whose balances and transfers are encrypted. One contract for each coin.
/// @notice The same thing as {SealedUSDT}, for a coin that's named when it's published, such as USDC. Every sealed token is backed by one
///         coin held in this contract, and only its holder can turn it back. Sealing and unsealing show the amount in public, because the
///         plain coin moves at that moment. Everything in between stays encrypted. The contract has no owner.
contract SealedDollar is ZamaBscConfig, ERC7984ERC20Wrapper, Certificates {
    error NotSixDecimals();

    constructor(IERC20 coin, string memory name_, string memory symbol_) ERC7984(name_, symbol_, "") ERC7984ERC20Wrapper(coin) {
        // Certificates and private orders both count in millionths of a dollar.
        if (decimals() != 6) revert NotSixDecimals();
    }

    /// @dev One sealed coin counts as one dollar.
    function _worth(address holder) internal override returns (euint64 worth, uint64 price) {
        euint64 balance = confidentialBalanceOf(holder);
        return (FHE.isInitialized(balance) ? balance : FHE.asEuint64(0), 1e6);
    }
}
