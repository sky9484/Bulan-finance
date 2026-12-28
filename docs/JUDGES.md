# For judges of the Zama track

**Buy a tokenized fund without showing how much.** Orders are encrypted in the browser and added up while they stay encrypted. Only the total opens. Everything here runs on BNB Smart Chain testnet, with test money.

**Or earn in a vault the same way.** People going in and people coming out pay each other while every amount is sealed, and only the difference opens. Its first batch ran on BNB testnet on 27 December 2026: two wallets in, one out, and [one figure opened](PRIVACY.md#the-vaults-first-batch), 45.00 USDT.

## One minute, no wallet

Open `/try` on the site. It's also in the footer, as **Try without a wallet**.

1. **Seal an amount.** Zama's kit encrypts it in your browser, for our live contract. This is real.
2. **Send the order.** Our live contracts run all of it on BNB testnet's newest block: free test USDT, sealing, the demo check, the sealed order. It's one read (`eth_call`), so nothing is saved. At the end it tries to close the batch early, and the contract refuses.
3. **Try to read them.** Ask Zama to open the first batch. It refuses four orders and opens one total, 1,620 USDT. This is real too.

The amount you type is never in a call. [A test](../web/src/lib/tryout.test.ts) checks that.

Then open [the transaction that revealed that total](https://testnet.bscscan.com/tx/0x0640a3da2d32a38d9cca93b943eeb69a882e90926188fbea7e4a805c2a4e05b8) and look for what any one person ordered. It isn't there.

## Five minutes, one wallet

You need MetaMask and a little test BNB, from [BNB Chain](https://www.bnbchain.org/en/testnet-faucet), [QuickNode](https://faucet.quicknode.com/binance-smart-chain/bnb-testnet) or [Chainstack](https://faucet.chainstack.com/bnb-testnet-faucet).

1. **Seal.** Open **Private**, press **Get 10,000 test USDT**, then seal 1,000. That amount shows once, because plain coins move. From then on everyone else sees code where your balance is.
2. **Certificate.** Prove you hold at least 500, to a second address of yours. Switch to it and open **Sent to you**. It says yes. It never says 1,000.
3. **Private order.** On the Money Market Fund, send a sealed order. A batch needs three different wallets. If two are waiting already, yours is the third and you can close it at once. If not, you can take your order back. The one who closes a batch hands everybody their part in the same step.

The first encryption downloads about 5 MB from Zama and takes around 15 seconds in Chrome or Edge. After that it takes about 5.

## What's new

All of this went on BNB testnet on 27 December 2026, in [three](https://testnet.bscscan.com/tx/0x0bfdea8050e9efd12e773bbbe7f13661152fc31027d6a58c9d6aa39caeb7d7a9) [confirmations](https://testnet.bscscan.com/tx/0xf304145f3c0551305dad315b2a27029c87d137fa776965edebdc2c2dabb3bb24) [from the owner's wallet](https://testnet.bscscan.com/tx/0x85838c784111680021b31003fa505d71713ca87f5e81a1da1d7a26e7a80fd0a1). Our own review then found weak spots, so on 28 December corrected contracts took the place of [payday and family](https://testnet.bscscan.com/tx/0x0d44f55041ad7e0f6a443a47eaec08a5784f5d001f865d9afc5c50c8cbf9b2ed), [the auditors' book](https://testnet.bscscan.com/tx/0xafb73654217614b2b9714791e07c379921dbdd376720e01a359bf1990277010a) and [the USDC Vault's private side](https://testnet.bscscan.com/tx/0x5ee3bf62e72db0c53a57cde8a72a4b268060ed74c23b304eeb4fbca0ec21ad1b). We've run every part of it from start to end on a local Zama chain, in real browsers. On testnet it's live, and hasn't been used yet.

- **Payday, every full moon.** People keep sealed savings, and each says where the interest goes. On the night, the contract works out everybody's interest **while it's sealed**, adds it up by destination and opens one total for each. Three people have to share a destination. If they don't, no interest is shown and it stays in. Prices use powers of two, because Zama can shift a sealed number for a thirtieth of what dividing it costs. That's what lets one transaction count four people, and another pay six ([measured here](../confidential/test/moonlimits.test.ts)).
- **Family.** Up to eight heirs and a last place, such as a custodian. Only fingerprints of their wallets are on the chain. The amounts stay sealed all the way: each heir's part is worked out and handed over while it's sealed. In the first version our own treasury could work out a payday or an inheritance from the fee it receives. We found that ourselves on 27 December, before anybody used it, and the corrected contract has been on testnet since 28 December. [The whole story](PRIVACY.md#a-weak-spot-in-the-first-payday-contract).
- **Papers.** Five answers, each in its own contract drawer, so sharing one doesn't share the others. "Over 18" is worked out from a sealed birthday, so an auditor can get the yes without the date. A checker looks once and writes down only "checked, until this date". Made-up people only.
- **Auditors by country.** Anyone can apply, and the ones already there have their say. [How that works](PRIVACY.md#sharing-with-an-auditor).

**To see one yourself:** open **Payday** and put 100 test USDT in. There's a practice payday every evening at 12:17 UTC until the full moon of 22 January 2027. Name a second wallet of yours under **Family**. On testnet a quiet moon lasts ten minutes, so you can watch the whole plan in an afternoon.

## Would it break if the data were public?

Yes. A fund has to receive a real payment, and a payment shows its size. So somebody has to add up the orders first. On a server, that somebody reads every amount. Here a contract adds them without reading them. With public amounts there's no reason to wait for others and share one total, and a certificate that says "holds at least 500" proves nothing new.

## Who can open what

| | Who |
|---|---|
| Your order | You |
| Your sealed USDT | You, and an auditor we accept, if you press Share |
| Your sealed fund units | You, an auditor if you press Share, and the fund's registrar. **On testnet the registrar is a wallet of ours** |
| Your sealed vault shares | You, and an auditor if you press Share. There is no registrar |
| How many orders were big enough to count | Nobody |
| A certificate's figure, and its yes or no | The two wallets on it |
| The batch's total, or for the vault the difference between both ways | Everyone, once it opens |

**Private isn't untraceable.** Money comes in and goes out in the open, another app's sealed coins are refused, and an order is only paid to the wallet that sent it. When something goes wrong, an auditor on our list can ask, and the person decides. We can't open anything for them. [How that works](PRIVACY.md#sharing-with-an-auditor).

Wallet addresses, times, which fund, and amounts at the moment of sealing are public. [PRIVACY.md](PRIVACY.md) has the whole list, with what an attacker could still work out.

## The hard part

OpenZeppelin's `BatcherConfidential` lets anyone close a batch at any time, and its notes tell builders to add their own limits. With one order inside, the "total" would be that person's amount. [`PrivateDesk`](../confidential/contracts/PrivateDesk.sol) adds three:

1. A batch stays open for 5 minutes after its first order.
2. It needs 3 different wallets.
3. It counts only orders of at least 1 USDT, and it counts them while they're encrypted. So nobody can use empty orders to expose somebody: if fewer than 3 are real, the total opens as zero and everyone can take their money back.

The desks have no owner, so nobody can loosen this while orders wait.

**In and out, settled against each other while encrypted.** A vault has people coming and going at once. [`VaultDesk`](../confidential/contracts/VaultDesk.sol) takes both in one batch. When it closes, it works out what the leavers are owed at the vault's share price, compares that with what's coming in, and asks Zama to open only the gap. If 650 comes in and 300 goes out, the public sees 350 and never 650 or 300.

- It compares and picks a side without learning which side is bigger, so at most one of the two figures it opens isn't zero.
- A sealed transfer that's one unit short moves nothing at all. So every sum is rounded in the desk's favour, by about a millionth of a USDT or a share, and [a test](../confidential/test/vaultsums.test.ts) checks 100,000 made-up batches for a promise it couldn't keep.
- What it does with the vault either happens completely or is undone. If the vault keeps refusing for a day, everything is sealed again and everyone gets their own money back.
- The dearest step uses 29% of what Zama allows in one transaction, and 50% of the depth.

**The fund and the vault never changed.** [`BuyDesk`](../confidential/contracts/BuyDesk.sol) pays the fund's ordinary router once, at the price its manager signed. The fund contracts in `contracts/` have no encryption in them, so the same desks could sit in front of other tokenized funds. `VaultDesk` works with any vault that follows ERC-4626 and earns, as long as nothing is taken out on the way in or out.

## What has run where

| | Public testnet | A local Zama chain, in a real browser |
|---|---|---|
| Sealing USDT | Yes | Yes |
| Buying in private | Yes, on 25 December 2026: 3 wallets, 4 orders, 1 total. All three wallets were ours | Yes |
| Taking an order back | Yes | Yes |
| Withdrawing in private, to the money | Live, not used yet | Yes |
| Earning in the vault in private, both ways in one batch | Yes, on 27 December 2026: 3 wallets, all ours, and one figure, 45.00 USDT | Yes |
| Handing out a whole batch with one press | Built. A dry run against that real batch passes | Yes |
| Sealed USDC, and earning with it in private | Live, not used yet | Yes |
| An auditor asks, the person shares, and stops it again | Live, not used yet | Yes |
| Payday: three people, one total, everybody paid | Live, not used yet | Yes |
| Family: named, agreed, quiet, collected, and the last place | Live, not used yet | Yes |
| Papers: sealed, checked once, one drawer for an auditor | Live, not used yet | Yes |
| Sending sealed USDT to someone | Yes, twice on 25 December 2026, between wallets of ours | Yes |
| Certificates, and the assistant's memory | Live, not used yet | Yes |

Tests: 126 for the private contracts, 102 for the fund and vault contracts and 1,441 for the app. All 1,669 passed on 28 December 2026. [QA_REPORT.md](QA_REPORT.md) says how, and what we couldn't test.

## Old and new

**From before the hackathon:** the fund, price, router and vault contracts, and a first site, shown in November as Splashz Treasury. Nothing in it was encrypted.

**Built during it:** everything in [`confidential/`](../confidential), the private screens, the certificates, the auditors' book, payday, family, papers, the assistant's sealed memory, the page that needs no wallet, and the app around them. The first encrypted code went in on 24 December, and the first batch ran 30 hours later.

## What we don't claim

- The funds hold no assets, their prices are demo values, and a wallet of ours plays manager, trustee and registrar.
- Nothing has been audited from outside.
- Papers is a demonstration. Nobody should put real papers on a chain before lawyers and auditors have agreed on how.
- Family isn't a will. The law on inheritance still applies to what people leave, and a licensed fund follows it.
- Payday isn't private from us yet. [Why, and what we did](PRIVACY.md#a-weak-spot-in-the-first-payday-contract).
- Three wallets are a small crowd. Someone who controls the other two can work out the third. On testnet people approve themselves, so that's easy to do. On mainnet a fund checks each investor.

## What comes next

Zama plans BNB mainnet for the first quarter of 2027. Before real money, Bulan needs an outside audit, a licensed fund manager as registrar, and bigger batches that close once a day.

**Then a ringgit coin.** On 1 December 2026 Bank Negara Malaysia, the central bank, [asked for views on rules for ringgit stablecoins](https://www.bnm.gov.my/news-publications/all-news/discussion-paper-on-regulatory-approach-to-malaysian-ringgit-denominated-stablecoins/). It proposes that at first only approved wallets may hold one, and that its issuer keeps sight of the transactions. [`SealedUnits`](../confidential/contracts/SealedUnits.sol) already works like that: approved wallets only, amounts encrypted, one named registrar who can read balances. We plan to apply to issue a ringgit coin built the same way, starting with institutions, as the paper suggests. It's a proposal, open for comments until 14 March 2027, and nobody has given us permission.
