// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {MockCoin} from "./MockVenus.sol";

/// @dev For tests only: one Venus market as a saver sees it, and its rule book. It counts in its own token, notes interest only when
///      asked, answers with codes, and can run out of coins. The same tests also run against the real Venus, on a copy of BNB testnet.
contract MockSavings {
    MockCoin public immutable underlying;
    mapping(address => uint256) public balanceOf;
    uint256 public totalSupply;
    uint256 public exchangeRateStored;
    uint256 private _next;
    uint256 public refuse;
    uint256 public fee;
    uint256 public cut;
    mapping(uint8 => bool) public paused;
    uint256 public cap = type(uint256).max;
    address public again;

    constructor(uint8 places) { underlying = new MockCoin(places); exchangeRateStored = _next = 2 * 10 ** (uint256(places) + 8); }

    // for a test to set things up
    function grow(uint256 bps) external { _next = exchangeRateStored * (10_000 + bps) / 10_000; underlying.make(address(this), totalSupply * (_next - exchangeRateStored) / 1e18 + 1); }
    function shrink(uint256 bps) external { _next = exchangeRateStored * (10_000 - bps) / 10_000; }
    function lendOut(uint256 amount) external { underlying.transfer(address(1), amount); }
    function set(uint256 refuse_, uint256 fee_, uint256 cut_, uint256 cap_, address again_) external { (refuse, fee, cut, cap, again) = (refuse_, fee_, cut_, cap_, again_); }
    function pause(uint8 action, bool on) external { paused[action] = on; }

    function comptroller() external view returns (address) { return address(this); }
    function actionPaused(address, uint8 action) external view returns (bool) { return paused[action]; }
    function supplyCaps(address) external view returns (uint256) { return cap; }
    function getCash() public view returns (uint256) { return underlying.balanceOf(address(this)); }
    function accrueInterest() public returns (uint256) { exchangeRateStored = _next; return refuse == 99 ? 99 : 0; }
    function mint(uint256 amount) external returns (uint256) {
        accrueInterest();
        if (refuse != 0) return refuse;
        underlying.transferFrom(msg.sender, address(this), amount);
        // Tries to get back in while the money is on its way.
        if (again != address(0)) ERC4626(again).deposit(0, address(this));
        uint256 tokens = (amount - amount * cut / 10_000) * 1e18 / exchangeRateStored;
        totalSupply += tokens; balanceOf[msg.sender] += tokens;
        return 0;
    }
    function redeemUnderlying(uint256 amount) external returns (uint256) {
        accrueInterest();
        if (refuse != 0) return refuse;
        uint256 tokens = Math.mulDiv(amount, 1e18, exchangeRateStored, Math.Rounding.Ceil);
        totalSupply -= tokens; balanceOf[msg.sender] -= tokens;
        underlying.transfer(msg.sender, amount - amount * fee / 10_000);
        return 0;
    }
}
