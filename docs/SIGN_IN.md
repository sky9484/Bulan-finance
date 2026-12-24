# Signing in, and the wallet inside Bulan

There are two ways in. Both end with a wallet on BNB testnet, and every screen works the same with either.

| | MetaMask | Google or email |
|---|---|---|
| The wallet | One you already have | Made for you the first time you sign in |
| Who can use it | You | You, by signing in |
| Who can read your email | Nobody, you never give one | [Privy](https://www.privy.io), the service that keeps the wallet. Bulan keeps no copy |
| Backing up | In MetaMask | In Bulan: the wallet button, then **Back up this wallet** |
| Where you approve | MetaMask's window | Bulan's **Approve this?** window |

## Nothing moves without your yes

Privy's own windows are switched off, so ours is the only one, and it can't be skipped.

1. A page asks for something: a payment, an order, or permission to read your sealed amounts.
2. Bulan reads **the request itself**, not what the page says about it, and writes it in plain words: what happens, how much, where it goes, and the most it can cost.
3. It warns when something is off: no limit on a permission, a contract or a coin that isn't on our list, money going to another wallet, or a request it can't read.
4. You press **Approve** or **Decline**. Approve stays off for the first moment, so a fast double click can't agree by accident.
5. The wallet signs. Bulan then compares what came back with what you approved. If one detail differs, nothing is sent.

The assistant can't press that button, and there's no setting that turns the question off. The wallet only ever signs three things: a transfer or contract call you approved, a contract you publish yourself, and Zama's permission to read your own sealed amounts. It refuses every other kind of message. All of this is in [`web/src/lib/inapp.ts`](../web/src/lib/inapp.ts) and [`web/src/lib/plainly.ts`](../web/src/lib/plainly.ts), with tests beside them.

## Turn it on

Only the owner can do this. Until then both buttons say **Coming soon** and MetaMask works as usual.

1. Make a free app at [dashboard.privy.io](https://dashboard.privy.io).
2. **Login methods:** switch on **Google** and **Email**.
3. **App settings, Domains:** add the addresses the site runs on, `https://earn.splashz.xyz` and `http://localhost:3101`, with nothing after them. Take the localhost one out before real money.
4. **App settings, Advanced, allowed redirect addresses:** add `https://earn.splashz.xyz/app` and `http://localhost:3101/app`, exactly like that. Google always comes back to that page, and Bulan then returns people to where they were. Don't leave this list empty on the live site: it's what stops a fake link from sending someone's sign-in to another website.
5. Copy the **App ID** into `web/.env.local` as `NEXT_PUBLIC_PRIVY_APP_ID`, then build again. For the live site, set the same line wherever that site is built. The ID is baked in at that moment, so changing it later needs a new build.

The App ID is public. **The App Secret must never go in this project.** Nothing here needs it.

## Free network fees, optional

Every transaction needs a little test BNB. MetaMask users get it from [BNB's faucet](https://www.bnbchain.org/en/testnet-faucet), but the faucet wants to see real BNB in the same wallet first, which a brand-new wallet doesn't have. So without this step, someone who signs in with an email needs a friend to send them test BNB.

[MegaFuel](https://docs.nodereal.io/docs/megafuel-overview), BNB Chain's fee payer run by NodeReal, solves it: you fund a pot, and it pays the fee for the contracts you choose.

1. Get an API key at [nodereal.io](https://nodereal.io/meganode).
2. At [dashboard.nodereal.io/megafuel](https://dashboard.nodereal.io/megafuel), create a policy for **BSC Testnet**. Use your own wallet as the funding address and set daily limits, for the whole pot and for each person.
3. Fund it by sending test BNB to the **testnet** address NodeReal shows you. It isn't the same as the mainnet one.
4. Put these in `web/.env.local`. The first two are for the script below. The site never sees them.
   ```
   MEGAFUEL_API_KEY=
   MEGAFUEL_POLICY_ID=
   NEXT_PUBLIC_FREE_FEES_URL=https://bsc-megafuel-testnet.nodereal.io
   ```
5. From `web/`, run `npm run free-fees`. It shows the contracts it would add. `npm run free-fees -- --yes` adds them. Run it again after publishing the private contracts, because they're new.
6. Build the site again.

Only Bulan's own contracts are on that list: test USDT, the funds, the vault and the private contracts. Lending and swaps go to Venus and PancakeSwap directly, so their fees stay with the user unless you add those contracts in NodeReal's dashboard.

When a fee is paid, the window says **Free, paid by** and the name on the policy. If the payer says no, or changes its mind, Bulan asks again with the real fee. It's only offered to the wallet inside Bulan.

## What Privy sees

- Your email or Google account, your wallet's address, and your internet address when you sign in. **So Privy knows which wallet is yours.** On the chain nobody can see that link. If you don't want anyone to have it, use MetaMask.
- The transactions you approve. They're public on the chain anyway.
- **Never your amounts on the private screens.** They're encrypted in your browser before the wallet is asked to sign.

Privy's code loads only after you press **Sign in**, about 1 MB. It also downloads a public list of wallets from WalletConnect, which we can't switch off.

**The key.** Privy splits it in two parts, kept in separate places. It says neither it nor its cloud provider can sign alone, and that the parts only meet inside a locked machine after you've signed in. That's [Privy's own description](https://docs.privy.io/security/wallet-infrastructure/architecture). We haven't checked it ourselves.

## Good to know

- **Lose your email account and you lose the wallet**, unless you backed it up. The backup opens in Privy's own window, on Privy's address, so Bulan never sees the key.
- **Google refuses to sign people in inside other apps' browsers**, such as Telegram's or Instagram's. Open the site in Chrome or Safari, or use an email.
- **Sealing is slower in Firefox and Safari:** expect about 25 seconds the first time, not 15. Privy's backup window can't open under the stricter setting that made them fast. Chrome and Edge aren't affected.
- **A blocker can stop the wallet's own window from opening.** Bulan then waits 20 seconds, signs you out and says why.
- **If you ever give Privy your own domain**, add that address to `frame-src` in [`web/next.config.mjs`](../web/next.config.mjs). Otherwise the browser blocks the wallet's window.

## What was added

| Package | What it does | What it signs |
|---|---|---|
| `@privy-io/react-auth` 3.54.0, version pinned | Signs people in, makes the wallet and keeps its key | Only what was approved in our window |

It brings 174 packages with it. `permissionless`, one of those, is held to the version of `ox` it was built with. Without that, the site doesn't build.

## Before real money

1. Ask for a second step, such as a passkey, before large amounts. Privy supports it.
2. Remove localhost from the allowed addresses.
3. Have the sign-in and approval code reviewed along with the contracts.
4. Decide what a licensed manager must know about an investor. An email isn't an identity check.
