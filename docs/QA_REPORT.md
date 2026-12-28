# QA report · Earn, simple savings · 28 Dec 2026

The owner asked for something for people who aren't in crypto: put money in, watch it grow, and take the interest or all of it on any day. The screen uses the Stablecoin Vault as it is. No contract is new.

| Check | How | Result |
|---|---|---|
| Interest told apart from savings | Unit tests: taking interest, taking more than the interest, adding money, starting again, broken notes | Passing |
| Money in and out | A real browser on a private copy of BNB testnet, computer and phone: put 1,000 in, interest arrives, refresh, take only the interest, take half, take the rest | 11 of 11 on both. After taking the interest, the 1,000 is still there |
| Every page | Computer in light and phone in dark, on the finished build with the new contracts | No errors, and nothing wider than the screen |
| All tests | The app, the public contracts and the private ones | 1,441, 102 and 126 passing |

- **One of our own tests could fail on a busy computer.** It started three calls at once, and the later two could be refused before anything was listening. They now go one by one. The contract is the same.

## Not tested here

- Earn on testnet itself with a person's own wallet, a real phone, Safari and Firefox.
- What somebody put in is counted on their own device. On a new device the counting starts at that day's amount, and the screen says since when.

---

# QA report · Every contract and the app, attacked · 27 Dec 2026, fifth report

The owner asked for a review of everything before the hackathon: no flaw, no exploit, no weak spot. Three AI reviewers, inside our team, went through the public contracts, the private contracts and the app, each looking for a way in. A fourth look went through our own fixes. **This isn't an audit, and nobody independent has read the contracts yet.**

## The short answer

- **Nobody found a way to take money out of a fund, a vault, a private desk or a sealed balance.**
- **There were real faults.** The worst was in payday: our own treasury could work out one person's interest. Our first fix for it still leaked in a rare case, and the second look caught that.
- **The app is fixed.** What's in the contracts can't be edited, so corrected ones took their place on testnet on 28 December. Nobody had used the ones they replace.

## Found in the contracts

| What | How bad | Where it stands |
|---|---|---|
| Our treasury could work out one saver's interest from the fee, and so their savings | High, privacy | Corrected. The fee now waits for three people who leave their interest in the vault |
| A stranger could switch a payday off with one failed try, or by using up its order numbers | Medium | Corrected. It tries again for a day, and numbers can't be used up |
| A stranger could choose who gets counted in a payday first | Medium, privacy | Corrected |
| The helper for pool ranges set a new range around the price of that moment. A stranger could push the price and take up to the owner's limit, again and again. In our test a narrow range lost 18.5% | Medium | Corrected: it uses the five-minute average and has a limit for all moves together. The same attack now takes nothing. The app still doesn't offer auto-rebalance on very narrow ranges |
| An empty lending vault could be blocked for good with dust | Medium | Corrected |
| A fund price can move 5% at a time, but as often as its signer likes | Medium, with a stolen key | Open. [Before real money](PRIVACY.md#before-real-money), number 5 |
| The owner's key can change the price rules and buy units for almost nothing. We used to write that it couldn't print units | Medium, with a stolen key | Open, number 8. The wrong sentence is gone |
| Twenty rules that always fail kept the helper script from reaching the others | Low | Fixed in the script |
| Orders use a price that's already known. Somebody taken off the investor list can put themselves back on testnet. Whoever starts a loan move can keep up to its owner's limit | Low | Open |
| In the auditors' book, many questions could hide an older one, and a removed auditor still counted | Low | Corrected |

## Found in the app, and fixed

- **A card from the assistant could change who gets paid.** An address now has to be the one you typed.
- **After switching accounts in the wallet, the new account could sign what was made for the old one.** Every request now names its account.
- **A cancelled payment was shown as done.** The app now checks that what went through is what you sent.
- Two quote services had no fair limit for each visitor, and old rates could stay on screen too long.
- Signing out now also clears the reading permission that Zama's kit keeps in the browser.
- The approval window warns about anything it has no words for.
- Every page has its own title.

## Tests

| What | How | Result |
|---|---|---|
| The app | `npm test` in `web`, types | 1,441 passing on 28 December, no errors |
| Public contracts | `npm test` in `contracts` | 102 passing on 28 December |
| Private contracts | `npm test` in `confidential`, on a pretend Zama | 126 passing on 28 December |
| The corrected contracts, published | All five on a private copy of BNB testnet, with the values the setup page uses | They fit, and they know each other |
| **What was really published** | Each of the owner's five transactions on 28 December, compared with this folder's own build, and every setting in them read back | Exactly our code and our settings. The new desk belongs to the new USDC vault, and Payday to its new family book |

## Not tested here

- A payday, an inheritance or a request from an auditor on Zama's real network. The corrected contracts are there, and nobody has used them yet.
- A real phone, Safari and Firefox, and anything that needs the owner's signature.
- A wider content policy for scripts, and tests that run by themselves on every push. Both are still to do.

---

# QA report · Plain colours, easier on the eyes · 27 Dec 2026, fourth report

The owner's eyes got tired in the app by day, and asked for it without any effect. They compared two flat versions with the one before, and picked the first. Only styles changed: no page, no word and no contract.

## Passed

| Check | How | Result |
|---|---|---|
| **Glow, slopes, haze and soft shadows** | A new check reads every visible thing on 30 pages, in every kind of window and under the mouse, in light and dark, and lists what isn't one plain colour | None left. What it still finds is on purpose: dots that are half one colour, the small arrow in a list, and a thin pale line around the coins at night |
| Every page | 38 pages on the finished build, on a computer and a phone, in light and dark | No errors, and nothing wider than the screen |
| Boxes and faint text | The box check from the third report, on 15 pages in light and dark | Nothing broken or cut off, and all text at least 4.5 to 1 |
| The landing page | Compared with the version before, pixel by pixel | Not one pixel changed |
| Unit tests | `npm test`, types and lint | 1,414 passing, no errors |

## Taken out

- **A yellow glow in the corner of the green cards.** It made the green look brown and the words harder to see.
- **The slope from light to dark green** on the cards, the menu, the tabs, the windows and the main buttons.
- **The haze around the moon coin** on Home, and the light behind the moon on the vault card.
- **Soft shadows** under the menu at night, the phone's bottom bar, the windows and the switches.

## Not tested here

- A real phone, Safari and Firefox.
- Whether it feels better after an hour. Only a person can say that.

---

# QA report · Easier to see, easier to find · 27 Dec 2026, third report

The owner used the app on a computer and through a shared link, and sent a list: broken boxes, a broken window at sign-in, faint text in the dark, a page that's too bright by day, and tabs nobody notices. No contract changed.

## Passed

| Check | How | Result |
|---|---|---|
| Every page | 38 pages on the finished build, on a computer and a phone, in light and dark | No errors, and nothing wider than the screen. 39 links, none broken |
| **Boxes that look broken** | A new check opens each page and looks for words squeezed into one per line, text that's cut off or sticks out of its card, tiny buttons, and text that's too faint for its background | Nothing left on 30 pages, on a computer and a phone. It found the four tabs on a phone, which are fixed |
| **What a new visitor meets** | A browser that has never been here: the welcome window, signing in, and the terms, on a computer and a phone | All three read properly, and stand in the middle of the screen |
| Text in the dark | The contrast of every line of text against what's behind it | At least 4.5 to 1 everywhere, and about 7 to 1 or more on the cards and in the menu |
| The menu | Titles and tabs at five widths, and the menu on low screens | Nothing hidden, and every title fits |
| The landing page | Compared with the version before, pixel by pixel | Only one word changed, in the small copy of the app: Portfolio is called Home |
| Unit tests | `npm test`, and types | 1,414 passing, no errors |

## Found and fixed

- **The terms window showed one word per line.** Two styles had the same name, and the newer one won. Only people who hadn't agreed yet could see it, so our own tests, which arrive with the terms agreed, never did. The new check signs in as a stranger.
- **Rows of choices broke wherever a word ended,** on Money, Sealed money, Certificates, Papers and Payday. They stand in straight rows now, with a picture on each.
- **The logo on the green cards was cut off** at the edge. It's smaller and whole.
- **The dark mode had thin, glassy cards.** It has the same solid blocks as daylight now, and two colours of its own for words: ice for labels and gold for figures.
- **By day, white cards sat on a page nearly as bright.** The page is a fifth darker, in the same green.
- **Tabs looked like small print.** Each is a card with a picture, a name and what the page is for.
- **The menu mixed things up.** Both Sides and Payday are together under Bulan, Private is on its own, and Activity moved to the foot with Tools. The first page is called Home.
- **Two coins were both called USDT.** One buys funds and the other is only for Venus, and now their names say so.
- **A preview fund said "Opens later" and "Buying: Open".** It says "Test money only".
- **Bitcoin showed at more than two million dollars on Multiply.** That's the price Venus uses on testnet, and the page now says so and shows the real one.
- **The Access page was half empty,** and buttons that can't be pressed yet were hard to read.

## Not tested here

- A real phone, Safari and Firefox.
- Signing in with a real Phantom wallet.

---

# QA report · Payday, Family, Papers, and sums you can check · 27 Dec 2026, second report

Three new contracts and the screens around them: savings that pay everybody at full moon, a family plan, and ID answers in sealed drawers. Beside those, "What fits", a floor, a shelf of government treasuries, a better home for each coin, and a way to get paid. **The owner published all of them that morning,** in [three](https://testnet.bscscan.com/tx/0x0bfdea8050e9efd12e773bbbe7f13661152fc31027d6a58c9d6aa39caeb7d7a9) [confirmations](https://testnet.bscscan.com/tx/0xf304145f3c0551305dad315b2a27029c87d137fa776965edebdc2c2dabb3bb24) [from MetaMask](https://testnet.bscscan.com/tx/0x85838c784111680021b31003fa505d71713ca87f5e81a1da1d7a26e7a80fd0a1). We signed and sent nothing on the public testnet ourselves.

## Passed

| Check | How | Result |
|---|---|---|
| **The private contracts** | `npm test` in `confidential/` | 114 of 114. 32 are new: 21 for payday and family and 2 for their limits, and the rest for papers and for auditors who apply |
| **The same, by pressing the real buttons** | The owner, three savers, an heir, a custodian, two firms and an auditor, each in their own browser, on a local Zama chain | On a computer in light and on a phone in dark: publish 9, save 16, payday 15, family 20, last place 6, papers 14, applying 18, sealed USDC 10, a USDC batch 13, asking and sharing 19, saying no 16. All of them passed on both |
| **The publish, beside our real contracts** | A private copy of BNB testnet: the three confirmations the page asks for, then three people save, one names a family, and the first evening's payday is counted by Zama's own contracts | 4 of 4. 22,194,427 gas in all, 0.0022 test BNB at the network's lowest price and 0.022 at the one MetaMask picked. Counting three people and closing took 2,052,590 |
| **What was really published** | Each of the three transactions compared with this folder's own build, then every contract asked which others it knows | Exactly our code and our settings. All eight links between them are right. `/security` now reads 39 contracts live and compares them on every visit |
| Every page | 38 pages on the finished build, on a computer in light and a phone in dark | No errors, and nothing wider than the screen. 39 links, none broken. Every title fits at five widths |
| The landing page | Compared with the version before, pixel by pixel | Not one pixel is different |
| The assistant | 582 questions as before, in English and Malay, and 20 new ones | It answered 573 of the 582, half of them within 40 ms and the slowest in 428 ms. The other nine, such as the weather or a poem, it says it can't. All 20 new ones are answered |
| Unit tests | `npm test`, and types | 1,409 passing, no errors. The 114 and 98 for the contracts passed the same day |

## Found and fixed

- **With the real addresses in, the app didn't start.** A list was used one line before it was made, and that line only runs once payday is published. The tests failed as soon as the addresses went in, so it never reached GitHub or anybody's screen. The Security page also left out three of the new contracts. A test now insists on all of them.
- **An heir couldn't find their part once somebody else had collected.** The first to collect took the owner off the list of savers, and the other heirs and the custodian looked for them there. The contract keeps a list of its own for savings that are being handed out now, and a test follows it until the last part is gone. It's the reason we rehearse with every person in the story, and not only the first.
- **A finished payday kept saying "One step left".** The app waited for a state that the contract never writes. A payday is done when no total waits to be opened and nobody waits to be paid, and that's what the app checks now.
- **"Nobody can read" and "They can read until 3 January" showed on the same page** for up to 20 seconds after pressing Share. The list looks again as soon as an answer changes.
- **USDY's size looked far too small.** The public list has no row for it on BNB, so the figure now says it's Arbitrum only.
- **The assistant answered "the best for 2,000 for 6 months, no risk" with the riskiest rates.** It asks the same four questions as "What fits" now. It also ranks the government bill funds on today's rates, says when the next full moon is, and says what we keep.
- **It still said an accountant can be given access.** Only an auditor on our list can ask, so that's gone.
- **Two pages had large empty spaces, and three details were cut off on a phone.** The menu had also become 34 pixels too tall for a small laptop.

## Not tested here

- On the public testnet: a real payday, a family plan, papers, an auditor's question, sealed USDC, the hand-out button, a certificate and a private withdrawal. They're live, and need the owner's wallets.
- A real phone, Safari and Firefox.
- What each government bill fund's manager says about who may buy. We read it on 27 December 2026 and nobody checks it for changes.

---

# QA report · The vault's first batch, auditors who have to ask, and sealed USDC · 27 Dec 2026

The owner published private orders for the last two funds and ran the private vault's first batch, all from MetaMask. Then we looked for ways to steal, trick or trap somebody, and closed what we found. Three new contracts came out of that: sealed USDC, a private side for the USDC Vault, and a book that decides which auditors may ask. **Those three aren't published yet.** We signed and sent nothing on the public testnet ourselves.

## Passed

| Check | How | Result |
|---|---|---|
| **The private vault's first batch** | On the public testnet, from three wallets, all of them ours | Two in, one out. 23 seconds after it closed, one figure opened: 45.00 USDT. Zama's own access list says that none of the three orders may be opened by the public |
| The last two funds' private side | Every new contract compared with this folder's own build | Identical, and none has an owner. `/security` now reads 32 contracts live and compares them on every visit |
| **Could a stranger take money?** | Every function in our contracts that changes something: who may call it, and where the money goes | We found no way. A batch only ever pays the wallet that ordered. The weak spots we know are written in [PRIVACY.md](PRIVACY.md#before-real-money) |
| Contracts that are already online | Compiled again, and compared with the build from before this work | Same code, byte for byte |
| **The private contracts** | `npm test` in `confidential/` | 82 of 82. 26 are new: 10 for the auditors' book, 8 for sealed USDC, 6 for handing out a batch, and 2 that keep other apps' sealed coins out |
| **The same, by pressing the real buttons** | Three people, an auditor, a second firm and the owner, each in their own browser, on a local Zama chain: publish, seal USDC, one batch both ways, hand it out, ask, share, look, stop, say no, let the time run out, accept and remove an auditor | 86 of 86 on a computer in light, and 69 of 69 on a phone in dark |
| One press pays a whole batch | A dry run against the real first batch, also as if it were six hours old | It finds all three wallets, sees that two are still waiting, and pays both. Six wallets at once use 78% of the work Zama allows |
| A fresh copy of this folder | Cloned, installed and built from nothing | It works on Node 22 and newer. Before today it didn't |
| Every page | 32 pages on the finished build, on a computer in light and a phone in dark | No errors, and nothing wider than the screen. No broken links, and every title fits at five widths |
| The landing page | Compared with the version before, pixel by pixel | Not one pixel is different |
| The assistant | The same 537 questions as before, in English and Malay, and lasting tests for the new ones | It answered 528, half of them within 43 ms and the slowest in 477 ms. For the other 9, such as the weather or a poem, it says it can't |
| Unit tests | `npm test`, and types | 1,318 passing, no errors. The 82 and 98 for the contracts passed the same day |

## Found and fixed

- **The assistant took coins it didn't know for coins it did.** "Put 1 ETH in the vault" prepared 1 USDT. The card showed it before anyone could sign, but it should never have offered. Now it says which coins work, for every action.
- **A plain `npm install` failed on a fresh copy,** and so did the build. Two packages disagreed about their versions, and Zama's kit needs Node 22. Both are written down where the tools read them.
- **Anyone could be given a look at a balance, for as long as somebody typed.** Now only an auditor on our list can ask, for a month at most, and the person presses Share or No.
- **An auditor could have looked without a trace.** Our app notes the look on the chain first, and the person gets a note with a Stop button. An auditor who uses their own tools instead isn't noted, and PRIVACY.md says so.
- **The window for sharing didn't show who, what and until when.** It does now, before the signature.
- **A finished batch had to be collected wallet by wallet.** One press hands it all out, still sealed. Other people's pages used to offer that button for up to 15 seconds after they were paid, and don't any more.
- **One visitor could have kept our server busy** with records of made-up wallets, or with one endless question. Both have limits now.
- **"Let my accountant read my balance" showed your own balance.** It explains auditors and certificates now.
- **Fifteen known holes in other people's packages are down to four.** Those four sit inside wallet kits, in code we don't call, in the visitor's own browser. The fix is the next big version of wagmi, and we won't change that days before a deadline. The test tools have some too, and they never leave the developer's computer.

## Not tested here

- On the public testnet: the hand-out button, sealed USDC, the auditors' book, a certificate and a private withdrawal. They need the owner's wallets.
- A real phone, Safari and Firefox.
- Nobody can compare the source with the chain on a block explorer yet. None of the contracts is verified on Sourcify.

---

# QA report · Published, and checked against the chain · 26 Dec 2026, 23:59

On 26 December the owner published the private vault, Both Sides, the USDC, Bitcoin, BNB and Solana vaults, and the two auto-rebalance helpers, from MetaMask. This checks that what's online is what we wrote, and that the app uses it. We signed and sent nothing on the public testnet ourselves.

## Passed

| Check | How | Result |
|---|---|---|
| **The code online** | Every new contract compared with this folder's own build, and what each one was given when it was made | Identical, all of them. None has an owner. `/security` reads all 26 contracts live and compares them again on every visit |
| **Every flow, on the contracts that are really online** | A private copy of BNB testnet with `FORK_LIVE=1` | 30 of 30: the private vault, Both Sides, the four vaults, loops, pools and both helpers |
| **What's still to publish** | The same copy: private orders for the other two funds, with the very steps the Publish page makes | 8 confirmations and 20,121,864 gas, about 0.02 test BNB. Then three sealed orders for each fund, one total asked for, and no single order opened |
| The owner's first deposit through Both Sides | Read from the public chain | 200 test USDT: 120 went to the vault and 80 to the Money Market Fund, in one transaction |
| Every page | 32 pages on the finished build, on a computer in light and a phone in dark, and 9 pages as the owner's address sees them | No errors, and nothing wider than the screen. 36 links, none broken |
| Titles and the menu | 23 screens at nine widths, from 821 to 1720 pixels | Every title fits |
| The landing page | Compared with the version before, pixel by pixel | Same height and look. Only words changed: what was "next" is now on testnet |
| The assistant | 582 questions, in English and Malay | It answered 573, half of them within 37 ms and the slowest in 414 ms. For the other 9, such as the weather or a poem, it says it can't |
| Unit tests | `npm test`, and types | 1,262 passing, no errors. The 98 and 56 for the contracts passed the same day, and no contract has changed since |

## Found and fixed

- **The app promised that Bulan moves a range or a loop for you.** The helpers are online, but a program has to press them, and it doesn't run day and night yet. Every place that offers auto-rebalance now says it can be late, until `"runs": true` is set in `helpers.bscTestnet.json`.
- **The assistant's answer about what comes next was written by hand,** so it went on promising things that were out. It now follows the address files, and a test keeps the two in step.
- **The Publish page still showed code to copy** for contracts that were in the code already. It shows only what's left now, with both funds picked.
- **Our guide for judges said nobody had sent sealed USDT on testnet.** Two wallets of ours got some on 25 December.
- **Three rehearsals failed at first, and the contracts were fine each time.** Two still expected the time before publishing, and one gave up after 60 seconds on a slow public node.

## Not tested here

- The private vault's first batch, a certificate and a private withdrawal, on the public testnet. They need the owner's wallets.
- A real phone, Safari and Firefox.
- Nobody can compare the source with the chain on a block explorer yet. None of the contracts is verified on Sourcify.

---

# QA report · Private vault: earn without showing how much · 26 Dec 2026, 22:29

The Stablecoin Vault with a private side: sealed shares, and one desk where people going in and people coming out pay each other while every amount is sealed. Nothing was signed or sent on the public testnet.

## Passed

| Check | How | Result |
|---|---|---|
| **The new private contracts** | `npm test` in `confidential/` | 56 of 56. 26 are new: 19 for the desk, 4 for the sealed shares and 3 for its sums. One of those runs 100,000 made-up batches |
| What it asks of Zama | The same tests, against what Zama allows in one transaction | The dearest step uses 29% of the work allowed and 50% of the depth |
| Beside our published vault, our published sealed USDT and Zama's own contracts | A private copy of BNB testnet: publish it, send three sealed orders both ways, leave and come back, close, then try to finish with a made-up proof | 6 of 6. Publishing costs 6,560,894 gas |
| **The same, by pressing the real buttons** | Three people in three browsers, on a local Zama chain, before and after publishing. Two put money in while one takes shares out, a batch where everyone leaves, one that matches to the last digit, alerts, certificates, access and the manager's table | After publishing, 94 of 94. Before it, 77 of 80: one miss was the assistant’s mistake below, and two were our own check looking for a bell the app doesn’t have |
| The assistant | The same 537 questions as before, 15 about Both Sides and 30 about earning in private, in English and Malay | It answered 528 of the 537 and all 45 others, half of them within 51 ms and the slowest in 521 ms. For the other 9, such as the weather or a poem, it says it can’t |
| Titles and the menu | 23 screens at nine widths, from 821 to 1720 pixels, measured to a hundredth of a pixel | Every title fits, and the menu hides nothing |
| Every page | 32 pages on the finished build, on a computer in light and a phone in dark | No errors, and nothing wider than the screen. 37 links, none broken. The landing page is the same as before, pixel for pixel |
| Unit tests | `npm test`, and types | 1,258 passing, no errors. The 27 that need a private copy pass there too: the private vault, Both Sides, vaults, loops and pools. The 98 for the older contracts pass as well |

## Found and fixed

- **The assistant could turn an order around.** Asked to take money out while the Vaults page was already open, it filled in the amount, but the form went back to "Put in" and to Public. A withdrawal on a fund's page did the same. That was true before the private vault too. It no longer opens a page that's open already, and a test holds every card to that.
- **"Unseal 30 vault shares" prepared 30 USDT.** The assistant knows sealed vault shares now: to seal, send, prove and show.
- **It promised too much about a stuck batch.** It said your money always comes back after a day. When Zama itself is down, a closed batch has to wait, and it says so now, in English and Malay.
- **A laptop that slept could get an alert late.** Bulan looks again when you come back to its tab.
- **It had no answer to “what if nobody else joins my batch?”** It also didn’t say which vault is private, or whether vault shares can be sent. It knows all three now.
- **Some long titles lost their last letters.** “Certificates” showed as “Certificat…”, because its box was 0.03 pixels too narrow. Our older check rounded that away, so it measures finer now.
- **The fifth vault card stood alone on a second row.** On a laptop all five share one row, and the page is 300 pixels shorter.
- **The Publish page said “You don’t need this page”** while it still had something to publish.
- **The first design of the desk could leave coins halfway.** What it does with the vault now happens completely or is undone.

## Not tested here

- The private vault on the public testnet. Its owner has to publish it first.
- A real phone, Safari and Firefox.

---

# QA report · Both Sides: one deposit, split in two · 26 Dec 2026, 12:47

One deposit, cut between the Stablecoin Vault and one fund, on a moon that people drag. Nothing was signed or sent on the public testnet.

## Passed

| Check | How | Result |
|---|---|---|
| **The new contract** | `npm test` in `contracts/` | 98 of 98. 14 are for `BothSides`, and one of those makes 60 random orders and finds nothing left behind |
| It with our published vault and funds | A private copy of BNB testnet, signing the very steps the page makes: 60/40, then 30/70, then half of it out, then a cancelled request | All passed. Publishing costs 947,524 gas, and one split about 185,000 |
| Both halves, or neither | The same copy, with too few units, too few shares, a fund it doesn't know, and a price eight days old | It undid everything each time. The vault alone still works when a price is old |
| **The same, by pressing the real buttons** | 35 checks on a computer and a phone, in light and dark: publish, put in, change the split both ways, take out a quarter and then all of it, one side only, too much, the portfolio, the assistant | 35 of 35 |
| Dragging the line with a finger | A phone, on the finished build | It follows the finger. A swipe up still scrolls the page |
| Activity | Its own route, reading the private copy | Both halves show, also before the new address is in the code |
| The assistant | 537 questions about anything, and 15 about Both Sides | It answered 528 and all 15, half of them within 33 ms and the slowest in 410 ms. For the other 9, such as the weather or a poem, it says it can't |
| Titles and the menu | 22 screens, at nine sizes from 821 to 1440 pixels wide | Every title fits, and the menu hides nothing |
| Every page | 32 pages on the finished build, on a computer in light and a phone in dark | No errors, and nothing wider than the screen. 37 links, none broken. The landing page is the same as before, pixel for pixel |
| Unit tests | `npm test`, and types | 1,208 passing, no errors. The 21 that need a private copy pass there too: Both Sides, vaults, loops and pools |

## Found and fixed

- **The window before you sign named only the fund** when money came out of both sides. It lists every part now, and a test holds it to that.
- **At 60/40 a figure ran over the edge of the moon.** Each figure now stands where its half is widest, at every split.
- **The tab you just pressed lost its colour** until the mouse moved away. That was true on every screen.
- **On a 1366 by 768 laptop the menu was 18 pixels too tall,** and long titles were cut on narrow screens. Short screens get shorter lines, and the search field makes room for the title.
- **The assistant missed three things about Both Sides:** its fee, why a fund can't pay into the vault at once, and the Malay "dua-dua belah". It knows them now.

## Not tested here

- Both Sides on the public testnet. Its owner has to publish it first.
- A real phone, Safari and Firefox.

---

# QA report · Vaults to pick, a page for judges, a stronger assistant · 26 Dec 2026, 09:35

Four new vaults, two weekly picks, an assistant that answers by itself, and a page that runs a private order with no wallet. Nothing was signed or sent on the public testnet.

## Passed

| Check | How | Result |
|---|---|---|
| **The page for judges, with no wallet** | `/try` on the finished build, with Zama's real service and our live contracts. Computer and phone | Sealing took 15 to 17 seconds the first time. The order ran in under a second on block 150,631,762, and the desk refused to close early. Zama opened the total, 1,620 USDT, and refused all four orders |
| The amount someone types stays theirs | A unit test reads the bytes of all eight calls | It's in none of them |
| **The new vault contract** | `npm test` in `contracts/` | 84 of 84. 15 are for `LendVault` |
| The four vaults against Venus's own contracts | A private copy of BNB testnet: publish, put in, take some out, take the rest | One transaction publishes all four, for 7.04 million gas. All four paid back in full |
| The same, by pressing the real buttons | USDC, BNB and Solana on a computer, Bitcoin on a phone | All passed. One outside server once said "too many requests", and the app asked the next one |
| The assistant | 537 questions in English and Malay, some with spelling mistakes, asked one after another on the finished build. No AI key | 525 got an answer, half of them within 30 milliseconds and the slowest in 0.45 seconds. The other 12 were off the subject, such as the weather, or in a language it can't read, and it said so |
| Follow-up questions | Whole conversations, such as "which yield is better", "for 6 months", "with 5,000", "which one is safer" | They keep their thread. Six conversations are now unit tests |
| The weekly picks | 12 tests of the rules, then today's real rates | The page, the assistant and the rules agree |
| **The private side** | On a fresh local Zama chain: set up, seal, order, certificates, access, leave. Then a batch of three new wallets | 64 of 64, and 27 of 27 |
| Every page | 28 pages on the finished build, on a computer in light and a phone in dark | No page errors, no failed requests, and nothing wider than the screen |
| Unit tests | `npm test`, and types | 1,151 passing, no errors. 15 more need a private copy |

## Found and fixed

- **The first version of the judges' page gave the amount away.** To seal 250 USDT it first turned 250 plain coins into sealed ones, and that step is public. Now it seals all 10,000 free coins, and the order is a hidden part of them.
- **One server on our list gives up when it's busy, and Zama's kit could pick it,** because it's often the fastest. It's now asked only when no other server answers.
- **On a small laptop the app preview on the front page had empty sides.** It fills its frame now.
- **One of our two rate lists writes every coin in capitals,** so reUSD and REUSD looked like two coins. The picks say when both depend on the same one.
- **The assistant did a wrong sum.** Asked for one gram of gold in ringgit, it gave the price of an ounce. It now knows both, and a test holds it to that.
- **"Which yield is halal?" got a list of interest rates.** It now says that those rates are interest, and that no Shariah adviser has approved our demo fund.
- **"Is crypto legal in Malaysia?" began with "No",** because it answered for our own licence. It now answers the question.

## Not tested here

- The four new vaults on the public testnet. Their owner has to publish them first.
- A real AI model, a real phone, Safari and Firefox.

# QA report · Every line a judge could check · 26 Dec 2026, 04:06

We read the app the way a strict judge would, and changed every line that said more than is true today. Two kinds of claim were wrong. We signed and sent nothing on the real testnet.

## Passed

| Check | How | Result |
|---|---|---|
| **What has really run** | Every event of the five private contracts on BNB testnet, up to block 150,594,004 | 39 events in 17 transactions: sealing, one full private purchase by three wallets, and two orders waiting or taken back. **No certificate, no private withdrawal to the end, and no sealed payment to somebody else yet.** [JUDGES.md](JUDGES.md) says so |
| **The private side** | On a fresh local Zama chain, with the new words: set up, seal, order, certificates, access, leave. Then a batch of three new wallets | 64 of 64, and 27 of 27 |
| Looking around without a wallet | Funds, a private order, sealed money, access and search | The new lines are there. No page errors |
| Unit tests | `npm test`, and types | 616 passing, no errors. 10 more need a private copy |

## Found and fixed

- **Eleven places in the app called the demo funds licensed.** A wallet of ours plays their manager, so they say "Demo fund, run by us" now.
- **"Only you can read this" stood next to fund units too.** A fund's manager can read its holders' units, and on testnet that's us. The app, the questions and [PRIVACY.md](PRIVACY.md) say it now. Sealed USDT is still yours alone.
- **The terms people sign said that others run the funds.** They're corrected and have a new date, so every wallet is asked once more.

## Not tested here

- A real phone, Safari and Firefox.
- Certificates and private withdrawals on the real testnet.

---

# QA report · The daylight look: solid blocks · 25 Dec 2026, 20:46

Light mode has a new look, picked by the owner out of five drawings: white blocks with a dark line and a solid edge. Green edges are DeFi, sand edges are TradFi, sage edges are simply yours. Dark mode didn’t change. Everything ran on this computer, or on private copies of BNB testnet. We signed and sent nothing on the real testnet.

## Passed

| Check | How | Result |
|---|---|---|
| Every screen | 24 on a computer, 12 on a phone, 4 on a tablet and 4 on a small phone, plus 11 windows. All looked at | They match the drawing that was picked. No page errors |
| **Readable text** | Every visible text on the finished build, against the real pixels behind it | About 2,900 on a computer and 2,167 on a phone. None is too weak |
| **Dark mode untouched** | The style of every kind of element, before and after, on 24 screens and two sizes | About 5,500 compared. One differs on purpose: the savings card on a phone, below |
| Walking through it | Every screen through the menu, computer and phone, light and dark | 61 of 61 twice, 76 of 76 twice. 37 pages, and no broken link |
| Quick ways | The swap window, search, parts of an amount, buttons beside what you hold, the lock | 39 of 39, on a computer and on a phone |
| Money | Funds, the vault, lending, sending, the safety rules, a pool that looks after itself | 19, 13, 18, 14, 30 and 29 checks, no misses |
| **Multiply that looks after itself** | From the swipe to a real price fall on a copy of Venus | 39 of 39 |
| **The private side** | On a fresh local Zama chain: set up, seal, order, certificates, access, leave. Then a batch of three new wallets | 64 of 64, and 27 of 27 |
| The guide | As a visitor, and A to Z with a brand-new wallet | 34 of 34, and 20 of 20 |
| The front page | Its small copy of the app wears the new look, so every section again, at ten computer sizes and two phones | Each one fits one screen on a computer. Nothing sticks out |
| Unit tests | `npm test`, and a full build with types and lint | 616 passing, no errors. 10 more need a private copy |

## Found and fixed

- Windows are drawn next to the app and not inside it, so they had lost their line. The colours now sit on the page itself.
- On a tablet, the new line of the top bar ran through the logo.
- The boxes for private batches stood on the page as grey areas. They’re blocks now.
- **On a phone, a big savings total could run into the moon.** The amount sits under the picture now, in both modes.
- On a small phone, the two boxes for a price range cut off the last digit. They stand above each other there.
- Settings listed a permission for 0.000000000000000002 USDT, left over from rounding in a pool. Anything under a millionth of a coin isn’t listed any more.
- With “Less movement” on, the “Create your own” card on Pools still jumped under the mouse. It stays still now.
- The Publish page said “People needed per batch”. The contract counts wallets, so it says wallets.

## Worth knowing

- A private copy whose clock was moved ahead makes Venus refuse its own BNB price. A walk that moves the clock has to run last, or on its own copy.
- The walk with a new wallet used to call the terms “agreed” without looking. It checks now.

## Not tested here

- A real phone, Safari and Firefox.

---

# QA report · Auto-rebalance, Money and quick ways · 25 Dec 2026, 16:20

Pools and Multiply can now look after themselves, and people can adjust both by hand. Adding and sending money share one page. Everything ran on this computer, or on private copies of BNB testnet with the real PancakeSwap and Venus contracts. We signed and sent nothing on the real testnet, and the two new contracts aren’t published there yet.

## Passed

| Check | How | Result |
|---|---|---|
| All contract tests | `npm test` in `contracts/` | 69 of 69. 19 are for the range helper and 15 for the loop helper |
| **The real PancakeSwap contracts** | A private copy of BNB testnet: open, earn, collect, add, take out, move by hand, and let the helper move a range | 5 of 5 |
| **The real Venus contracts** | A private copy: open at two times, go to other sizes and back, let the helper shrink a loop after a price fall | 5 of 5. 3.0 times became 2.0 in two rounds, about 980,000 gas each |
| **Pools in a browser** | From the swipe in the form to a range the helper moved, then all out. Computer in light, phone in dark | 29 of 29 on the computer, 31 of 31 on the phone |
| **Multiply in a browser** | The same for a BTC loop, with Venus’s price down 25% on the copy | 39 of 39 on both |
| The server script | `npm run helpers`: no helper, a wrong address, looking without a key, a real move, an ended rule | 14 of 14. It only pays the network fee, and never prints the key |
| Publishing both helpers | From the Publish page. The second one was declined once | 11 of 11. The first address was kept |
| **Quick ways** | The swap window over a page, 25%, 50% and Max, search, every button beside what you hold, the next step after Done, the lock on top of it all | 49 checks on a computer and 38 on a phone, no misses |
| Everything around it | The guide (every lesson, by keyboard, and as a visitor), sending money, the safety rules, the terms, Phantom, funds, the vault, lending, and a walk through every screen | All passed. 37 pages, and no broken link |
| **The private side** | On a fresh local Zama chain: set up, seal, send, order, certificates, access, and leave. Then a batch of three new wallets | 64 of 64, and 27 of 27 |
| A to Z | Every public step of the guide, with a brand-new wallet, on a private copy | 20 of 20 |
| Unit tests | `npm test`, and a full build with types and lint | 608 passing, no errors. 10 more need a private copy, and ran there |

## Found and fixed

- **Venus lends less after a fast price move.** For a while it counts a coin at its lowest recent price, and it refused a bigger loop with “math error”. Bulan now tries that step before the first signature, and says it in plain words.
- **An open window stayed visible above the lock screen.** The lock now covers every window.
- After a swipe with a finger, the next key press on the auto-rebalance control did nothing. It does now.
- Two notes covered half of a phone’s screen, and could cover the very buttons they were about. A phone shows one at a time, and on the page a note is about it’s a short line that goes away.
- “Adjust” beside a price range led to the form for a new one. It now opens that range. Each range is listed with its prices, so two of them can be told apart.
- The form to add money sat far below your own ranges. The two are side by side with the prices now, with one line on top about how your ranges are doing.
- On the Swap page, a heavy dark box had appeared around the coin buttons.
- A swap too big for its small test pool was only refused. Now the page says how much it can take.
- A wrong link showed a bare default page. There’s a proper one now, readable in dark mode too.
- **Someone who only looks around saw nothing on Sealed money, Certificates and Access.** They see the whole screen now, and every form’s main button asks them to sign in. The old walk passed because an empty page has no errors, so it now fails a page with nothing on it.
- The batch card counted “people”. The contract can only count wallets, so it says wallets. It also shows the last finished batch to everyone: one total, and no single order.

## Worth knowing

- **Somebody has to press the helpers.** That’s `npm run helpers` on a server. Without it nothing moves by itself, and the app says so.
- **A very fast fall can still be faster.** The loop helper steps in once half the distance to a forced sale is gone. A crash inside one minute can pass both.
- Until both contracts are published, the app says “comes next” and everything works by hand.

## Not tested here

- The two helpers on the real testnet, and the real MetaMask for these steps.
- A real phone.

---

# QA report · The first real private order · 25 Dec 2026, 11:50

The owner ran the first private batch on the real BNB testnet, with three accounts in one MetaMask. This reads the result from the public record, then fixes what got in the way. We signed and sent nothing on the real testnet.

## What happened, from the public record

| Time (UTC+8) | What | Result |
|---|---|---|
| 11:14:24 to 11:16:17 | Two new accounts passed the demo check | Both went through |
| 11:14:57 to 11:19:28 | Three accounts sent four sealed orders | Batch 1 showed three people and no amounts |
| 11:22:06 | One of them closed the batch | Too early was refused before 11:19:57, and allowed after |
| **11:22:25** | **Zama opened the total, 19 seconds later** | **1,620.00 USDT, and no single amount** |
| 11:22:57 to 11:23:27 | All three collected | 1,615.30 units issued, all held for the sealed units. That is 1,620 less the 0.25% fee, at 1.0004 |
| 11:26:04 | The owner opened a price range, and with it the first 0.25% pool for our test USDT and BNB | 8.94 USDT and 0.02 BNB went in. It’s in range |
| 11:26:49 | A swap of 0.01 BNB through that pool | 4.47 USDT came out, inside the limit it promised |

## Passed

| Check | How | Result |
|---|---|---|
| **The whole private order again, with the fixes** | One browser, one MetaMask, three accounts, on a local Zama chain. A small computer in dark, a big one in light, and a phone | 27 of 27 each time |
| The whole private side | Publishing it, sealing, orders, certificates, access and withdrawals, on a clean local Zama chain | 64 of 64 |
| Everything around it | Terms, every safety rule and every page. Computer and phone | 16 of 16, 30 of 30, 61 of 61 and 71 of 71 |
| The owner’s own view | Their address on the real testnet. Reading only | 9 of 9 |
| Unit tests | `npm test`, and a full build with types and lint | 573 passing, no errors |

## Found and fixed

- **A refresh hid the batch.** The fund’s page went back to Public, and the order seemed gone. The page now opens where your order waits, and what you pick stays in the page’s address, so a refresh keeps it.
- **Sealed money led nowhere.** Once your amount is open, it now has a button straight to a private order, or to a private withdrawal for fund units. “Show me how” takes you there too.
- **Nobody told you when to come back.** Bulan now says when your batch can close, when your units are ready, and when money comes back. You can turn that off under Alerts.
- After an order, the window said “Come back when the batch has closed”, but somebody has to close it. It now says when anyone can.

## Worth knowing

- **Seal well before you order.** One account sealed 1,500 USDT in public and ordered 36 seconds later, so that amount was easy to guess.
- A new pool is thin. The 0.01 BNB swap moved its price by about 7%. Put more in before showing swaps to anyone.

## Not tested here

- A private withdrawal on the real testnet.


# QA report · The first private order, rehearsed · 25 Dec 2026, 10:46

The private Money Market Fund needs three people, and the first test on the real network will use three accounts in one MetaMask. Earlier tests gave each person a browser of their own, so this walks the real path. Nothing was signed or sent on the real testnet.

## Passed

| Check | How | Result |
|---|---|---|
| **Three accounts, one MetaMask** | One browser, switching accounts at every step, on a local Zama chain: demo check, two sealed payments, three sealed orders, close, open the total, collect. A computer in light and a smaller one in dark | 20 of 20 both times. 13 confirmations and 5 free signatures in all |
| **Would the real contracts take it?** | An amount sealed by Zama’s real test service, then the real testnet asked what would happen. Reading only | Yes. An order needs 1,361,270 gas and a sealed payment 588,483, about 0.0014 and 0.0006 test BNB |
| The whole batch on the real contracts | A private copy of BNB testnet with real encryption: two payments, three orders, closing too early, closing on time | Too early was refused. Everything else went through |
| The whole private side | Publishing it, sealing, orders, certificates, access and withdrawals, on a clean local Zama chain | 64 of 64. Three people each read their own order and nobody else’s |
| **Opening a total** | Zama’s real test service, on six amounts other people had just made public. Reading only | 6 of 6 opened on the first try with a signed proof, about 16 seconds after their block |
| Everything around it | Terms, every safety rule and every page on a private copy of BNB testnet, then all unit tests and a full build with types and lint | 16 of 16, 30 of 30, 61 of 61, and 568 passing |
| The owner’s own view | Their address on the real testnet. Reading only | 6 of 6 |

## Found and fixed

- **Your own order stayed covered**, even after you opened your amounts. The same signature covers it, so it now opens for you, and only for you.
- **“All units issued” stayed at 0.00** for up to 20 seconds after a batch had bought its units. It now updates at once.
- After sending an order, the page said “You have nothing sealed yet”. It now says your sealed USDT is in this batch.
- Switching accounts in the wallet changed the address without a word. Bulan now says which one you’re using.
- The terms said “You only do this once”. It’s once for each wallet, so it says that.

## Not tested here

- The same steps with the real MetaMask, on the real testnet. That’s the owner’s turn.


# QA report · The owner's own set is in the app · 25 Dec 2026, 10:00

At 09:43 (UTC+8) the owner published the investor list, the vault, three funds and the Money Market Fund's private orders from MetaMask: six confirmations, 24 seconds from first to last, 0.0229 test BNB. This checks the real contracts, then every money flow on private copies of BNB testnet that contain them.

## Passed

| Check | How | Result |
|---|---|---|
| **Is it our code?** | `npm run use-set`, and the creation data of the three private contracts compared with our build. Reading only | Byte for byte, all of it. Private orders need 3 people, stay open 5 minutes and give money back after a day |
| What BscScan will need | Every contract rebuilt from its noted details and compared with the chain | 11 of 11 match |
| **Who can do what** | Every right the launch gave or took back, read from its own record, then asked again live | 19 rights are left. 16 are the owner's. The other 3 let each fund's own order contract make and burn that fund's units. Nobody else has any, so nobody can print units by hand |
| Opening prices | Read from the chain | 1.0254, 1.0004 and 0.9853, dated the moment of the launch, so buying is open |
| Unit tests, types and contract tests | `npm test`, a full build with types and lint, and the fund contracts' own tests | 568 and 28 passing, no errors |
| **The Manager desk on the owner's set** | Pay one withdrawal, then three at once, too little money, interest, old and new prices. Computer and phone, light and dark | 21 of 21 each time |
| Posting prices | From a wallet with the right, and from one without. Computer and phone | 22 of 22 |
| Funds and the vault | Demo check, buy, withdraw, cancel, put in, take out. Computer and phone | 19 of 19 and 15 of 15 |
| Lending beside them | Save, borrow, repay, take out | 18 of 18 |
| Our scripts on it | `post-nav`, `let-post`, `keeper`, `settle` | 9 of 9 and 4 of 4 |
| **The owner's own browser** | Their address on the real testnet, in a browser that still remembers the first private contracts. Reading only. Computer and phone | It uses the new ones and none of the old. The Publish page says the funds are theirs |
| Every page and link | Every menu line on a computer and a phone, 35 pages, 46 links | 61 and 71 checks, nothing broken |

## Found and fixed

- **The "Buy units" box was mostly empty** for anyone who hasn't passed the demo check, which is everyone on a new set. It now ends where its content ends.

## Not tested here

- The desk's own buttons with the real MetaMask.
- A private order on the real testnet with three real wallets.


# QA report · A set of our own, published from a wallet · 25 Dec 2026, 09:20

Covers publishing a fresh investor list, vault and three funds from MetaMask, two new jobs on the Manager desk, and the scripts around them. The fund contracts changed, so everything that uses them ran again. Nothing was published on the real testnet: the owner does that with their own wallet.

## Passed

| Check | How | Result |
|---|---|---|
| Contract tests | `contracts/` and `confidential/` | 48 and 30 passing |
| Unit tests and types | `npm test`, `npm run typecheck` | 568 passing, no errors |
| **Publishing from MetaMask** | The Publish page on a copy of BNB testnet: old vault money out, one launch, four private contracts. Computer and phone, light and dark | All passing. Six confirmations. Afterwards the chain itself is read: prices carried over, one wallet does every job, and neither that wallet, the old one nor the launch contract can print units |
| Stopping halfway | Say no at the third confirmation, reload, press again | It carries on with the last four. Until the new addresses are in the code, the page offers nothing that belongs to the old set |
| From the wallet inside Bulan | The same six steps with a pretend wallet service | 12 of 12, each one explained in plain words |
| **Would the real testnet take it?** | Asked with the owner's address, reading only | Yes. The launch needs 12.96 million gas of the 16.78 million one transaction may use, and taking the 2,100 USDT out of the old vault works |
| Putting a set into the app | `npm run use-set` on a set published through the page | It matches this folder's code byte for byte. Four tampered files, with another router, another trustee, another fee and another desk, are all refused |
| What BscScan needs | Every contract rebuilt from its noted details and compared with the chain | 11 of 11 match |
| **Paying withdrawals and adding interest** | On that set: one person, then three at once in two funds, too little money, an old price, a new price, two days of interest, somebody else looking | 21 of 21 on a computer, 18 of 18 on a phone. Every payment is right to the last figure and comes from the trustee's wallet |
| Funds and vault on the new set | Buy, withdraw, cancel, put in, take out | 19 of 19 and 15 of 15 |
| The scripts on the new set | `post-nav` with and without the right, `keeper`, `settle` | 4 of 4. The keeper pays interest from its own wallet and prints nothing |
| **The private side on the new contracts** | Publish, seal, send, unseal, order as three people, prove, give access, withdraw as three people, on a local Zama chain | 62 of 62 |
| Every money flow on the set that's online today | Posting prices, funds, vault, lending, swap, Multiply, sending money, publishing the helper, terms, safety settings, ranges by hand, Phantom | 22, 19, 13, 18, 18, 21, 14, 5, 16, 30, 14 and 18 checks, all passing |
| Real PancakeSwap contracts | Add and take out, start a pool, move a range by hand, let the helper move it, on the copy | 4 of 4 |
| Every page and link | Every menu line on a computer and a phone, 27 pages, 38 links | 61 and 71 checks. Nothing broken, nothing wider than the screen |

## Found and fixed

- **The first funds had a back door for whoever published them.** That wallet could give itself the right to print, take or burn units. It never did: every one of its transactions was read and accounted for. A set published now gives that right up in the same transaction that makes it. The Security page says which kind is online.
- **Interest was printed.** The old script made free test USDT and gave it to the vault. Now it's a payment from the keeper's own wallet, and never for more than 31 days at once.
- **The page would have promised a fee ten times too low.** BNB testnet asks for 0.1 gwei, but MetaMask offers 1. The page now says 0.025 test BNB, and warns when a wallet has less.
- **A wallet could have refused the launch.** MetaMask may add half to its own estimate, which would go over what one transaction may use. The app sets the limit itself for a publish that big.
- **An old address file on another computer would have won over a new set.** The scripts now read the site's own file first.
- **"You're signed in" could cover the safety lines** in the signing window on a phone, for a few seconds. Notes stay behind that window now.

## Not done

- **The set on the real testnet is still the first one.** Its prices are from 30 November, so buying is paused, until the owner publishes their own.
- **Not tried with the real MetaMask:** the launch, paying a withdrawal and adding interest. The private contracts did go out from it, the same way.

# QA report · Fund prices from a wallet · 25 Dec 2026, later that morning

Covers the new "Unit prices" on the Manager desk, the two scripts for prices, and every money flow again, because the code that asks a wallet to sign changed. No contract changed.

## Passed

| Check | How | Result |
|---|---|---|
| Unit tests and types | `npm test`, `npm run typecheck` | 549 passing (14 new), no errors |
| **Sealing on the real testnet** | The owner sealed 200 USDT with their own MetaMask, then opened the figure | Both worked, opening on the owner’s word. The chain shows only an encrypted number, and the sealed contract holds exactly 200 USDT |
| The desk, for a wallet without the right | Computer and phone | It shows the prices and says who can post. No boxes |
| Posting all three prices | Three signatures and one transaction, on a copy of BNB testnet with the real price contracts | 22 of 22, four times: computer and phone, light and dark. The chain has the prices, dated that minute, and buying opens |
| Saying no halfway | Refuse the second signature | Nothing is sent, the figure you typed stays, and the window doesn’t claim that anything went through |
| Someone else posts in between | A second manager posts while the first is signing | The page says so before anything is sent, and shows the newer price |
| The wallet is on another network | MetaMask on BNB’s main network | It says which network to pick, and asks for no signature |
| A manager of one fund only | The other two rights taken away | One box, one signature, one transaction |
| A jump of more than 5%, words, nothing | Typed into the box | Stopped on the page, with the reason. The contract refuses a jump too |
| The wallet inside Bulan | The same posting, with a pretend wallet service | 15 of 15. Each question is in plain words |
| The scripts | `post-nav` with nothing set, for one fund, with a price but no fund, without the right. `let-post` for a new wallet, one that already may, and something that isn’t an address | 9 of 9 |
| Every money flow again | Funds, vault, lending, swap, Multiply, sending money, publishing the helper, terms, safety settings, pools by hand and by the helper, Phantom | 19, 15, 18, 18, 29, 14 and 15, 5, 16, 30 and 30, 14 and 14, and 18 checks, all passing |
| **The private side again** | Publish, seal, send, unseal, order as three people, prove, give access, withdraw as three people, on a local Zama chain | 62 of 62 |
| Every page and link | Every menu line on a computer and a 360-pixel phone, 35 pages, 46 links | None broken, and nothing wider than the screen |

## Found and fixed

- **A permission nobody should give.** If a page asked for permission to move your coins and named one of our own contracts that never takes any, such as the investor list, our window gave no warning. It now says "This contract never needs your coins. Decline it."
- **A signature on the wrong network would have shown the wallet’s own error**, about chain numbers. It says which network to switch to, like a transaction does.
- **The spending limit didn’t know a price.** Posting one counts as nothing now, because no money moves. A bundle with anything else in it still can’t be weighed, and says so.

## Seen, not explained

- **One page took more than 20 seconds to load, once,** while a second build ran on the same computer. The next eight loads took 0.02 to 0.04 seconds, and it didn’t come back. It looks like the pause in the report below.

## Not done

- **The three prices on the real testnet are from 30 November, so buying a fund is paused.** Only one wallet may post them, and its key isn’t on the computer these tests ran on. It has to post them, or let another wallet do it.

# QA report · Private money live, two wallets, any coin in, safety and a new menu · 25 Dec 2026, morning

Covers everything after the evening report below: the private contracts on the real testnet, the new menu, Pools with ranges that are watched, the terms window, the profile, the safety settings, asking twice, light mode, Phantom beside MetaMask, and quotes for any coin.

Money moved on a private copy of BNB testnet, with Venus's and PancakeSwap's real testnet contracts. Private money moved on a local Zama chain. The wallet inside Bulan ran with a pretend wallet service, and Phantom and Solana with pretend wallets that follow their published behaviour.

## Passed

| Check | How | Result |
|---|---|---|
| Unit tests, types, production build | `npm test`, `npm run typecheck`, `npm run build` | 535 passing, no errors |
| Contract tests | `contracts/` and `confidential/` | 40 and 30 passing |
| Real PancakeSwap contracts | Four tests on the copy: add and take out, start a pool, move a range by hand, let the helper move it | 4 of 4. A move costs about 0.0007 test BNB, publishing the helper 0.0031 |
| **Zama on the real testnet** | Read from the chain after the owner published them | All five contracts are exactly our build, with our rules, and joined to each other. Zama's own service sealed an amount and the contracts accepted it in a dry run |
| **The private side** | Publish, seal, send, unseal, order as three people, prove, give access, withdraw as three people. Phone and computer, light and dark | 62 of 62 |
| Phantom | Sign in, terms, look around, try to send, change wallet. Computer light and dark, phone dark | 18 of 18, three times. It's told no before Phantom opens |
| On a phone with no wallet in the browser | The sign-in window at a pretend https address | 3 of 3. MetaMask and Phantom each get a link that opens the same page inside their app |
| Any coin in | Live quotes for USDC, BTC and DOGE into USDT and BNB, the picker, search, too little, too much | Part of the 18 above |
| Safety settings | Permissions, safety word, limits, saved addresses, look-alikes, waits, the lock, on a computer and a phone, with both kinds of wallet | 30 of 30 |
| Terms and signing out | Tick, sign, say no, change your mind, a wallet that never answers | 16 of 16 and 17 of 17 |
| Profile | Link and unlink a Solana wallet, a forged signature, a wrong name | 17 of 17 |
| Pools with a price range | By hand, then by the helper: nearly out, out, move, earn again, stop, take out | 15 of 15 and 14 of 14 |
| The helper's server script | `npm run ranges` from an empty helper to a rule that ended | 14 of 14. The new range belongs to the same person, and the runner only pays the network fee |
| Publishing the helper from the app | The Publish page, one confirmation | 5 of 5 |
| Funds, vault, lending, swap, Multiply | Every money flow again after the changes | 15, 13, 18, 18 and 29, all passing |
| The guide | The whole tour on a computer and a phone, one lesson, keyboard only, as a visitor | 30, 33, 16, 8 and 21, all passing |
| Every page | 36 addresses on a computer, 28 on a 360-pixel phone, every menu line on both | No errors, and nothing wider than the screen |
| Opening a page while signed in | 28 pages with a wallet that comes back by itself, 21 of them again with the processor slowed six times | What the server sends matches what the page draws |
| Every link | 35 pages, 46 links, 11 to a spot on a page | None broken |
| Visitors stay separate | Eight visitors after someone with a wallet, and three broken cookies | Nobody gets someone else's wallet, and no page breaks |
| Light mode | Every screen looked at, and the main ones on a phone | Numbers and lines are readable |

## Found and fixed during these checks

- **On a phone, a note covered the Continue button.** "Your range is out" sat on top of the signing window. Notes now wait under an open window and come back when it closes.
- **On a phone, the three private screens were wider than the screen**, so the bottom menu slid out of reach. The new tabs now stack and fit 360 pixels.
- **The busiest pool had no picture.** BNB/USDT has 20,680 price steps today and the server stopped at 12,000, so the page showed flat bars and the pool’s average instead of your own share. It reads them all now, and joins the far ones so a phone gets 85 KB. On the live list, the money in every part of the picture matched to the dollar.
- **Settings drew itself twice** for someone already signed in, because one line asked for the wallet too early. Every page is now opened with a wallet that comes back by itself, also with the processor slowed six times.
- **The lock stayed shut after a reload** for a wallet inside Bulan, because it asked before the wallet was back.
- **The server kept one wallet state for all visitors.** Nobody saw another person's address, but the first moment of a page could be wrong for the next visitor, and a broken cookie gave an error page. Each visitor has their own state now.
- **The profile went quiet when Venus didn't answer.** It now shows the next step anyway.
- **Sending money showed a short address in the last question.** It shows the whole one.
- **Our own estimate was wrong:** publishing the first private fund costs 0.0136 test BNB, not 0.0014.
- **The number of coins is read from NEAR Intents' list.** It changes, so no page has it typed in.

## Seen, not explained

- **The test server stood still for about 10 seconds, a few times.** It was recorded twice. Both times it was inside Windows, closing a network connection, with none of our code running. It didn't come back in the next 400 page loads, which ran beside a plain program that only opens and closes connections. We think it's the network filter on this computer, but we haven't proved it. Watch for it on the real server.
- **The test browser closed by itself three times** while a visitor went through the guide, on a different page each time. It didn't in four more full runs with its log on, and its memory stayed under 100 MB.

## Not tested

- **A real Phantom and a real Solana wallet.** Both were pretend wallets. The links that open a page inside MetaMask’s and Phantom’s apps follow their own guides, but nobody has pressed them on a real phone yet.
- **Most of these screens with the real MetaMask.** The owner's own wallet published the private contracts on the real testnet on 25 December. Sealing 200 USDT and opening the figure worked there too, later that morning (see the report above).
- **A private order on the real testnet.** It needs a fresh fund price and three wallets.
- **The range helper on the real testnet.** It isn't published yet.
- The real Privy service and real AI answers, for the same reasons as below.
- Safari, Firefox and a real phone.

# QA report · The front page, the signing window and live security checks · 24 Dec 2026, evening

Covers the new front page line and sections, the window you see before every signature, the Security button, window and page, publishing the private contracts one fund at a time, and the guide's new step for an empty wallet. No contract changed.

Money moved on a private copy of BNB testnet, with Venus's and PancakeSwap's real testnet contracts. Private money moved on a local Zama chain. The wallet inside Bulan ran with a pretend wallet service.

## Passed

| Check | How | Result |
|---|---|---|
| Unit tests, types, production build | `npm test`, `npm run typecheck`, `npm run build` | 427 passing (19 new), no errors |
| Contract tests | `contracts/` and `confidential/` | 27 and 30 passing |
| The front page on a computer | Every section, both sides of the coin and all three steps, at seven sizes from 1280×720 to 2560×1300 | Each fits one screen. Nothing is cut off or scrolls sideways |
| The front page on phones and a tablet | 360, 390 and 820 px wide | No sideways scroll |
| Every link | Followed on all 26 pages, on a computer and a phone | 36 different links, 10 of them to a spot on a page. None broken, and each stops below the menu bar |
| **The new signing window, with real requests** | Funds, vault, save, borrow, repay, swap, Multiply, pools and sending money out, with MetaMask and with the wallet inside Bulan, light and dark, from 390×844 to 1366×650 | All pass. The amounts in the window match what left the wallet |
| **The private side** | Publish, seal, send, unseal, order as three people, prove, give access, withdraw as three people | 62 of 62 with each kind of wallet |
| Publishing one fund first | Six confirmations, then four more for the next fund | Private screens open after the first six. It cost 0.0136 test BNB on the real testnet |
| **Security** | The button, the window and the page, on a computer and a phone: open, close three ways, keyboard focus, live answers, the contract list | 23 of 23 and 21 of 21 |
| Security when something is wrong | Contract code that differs, a vault that's short, a stopped chain, a service that doesn't answer | Each one says so. No answer never counts as a pass |
| Our 12 contracts, read from the real testnet | `npm run note-code` | All 12 are the same as this morning |
| The guide | The whole tour at three sizes, every other lesson at two, an empty wallet, keyboard only, as a visitor, and signing in halfway | All pass |
| Getting around like a person | Every screen opened from the menu after scrolling down the one before, on a computer and a phone, and the back button | Each starts at its top, with the right title and menu mark. Going back keeps your place |
| Signing in | Email and Google through the pretend service | 31 of 31 and 6 of 6 |
| Motion | "Reduce motion" on the computer, and "Pause motion" on the page | Everything stands still, and the coin still shows both sides |

## Found and fixed during these checks

- **On a small laptop, the foot of the menu was below the screen**, with Security and Guides in it. The list now scrolls by itself, and the logo and the foot stay in view.
- **A new screen opened halfway down.** If you had scrolled, the next screen kept that place, on phones and computers. Earlier tests opened each page directly, so they missed it. A film of the phone caught it.
- **On a phone, new visitors couldn't reach Security.** "More" asked them to sign in first, though it only lists screens. It's open now, like Settings.
- **The guide told people with an empty wallet to type an amount**, while the free coins button sat in the dark part where nothing can be pressed. It now lights that button first, and carries on by itself once the coins are there.
- **A green dot kept pulsing with motion turned off.**
- **The assistant dropped its own link to the live checks**, because Security wasn't on the short list of pages it may link to. And it took "why should I use Bulan?" for a request for financial advice.
- **Two demonstrations on the front page disagreed with themselves**: the price boxes showed the new range before the handles moved, and the button still said "Sign to reveal" with the amounts showing.
- **On a phone, "Seal this order" showed its result above the screen.** It now brings you up to it, and the whole result fits one screen.
- **"Who can read what" in the footer led to the wrong place**: a closed question, half under the menu bar. Two things on that page had the same name. A link to one question now opens it too, and the page has no empty corner any more.
- **The Publish page asked for 14 confirmations at once.** One fund is enough to switch the private side on, so it now starts with 6.

## Not tested

- **Most of these screens on the real testnet with real MetaMask.** Opening a Multiply loop, a swap and adding to a pool did go through there on 24 Dec, from the owner's own wallet. The rest moved money only on the private copies.
- **The private contracts on the real testnet, the real Privy service and real AI answers.** Same reasons as in the reports below.
- Safari, Firefox and a real phone.

## Residual risk

- **Nobody independent has read our contracts.** The Security page says so.
- **The units and orders contracts online are older than the code here.** The live check compares them with what we noted down, not with this source.
- **A test copy of BNB testnet is only good for about an hour.** After that, free servers refuse to look up old data, and pages on the copy say they can't read a pool or a balance. The real site only asks for new data.
- Points from the earlier reports still stand.

---

# QA report · The three steps, the guide, price ranges, one-click loops and sending money out · 24 Dec 2026, afternoon

Covers the front page's joined "Add money, Seal your order, One total opens" section, the "New to Bulan?" guide, looking around without signing in, dragging your own price range in a pool, Multiply on BTC, SOL and BNB, sending money out of the wallet, and what the assistant learned about all of it. No contract of ours changed.

Pools and loops ran on a private copy of BNB testnet, with PancakeSwap's and Venus's real testnet contracts. Venus's signed swap prices came from its live test service.

## Passed

| Check | How | Result |
|---|---|---|
| Unit tests, types, production build | `npm test`, `npm run typecheck`, `npm run build` | 408 passing (84 new), no errors |
| The three steps on the front page | Nine screen sizes, 360×740 to 1920×1080: fits, overlaps, sideways scroll, button size. Then links, arrow keys, the Next button and frantic clicking | 152 of 152. Each step fits one computer screen from 1280×720 |
| **The guide, every card** | The whole tour at 1440, 820, 390 and 360 px, light and dark: the right thing is lit, nothing covers it, and pressing the real button moves on | All pass, also by keyboard, and after "Don't show me again" |
| Every other screen's own walk-through | 11 lessons on a computer and on a phone | 79 of 79 |
| Opening an account from inside the guide | Pretend wallet service, email sign-in | 4 of 4. The guide steps aside, then goes on with your own account |
| Looking around without a wallet | 19 screens | All open. No made-up address or balance is ever shown |
| **A pool with your own price range** | Drag, type and nudge the range, add BNB and USDT, collect fees, take it all out | 14 of 14 on the page. 3 of 3 against the contracts: spare BNB comes back, fees arrive, and the position closes |
| Dragging the range with a finger | Real touch events at 390 px | 7 of 7. The page stays still while you drag, and still scrolls when you swipe up |
| **One-click loops** | USDC, SOL at 2.6× and BNB at 3×, opened and closed, with both kinds of wallet | All pass. Opening and closing one cost about 1 USDC |
| **Sending money out** | BNB and three coins, with both kinds of wallet | 29 of 29. Exact amounts arrived. Short, mistyped, empty, own and known-contract addresses are refused |
| The assistant starting a guide, or filling in a payment | "show me how pools work", "send 2.5 usdc to 0x…" | 4 of 4. Nothing happens before you say yes, and it never sends |
| **Everything older, on the new code** | Funds, vault, save, borrow, repay, swap, and the private flows on a local Zama chain | All pass |

## Found and fixed during these checks

- **"Hantar 10 kepada…" was read as ten thousand.** The "k" of the next word counted as "thousand". It now has to stand right behind the number, on its own.
- **On phones, the two-row header covered what the guide pointed at.** My first test missed it too. The guide now measures the real header, and the test fails if anything lit sits under it.
- **A popular loop would have lost 27% on the way in.** On BNB Chain, $1,000 buys only about $726 of sUSDe, because hardly anyone trades it there. Multiply now shows the real cost of getting in before the yearly rate.
- **The fund page never finished loading for a visitor without a wallet.**
- **Multiply showed nothing for almost 7 seconds after a restart**, because it asked for the cost of every swap first. The rates now show in about a second, even when one of its four sources is slow, and the swap costs follow. The list that needs those costs for its order and warnings still waits for them. Checked with a late answer and with none, 20 of 20.
- **If DefiLlama was down, the whole Multiply page was empty.** Now only the pairs that need it are missing, and the page says so.
- **A Venus price more than 1% worse than the lender's own is refused**, with the reason. It showed itself when the copy of the chain had been running for an hour and its prices were old.

## Not tested

- **These screens on the real testnet with real MetaMask.** All money moved on the private copy.
- **Venus's swap service under load.** It is open but not in its documentation.
- **The real Privy service, the private contracts on the real testnet, and real AI answers.** Same reasons as in the reports below.
- Safari, Firefox and a real phone.

## Residual risk

- **Loops depend on Venus's quote service.** If Venus closes it, opening and closing in one click stops, and you repay step by step on the Lend and borrow page. We ask Venus before mainnet.
- **The BNB/USDT test pool is empty until someone adds to it.** The first person opens it, at the price shown on the page.
- **One crash in the test browser, in one of the private runs.** It didn't come back in 4 more runs of the same flow, nor in 8 fresh openings of the page, and memory was fine. We haven't found the cause.
- Points from the earlier reports still stand.

---

# QA report · Google and email sign-in, the wallet inside Bulan, the new logo and the two sides · 24 Dec 2026, late night

Covers signing in with Google or an email, the wallet that gives you, Bulan's own **Approve this?** window, the backup, optional free network fees, the redrawn logo, and the front page's two sides: DeFi and TradFi. No contract changed.

Two pretend services stood in for the real one, because the owner hasn't made the Privy app yet. "Pretend wallet service" means our page with a stand-in for Privy's whole library. "Real library" means Privy's real code in our page, talking to a pretend Privy server.

## Passed

| Check | How | Result |
|---|---|---|
| Unit tests, types, production build | `npm test`, `npm run typecheck`, `npm run build` | 324 passing (51 new), no errors |
| **The real library, start to finish** | Sign in with Google, back to the page you left, one wallet made, one approval, one signature, one transaction on a copy of BNB testnet, sign out | 10 of 10. Email: 6 of 6, including a wrong code, and signing out and in again twice |
| The wallet's locked window opening early, late or never | Real library, opened 0 to 2,000 ms after the page, and blocked | A wallet about 1.5 seconds after signing in, or as soon as that window opens. Blocked: signed out, with the reason |
| **Every public money flow with the inside wallet** | Pretend wallet service, copy of BNB testnet: test money, vault, funds, save, borrow, repay, Multiply, swap, pools, reload, sign out | All pass. Each one ran at 1440 or 390 px, in light or dark |
| **Every private flow with the inside wallet** | Pretend wallet service, local Zama chain: publish, seal, send, unseal, a batch with three people, certificates, access, withdraw, close | 67 of 67 |
| The same flows with a MetaMask-like wallet | Same chains, new code | Private 61 of 61. Funds, vault, save, Multiply and swap all pass |
| Declining | Test money, buying a fund, opening sealed amounts | Nothing signed, nothing sent, and the page says so |
| A signature that differs from what was approved | Unit tests: another receiver, amount, instruction, fee, network, kind of transaction or wallet | Refused, nothing sent |
| Requests it can't read, permissions with no limit, unknown contracts, other kinds of message | Unit tests | Warned about, or refused |
| Free network fees | A pretend fee payer that says yes, says no, changes its mind, is down, or sends the payment but loses its answer | 17 of 17. Bulan asks again with the real fee, and never pays twice |
| Words in the Approve window against the chain | All 11 coins' decimals read from the contracts | All match |
| The front page | Each section measured at five computer sizes, 1280×720 to 1920×1080, and on two phones. The hero and the two sides also at seven widths in between | Every section fits one computer screen. Nothing overlaps or runs off the side |
| Buttons on phones | 23 pages at 360 and 390 px | No text past its button |

## Found and fixed during these checks

- **The first sign-in could sit still for 30 seconds.** If we asked for a wallet a moment before Privy's locked window had opened, the library missed the news and waited. It happened in 4 of 6 timings. Every request now waits for that window first.
- **A free payment could have been paid twice.** If the fee payer sent it but its answer got lost, Bulan would have asked again. It now looks on the chain first, and a second try keeps the same place in line, so only one of the two can count.
- **A hidden fee could have passed as "free".** A newer kind of transaction keeps its fee in another field, and our comparison didn't look there. It now accepts only the kind it asked for.
- **Short addresses in the Approve window.** Whoever takes, gets or reads something is now shown in full, because look-alike addresses match the first and last few figures.
- **Google would have been refused on every page but one.** Privy only returns people to addresses on an exact list, and we were sending the page they happened to be on. Google now always returns to the same page, and Bulan takes them back to where they were.
- **The Approve window showed vault shares a million times too big**, because they have 24 decimals, not 18. Found by comparing every coin with the chain.
- **"Something we can't read" while publishing.** The last steps join contracts that were made a minute earlier, so they weren't on any list. The wallet now works out which ones you made yourself.
- **Text spilled out of buttons on phones**, in Settings (an older flaw) and in the sign-in window.
- **Buttons shook under the pointer** when animations were off. An older flaw.
- **"Sign in" blinked in Settings** after a reload, just before your wallet was back.

## Not tested

- **The real Privy service, a real Google account and a real email.** That needs the owner's App ID.
- **The backup window with a real key.** It opens on Privy's address, so only a real account can show it.
- **The real fee payer.** The script and the site were checked against a stand-in only.
- **The private contracts on the real testnet, real AI answers, and real MetaMask on the new screens.** Same reasons as in the report below.
- Safari, Firefox and a real phone.

## Residual risk

- **We rely on Privy** to keep the key and to sign only when asked. Its description of how the key is split is its own; we haven't checked it.
- **Whoever gets into your email can get into your wallet**, unless you add a second step. That's on the list before real money.
- **The new package brings 174 others.** `npm audit` went from 39 warnings to 43. The three critical ones are in test tools, were there before, and never reach the site.
- **Expect Firefox and Safari to take about 25 seconds to seal the first time**, not 15. The setting that made them faster blocks Privy's backup window. We haven't timed those two browsers.
- Points from the earlier reports still stand.

---

# QA report · Private orders with Zama, the assistant, swap and charts · 24 Dec 2026, night

Covers the encrypted contracts and their screens, the new assistant and its memory, swap, stock charts, dark mode, settings, the window before you sign, and the new hero. The fund and vault contracts didn't change.

## Passed

| Check | How | Result |
|---|---|---|
| Unit tests, types, production build | `npm test`, `npm run typecheck`, `npm run build` | 273 passing, no errors |
| Encrypted contracts | `npm test` in `confidential/`, on Zama's local chain | 30 of 30 |
| **Publishing, rehearsed on a copy of the real BNB testnet with Zama's real contracts on it** | The real Publish page and a test wallet | 14 transactions, 11 contracts, all under BNB's size limit, 33.7M gas |
| **Sealing with Zama's live testnet service** | Same copy. The service sealed the amounts, and Zama's own checking contract accepted them | Sealed USDT 3 of 3, a certificate 2 of 2, the memory key 2 of 2 |
| Every private flow | Real buttons on a local Zama chain: seal, send, unseal, buy and withdraw in a batch, certificates, access, declining, wrong amounts | 59 of 59 at 1440 px in light and at 390 px in dark |
| Closing sealed amounts from Settings | Same chain | 8 of 8. Covered again, and MetaMask asks again |
| How long sealing takes | Live service, Chromium, 16 cores | About 13 seconds the first time, then about 6 |
| Every public money flow, through the new window | Real buttons on a copy of BNB testnet: demo check, buy, withdraw, cancel, vault in and out, save, borrow, repay, take out, loop, unwind, declining, too-large amounts | All pass at 1440 px in light and at 390 px in dark. No permission or money left behind in our contracts |
| Swap and starting a pool | PancakeSwap's own testnet contracts, on the same kind of copy | All pass |
| Stock charts | Every interval, chart type and drawing tool, saved drawings, touch | All pass |
| The assistant | A pretend AI that also misbehaves on purpose, 1440 px light and 390 px dark | Chat 15 of 15, prepared steps 16 of 16, safety 9 of 9, memory 13 of 13, private copy 13 of 13 |
| The private copy on Walrus | The real Walrus testnet, saved in one browser and opened in another | Opens for the same wallet. Another wallet sees nothing |
| Contrast and touch sizes | 22 pages, light and dark, 1440 and 390 px | Pass |
| Landing page | Each section against 1280×720, 1366×768, 1440×900, 1536×864 and 1920×1080 | Every section fits one screen |
| Yield, Halal check and five more pages, reached from the landing page | Every box compared with the same page opened directly | The same, both ways |

## Found and fixed during these checks

- **Sealing took about 50 seconds.** The browser was limited to one processor core. Two headers fixed it.
- **A wallet address could leave the browser in pieces**, when a long message was cut before the address was hidden. It's now hidden first, and hidden again on the server.
- **Two sentences in the app said too much.** Someone you give access to can read payments of that coin too, not only the balance. And the settings page said we "never receive" sealed amounts, when the truth is that we don't keep a copy.
- **"Who's looking?" was unreadable on phones** on the questions page, because a button in the app had the same style name.
- **Words under the moon** on the Portfolio and savings cards. The moon is smaller there now.

## Not tested

- **The private contracts on the real testnet.** Nobody has signed the publishing yet, so opening a sealed balance there hasn't been seen either. Zama's service only opens what it has seen on the real chain.
- **Real AI answers.** No key was available.
- **Real MetaMask** with the private screens, the new window and the swap. The test wallet behaves like it, but it isn't it.
- CoinMarketCap with a key. Safari, Firefox and a real phone.

## Residual risk

- **The contracts are unaudited**, and everything here is test money.
- **A batch hides you among the people in it.** The contract waits for three wallets, and three is not many. Someone who knows the other two can work out the third.
- **The fund's publishing wallet can read sealed fund units**, as a real registrar must. It can't read sealed USDT, and it can't move anything.
- **We rely on Zama** for encryption and opening, and on Walrus to keep the private copy, about 53 days at a time on testnet.
- **Buying pauses when fund prices are older than 7 days.** On testnet they are, until someone posts new ones.
- Points from the earlier reports still stand: rulings can change, logo approval, Terms and Privacy Policy.

---

# QA report · Halal check, Multiply, Pools and the double save · 24 Dec 2026, evening

Covers the first real MetaMask test of Save and Borrow, the bug it found, and four new parts: Halal check, Multiply, Pools and small stock amounts. No contract changed.

## Passed

| Check | How | Result |
|---|---|---|
| Unit tests, types, production build | `npm test`, `npm run typecheck`, `npm run build` | 107 passing (33 new), no errors |
| **Real MetaMask on the real testnet: Save and Borrow** | A person saved test USDC and borrowed 50 test USDT. Then read back from the chain | The loan is right. The save went through twice, 1,000 instead of 500. That was our bug, below |
| The double save, after the fix | A test wallet that keeps requests open, like MetaMask, on a local copy of BNB testnet: page reload, second tab, leaving and coming back | 9 of 9, 9 of 9 and 6 of 6. One save each time |
| Halal check against the official page | Every coin's status, meeting and date compared with sc.com.my/digital-assets, read fresh | All 23 coins match. No coin has a ruling the council didn't give. 23 of 23 checks at 1440 and 390 px |
| Multiply, Pools, Stocks | Figures on screen compared with the same sums done separately, plus every filter, sort and link | 35 of 35 at 1440 px and at 390 px |
| SpaceX price | New price contract read on BNB, against CoinGecko | $157.06 and $155.90, 0.7% apart |
| Funds and vault, then save, borrow, repay, loop, unwind | Real buttons on a local copy of BNB testnet | 14 of 14 and 12 of 12 |
| Yield, search, assistant | 1440 and 390 px | 34 of 34 at each size |
| Landing page controls and questions | 1440 and 390 px | 38 of 38 and 41 of 41 |
| All 20 app pages: errors, contrast, touch sizes, sideways scroll | 1440 and 390 px, and the new ones at 360 px | Pass |
| Posting fund prices | The real script, on a local copy | All three funds could be bought again afterwards |

## Found and fixed during these checks

- **One save could become two.** MetaMask keeps a request open while our page reloads or a second tab asks again. Our app forgot it, so pressing Save queued a second copy. The app now remembers it, says so, and sends nothing until the first is answered.
- **A failed transaction said "Nothing moved", which made trying again natural.** It now says to check the balance first.
- **"BNB Chain refused this: Error."** told nobody anything. The app now shows the contract's own reason, and reads the wallet again.
- **The price scripts would have stopped on a fresh clone**, because the folder with the addresses isn't in git. They now fall back to the copy the website uses.
- **"Link my wallet" was read as the coin LINK** in a Shariah question. Tickers that are everyday words now count only in capitals.
- **A new wallet saw the buying form for a moment** before the page knew it still had to pass the demo check. The page now waits.

## Not tested

- **The AI answers.** No `ANTHROPIC_API_KEY` was available.
- With real MetaMask: the fix for the double save, buying a fund (paused until new prices are posted), the practice loop, declining a request, and the wrong network.
- Safari, Firefox and a real phone.

## Residual risk

- **Rulings can change.** The list is a dated copy. Compare it with the official page before every release.
- **Halal check covers Malaysia's council only.** Other councils and scholars can disagree, and the page says so.
- **Pools and Multiply depend on free public lists** from PancakeSwap, Venus, Lista and DefiLlama. If one is down for long, the page says so and leaves its numbers out.
- **Multiply doesn't count the cost of swapping**, and the page says so.
- Points from the earlier reports still stand: logo approval, Terms and Privacy Policy, unaudited contracts.

---

# QA report · Yield, the assistant and the glass app · 24 Dec 2026

Covers the shorter landing page, the full moon, the questions page, the new app frame, the Yield screen, search and the assistant. No contract changed.

## Passed

| Check | How | Result |
|---|---|---|
| Unit tests, types, production build | `npm test`, `npm run typecheck`, `npm run build` | 74 passing (27 new), no errors |
| Funds and vault | Test wallet pressing the real buttons on the finished build, against a local copy of BNB testnet | 14 of 14 steps |
| **Real MetaMask on the real testnet** | A person: connect, get 10,000 test USDT, approve, put 2,000 in the vault, take 400 out. Then read back from the chain | 4 of 4 transactions succeeded. 8,400 in the wallet and 1,600 in the vault. The approval was for the exact amount, with nothing left over. Portfolio, vault and Activity show the same |
| Save, borrow, repay, loop, unwind | Same local copy | 12 of 12 steps |
| Yield, search and the assistant | Every tab, sort, chain filter, a live quote, the Shariah switch, keyboard search, five questions, at 1440 and 390 px | 34 of 34 at each size |
| Every landing control, and the questions page | Finished build at 1440 and 390 px | 38 of 38 and 41 of 41 |
| Landing menu | Mouse, keyboard, phone sheet, links from other pages | 12 of 12 |
| All 18 app pages | Read-only wallet on the real testnet, 1440 and 390 px. Eight pages also at 1024 and 360 px | No errors, no sideways scroll |
| Contrast (WCAG AA) on glass | Measured from the real pixels behind each word, because the panels are see-through | Pass on all of the pages above |
| 44 px targets on phones | Same pages at 390 and 360 px | Pass |
| One section, one screen | 1366×650 and 1440×900 | Each landing section fits, within 1% |
| Links to Pendle | Opened for one market on Monad and one on BNB Chain | Right market, same rates as ours |

The landing page is now about 930 words and 10 screens at 1440×900.

## Found and fixed during these checks

- **The yearly rate could contradict the payout.** One card said "a loss of $8.87" and "4.50% a year after fees". Pendle's own figure leaves out the swap into the market's coin. We now work the rate out from what you'd really get back.
- **The Leveraged and Provide liquidity tabs showed the fixed rate's payout.** Each tab now has its own example, and Leveraged says you can lose it all.
- **Answers could come back in the wrong order** when a second question was typed before the first was answered.
- **On phones the side menu covered the page, and the search box pushed the title away.**
- **The new top bar's style leaked onto the landing page's product cards.**

## Not tested

- **The AI answers.** No `ANTHROPIC_API_KEY` was available. Only the answers from our own list were checked, and what the page does without a key.
- With real MetaMask: buying or withdrawing a fund (paused until new prices are posted), Save, Borrow and Loop, declining a request, and switching from the wrong network.
- Safari, Firefox and a real phone. All checks used Chromium.

## Residual risk

- **Yield depends on Pendle's and DefiLlama's free public lists.** If one is down for long, that list says so and stays empty.
- **The AI's limits are counted in memory**, per server instance. Set a spending limit in the Claude Console before adding a key.
- **AI answers can be wrong.** The page says so, and the assistant is told never to promise a return. Read a sample of answers before a public demo.
- **The local copy of testnet** had its price age limit raised so buying could be tested. On the real testnet, buying stays paused until new prices are posted.
- Points from the earlier reports still stand: logo approval, Terms and Privacy Policy, unaudited contracts.

---

# QA report · Landing page, second pass · 23 Dec 2026, late

Covers the floating menu, the new hero, the calmer grounds, the product icons, the scroll rule, the phone layout and the legal page. No contract, order or wallet code changed, so the flow tests in the next report weren't run again.

## Passed

| Check | How | Result |
|---|---|---|
| Unit tests, types, production build | `npm test`, `npm run typecheck`, `npm run build` | 47 passing (11 new), no errors |
| Every landing control | Finished build at 1440 and 390 px | 34 of 34 and 37 of 37 |
| Menu | Normal at the top, floats after one scroll, back to normal at the top. Dropdown by mouse and keyboard, Escape, click outside, phone sheet, links from the legal page | 13 of 13 |
| One section, one screen | 1366×650, 1366×768, 1440×900, 1920×1080 | Each section fits its window, within 1% |
| Scroll rule | One wheel notch at a time, down and up | 27 of 27 land on a whole section |
| Section links | The same three links pressed again and again | 33 of 33 arrive |
| All 18 app pages | Read-only wallet on the real testnet | Every page loads, no console errors |
| Contrast (WCAG AA), 44 px targets, sideways scroll | Landing, legal and markets at 1440, 1024, 720, 390 and 360 px | Pass |

The landing page went from 1,838 words and 14.8 screens to about 1,040 words and 11 screens at 1440×900, and from 26 screens to about 12.5 at 390×844.

## Found and fixed during these checks

- **A section link could be cancelled.** A late "scrolling stopped" signal made the scroll rule pull the page back. It happened in 1 of 54 clicks, and every time when the signal was sent on purpose. A clicked link now always wins.
- **Quotes could wait 25 seconds and start over.** Next.js refreshed the NEAR Intents coin list without a time limit and held every answer open until it ended. We now keep the list ourselves, with a 5 second limit and the last good list as a fallback.

## Not tested

- Real MetaMask, and any signed transaction on the real testnet.
- Safari, Firefox and a real phone. All checks used Chromium.
- Live NEAR Intents quotes. During these checks the service answered "Quoting for this pair is not available", also when asked directly. The page then says "No quote right now".

## Residual risk

- **Logo approval.** BNB Chain and Zama ask projects to get approval before using their logos.
- **Terms of Use and a Privacy Policy don't exist yet**, but the notice in the app asks people to agree to them. The legal page covers the testnet demo in plain words. A lawyer has to write the real ones.
- **Smoothness wasn't judged on a normal screen.** The test browser sometimes stopped drawing for seconds at a time, on another site too, while using almost no processor time.
- **CoinGecko prices and the Venus rate history** still use the Next.js cache that caused the quote delay. They would wait the same way if those services hang.

---

# QA report · Bulan Finance · 23 Dec 2026, evening

Covers the rename to Bulan Finance, the single green and apricot design, the two added colours and the new landing sections. The report from earlier the same day is below: its "both designs" results include the blue design, which has since been removed.

## Passed

| Check | How | Result |
|---|---|---|
| Contract tests | `npm test` in `contracts/` | 27 passing. No contract changed |
| Web unit tests, types, production build | `npm test`, `npm run typecheck`, `npm run build` | 36 passing, no errors |
| Funds and vault | Test wallet pressing the real buttons on the final build, against a local copy of BNB testnet | 14 of 14 steps |
| Save, borrow, repay, loop, unwind | Same | 12 of 12 steps |
| New landing sections | Step links, both sliders (one by keyboard), who's asking, Shariah and conventional filters, first certificate, app pictures, Pause motion, at 1440 and 390 px | 23 of 23 at each size |
| All 18 pages | Read-only wallet on the real testnet | Every page loads, no console errors, no sideways scroll |
| Layout, contrast (WCAG AA), 44 px targets | Landing, a fund and activity at 1440, 1024, 720, 390 and 360 px | Pass. Text on a gradient is measured against its least readable shade |

## Not tested

- Real MetaMask, and any signed transaction on the real testnet.
- The changed contracts on testnet (needs the deployer key).
- Safari, Firefox and a real phone. All checks used Chromium.

## Residual risk

- **Testers see the disclaimer again**, because its browser key was renamed.
- The local copy of testnet had its price age limit raised so buying could be tested. On the real testnet, buying stays paused until new prices are posted.

---

# QA report · Splashz Treasury · 23 Dec 2026

Covers the new app pages, both designs and the contract fixes. The 26 Nov report is kept below.

## Passed

| Check | How | Result |
|---|---|---|
| Contract tests | `npm test` in `contracts/` | 27 passing |
| Web unit tests | `npm test` in `web/` | 36 passing |
| Types and production build | `npm run typecheck`, `npm run build` | No errors. One warning from a wallet library's own code |
| Funds and vault, both designs | Test wallet on a local copy of BNB testnet: confirm, get test USDT, decline, buy 500, withdraw 100, cancel, vault in 1,000, out 400, too much refused | 14 of 14 steps in each design |
| Save, borrow, repay, loop, unwind | Same local copy, real Venus testnet contracts | 12 of 12 steps in each design |
| All 18 pages, both designs | Read-only wallet on the real testnet | Every page loads, no console errors, no sideways scroll |
| Layout, contrast (WCAG AA), 44 px targets | Landing, vault and activity at 1440, 1024, 720, 390 and 360 px. Other pages at 1440 and 390 | Pass |
| Activity finds real history | A real buy from 27 Nov, compared with the fund's on-chain total | Found: 2,000 USDT for 1,945.58 units |
| Quotes from other chains | Live NEAR Intents, Solana, Ethereum and Tron | Pass |

## Found and fixed

1. **Activity failed or could say "nothing" about deleted history.** Free testnet servers keep events for only a few hours. See "Activity" in the README.
2. **Every cross-chain quote was refused**, because the recipient was a burn address. It's now a random address made when the server starts, never the user's.
3. **Satoshi, the body font, never loaded on the live site.** Asking for two fonts in one request drops the second.
4. **A withdrawal could be lost** if the browser forgot its id. The new router lists open withdrawals on-chain (needs a redeploy).
5. **The page said an independent trustee keeps the assets.** On testnet that's one of our own wallets, and the app now says so.

## Not tested

| What | Why |
|---|---|
| Real MetaMask, and any signed transaction on the real testnet | Needs a person with a wallet |
| The changed contracts on testnet | Needs the deployer key |
| Buying a fund on the real testnet | Paused: unit prices are over 7 days old. Run `npm run post-nav` for each fund |
| Vault interest on the real testnet | The keeper last ran on 30 Nov. Run `npm run keeper` hourly |

## Residual risk

- Contracts are unaudited. Testnet only.
- Activity depends on free servers. Older pages can take up to 20 seconds, and a spot can come back as "couldn't check".
- Private orders and certificates are samples until the Zama contracts exist.

---

# QA report · Splashz Treasury · 26 Nov 2026

Environment: an isolated build sandbox. Only the npm registry was reachable. There was **no** BSC RPC, DefiLlama, Pyth, Fontshare or MetaMask. Every result below says which of these it depended on.

## Passed (with evidence)

| Check | Command / method | Result |
|---|---|---|
| Contract unit tests | `cd contracts && npx hardhat test` | 14 passing |
| Fund-flow invariants | Same suite. It covers router balance staying 0 after subscribe, fee cap, order-id replay, slippage, ineligible investor, units moving only to eligible holders, and settle vs. cancel permissions | Pass |
| NAV oracle safety | Same suite. It covers wrong signer, replay, older `asOf`, future `asOf`, jump above the cap, and stale NAV | All reverts as designed |
| Trustee can't pay | Same suite | Settlement reverts; redemption stays Pending |
| Local deploy rehearsal | `npx hardhat run scripts/deploy.ts` (in-process network) | Deploys all contracts, posts first NAVs, writes config with `deployBlock` |
| Web type safety | `npm run typecheck` | 0 errors |
| Web unit tests | `npm test` (yield summariser, Hermes parser, amount parsing, slippage) | 7 passing |
| Production build | `npm run build` | Success, 8 routes |
| Landing page renders | Headless Chrome 1440×900, full-page screenshot | Pass. Launch app button → `/app` |
| App gate | Headless Chrome on `/app`, `/app/portfolio`, `/app/stocks`, `/app/funds/x` | Gate shown on all four until a wallet connects |
| Disclaimer gate | Checkbox → “Agree and continue” | Pass |
| Connect wallet (first visit) | Mock EIP-6963 provider announcing `io.metamask` | Modal covers the full viewport; connects; topbar shows the address; dashboard renders |
| Connect wallet (returning) | Mock with an authorised account | Reconnects into the dashboard |
| No MetaMask | Plain browser | Modal shows the “Install MetaMask” link |
| Hydration | Production server, all routes | No React hydration errors (fixed during QA, see below) |
| Honest fallbacks | DefiLlama unreachable in the sandbox | Every rate shows “unavailable” or a dash; no numbers invented |

## Failed, then fixed during QA

1. **Wallet modal scrim covered only the header.** The topbar's `backdrop-filter` trapped `position: fixed`. Fixed by portalling the modal to `<body>`, then re-verified.
2. **React hydration error #418 on every `/app` route.** The server rendered a skeleton while the client chose the gate. Fixed with `useMounted` for wallet-dependent UI, then re-verified with zero errors.
3. **`/api/yields` was statically prerendered at build time.** A build without network access would have served “unavailable” for the first 5 minutes in production. Fixed by making the route dynamic, with caching on the fetch layer.
4. **The gate could hang on the skeleton forever** if a wallet stalls during reconnect. Fixed by allowing 1.5 s, then showing the gate.

## Live data verification (26 Nov, 15:20 Bangkok)

Run in a real browser (Claude desktop browser pane), not the sandbox:
- DefiLlama: all 6 pool ids return live data. Venus USDT 3.42%, Venus USDC 2.94%, Lista USD1 1.43%, Aave USDT BSC 2.26%, Aave USDC ETH 3.05%, Aave USDT ETH 3.07%. The earlier “unverified” Aave id is correct. Browser calls (CORS) are allowed.
- CoinGecko: xStocks and BNB/USDT/USDC return prices updated within about 30 s. Browser calls are allowed.
- Pyth Hermes: price calls refused without a key, so it was **replaced** by CoinGecko. Feed ids themselves were verified.
- BSC testnet RPC: `data-seed-prebsc-1/2` **fail from browsers**; this would have broken every contract read in production. Switched to publicnode with drpc as fallback (both work).
- End to end in headless Chrome, with server routes dead and those real values served at the public endpoints: live strip, 6 vault cards, hero card and stocks table all render; zero page errors.

## Not tested, and why

| Not tested | Why | How to test after deploy |
|---|---|---|
| Testnet deployment and BscScan verification | No RPC or keys in the sandbox; the agent never handles private keys | Sebastian runs `npm run deploy:testnet` |
| Real MetaMask: connect, switch chain, sign | No extension in a headless sandbox | Manual run with MetaMask on chain 97 |
| Subscribe / redeem / vault transactions from the UI | Needs deployed contracts and a wallet | Manual run of the demo script below |
| Server-side DefiLlama / CoinGecko from the production host | Sandbox blocked; verified from a browser instead | Open `/api/yields` and `/api/stocks` on the host |
| Receipts over real RPC (log range limits) | Network blocked | Do one subscribe, then check Portfolio → Receipts |
| Keeper and post-nav scripts against testnet | Network blocked | Run each once after deploying |
| Real fonts (Cabinet Grotesk / Satoshi) | Fontshare blocked; screenshots used fallback fonts | Visual check on earn.splashz.xyz |
| Wrong-network banner | Mock wallet was on chain 97 | Connect MetaMask on BSC mainnet, then press Switch |

## Demo script (run twice before Friday)

1. Open `/`, then click Launch app, accept the disclaimer, and connect MetaMask.
2. Click Get 10,000 test USDT.
3. Open a fund, then Confirm eligibility → Approve → Subscribe 1,000. Units appear.
4. In the vault, Deposit 1,000.
5. In Portfolio, check the holdings and both receipts, and open one on BscScan.
6. Redeem 100 units. It shows as pending. The trustee settles with `settleRedemption` from a script or BscScan write; then refresh.

## Residual risk

- The demo depends on public BSC testnet RPC uptime. Keep a private RPC URL ready for `NEXT_PUBLIC_BSC_TESTNET_RPC`.
- Fund NAVs are demo data. Say so out loud on stage.
- The contracts are unaudited. Testnet only.

## Release recommendation

**Ship to testnet for the demo**, provided the post-deploy checks in “Not tested” pass, especially `/api/yields` showing all three markets live and one full subscribe → receipt run in real MetaMask. **Not** for mainnet or real funds.
