// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @title TickPrice: the sums behind a price range, the same ones PancakeSwap and Uniswap v3 use.
/// @dev Prices are square roots with 96 bits after the point, as the pools keep them.
library TickPrice {
    int24 internal constant MAX_TICK = 887272;
    uint256 private constant Q96 = 1 << 96;

    error NoSuchTick();

    /// @notice The square root of 1.0001^tick, times 2^96, exactly as a pool works it out.
    function sqrtAt(int24 tick) internal pure returns (uint160) {
        uint256 n = tick < 0 ? uint256(-int256(tick)) : uint256(int256(tick));
        if (n > uint256(int256(MAX_TICK))) revert NoSuchTick();
        uint256 r = n & 0x1 != 0 ? 0xfffcb933bd6fad37aa2d162d1a594001 : 1 << 128;
        unchecked {
            if (n & 0x2 != 0) r = (r * 0xfff97272373d413259a46990580e213a) >> 128;
            if (n & 0x4 != 0) r = (r * 0xfff2e50f5f656932ef12357cf3c7fdcc) >> 128;
            if (n & 0x8 != 0) r = (r * 0xffe5caca7e10e4e61c3624eaa0941cd0) >> 128;
            if (n & 0x10 != 0) r = (r * 0xffcb9843d60f6159c9db58835c926644) >> 128;
            if (n & 0x20 != 0) r = (r * 0xff973b41fa98c081472e6896dfb254c0) >> 128;
            if (n & 0x40 != 0) r = (r * 0xff2ea16466c96a3843ec78b326b52861) >> 128;
            if (n & 0x80 != 0) r = (r * 0xfe5dee046a99a2a811c461f1969c3053) >> 128;
            if (n & 0x100 != 0) r = (r * 0xfcbe86c7900a88aedcffc83b479aa3a4) >> 128;
            if (n & 0x200 != 0) r = (r * 0xf987a7253ac413176f2b074cf7815e54) >> 128;
            if (n & 0x400 != 0) r = (r * 0xf3392b0822b70005940c7a398e4b70f3) >> 128;
            if (n & 0x800 != 0) r = (r * 0xe7159475a2c29b7443b29c7fa6e889d9) >> 128;
            if (n & 0x1000 != 0) r = (r * 0xd097f3bdfd2022b8845ad8f792aa5825) >> 128;
            if (n & 0x2000 != 0) r = (r * 0xa9f746462d870fdf8a65dc1f90e061e5) >> 128;
            if (n & 0x4000 != 0) r = (r * 0x70d869a156d2a1b890bb3df62baf32f7) >> 128;
            if (n & 0x8000 != 0) r = (r * 0x31be135f97d08fd981231505542fcfa6) >> 128;
            if (n & 0x10000 != 0) r = (r * 0x9aa508b5b7a84e1c677de54f3e99bc9) >> 128;
            if (n & 0x20000 != 0) r = (r * 0x5d6af8dedb81196699c329225ee604) >> 128;
            if (n & 0x40000 != 0) r = (r * 0x2216e584f5fa1ea926041bedfe98) >> 128;
            if (n & 0x80000 != 0) r = (r * 0x48a170391f7dc42444e8fa2) >> 128;
        }
        if (tick > 0) r = type(uint256).max / r;
        return uint160((r >> 32) + (r % (1 << 32) == 0 ? 0 : 1));
    }

    /// @notice What a position of this size holds at a price, rounded down.
    function held(uint128 size, uint160 at, uint160 lo, uint160 hi) internal pure returns (uint256 a0, uint256 a1) {
        uint160 mid = at < lo ? lo : at > hi ? hi : at;
        if (mid < hi) a0 = Math.mulDiv(uint256(size) << 96, hi - mid, hi) / mid;
        if (mid > lo) a1 = Math.mulDiv(size, mid - lo, Q96);
    }

    /// @notice Both amounts, counted in the second coin.
    function worth(uint256 a0, uint256 a1, uint160 at) internal pure returns (uint256) {
        return a1 + Math.mulDiv(Math.mulDiv(a0, at, Q96), at, Q96);
    }
}
