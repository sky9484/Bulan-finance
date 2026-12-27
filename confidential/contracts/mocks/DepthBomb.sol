// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

interface IWrap {
    function wrap(address to, uint256 amount) external returns (bytes32);
}

interface ISettle {
    function settle(uint32 id, uint8 which, uint64 opened, bytes calldata proof) external;
}

/// @dev Only for tests. It seals nothing many times, so the coin's sealed total has a long history in this transaction, and then settles a
///      payday. Zama allows only so much sealed work in a row, so the payment inside runs into that limit.
contract DepthBomb {
    function go(IWrap money, uint256 times, ISettle moon, uint32 id, uint8 which, uint64 opened, bytes calldata proof) external {
        for (uint256 i; i < times; ++i) money.wrap(address(this), 0);
        moon.settle(id, which, opened, proof);
    }
}
