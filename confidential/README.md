# Private contracts, built with Zama

Encrypted balances, private orders for funds and for a vault, yes-or-no certificates, and the key to the assistant's memory, on BNB Smart Chain testnet. [What stays encrypted, and who can open it](../docs/PRIVACY.md) explains the promises. This page is for building, testing and publishing.

| Contract | What it does |
|---|---|
| `SealedUSDT` | Test USDT with encrypted balances and transfers (ERC-7984), backed one for one. Issues certificates |
| `SealedUnits` | The same for the units of one fund. Only approved wallets can receive them. The fund's registrar can read balances |
| `PrivateDesk` | The rules every batch follows: a time window, at least 3 real orders, and a way back when something fails |
| `BuyDesk` | Many sealed USDT orders in, one ordinary fund order, sealed units out |
| `ExitDesk` | Many sealed withdrawals in, one payment from the trustee, sealed USDT out |
| `SealedShares` | Shares of the Stablecoin Vault with encrypted balances. No owner and no registrar: only the holder can read them. Issues certificates, worked out in USDT |
| `VaultDesk` | Orders in and out of that vault, in one batch. Both sides pay each other while everything is sealed, and only the difference opens |
| `PrivateVaultLaunch` | Publishes those two in one transaction |
| `SealedDollar` | `SealedUSDT` for any other dollar with six decimals, such as USDC |
| `AuditBook` | Who may ask to see sealed amounts, and what they asked. It opens nothing: a yes is the person's own signature on Zama's access list |
| `SecondLaunch` | Publishes sealed USDC and the auditors' book in one transaction |
| `Certificates` | "Do I hold at least this much?", compared while encrypted, and answered to one reader |
| `MemoryBook` | Where each wallet's encrypted assistant file is, and the key that opens it |

They work with the fund and vault contracts in `../contracts` as those are today. Nothing there had to change.

## Test

You need Node 22 or newer.

```bash
cd contracts && npm ci    # the fund contracts these tests run against
cd ../confidential && npm ci
npm test                                     # 126 passing, on a local chain with Zama's test stack
```

After changing a contract, run `npm run build`. It also refreshes `web/src/config/private-contracts.json`, which the Publish page uses.

## On BNB testnet

Published from the owner's MetaMask between 25 and 27 December 2026. Each one was created with the code `npm run build` makes (for the assistant's memory, only the fingerprint of its comments differs) and the rules below: 3 people per batch, open 5 minutes, and an order the fund refuses for a day is given back.

| Contract | Address |
|---|---|
| Sealed USDT | [`0x6F316CAE2cdceeEe26c878EfC5C304084A3C3475`](https://testnet.bscscan.com/address/0x6F316CAE2cdceeEe26c878EfC5C304084A3C3475) |
| Assistant's memory | [`0x8dEE7460D2a26572A2078ee5bC4618E26D6CfDb1`](https://testnet.bscscan.com/address/0x8dEE7460D2a26572A2078ee5bC4618E26D6CfDb1) |
| Money Market Fund, sealed units | [`0xe991d6d93450c21418a430d36d70FEFF10C7022E`](https://testnet.bscscan.com/address/0xe991d6d93450c21418a430d36d70FEFF10C7022E) |
| Money Market Fund, buying desk | [`0xe8782F088165F07266D82187e87edCd01512FCE4`](https://testnet.bscscan.com/address/0xe8782F088165F07266D82187e87edCd01512FCE4) |
| Money Market Fund, withdrawal desk | [`0x0cF4a8d03d5e6B34202392E79241E03f3aDe52f8`](https://testnet.bscscan.com/address/0x0cF4a8d03d5e6B34202392E79241E03f3aDe52f8) |
| Shariah Income Fund, sealed units | [`0x0D7BdC935631D8760dc683Df9Acb8624426a13Cb`](https://testnet.bscscan.com/address/0x0D7BdC935631D8760dc683Df9Acb8624426a13Cb) |
| Shariah Income Fund, buying desk | [`0x3bBaAe231Acbfd601d66A3a39063A2d83A0504C8`](https://testnet.bscscan.com/address/0x3bBaAe231Acbfd601d66A3a39063A2d83A0504C8) |
| Shariah Income Fund, withdrawal desk | [`0x30299b4c8A0107E37d2F3172a1785Bc9D7AF6710`](https://testnet.bscscan.com/address/0x30299b4c8A0107E37d2F3172a1785Bc9D7AF6710) |
| Government Bond Fund, sealed units | [`0xB72FE84804F3D560b3b08B92921f7B30CD266fc7`](https://testnet.bscscan.com/address/0xB72FE84804F3D560b3b08B92921f7B30CD266fc7) |
| Government Bond Fund, buying desk | [`0x82AA88447A6428F95a3441eF8986C58D619550ed`](https://testnet.bscscan.com/address/0x82AA88447A6428F95a3441eF8986C58D619550ed) |
| Government Bond Fund, withdrawal desk | [`0xc0FC11D395f84d6b98389a5ABa1c9f471f8E6BF2`](https://testnet.bscscan.com/address/0xc0FC11D395f84d6b98389a5ABa1c9f471f8E6BF2) |
| Stablecoin Vault, sealed shares | [`0x337D65fC0773D57140e3af2816232A81cfb6Eaf6`](https://testnet.bscscan.com/address/0x337D65fC0773D57140e3af2816232A81cfb6Eaf6) |
| Stablecoin Vault, private desk | [`0xf71CD265D77595B4ac4DE54F673B2d0B0E03d6eA`](https://testnet.bscscan.com/address/0xf71CD265D77595B4ac4DE54F673B2d0B0E03d6eA) |
| Sealed USDC | [`0xCE520faD28eF1E582B6c124D2BaB9782c2Aa6aC4`](https://testnet.bscscan.com/address/0xCE520faD28eF1E582B6c124D2BaB9782c2Aa6aC4) |
| USDC Vault, sealed shares | [`0x797C7d3CB92CDEdb7c1215cfac0d12Df6353Df2f`](https://testnet.bscscan.com/address/0x797C7d3CB92CDEdb7c1215cfac0d12Df6353Df2f) |
| USDC Vault, private desk | [`0xA0725f6cFdF860811864E4c265d6a9A141495bbe`](https://testnet.bscscan.com/address/0xA0725f6cFdF860811864E4c265d6a9A141495bbe) |
| Auditors' book | [`0x80b4d5679a73DA44BE813a8499Bcb34268BA1456`](https://testnet.bscscan.com/address/0x80b4d5679a73DA44BE813a8499Bcb34268BA1456) |
| Papers | [`0x49A76dB30E24c86b35ee9879159a786562117b61`](https://testnet.bscscan.com/address/0x49A76dB30E24c86b35ee9879159a786562117b61) |
| Payday (`Moon`) | [`0xA0798Be7E6F5eDcdCd72e64f702Ebc08eC22C902`](https://testnet.bscscan.com/address/0xA0798Be7E6F5eDcdCd72e64f702Ebc08eC22C902) |
| Family | [`0xE25463D55E044F4aDe7d5Ef415b36F7469194e49`](https://testnet.bscscan.com/address/0xE25463D55E044F4aDe7d5Ef415b36F7469194e49) |

The vault's two were made together by [`PrivateVaultLaunch`](https://testnet.bscscan.com/address/0xE9E4d95e0AfbC284740Bdc8E1b991CE054320a5a), with **Publish the private vault** on the same Publish page. Their [first batch](../docs/PRIVACY.md#the-vaults-first-batch) ran on 27 December.

The last seven went on testnet on 27 December, with **Everything that's left** on the Publish page. It took three confirmations, 22,072,385 gas, and 0.022 test BNB at the 1 gwei MetaMask picked:

| Confirmation | What it made |
|---|---|
| [`SecondLaunch`](https://testnet.bscscan.com/tx/0x0bfdea8050e9efd12e773bbbe7f13661152fc31027d6a58c9d6aa39caeb7d7a9) | `SealedDollar` (sealed USDC), `AuditBook` (who may ask) and `Papers` (five sealed drawers) |
| [`PrivateVaultLaunch`](https://testnet.bscscan.com/tx/0xf304145f3c0551305dad315b2a27029c87d137fa776965edebdc2c2dabb3bb24) | Sealed shares and a desk for the USDC Vault, the same code as for the Stablecoin Vault |
| [`MoonLaunch`](https://testnet.bscscan.com/tx/0x85838c784111680021b31003fa505d71713ca87f5e81a1da1d7a26e7a80fd0a1) | `Family` (who may collect after a long silence) and `Moon` (sealed savings and the full-moon payday) |

None of them has an owner, except that `AuditBook` and `Papers` ask the funds' own investor list who may decide on auditors and check papers. On testnet a quiet moon lasts ten minutes, and there's a practice payday every evening.

On 28 December, corrected contracts took the place of some of these. Our own review had found weak spots, and nobody had used them yet. [What was wrong](../docs/PRIVACY.md#a-weak-spot-in-the-first-payday-contract). With **Corrected contracts** on the Publish page it took five confirmations and 27,800,691 gas:

| Confirmation | What it made |
|---|---|
| [`MoonLaunch`](https://testnet.bscscan.com/tx/0x0d44f55041ad7e0f6a443a47eaec08a5784f5d001f865d9afc5c50c8cbf9b2ed) | `Family` and `Moon`, both corrected |
| [`AuditBook`](https://testnet.bscscan.com/tx/0xafb73654217614b2b9714791e07c379921dbdd376720e01a359bf1990277010a) | The auditors' book, corrected |
| [`RangeKeeper`](https://testnet.bscscan.com/tx/0x3dacce81eda2b6e65add3aedc0da3adf0da4e8d07169705a9fa6cb0716525f58) | The helper that moves pool ranges, corrected |
| [`VaultLaunch`](https://testnet.bscscan.com/tx/0x8cf6675c870735678804b7701e8777226cfe7e4e21f47456e4139acae25e3920) | The USDC, Bitcoin, BNB and Solana vaults, which dust can't block any more |
| [`PrivateVaultLaunch`](https://testnet.bscscan.com/tx/0x5ee3bf62e72db0c53a57cde8a72a4b268060ed74c23b304eeb4fbca0ec21ad1b) | Sealed shares and a desk for the new USDC vault |

The table at the top has the new addresses.

Every fund's three contracts belong to the set of funds published on 25 December. The three made before them belonged to the first set, and nothing uses them.

## Publish on BNB testnet

Both ways need a wallet with a little test BNB from https://www.bnbchain.org/en/testnet-faucet. The first fund takes 6 transactions and about 14 million gas, and switches the private side on. In MetaMask it cost 0.0136 test BNB. Each fund after it takes 4 more, about 10 million gas.

**From MetaMask, with no key in any file.** Run the web app on your own computer, open `http://localhost:3000/app/setup` and press **Publish**. If you stop halfway, press it again later and it carries on. The page then shows the addresses to put in `web/src/config/private.bscTestnet.json`. It only works on your own computer.

**From a terminal.** Set `DEPLOYER_PRIVATE_KEY` in your own shell, never in a file here, then:

```bash
npm run deploy       # writes web/src/config/private.bscTestnet.json
```

**A new set of funds needs its own private contracts**, because they belong to one set. **Publish my own funds** on the same page does that for the Money Market Fund. Sealed USDT and the assistant's memory stay as they are.

The publishing wallet becomes each fund's **registrar**, so it can read sealed fund units. Set `REGISTRAR` to name another wallet.

Build the web app again afterwards. Every private screen, the landing page and the assistant switch from "Coming next" to "Testnet" by themselves.

## Good to know

- **Buying a fund in private needs a fresh fund price**, no older than 7 days, and at least three different wallets. The vault needs three wallets and no price from us, because its share price is on the chain.
- **A closed batch needs Zama's proof**, to finish it or to give the money back. Until a batch closes, anyone in it can leave without Zama's help.
- **Nothing here can be upgraded, and the desks have no owner.** To change a rule, publish new contracts.
- **Open at the door, sealed inside.** Every desk takes one sealed coin, ours, and compares its address. A sealed coin from another app is refused, even one with the same name and code. [`door.test.ts`](test/door.test.ts) keeps it that way.
- **A desk only ever pays the wallet that sent the order,** whoever presses the button. So one person can hand a whole batch out. Zama's limits allow six wallets in one transaction, next to opening the batch. More go in a second one.
- **Encrypted transfers don't fail when you send too much.** They move an encrypted zero, so the chain can't tell anyone that you were short. The app checks first.
- **One reading permission covers ten contracts at most.** Zama's kit splits a longer list by itself, and the person signs once for every ten. `MemoryBook` always has its own.
- `@openzeppelin/confidential-contracts` is pinned to 0.5.3. Read its changelog before moving it.
