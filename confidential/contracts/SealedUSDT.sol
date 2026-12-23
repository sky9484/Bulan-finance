// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {Certificates} from "./Certificates.sol";

/// @title SealedUSDT: test USDT whose balances and transfers are encrypted.
/// @notice Every sealed token is backed by one test USDT held in this contract, and only its holder can turn it back.
///         Sealing and unsealing show the amount in public, because plain USDT moves at that moment. Everything in
///         between stays encrypted. The contract has no owner.
contract SealedUSDT is ZamaBscConfig, ERC7984ERC20Wrapper, Certificates {
    constructor(IERC20 usdt) ERC7984("Sealed Test USDT", "cUSDT", "") ERC7984ERC20Wrapper(usdt) {}

    /// @dev One sealed USDT counts as one dollar, and both have six decimals.
    function _worth(address holder) internal override returns (euint64 worth, uint64 price) {
        euint64 balance = confidentialBalanceOf(holder);
        return (FHE.isInitialized(balance) ? balance : FHE.asEuint64(0), 1e6);
    }
}
