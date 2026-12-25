# What stays encrypted, and who can open it

Bulan uses [Zama](https://www.zama.org)'s fully homomorphic encryption on BNB Smart Chain testnet. In plain words: amounts are encrypted in your browser, the contracts add and compare them **while they stay encrypted**, and only the wallets on a value's access list can ever open it.

We hold no key that opens them, and there is no Bulan server in this path: your browser talks to Zama and to the chain directly.

**One exception, on testnet only.** A fund has a registrar who can read its units, and for now that's a wallet of ours. So we can read who holds how many units of the Money Market Fund, the way its manager would. We can't open an order or sealed USDT, although units do tell a registrar roughly what somebody ordered.

## Who can open what

| | Everyone can see | Encrypted | Who can open it |
|---|---|---|---|
| **Sealed USDT** | That a wallet has some | The balance | You, and anyone you name on the Access page |
| **Sealed fund units** | That a wallet has some | The balance | You, anyone you name, and that fund's registrar |
| **Sending sealed money** | The two wallets, and when | The amount | Both wallets. For fund units the registrar can work it out |
| **Sealing and unsealing** | The amount, because plain tokens move at that moment | | |
| **A private order** | That your wallet joined, and when | Your amount | You |
| **A closed batch** | The total, and how many wallets joined | Each order, and how many were big enough to count | Nobody opens those |
| **A certificate** | That two wallets share one, when, and the unit price used | The figure asked for, and the yes or no | Those two wallets. **Nobody learns the balance**, the reader included |
| **The assistant's private copy** | That a wallet saved one, when, and where the file is | The chat, the notes, and the key to the file | You |

The **registrar** exists because a licensed fund has to keep a register of its holders. It's one address per fund, fixed when the contract is created, and anyone can look it up. It can read units of its own fund. It can't read sealed USDT, and it can't move anything.

**Access** goes through Zama's own access list, not through us. The person you name can open your balance and payments in that one coin until the date you pick. You can stop it earlier. They can still remember what they already saw.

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

## What this doesn't hide

- **Who you are on the chain.** Your wallet address, the time, and which fund you joined are public.
- **Amounts at the edges.** Sealing and unsealing show the amount once. Seal more than you need, and do it early: 512.30 USDT sealed a minute before an order is easy to match to it.
- **A crowd that isn't one.** Someone who controls every other order in a batch can subtract their own and learn yours. Each order needs an approved wallet, which on mainnet means a checked person.
- **How you signed in, from the service that keeps the wallet.** With MetaMask, nobody has your name or email. With Google or an email, [Privy](https://www.privy.io) keeps that wallet, so Privy knows it's yours. It still can't see a sealed amount. More in [SIGN_IN.md](SIGN_IN.md).
- **Everything outside the Private screens.** Public orders, the vault, savings, loans, swaps and pools show their amounts, and the app says so on each screen.

## Who we rely on

- **Zama's network** does the encrypted maths and the decryption. The decryption key is split between [13 independent operators](https://www.zama.org/post/zama-protocol-testnet-update-mpc-partners-better-performance-audits-and-new-features), so no single one can open a value.
- **Your browser** does the encrypting. The first time it downloads about 5 MB from Zama and takes around 15 seconds in Chrome or Edge, and about 25 in Firefox or Safari. After that it takes about 5.
- **Your wallet** signs: MetaMask, or the wallet inside Bulan. Reading your own amounts needs one free signature, which lasts 30 days in that browser. Settings has a button that throws it away.
- **Walrus**, a public storage network, keeps the assistant's private copy. It only ever holds the encrypted file. The key is sealed by Zama in our `MemoryBook` contract. We chose Walrus because a web page can write to it without a server or a second wallet. The contract also stores which network has the file, so BNB Greenfield can be added without moving anyone's data.

## Before real money

This is a testnet build, and none of these contracts has been audited. For mainnet it needs:

1. An independent audit of the contracts in `confidential/contracts` and `contracts/contracts`.
2. A licensed fund manager as registrar, with its own investor checks behind `InvestorRegistry`.
3. A larger crowd than 3, and a daily closing time that suits the fund.
4. A paid place for the assistant's copies. The test network deletes files after about 53 days.

The contracts already pick Zama's addresses by chain, and the library they use includes BNB Smart Chain mainnet.
