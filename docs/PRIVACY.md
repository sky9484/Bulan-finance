# What stays encrypted, and who can open it

Bulan uses [Zama](https://www.zama.org)'s fully homomorphic encryption on BNB Smart Chain testnet. In plain words: amounts are encrypted in your browser, the contracts add and compare them **while they stay encrypted**, and only the wallets on a value's access list can ever open it.

We hold no key that opens them, and there is no Bulan server in this path: your browser talks to Zama and to the chain directly.

**One exception, on testnet only.** A fund has a registrar who can read its units, and for now that's a wallet of ours. So we can read who holds how many units of our three demo funds, the way their managers would. We can't open an order or sealed USDT, although units do tell a registrar roughly what somebody bought, and exactly what somebody withdrew. A registrar can also make a holder's units public.

**One weak spot we found ourselves, on 27 December 2026.** In the payday contract that's on testnet now, our treasury could work out one person's interest, and from it their savings. [What happened and what we're doing](#a-weak-spot-in-the-first-payday-contract).

## Who can open what

| | Everyone can see | Encrypted | Who can open it |
|---|---|---|---|
| **Sealed USDT, and USDC** ¹ | That a wallet has some | The balance | You, and an auditor if you press Share |
| **Sealed fund units** | That a wallet has some | The balance | You, an auditor if you press Share, and that fund's registrar |
| **Sealed vault shares** | That a wallet has some | The balance | You, and an auditor if you press Share |
| **Sending sealed money** | The two wallets, and when | The amount | Both wallets. For fund units the registrar can work it out |
| **Sealing and unsealing** | The amount, because plain tokens move at that moment | | |
| **A private order** | That your wallet joined, and when | Your amount | You |
| **A closed batch** | The total, and how many wallets joined | Each order, and how many were big enough to count | Nobody opens those |
| **A private order for a vault** | That your wallet joined, when, and which way | Your amount | You |
| **A closed vault batch** | One difference, and how many wallets went each way | Each order, both totals, and how many were big enough to count | Nobody opens those |
| **An auditor's question** ¹ | Who asked whom, about which coins, why, when they looked, and how it ended | Nothing: no name, paper or amount is in it | |
| **Full-moon savings** ¹ | That you have some, since when, where your interest goes, and how much plain USDT went in | Your balance, your interest, and your part of the fee | You. Our treasury could work them out in the first version, [see below](#a-weak-spot-in-the-first-payday-contract) |
| **A payday** ¹ | One total for each place, and how many people chose it | Everybody's part, and how many had real interest | Nobody opens those |
| **Your family plan** ¹ | That you made one, the parts, the waits, a fingerprint of each wallet, and the last place's own address. Once somebody says yes, that your two wallets belong together | What each of them gets | They do, with the same exception |
| **Your papers** ¹ | That you put some in, who looked and when, and "checked, until this date" | Five answers, each in its own drawer | You, the checker once, and an auditor for a drawer you share |
| **A certificate** | That two wallets share one, when, and the unit price used | The figure asked for, and the yes or no | Those two wallets. **Nobody learns the balance**, the reader included |
| **The assistant's private copy** | That a wallet saved one, when, and where the file is | The chat, the notes, and the key to the file | You |

¹ On testnet since 27 December 2026.

The **registrar** exists because a licensed fund has to keep a register of its holders. It's one address per fund, fixed when the contract is created, and anyone can look it up. It can read units of its own fund. It can't read sealed USDT, and it can't move anything.

## Open at the door, sealed inside

Bulan hides amounts from the public. It doesn't hide where money comes from.

- **Money comes in as an ordinary payment.** Sealing shows the wallet, the time and the amount to everyone, once. So does unsealing.
- **Another app's sealed money isn't taken.** Each desk accepts one coin, ours, and checks its address. Money that's sealed somewhere else has to be unsealed there, sent in the open, and sealed again here. [A test](../confidential/test/door.test.ts) tries it with a copy that has our coin's own code and name.
- **An order is only ever paid to the wallet that sent it,** and everybody can see which wallets were in a batch. So a batch can't be used to swap one wallet's money for another's.
- **Sealed money can be sent from one wallet to another.** Both wallets and the time are public. The amount isn't, and both of them can open it.

## Sharing with an auditor

Nobody can open your amounts for somebody else, and that includes us. But when something goes wrong, a fund, a partner or a victim needs to know where money went. So there's one way in, and you hold the key to it.

1. **Only an auditor on our list can ask.** The list is a contract, [`AuditBook`](../confidential/contracts/AuditBook.sol). Anyone can apply for a country, with a link to a licence that can be checked. The auditors already there are told, and what they say is kept beside the application. Then whoever runs the funds' investor list decides, and can do nothing else there. Everybody goes the same way, the police and government agencies included. The only exception is the moment the book is published: it can start with auditors already in it, and everyone can see which. Ours started empty.
2. **You get a note.** It says who asks, which balances they need, why, and for how long. A month is the most.
3. **You press Share or No.** Share is your own signature on Zama's access list, for those coins, that auditor and that date.
4. **They look.** Our app notes that on the chain before it opens anything, so you see that they looked, and when.
5. **It ends by itself,** or sooner if you press Stop.

**If nothing is shared in time,** the book shows that. Whoever runs the investor list can then stop that wallet from putting new money into the funds. Taking money out stays open. A thief doesn't press Share, and that's the point. On testnet everyone can approve themselves again, so this only works for real once a licensed manager checks investors.

**What it can't do**

- A share covers a coin's balance, its past payments and the certificates made with it, including the ones somebody else sent you. It can't cover one payment on its own.
- Stopping can't erase what they already saw.
- An auditor who reads with their own tools instead of our app isn't noted, so press Stop when they're done.

We keep no copy of what they see. For somebody who isn't an auditor, such as a landlord, a certificate says yes or no without a figure.

## How a private order works

```mermaid
sequenceDiagram
  participant You
  participant Desk as Private desk
  participant Zama
  participant Fund as Fund router
  You->>You: Encrypt the amount in the browser
  You->>Desk: Send the sealed order, signed in your wallet
  Note over Desk: Open for 5 minutes. Needs 3 wallets.<br/>Orders are added up while sealed.
  Desk->>Zama: Open the total, and only the total
  Zama-->>Desk: The total, with a proof
  Desk->>Fund: One ordinary order for the total
  Fund-->>Desk: Units, at the price the manager signed
  You->>Desk: Collect your share, sealed again
```

### The first batch on the real testnet

25 December 2026, Money Market Fund, times in UTC+8. Anyone can check it on [the desk’s page at BscScan](https://testnet.bscscan.com/address/0xe8782F088165F07266D82187e87edCd01512FCE4).

| Time | What happened | What the public could read |
|---|---|---|
| 11:14:57 to 11:19:28 | Three wallets sent four sealed orders | Who joined, and when. No amounts |
| 11:22:06 | One of them closed the batch | Three people were in |
| 11:22:25 | Zama opened the total, 19 seconds later | **1,620.00 USDT**, and nothing else |
| 11:22:57 to 11:23:27 | All three collected their units | That they collected. No amounts |

The fund saw one ordinary order, took its 0.25% fee and issued 1,615.30 units. One lesson from it: a wallet that sealed 1,500 USDT in public ordered again 36 seconds later, so that part was easy to guess. The app says to seal early and more than you need, and this is why.

Withdrawing works the same way in reverse: sealed units go in, the trustee pays once for the total, and everyone collects sealed USDT.

**Why a batch?** A fund's trustee has to receive a real payment, and a payment shows its size. If your order were paid alone, everyone would learn your amount. So orders are added up first, and the fund sees one payment.

**What protects a small batch**

- It stays open for 5 minutes after its first order, and it needs 3 different wallets.
- Orders below 1 USDT, or 1 unit, don't count towards the 3, and nobody can tell which ones they were. That count is encrypted too.
- If fewer than 3 were real, the total opens as **zero** and everyone can take their money back.
- Anyone can close a batch once the time is up, so nobody has to wait for us. Buying also needs the fund's price to be up to date.
- If the fund still refuses the order after a day, everyone can take their money back.
- These rules are fixed when the contract is created. The desks have no owner who could loosen them.

## Earning in private

**On BNB testnet since 26 December 2026.** The Stablecoin Vault keeps test USDT and gives shares that grow. Its private side is two contracts beside it, and the vault itself doesn't change:

- [`SealedShares`](../confidential/contracts/SealedShares.sol) holds the vault's shares with encrypted balances. It has no owner and no registrar, so nobody but you can read yours, and that includes us.
- [`VaultDesk`](../confidential/contracts/VaultDesk.sol) takes orders in both directions, in one batch.

```mermaid
sequenceDiagram
  participant In as People going in
  participant Out as People coming out
  participant Desk as Vault desk
  participant Zama
  participant Vault as Stablecoin Vault
  In->>Desk: Sealed USDT
  Out->>Desk: Sealed shares
  Note over Desk: Open for 5 minutes. Needs 3 wallets.<br/>Both sides are added up and compared<br/>while they're sealed.
  Desk->>Zama: Open the difference, and only that
  Zama-->>Desk: One figure, with a proof
  Desk->>Vault: One deposit or one withdrawal of that size
  In->>Desk: Collect sealed shares
  Out->>Desk: Collect sealed USDT
```

### The vault's first batch

27 December 2026, times in UTC+8. Anyone can check it on [the desk’s page at BscScan](https://testnet.bscscan.com/address/0xf71CD265D77595B4ac4DE54F673B2d0B0E03d6eA). All three wallets were ours.

| Time | What happened | What the public could read |
|---|---|---|
| 00:21:44 | One wallet sent sealed shares, to come out | Who, when, and that it was coming out. No amount |
| 00:26:26 and 00:28:35 | Two wallets sent sealed USDT, to go in | The same, going in. No amounts |
| 00:29:04 | One of them closed the batch | Two in, one out |
| 00:29:27 | Zama opened the difference, 23 seconds later | **45.00 USDT more going in**, and nothing else |
| 00:31:12 | The first of them collected | That it collected. No amount |

The vault saw one ordinary deposit of 45 USDT. How much came in, and how much went out, isn't on the chain.

**An example.** Two people put in 400 and 250 USDT. A third takes out shares worth 300. Everyone can see that two wallets went in, that one came out, and that 350 USDT reached the vault. Nobody sees 400, 250 or 300, and nobody learns that 650 went in.

**Why both ways in one batch?** Money that meets inside the desk never touches the vault, so the public record never shows it. The more people come and go, the less one figure says about any of them.

- The same rules hold as for a fund: 5 minutes, 3 wallets, and orders below 1 USDT or 1 share don't count.
- If all orders go the same way, there's nothing to compare, and their total opens.
- If fewer than 3 were real, or both sides match to the last digit, nothing opens and everyone gets their own money back. Nobody can tell which of the two it was.
- Everyone in a batch trades at the vault's own share price. If it has moved by more than 1% when the batch finishes, the batch waits. After a day, everyone can get their own money back.
- The amounts are worked out in millionths and always rounded so the desk can pay everybody. A test runs 100,000 made-up batches to check that.
- The desk has no owner, no fee and no way to change a rule.

Everyone can also see the vault's total, its share price, and how many of its shares are sealed in all.

## Payday, every full moon

On testnet since 27 December 2026. [`Moon`](../confidential/contracts/Moon.sol) holds sealed vault shares in your name.

1. **You put savings in and say where the interest goes:** it stays in, it goes to your wallet or somebody else's, or it buys units of a fund. That choice is public. Your balance isn't.
2. **At full moon anyone can start the payday.** The contract works out each person's interest since the last one, takes our part of it, and adds it up by destination. All of that happens while it's sealed.
3. **One total opens for each destination,** and only if at least three people with real interest chose it. If fewer than three chose it, nothing opens. If three chose it and fewer had real interest, a zero opens. Either way the interest stays in and keeps earning.
4. **Everybody is paid,** still sealed.

You can take any part of your savings out on any day. The contract has no owner, and nobody can raise the fee.

**What an attacker can still do.** Somebody who controls every other person **counted** in a payday can take their own parts away from the total, and what's left is the last person's interest. Anyone can start the counting, so they could count you with their own two wallets first. It isn't their savings, but it's a hint. A bigger crowd makes that harder. Putting plain USDT in shows that amount once, and sealing it first doesn't.

### A weak spot in the first payday contract

Our review of 27 December 2026 found it, and no outsider told us. Our part of the interest goes to our treasury sealed, and the treasury can open what it receives. Anyone may press the button that sends it. If somebody presses it right after one person was counted, the treasury receives that one person's fee. The fee's percentage is public, so the treasury could work out that person's interest and savings. For a family's inheritance it's the same.

Nobody else could read anything, and no money was at risk. We've corrected it: our part now waits until at least three people who leave their interest in the vault are behind it, and stays shut while people are being counted. The corrected contract also doesn't give up on a payday after one failed try, and it can't be blocked by using up its order numbers. A contract on a chain can't be edited, so this takes a new one. Its code goes into this repository on the day it's published, because everything here should match what's online. **Until then, treat payday on testnet as private from the public, but not from us.**

## Family, when somebody can't open Bulan any more

On testnet since 27 December 2026. [`Family`](../confidential/contracts/Family.sol) looks after full-moon savings only. It asks nobody for papers. Both sides agree with their own wallets.

| When | What can happen |
|---|---|
| Any time | You press "I'm here", or do anything with your savings, and the clock starts again |
| After 3 quiet moons | If you allowed it, one person you named may receive your **interest** at paydays, for example while you're in hospital. Your savings don't move |
| After 6, 12 or 24 quiet moons, your choice | One of them asks. You get 30 days to say you're here |
| After those 30 days | Each collects their own part, still sealed. We keep 1% of it, once |
| 6 or 12 moons later | If nobody came, what's left goes to the last place **you** wrote in: a custodian, a charity, or us. If you wrote none, it stays yours for ever |

- **The chain shows fingerprints, not addresses,** until somebody says yes. A fingerprint hides a wallet from a look, and not from somebody who tries every wallet there is.
- **The names you type stay in your browser.**
- **Once the first part is collected,** the contract keeps a public list of whose savings are being handed out, so the others and the last place can find it.
- **It isn't a will.** Inheritance law still applies to what people leave, and for Muslims that includes faraid. A real fund's units go through its licensed manager.

## Papers, with you holding the key

On testnet since 27 December 2026, and **only for the made-up people in the app**. What's sealed on a chain stays on it, so real papers have to wait until lawyers and auditors agree on how.

[`Papers`](../confidential/contracts/Papers.sol) has five drawers: a name, a birthday, a country, a number, and "over 18". Each is a contract of its own, because Zama shares access contract by contract. So sharing one drawer never shares another.

1. Your browser seals the answers. You share them with a checker for one day.
2. The checker looks once, and the contract notes when. They write down "checked, until this date", and nothing else.
3. Change an answer and the check is gone.
4. An auditor can ask for one drawer, and you press Share or No. "Over 18" is worked out while your birthday stays sealed, so they can get the yes without the date.

If a checker turns you down, everyone can see that they looked and said no, and nobody can see why. We hold no copy and no key.

## What this doesn't hide

- **Who you are on the chain.** Your wallet address, the time, and which fund you joined are public.
- **Amounts at the edges.** Sealing and unsealing show the amount once. Seal more than you need, and do it early: 512.30 USDT sealed a minute before an order is easy to match to it.
- **A crowd that isn't one.** Someone who controls every other order in a batch can subtract their own and learn yours. A fund's order needs an approved wallet, which on mainnet means a checked person. A vault's order and a payday don't, because a vault is open to everyone. So for those, the crowd is only as good as the people in it.
- **A crowd that came early.** A batch closes five minutes after three wallets are in. Two wallets of one attacker can wait there, and then the next person to join is the third. Larger crowds and one closing time a day are what fixes that.
- **How you signed in, from the service that keeps the wallet.** With MetaMask, nobody has your name or email. With Google or an email, [Privy](https://www.privy.io) keeps that wallet, so Privy knows it's yours. It still can't see a sealed amount. More in [SIGN_IN.md](SIGN_IN.md).
- **Everything you do in the open.** Public orders and deposits, savings, loans, swaps and pools show their amounts, and the app says so on each screen.

## Who we rely on

- **Zama's network** does the encrypted maths and the decryption. The decryption key is split between [13 independent operators](https://www.zama.org/post/zama-protocol-testnet-update-mpc-partners-better-performance-audits-and-new-features), so no single one can open a value. If the network is down, an order in an open batch can still be taken back. A batch that has already closed waits, because only Zama can open its figure.
- **Your browser** does the encrypting. The first time it downloads about 5 MB from Zama and takes around 15 seconds in Chrome or Edge, and about 25 in Firefox or Safari. After that it takes about 5.
- **Your wallet** signs: MetaMask, or the wallet inside Bulan. Reading your own amounts needs one free signature, which lasts 30 days in that browser. Settings has a button that throws it away.
- **Walrus**, a public storage network, keeps the assistant's private copy. It only ever holds the encrypted file. The key is sealed by Zama in our `MemoryBook` contract. We chose Walrus because a web page can write to it without a server or a second wallet. The contract also stores which network has the file, so BNB Greenfield can be added without moving anyone's data.

## Before real money

This is a testnet build, and none of these contracts has been audited. For mainnet it needs:

1. An independent audit of the contracts in `confidential/contracts` and `contracts/contracts`.
2. A licensed fund manager as registrar, with its own investor checks behind `InvestorRegistry`.
3. A larger crowd than 3, and a daily closing time that suits the fund.
4. A paid place for the assistant's copies. The test network deletes files after about 53 days.

We went through all of our own contracts line by line on 26 and 27 December and found no way for a stranger to take money out of a fund, a vault, a private desk or a sealed balance. The two helpers were weaker (number 10). That isn't an audit. These are the weak spots we did find, and what we'll change before real money. The testnet contracts stay as they are, because nothing in them can be edited.

5. **The corrected payday contract,** [described above](#a-weak-spot-in-the-first-payday-contract), and a corrected auditors' book. In the first book, an auditor who was removed still counted as having had their say, and many questions could push an older one off your list.
6. **A shortest time between two fund prices, and a limit for the day.** A price can move by 5% at most, but nothing stops hundreds in a row, even within a minute. So a stolen manager's key could push it almost anywhere, buy cheap and claim far too much. The trustee still has to pay that claim by hand, which is the last check today. The next version waits between prices, for example 12 hours, and gives an order the next price instead of the last one.
7. **Order numbers that belong to one wallet.** Somebody who sees an order on its way could use its number first. Nobody loses money, but the order has to be sent again.
8. **A Stablecoin Vault that earns by itself.** On testnet our team pays its interest in one lump, so somebody could come in just before it and leave just after. The other four vaults lend on Venus and don't have this.
9. **A shared wallet with a waiting time instead of one owner.** Today one wallet can change the trustee, the price signer, the investor list, the auditors, and the fee up to 1%. It can't take money out of the vault. But by changing the price rules and the signer it could buy units for almost nothing, which is as good as printing them. That's why it can't stay one wallet.
10. **Three contracts nobody has used yet.** The helper that moves pool ranges set the new range around today's price, so a caller could push that price and cost a narrow range's owner up to their limit each time. An empty lending vault could be blocked with dust. We've corrected both, and the new versions come with the corrected payday contract. Until then the app doesn't offer auto-rebalance on a narrow range. The helper for loans also lets whoever starts a move keep up to the owner's limit. That one still has to be changed.

The contracts already pick Zama's addresses by chain, and the library they use includes BNB Smart Chain mainnet.
