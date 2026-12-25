// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @dev For tests only: a coin with any number of decimals that anyone can make.
contract MockCoin is ERC20 {
    uint8 private immutable _places;
    constructor(uint8 places) ERC20("Mock coin", "MOCK") { _places = places; }
    function decimals() public view override returns (uint8) { return _places; }
    function make(address to, uint256 amount) external { _mint(to, amount); }
}

/// @dev For tests only: one Venus market, with savings, loans and interest. The same tests also run against the real Venus, on a copy of BNB testnet.
contract MockMarket {
    MockVenus public immutable venus;
    MockCoin public immutable underlying;
    uint256 public immutable rate;
    mapping(address => uint256) public tokens;
    mapping(address => uint256) private _shares;
    uint256 public index = 1e18;
    uint256 private _next = 1e18;
    uint256 public refuse;

    constructor(MockVenus venus_, uint8 places) {
        venus = venus_;
        underlying = new MockCoin(places);
        rate = 2 * 10 ** (uint256(places) + 8);
    }

    // for a test to set things up
    function save(address who, uint256 amount) external { tokens[who] += amount * 1e18 / rate; underlying.make(address(this), amount); }
    function lend(address who, uint256 amount) external { _shares[who] += amount * 1e18 / index; }
    /// @dev Interest that only shows once somebody asks for it, as on Venus.
    function grow(uint256 bps) external { _next = index * (10_000 + bps) / 10_000; }
    function setRefuse(uint256 code) external { refuse = code; }

    function owedBy(address who) public view returns (uint256) { return Math.mulDiv(_shares[who], index, 1e18, Math.Rounding.Ceil); }
    function savedBy(address who) public view returns (uint256) { return tokens[who] * rate / 1e18; }
    function accrueInterest() external returns (uint256) { index = _next; return 0; }
    function getAccountSnapshot(address who) external view returns (uint256, uint256, uint256, uint256) { return (0, tokens[who], owedBy(who), rate); }
    function redeemUnderlyingBehalf(address who, uint256 amount) external returns (uint256) {
        require(venus.approvedDelegates(who, msg.sender), "not an approved delegate");
        if (refuse != 0) return refuse;
        tokens[who] -= Math.mulDiv(amount, 1e18, rate, Math.Rounding.Ceil);
        (,, uint256 short) = venus.getBorrowingPower(who);
        require(short == 0, "comptroller rejection");
        underlying.transfer(msg.sender, amount);
        return 0;
    }
    function repayBorrowBehalf(address who, uint256 amount) external returns (uint256) {
        require(amount <= owedBy(who), "more than owed");
        underlying.transferFrom(msg.sender, address(this), amount);
        _shares[who] = amount == owedBy(who) ? 0 : _shares[who] - Math.min(_shares[who], amount * 1e18 / index);
        return 0;
    }
}

/// @dev For tests only: Venus's rule book and price list in one.
contract MockVenus {
    struct Facts { bool listed; uint256 lends; uint256 sells; uint256 price; }
    mapping(address => Facts) private _facts;
    MockMarket[] private _list;
    mapping(address => mapping(address => bool)) public approvedDelegates;
    address public unreadable;

    function add(uint8 places, uint256 lends, uint256 sells, uint256 price) external { MockMarket m = new MockMarket(this, places); _list.push(m); _facts[address(m)] = Facts(true, lends, sells, price); }
    function at(uint256 i) external view returns (MockMarket) { return _list[i]; }
    function setPrice(address market, uint256 price) external { _facts[market].price = price; }
    /// @dev This account can't be read any more, whatever the reason.
    function setUnreadable(address who) external { unreadable = who; }

    function updateDelegate(address helper, bool on) external { approvedDelegates[msg.sender][helper] = on; }
    function markets(address market) external view returns (bool, uint256, bool, uint256, uint256, uint96, bool) { Facts memory f = _facts[market]; return (f.listed, f.lends, false, f.sells, 11e17, 0, true); }
    function oracle() external view returns (address) { return address(this); }
    function getUnderlyingPrice(address market) external view returns (uint256) { return _facts[market].price; }
    function getEffectiveLtvFactor(address, address market, uint8 kind) external view returns (uint256) { return kind == 0 ? _facts[market].lends : _facts[market].sells; }
    function getAccountLiquidity(address who) external view returns (uint256, uint256, uint256) { return _sum(who, true); }
    function getBorrowingPower(address who) external view returns (uint256, uint256, uint256) { return _sum(who, false); }
    function _sum(address who, bool sale) private view returns (uint256 code, uint256 left, uint256 short) {
        require(who != unreadable, "invalid resilient oracle price");
        uint256 backs;
        uint256 owes;
        for (uint256 i; i < _list.length; ++i) {
            Facts memory f = _facts[address(_list[i])];
            backs += _list[i].savedBy(who) * f.price / 1e18 * (sale ? f.sells : f.lends) / 1e18;
            owes += _list[i].owedBy(who) * f.price / 1e18;
        }
        return backs > owes ? (uint256(0), backs - owes, uint256(0)) : (uint256(0), uint256(0), owes - backs);
    }
}

/// @dev For tests only: a swap contract that can be honest, dear, or a thief.
contract MockSwapper {
    MockVenus private immutable _venus;
    constructor(MockVenus venus) { _venus = venus; }

    /// @dev Sells everything it was sent, `tilt` hundredths of a percent off Venus's price, and sends what it buys to `to`.
    function swap(MockMarket from, MockMarket into, address to, int256 tilt) public {
        MockCoin coin = from.underlying();
        uint256 has = coin.balanceOf(address(this));
        coin.transfer(address(1), has);
        into.underlying().make(to, has * _venus.getUnderlyingPrice(address(from)) / _venus.getUnderlyingPrice(address(into)) * uint256(10_000 + tilt) / 10_000);
    }
    /// @dev Sells most of it, and gives some of the coin back.
    function swapSome(MockMarket from, MockMarket into, address to, int256 tilt, uint256 back) external { from.underlying().transfer(to, back); swap(from, into, to, tilt); }
    /// @dev Tries to get back in while the money is on its way.
    function again(address keeper, bytes calldata call) external { (bool ok, bytes memory said) = keeper.call(call); if (!ok) assembly { revert(add(said, 32), mload(said)) } }
    function no() external pure { revert("no"); }
}
