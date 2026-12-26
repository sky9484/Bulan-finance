// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/contracts/interfaces/IERC20.sol";
import {AuditBook} from "./AuditBook.sol";
import {IChecks, Papers} from "./Papers.sol";
import {SealedDollar} from "./SealedDollar.sol";

/// @title SecondLaunch: publishes a second sealed dollar coin, the auditors' book and the sealed papers in one transaction, and
///        remembers where they are.
/// @notice It has no other power, and nothing here can be changed later.
contract SecondLaunch {
    SealedDollar public immutable coin;
    AuditBook public immutable book;
    Papers public immutable papers;

    constructor(
        IERC20 plain,
        string memory name,
        string memory symbol,
        IChecks registry,
        uint48 notice,
        address[] memory auditors,
        bytes2[] memory countries,
        string[] memory names
    ) {
        coin = new SealedDollar(plain, name, symbol);
        book = new AuditBook(registry, notice, auditors, countries, names);
        papers = new Papers(registry);
    }
}
