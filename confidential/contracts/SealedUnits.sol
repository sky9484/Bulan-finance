// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {SafeCast} from "@openzeppelin/contracts/utils/math/SafeCast.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {Certificates} from "./Certificates.sol";
import {askApproval, ISubscriptionRouter, IInvestorRegistry, INavOracle} from "./interfaces/ITreasury.sol";

/// @title SealedUnits: units of one fund with encrypted balances, plus yes-or-no certificates.
/// @notice Who can decrypt a balance: its holder, and the fund's registrar. A licensed fund has to keep a register of
///         its holders, so the registrar is fixed when the contract is created and anyone can look up who it is.
///         A holder can also name a reader with an end date, straight on Zama's access list, without this contract.
///
///         Only wallets the fund has approved can receive units, the same rule plain units follow.
contract SealedUnits is ZamaBscConfig, ERC7984ERC20Wrapper, Certificates {
    /// @dev A price of 1.0254 is 1_025_400 here. Six decimals keep the sealed multiplication inside 64 bits.
    uint256 private constant PRICE_SCALE = 1e12;
    uint64 private constant ONE = 1e6;

    IInvestorRegistry public immutable registry;
    INavOracle public immutable oracle;
    /// @notice Keeps the fund's register of holders, so it can decrypt every balance of this fund.
    address public immutable registrar;
    address private immutable _deployer;

    /// @notice The desk that takes private withdrawals. It can always hand units back to the person who sent them,
    ///         even if their approval was removed while the order waited. Set once.
    address public exitDesk;

    event ExitDeskSet(address desk);

    error NotEligible(address account);
    error NotAllowed();
    error BadRegistrar();
    error BadPrice(uint256 nav);

    constructor(string memory name_, string memory symbol_, ISubscriptionRouter router, address registrar_)
        ERC7984(name_, symbol_, "")
        ERC7984ERC20Wrapper(IERC20(router.share()))
    {
        if (registrar_ == address(0)) revert BadRegistrar();
        registry = IInvestorRegistry(router.registry());
        oracle = INavOracle(router.oracle());
        registrar = registrar_;
        _deployer = msg.sender;
        askApproval(address(registry));
    }

    /// @notice Name the withdrawal desk. Works once, for the wallet that created this contract.
    function setExitDesk(address desk) external {
        if (msg.sender != _deployer || exitDesk != address(0) || desk == address(0)) revert NotAllowed();
        exitDesk = desk;
        emit ExitDeskSet(desk);
    }

    /// @dev Units times today's price. Rounded down, so a certificate never says yes to someone who falls short.
    function _worth(address holder) internal override returns (euint64 worth, uint64 price) {
        uint256 nav = oracle.latestNav(); // reverts when the price is too old
        price = SafeCast.toUint64(nav / PRICE_SCALE);
        if (price == 0) revert BadPrice(nav);
        euint64 balance = confidentialBalanceOf(holder);
        worth = FHE.isInitialized(balance) ? FHE.mulDiv(balance, price, ONE) : FHE.asEuint64(0);
    }

    /// @dev Checked before units are burnt, so nobody burns sealed units for plain ones the fund would refuse to send.
    function _unwrap(address from, address to, euint64 amount) internal override returns (bytes32) {
        if (!registry.isEligible(to)) revert NotEligible(to);
        return super._unwrap(from, to, amount);
    }

    function _update(address from, address to, euint64 amount) internal override returns (euint64 moved) {
        bool handedBack = from != address(0) && from == exitDesk;
        if (to != address(0) && !handedBack && !registry.isEligible(to)) revert NotEligible(to);
        moved = super._update(from, to, amount);
        if (from != address(0)) FHE.allow(confidentialBalanceOf(from), registrar);
        if (to != address(0)) FHE.allow(confidentialBalanceOf(to), registrar);
    }
}
