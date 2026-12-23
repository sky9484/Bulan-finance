// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";

/// @title Certificates: prove you hold at least a figure, and show nobody the balance.
/// @notice The holder picks one reader and one figure. The contract compares the figure with the holder's sealed balance
///         while both are encrypted. What comes out is a sealed yes or no that only those two wallets can open.
///
///         Public: that these two wallets share a certificate, and when. Sealed: the figure and the answer.
///         Never revealed to anyone, the reader included: the balance.
abstract contract Certificates {
    struct Certificate {
        address holder;
        address reader;
        uint48 issuedAt;
        uint64 price; // what one unit was worth when it was issued, six decimals
        euint64 figure; // sealed: the holder and the reader can open it
        ebool answer; // sealed: the holder and the reader can open it
    }

    /// @notice The most certificates one call to {certificatesBy} or {certificatesFor} returns.
    uint256 public constant PAGE = 50;

    Certificate[] private _certificates;
    mapping(address => uint256[]) private _issuedBy;
    mapping(address => uint256[]) private _sentTo;

    /// @notice The figure and the answer are never in the event. The two wallets are.
    event CertificateIssued(uint256 indexed id, address indexed holder, address indexed reader);

    error BadReader(address reader);

    /// @notice Prove to `reader` that what you hold here is worth at least a sealed figure.
    /// @dev    True at this block and this price only. The money can move straight afterwards. Access can't be taken back.
    function issueCertificate(address reader, externalEuint64 figure, bytes calldata proof) external returns (uint256 id) {
        if (reader == address(0) || reader == msg.sender) revert BadReader(reader);

        (euint64 worth, uint64 price) = _worth(msg.sender);
        euint64 target = FHE.fromExternal(figure, proof);
        ebool answer = FHE.ge(worth, target);

        FHE.allowThis(target);
        FHE.allow(target, msg.sender);
        FHE.allow(target, reader);
        FHE.allowThis(answer);
        FHE.allow(answer, msg.sender);
        FHE.allow(answer, reader);

        id = _certificates.length;
        _certificates.push(Certificate(msg.sender, reader, uint48(block.timestamp), price, target, answer));
        _issuedBy[msg.sender].push(id);
        _sentTo[reader].push(id);
        emit CertificateIssued(id, msg.sender, reader);
    }

    function certificate(uint256 id) external view returns (Certificate memory) {
        return _certificates[id];
    }

    /// @notice The newest certificates `holder` issued, newest first.
    function certificatesBy(address holder) external view returns (uint256[] memory) {
        return _newest(_issuedBy[holder]);
    }

    /// @notice The newest certificates sent to `reader`, newest first. Anyone can send you one, so only the last
    ///         {PAGE} come back: nobody can bury your list so deep that it can't be read.
    function certificatesFor(address reader) external view returns (uint256[] memory) {
        return _newest(_sentTo[reader]);
    }

    /// @dev What `holder` has here in dollars with six decimals, still sealed, and the price used for one unit.
    function _worth(address holder) internal virtual returns (euint64 worth, uint64 price);

    function _newest(uint256[] storage all) private view returns (uint256[] memory page) {
        uint256 n = all.length;
        page = new uint256[](n < PAGE ? n : PAGE);
        for (uint256 i; i < page.length; ++i) page[i] = all[n - 1 - i];
    }
}
