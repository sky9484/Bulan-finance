// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {AuditBook} from "./AuditBook.sol";
import {SealedDollar} from "./SealedDollar.sol";

/// @title SecondLaunch: publishes a second sealed dollar coin and the auditors' book in one transaction, and remembers where they are.
/// @notice It has no other power, and nothing here can be changed later.
contract SecondLaunch {
    SealedDollar public immutable coin;
    AuditBook public immutable book;

    constructor(IERC20 plain, string memory name, string memory symbol, IAccessControl registry, address[] memory auditors, string[] memory names) {
        coin = new SealedDollar(plain, name, symbol);
        book = new AuditBook(registry, auditors, names);
    }
}
