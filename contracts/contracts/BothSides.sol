// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {InvestorRegistry} from "./InvestorRegistry.sol";
import {SubscriptionRouter} from "./SubscriptionRouter.sol";

/// @title BothSides: one deposit, part of it into the vault and the rest into a fund.
/// @notice There is no owner, no admin, no upgrade and no fee of its own, and it holds nothing between transactions. Vault shares
///         go straight to you. A fund gives its units to whoever orders them, so those pass through here and reach you before the
///         transaction ends. It can only ever use the vault and the funds it was made with. Taking money out needs no part of this:
///         you ask the vault and the fund yourself, because the shares and the units are yours.
/// @dev    A fund only sells to wallets on its investor list, and that goes for this contract too. On testnet it can put itself on
///         the list. With real money, the fund's manager would have to accept it first.
contract BothSides is ReentrancyGuard {
    using SafeERC20 for IERC20;

    IERC4626 public immutable vault;
    IERC20 public immutable stable;
    mapping(address fund => bool) public isFund;
    address[] private _funds;

    /// @param fromVault False: the money came from your wallet. True: it came out of your own vault shares.
    event Bought(bytes32 indexed orderId, address indexed investor, address indexed fund, uint256 amount, uint256 fee, uint256 units, uint256 nav, bool fromVault);

    /// @dev A fund that takes another coin than the vault can't share a deposit with it.
    error WrongContracts();
    error NotOneOfOurs(address fund);
    error ZeroAmount();
    error TooFewShares(uint256 shares, uint256 minShares);

    constructor(IERC4626 vault_, SubscriptionRouter[] memory funds_) {
        vault = vault_;
        IERC20 coin = IERC20(vault_.asset());
        stable = coin;
        // Nothing stays here between transactions, so these standing permissions never have anything to take.
        coin.forceApprove(address(vault_), type(uint256).max);
        if (funds_.length == 0) revert WrongContracts();
        for (uint256 i; i < funds_.length; ++i) {
            SubscriptionRouter fund = funds_[i];
            if (fund.stable() != coin || isFund[address(fund)]) revert WrongContracts();
            isFund[address(fund)] = true;
            _funds.push(address(fund));
            coin.forceApprove(address(fund), type(uint256).max);
            InvestorRegistry list = fund.registry();
            if (!list.isEligible(address(this)) && list.selfCertifyEnabled()) list.selfCertify();
        }
    }

    function funds() external view returns (address[] memory) { return _funds; }

    /// @notice Puts `toVault` into the vault and `toFund` into `fund`, both for you. One of them may be nothing. It all happens, or
    ///         none of it does: with fewer shares or units than you said, a price that's too old, or a fund that says no, everything
    ///         is undone.
    function put(uint256 toVault, uint256 minShares, SubscriptionRouter fund, uint256 toFund, uint256 minUnits)
        external
        nonReentrant
        returns (uint256 shares, uint256 units)
    {
        uint256 all = toVault + toFund;
        if (all == 0) revert ZeroAmount();
        stable.safeTransferFrom(msg.sender, address(this), all);
        if (toVault > 0) {
            shares = vault.deposit(toVault, msg.sender);
            if (shares < minShares) revert TooFewShares(shares, minShares);
        }
        if (toFund > 0) units = _buy(fund, toFund, minUnits, false);
    }

    /// @notice Shifts money from your vault shares into `fund` in one go. You allow this contract that many shares first.
    ///         The other way round isn't here, because a fund pays out when its trustee does, not at once.
    function shift(uint256 shares, SubscriptionRouter fund, uint256 minUnits) external nonReentrant returns (uint256 units) {
        return _buy(fund, vault.redeem(shares, address(this), msg.sender), minUnits, true);
    }

    function _buy(SubscriptionRouter fund, uint256 amount, uint256 minUnits, bool fromVault) private returns (uint256 units) {
        if (!isFund[address(fund)]) revert NotOneOfOurs(address(fund));
        (, uint256 fee, uint256 nav) = fund.quote(amount);
        // A fund takes each order number once, and anyone could use one up on purpose. So this takes the next one that's free.
        bytes32 id = keccak256(abi.encode(msg.sender, block.number));
        while (fund.orderUsed(id)) id = keccak256(abi.encode(id));
        units = fund.subscribe(amount, minUnits, id);
        // The units refuse to move to a wallet that isn't on the investor list, so nobody can buy through here who couldn't buy there.
        IERC20(address(fund.share())).safeTransfer(msg.sender, units);
        emit Bought(id, msg.sender, address(fund), amount, fee, units, nav, fromVault);
    }
}
