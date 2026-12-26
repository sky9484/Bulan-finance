// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {Family, IMoon} from "./Family.sol";
import {IInvestorRegistry} from "./interfaces/ITreasury.sol";
import {Moon} from "./Moon.sol";
import {SealedShares} from "./SealedShares.sol";
import {SealedUSDT} from "./SealedUSDT.sol";

/// @title MoonLaunch: publishes the savings that pay at full moon and the family's book in one transaction, and introduces them.
/// @notice It has no other power, and nothing here can be changed later.
contract MoonLaunch {
    Moon public immutable moon;
    Family public immutable family;

    constructor(
        SealedUSDT money,
        SealedShares shares,
        IInvestorRegistry registry,
        address treasury,
        uint16[3] memory fees,
        uint48 counting,
        uint48 fills,
        uint48[2] memory familyTimes,
        uint48[] memory nights,
        Moon.Fund[] memory funds
    ) {
        family = new Family(registry, familyTimes[0], familyTimes[1]);
        moon = new Moon(money, shares, family, treasury, fees, counting, fills, nights, funds);
        family.setMoon(IMoon(address(moon)));
    }
}
