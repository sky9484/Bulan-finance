// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/interfaces/IERC20Metadata.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {Certificates} from "./Certificates.sol";

/// @title SealedShares: shares of one vault with encrypted balances, plus yes-or-no certificates.
/// @notice Every sealed share is backed by one plain share held in this contract, and only its holder can turn it back. A sealed share
///         earns exactly what a plain one does, because its price is the vault's.
///
///         Only the holder can read a balance. A vault isn't a fund, so there is no register to keep and nobody else on the list: not
///         the vault's keeper, and not us. A holder can name a reader with an end date on Zama's access list, without this contract.
///         It has no owner.
contract SealedShares is ZamaBscConfig, ERC7984ERC20Wrapper, Certificates {
    uint64 private constant ONE = 1e6;

    IERC4626 public immutable vault;
    /// @dev Plain coins in one millionth of a dollar.
    uint256 private immutable _millionth;

    error BadPrice(uint256 price);

    constructor(IERC4626 vault_, string memory name_, string memory symbol_)
        ERC7984(name_, symbol_, "")
        ERC7984ERC20Wrapper(IERC20(address(vault_)))
    {
        vault = vault_;
        _millionth = 10 ** (IERC20Metadata(vault_.asset()).decimals() - 6);
    }

    /// @dev Shares times what the vault pays for one right now. Rounded down, so a certificate never says yes to someone who falls short.
    function _worth(address holder) internal override returns (euint64 worth, uint64 price) {
        price = SafeCast.toUint64(vault.convertToAssets(ONE * rate()) / _millionth);
        if (price == 0) revert BadPrice(price);
        euint64 balance = confidentialBalanceOf(holder);
        worth = FHE.isInitialized(balance) ? FHE.asEuint64(FHE.div(FHE.mul(FHE.asEuint128(balance), price), ONE)) : FHE.asEuint64(0);
    }
}
