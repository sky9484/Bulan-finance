// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint256, externalEuint256} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title MemoryBook: where each wallet keeps the key to its assistant's memory.
/// @notice Chats and notes are encrypted in the owner's browser with a new random key, and the encrypted file goes to
///         public storage. This contract remembers two things for each wallet: where the newest file is, and its key,
///         sealed so that only that wallet can open it.
///
///         Public: that a wallet saved a memory, when, and where the encrypted file is.
///         Sealed: the key, and so everything in the file.
///         The contract has no owner, holds no money, and nobody can read or replace another wallet's memory.
contract MemoryBook is ZamaBscConfig {
    struct Memory {
        euint256 key; // sealed: only the owner can open it
        bytes32 file; // the file's id where it is stored
        uint48 savedAt;
        uint32 version; // goes up with every save, and never back
        uint8 place; // which storage network has the file: 1 is Walrus, 2 is BNB Greenfield
    }

    mapping(address => Memory) private _memories;

    event MemorySaved(address indexed owner, uint32 version, uint8 place, bytes32 file);
    event MemoryForgotten(address indexed owner, uint32 version);

    /// @notice You're saving over something newer than what you last read. Open the newest copy first.
    error NewerCopyExists(uint32 version);
    error NoFile();
    error NothingSaved();

    /// @notice Point your wallet at a new encrypted file, and seal the key that opens it.
    /// @param  place   which storage network has it. The contract only passes this on: it can't check the file is there
    /// @param  file    the file's id on that network
    /// @param  key     the file's key, encrypted in the owner's browser for this contract and this wallet
    /// @param  proof   Zama's proof that the encrypted key is well formed and came from this wallet
    /// @param  basedOn the version this file was made from, so two open tabs can't silently undo each other
    function save(uint8 place, bytes32 file, externalEuint256 key, bytes calldata proof, uint32 basedOn) external {
        if (file == bytes32(0)) revert NoFile();
        Memory storage m = _memories[msg.sender];
        if (basedOn != m.version) revert NewerCopyExists(m.version);

        euint256 sealedKey = FHE.fromExternal(key, proof);
        FHE.allowThis(sealedKey); // Zama only opens a value for a wallet through a contract that may use it too
        FHE.allow(sealedKey, msg.sender);

        uint32 version = basedOn + 1;
        _memories[msg.sender] = Memory(sealedKey, file, uint48(block.timestamp), version, place);
        emit MemorySaved(msg.sender, version, place, file);
    }

    /// @notice Drop the link and the key. The encrypted file stays in storage until its time runs out, unreadable to others.
    function forget() external {
        Memory storage m = _memories[msg.sender];
        if (m.file == bytes32(0)) revert NothingSaved();
        uint32 version = m.version + 1;
        delete _memories[msg.sender];
        _memories[msg.sender].version = version;
        emit MemoryForgotten(msg.sender, version);
    }

    /// @notice What this contract keeps for `owner`. `key` is a sealed value: it says nothing unless you're the owner.
    function memoryOf(address owner) external view returns (Memory memory) {
        return _memories[owner];
    }
}
