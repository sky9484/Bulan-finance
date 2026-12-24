// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {IPositions, ISwapper, RangeKeeper} from "../RangeKeeper.sol";
import {TickPrice} from "../TickPrice.sol";

/// @dev For tests only: one contract that stands in for PancakeSwap's pool, factory, router and position manager.
///      It pays out by the real price sums. The same tests also run against the real contracts, on a copy of BNB testnet.
contract MockPancake is ERC721 {
    struct Pos { address token0; address token1; uint24 fee; int24 lower; int24 upper; uint128 liquidity; uint256 owed0; uint256 owed1; }
    mapping(uint256 => Pos) private _pos;
    uint256 public last;
    int24 public spot;
    int24 public average;
    bool public forgetful; // no price history
    uint256 public skim; // how much worse than the price a trade is, in hundredths of a percent
    int24 public constant tickSpacing = 50;

    constructor() ERC721("Mock positions", "MP") {}

    address public WETH9;
    function setWrapped(address w) external { WETH9 = w; }

    // the pool and its maker
    function factory() external view returns (address) { return address(this); }
    function getPool(address, address, uint24) external view returns (address) { return address(this); }
    function set(int24 spot_, int24 average_, bool forgetful_, uint256 skim_) external { (spot, average, forgetful, skim) = (spot_, average_, forgetful_, skim_); }
    function slot0() external view returns (uint160, int24, uint16, uint16, uint16, uint32, bool) { return (TickPrice.sqrtAt(spot), spot, 0, 1, 1, 0, true); }
    function observe(uint32[] calldata ago) external view returns (int56[] memory t, uint160[] memory s) {
        require(!forgetful, "OLD");
        t = new int56[](2);
        s = new uint160[](2);
        t[1] = int56(average) * int56(uint56(ago[0]));
    }

    // positions
    function positions(uint256 id) external view returns (uint96, address, address, address, uint24, int24, int24, uint128, uint256, uint256, uint128, uint128) {
        Pos memory p = _pos[id];
        return (0, address(0), p.token0, p.token1, p.fee, p.lower, p.upper, p.liquidity, 0, 0, 0, 0);
    }
    function mint(IPositions.MintParams calldata p) external payable returns (uint256 id, uint128 size, uint256 a0, uint256 a1) {
        (uint160 at, uint160 lo, uint160 hi) = (TickPrice.sqrtAt(spot), TickPrice.sqrtAt(p.tickLower), TickPrice.sqrtAt(p.tickUpper));
        size = _size(p.amount0Desired, p.amount1Desired, at, lo, hi);
        (a0, a1) = TickPrice.held(size, at, lo, hi);
        if (a0 > 0) ERC20(p.token0).transferFrom(msg.sender, address(this), a0);
        if (a1 > 0) ERC20(p.token1).transferFrom(msg.sender, address(this), a1);
        id = ++last;
        _pos[id] = Pos(p.token0, p.token1, p.fee, p.tickLower, p.tickUpper, size, 0, 0);
        _mint(p.recipient, id);
    }
    /// @dev Fees somebody earned, for a test to put there.
    function earn(uint256 id, uint256 f0, uint256 f1) external { (_pos[id].owed0, _pos[id].owed1) = (f0, f1); }
    function decreaseLiquidity(IPositions.DecreaseParams calldata d) external payable returns (uint256 a0, uint256 a1) {
        _checkAuthorized(_ownerOf(d.tokenId), msg.sender, d.tokenId);
        Pos storage p = _pos[d.tokenId];
        (a0, a1) = TickPrice.held(d.liquidity, TickPrice.sqrtAt(spot), TickPrice.sqrtAt(p.lower), TickPrice.sqrtAt(p.upper));
        p.liquidity -= d.liquidity;
        (p.owed0, p.owed1) = (p.owed0 + a0, p.owed1 + a1);
    }
    function collect(IPositions.CollectParams calldata c) external payable returns (uint256 a0, uint256 a1) {
        _checkAuthorized(_ownerOf(c.tokenId), msg.sender, c.tokenId);
        Pos storage p = _pos[c.tokenId];
        (a0, a1) = (p.owed0, p.owed1);
        (p.owed0, p.owed1) = (0, 0);
        if (a0 > 0) ERC20(p.token0).transfer(c.recipient, a0);
        if (a1 > 0) ERC20(p.token1).transfer(c.recipient, a1);
    }
    function burn(uint256 id) external payable {
        _checkAuthorized(_ownerOf(id), msg.sender, id);
        require(_pos[id].liquidity == 0 && _pos[id].owed0 == 0 && _pos[id].owed1 == 0, "Not cleared");
        delete _pos[id];
        _burn(id);
    }

    // the router
    function exactInputSingle(ISwapper.ExactInputSingleParams calldata p) external payable returns (uint256 got) {
        ERC20(p.tokenIn).transferFrom(msg.sender, address(this), p.amountIn);
        uint160 at = TickPrice.sqrtAt(spot);
        got = p.tokenIn < p.tokenOut ? TickPrice.worth(p.amountIn, 0, at) : Math.mulDiv(Math.mulDiv(p.amountIn, 1 << 96, at), 1 << 96, at);
        got = (got * (10_000 - skim)) / 10_000;
        ERC20(p.tokenOut).transfer(p.recipient, got);
    }

    function _size(uint256 x, uint256 y, uint160 at, uint160 lo, uint160 hi) private pure returns (uint128) {
        if (at <= lo) return uint128(Math.mulDiv(x, Math.mulDiv(lo, hi, 1 << 96), hi - lo));
        if (at >= hi) return uint128(Math.mulDiv(y, 1 << 96, hi - lo));
        return uint128(Math.min(Math.mulDiv(x, Math.mulDiv(at, hi, 1 << 96), hi - at), Math.mulDiv(y, 1 << 96, at - lo)));
    }
}

/// @dev Wrapped BNB, as simple as it gets.
contract MockWrapped is ERC20 {
    constructor() ERC20("Wrapped", "WBNB") {}
    function deposit() public payable { _mint(msg.sender, msg.value); }
    function withdraw(uint256 amount) external { _burn(msg.sender, amount); (bool ok,) = msg.sender.call{value: amount}(""); require(ok, "no"); }
}

/// @dev An owner that is a contract itself, and may not want plain BNB.
contract MockOwner {
    bool public takes;
    function run(address to, bytes calldata data) external { (bool ok, bytes memory why) = to.call(data); if (!ok) assembly { revert(add(why, 32), mload(why)) } }
    function set(bool takes_) external { takes = takes_; }
    receive() external payable { require(takes, "no thanks"); }
}

/// @dev A coin that calls back while it's being moved, to try and get in twice.
contract MockSneakyCoin is ERC20 {
    RangeKeeper public target;
    uint256 public id;
    bool public blocked;
    constructor() ERC20("Sneaky", "SNK") { _mint(msg.sender, 1e30); }
    function aim(RangeKeeper target_, uint256 id_) external { (target, id) = (target_, id_); }
    function _update(address from, address to, uint256 value) internal override {
        super._update(from, to, value);
        if (address(target) != address(0) && to == address(target)) {
            try target.move(id) returns (uint256) {} catch (bytes memory why) { blocked = bytes4(why) == bytes4(keccak256("ReentrancyGuardReentrantCall()")); }
        }
    }
}
