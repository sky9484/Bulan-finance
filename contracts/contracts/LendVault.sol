// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @dev The parts of one Venus market this vault uses. Venus answers with a code, and anything but 0 means no.
interface IVenusSavings {
    function underlying() external view returns (address);
    function comptroller() external view returns (address);
    function balanceOf(address who) external view returns (uint256);
    function totalSupply() external view returns (uint256);
    function exchangeRateStored() external view returns (uint256);
    function getCash() external view returns (uint256);
    function accrueInterest() external returns (uint256 code);
    function mint(uint256 amount) external returns (uint256 code);
    function redeemUnderlying(uint256 amount) external returns (uint256 code);
}
/// @dev Venus's rule book. Action 0 is saving, action 1 is taking out.
interface IVenusRules {
    function actionPaused(address market, uint8 action) external view returns (bool);
    function supplyCaps(address market) external view returns (uint256);
}

/// @title LendVault: lends one coin on Venus for everyone who holds its shares.
/// @notice There is no owner, no admin, no fee, no switch and no upgrade. The interest Venus pays makes each share worth more by
///         itself, with nobody paying it in. Money leaves in one way only: to whoever gives shares back. What can go wrong is
///         Venus: if its borrowers have taken every coin, taking out has to wait, and if Venus loses money, so do the shares.
///         Venus sometimes gives savers its own token, XVS, on top. This vault can't pass that on, so don't count on it.
contract LendVault is ERC4626, ReentrancyGuard {
    using SafeERC20 for IERC20;

    IVenusSavings public immutable market;

    error VenusSaidNo(uint256 code);
    error NotThisCoin();
    /// @dev Venus noted less than what was sent, beyond rounding. A coin that keeps a cut on every transfer would do this.
    error LostOnTheWay();
    /// @dev Too little for Venus to count. Its token has a smallest piece, and shares for less than that would be shares for nothing.
    error TooSmall();

    constructor(IERC20 coin, IVenusSavings market_, string memory name_, string memory symbol_) ERC20(name_, symbol_) ERC4626(coin) {
        if (market_.underlying() != address(coin)) revert NotThisCoin();
        market = market_;
        coin.forceApprove(address(market_), type(uint256).max);
    }

    /// @dev Venus notes interest when somebody asks. Asking first means nobody buys in or leaves at an old price.
    modifier upToDate() {
        _ok(market.accrueInterest());
        _;
    }

    /// @dev Virtual shares blunt the attack where the first person in sets a price that rounds the second one down to nothing.
    function _decimalsOffset() internal pure override returns (uint8) { return 6; }

    /// @notice Everything lent out for the holders, at the price Venus last noted. Coins sent to this address by mistake don't count.
    function totalAssets() public view override returns (uint256) {
        return Math.mulDiv(market.balanceOf(address(this)), market.exchangeRateStored(), 1e18);
    }

    function deposit(uint256 assets, address receiver) public override nonReentrant upToDate returns (uint256) { return super.deposit(assets, receiver); }
    function mint(uint256 shares, address receiver) public override nonReentrant upToDate returns (uint256) { return super.mint(shares, receiver); }
    function withdraw(uint256 assets, address receiver, address owner) public override nonReentrant upToDate returns (uint256) { return super.withdraw(assets, receiver, owner); }
    function redeem(uint256 shares, address receiver, address owner) public override nonReentrant upToDate returns (uint256) { return super.redeem(shares, receiver, owner); }

    /// @notice How much more Venus takes right now. Nothing while saving is paused or the market is full.
    function maxDeposit(address) public view override returns (uint256) {
        IVenusRules rules = IVenusRules(market.comptroller());
        if (rules.actionPaused(address(market), 0)) return 0;
        uint256 cap = rules.supplyCaps(address(market));
        if (cap == type(uint256).max) return cap;
        uint256 lent = Math.mulDiv(market.totalSupply(), market.exchangeRateStored(), 1e18);
        return cap > lent ? cap - lent : 0;
    }
    function maxMint(address who) public view override returns (uint256) {
        uint256 most = maxDeposit(who);
        return most == type(uint256).max ? most : _convertToShares(most, Math.Rounding.Floor);
    }
    /// @notice What you can take out right now: all of yours, or what Venus has left if its borrowers hold the rest.
    function maxWithdraw(address owner) public view override returns (uint256) { return Math.min(super.maxWithdraw(owner), _ready()); }
    function maxRedeem(address owner) public view override returns (uint256) { return Math.min(super.maxRedeem(owner), _convertToShares(_ready(), Math.Rounding.Floor)); }

    function _ready() private view returns (uint256) {
        return IVenusRules(market.comptroller()).actionPaused(address(market), 1) ? 0 : market.getCash();
    }

    function _deposit(address caller, address receiver, uint256 assets, uint256 shares) internal override {
        uint256 had = totalAssets();
        super._deposit(caller, receiver, assets, shares);
        _ok(market.mint(IERC20(asset()).balanceOf(address(this))));
        // Venus counts in whole units of its own token, so up to one unit's worth can be lost to rounding.
        uint256 has = totalAssets();
        if (has + market.exchangeRateStored() / 1e18 + 2 < had + assets) revert LostOnTheWay();
        // That rounding may be at most a hundredth of what came in. Otherwise somebody could print shares with dust until nobody else fits.
        if (has < had || has - had < assets - assets / 100) revert TooSmall();
    }

    function _withdraw(address caller, address receiver, address owner, uint256 assets, uint256 shares) internal override {
        if (caller != owner) _spendAllowance(owner, caller, shares);
        _burn(owner, shares);
        IERC20 coin = IERC20(asset());
        uint256 had = coin.balanceOf(address(this));
        _ok(market.redeemUnderlying(assets));
        // If Venus ever keeps a fee on what is taken out, you get what it gave. Nobody is locked in because of it.
        uint256 got = Math.min(assets, coin.balanceOf(address(this)) - had);
        coin.safeTransfer(receiver, got);
        emit Withdraw(caller, receiver, owner, got, shares);
    }

    function _ok(uint256 code) private pure { if (code != 0) revert VenusSaidNo(code); }
}

/// @title VaultLaunch: puts several lending vaults on the chain in one transaction, and keeps the list.
/// @notice It has no other power. The vaults don't know it, and nobody can add to the list later.
contract VaultLaunch {
    struct Plan { address market; string name; string symbol; }
    struct Made { address vault; address market; address coin; }
    Made[] private _made;

    constructor(Plan[] memory plans) {
        for (uint256 i; i < plans.length; ++i) {
            address market = plans[i].market;
            address coin = IVenusSavings(market).underlying();
            _made.push(Made(address(new LendVault(IERC20(coin), IVenusSavings(market), plans[i].name, plans[i].symbol)), market, coin));
        }
    }

    function vaults() external view returns (Made[] memory) { return _made; }
}
