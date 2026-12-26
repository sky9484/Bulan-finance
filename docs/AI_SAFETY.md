# What the assistant can do, and what it can't

"Ask Bulan" chats, answers questions about the app, and gets steps ready. **It can't sign, send, buy or change anything by itself.**

## How a step happens

1. You say what you want, for example "put 200 in the vault".
2. The assistant shows a **card** with the exact amounts. You press **No** or **Fill it in**.
3. Yes opens the right screen with the form filled in. Nothing has moved yet.
4. You press the button on that screen, and our own window says what will happen in plain words.
5. Your wallet asks. MetaMask opens its own window. The wallet inside Bulan opens **Approve this?**, which reads the request itself, not what the page or the assistant said about it.

There is no path from the AI to your wallet that skips steps 2, 4 and 5, and the assistant has no way to press Approve. In the code, the AI's request and our own built-in brain go through the same checks in [`actions.ts`](../web/src/lib/actions.ts).

**It can get ready:** buying and withdrawing fund units, the vaults, one deposit on both sides, saving, taking out, borrowing and repaying, swaps, a Multiply loop, sending a coin to an address you typed, sealing, sending and unsealing, certificates, giving access, opening a screen or a stock chart, walking you through a screen, drawing marks on a chart you have open, changing your settings, and keeping or deleting a note about you. The same yes or no applies to all of them.

## What it answers without any AI

Bulan has its own built-in brain, so it works with no key, answers at once, and sends your question nowhere. It uses live prices and rates, and understands English, Malay and common spelling mistakes.

| You ask | It answers with |
|---|---|
| "Should I buy Bitcoin?" "Should I sell?" | The price, its last 90 days, its worst fall, and the case for and against. **It never tells you to buy or sell** |
| "Which yield is better?" "Should I lock now or wait?" | This week's fixed and floating picks, seven-day averages, and the rate that floating would have to beat |
| "What if I put in 5,000 for six months?" "How should I split it?" | The sum for each choice, and what one failure would cost |
| "Is it safe?" "What if Venus is hacked?" | Where the money comes from, what could go wrong, and that nobody insures it |
| "How much is 100 USDT in ringgit?" "How much a month to have 50,000 in 5 years?" | The sum, with the European Central Bank's latest exchange rate where one is needed |
| "Which yield is halal?" | That these rates are interest, and that no Shariah adviser has approved our demo fund |

When it doesn't know, it says so. It doesn't guess, and it doesn't read the news.

## What leaves your browser

Only when an AI key is set, and only when you ask something:

| Sent | Never sent |
|---|---|
| Your last few messages | Wallet addresses. They become "[wallet 1]" in your browser, and our server checks again |
| The name of the screen you're on | Anything you sealed |
| Notes you asked it to keep | Your public balances, unless you turn that on in Settings |
| Public rates | A secret phrase or private key. If something looks like one, the app stops, says so, and keeps nothing |
| The chart's prices and where your lines are, if a chart is open and you left that setting on | What you wrote on your chart |

Our server passes the question on and **stores nothing**. It logs only that a question failed, never what it said. The AI company has its own rules about what it keeps, so read them before a public launch.

## Where the memory lives

- **In your browser,** one chat and one list of notes for each wallet. That's the default, and there's no copy anywhere else.
- **A private copy, only if you press Save.** It's encrypted in your browser with a new random key, the locked file goes to Walrus, and Zama seals the key so only your wallet can open it. [PRIVACY.md](PRIVACY.md) has the details.

## If someone tries to trick it

Text from outside, such as a market's name, could try to give the AI orders. These rules live in the code, not only in the instructions to the AI:

- It can only ask for steps on a fixed list. Anything else is dropped.
- Every amount, coin and fund is checked again in your browser, and shown to you before anything happens.
- **A wallet address must be one you typed yourself.** The AI only sees "[wallet 1]", so it can't invent or swap one.
- Links only go to our own screens, our code on GitHub, and our two X pages.
- Whatever it writes is shown as text. It can't run code or load a picture in the page.
- A coin's Shariah status and your own balances are always answered by the app, never by the AI.

## Which AI

Any service that speaks the common "chat completions" format works, so the model can be changed without touching the app.

| | What to set | Price per million tokens, in and out |
|---|---|---|
| **Qwen 3.8 Flash** (default) | `AI_API_KEY` | $0.15 and $0.47 |
| **Kimi K3.1 Pro**, on the same key | `AI_MODEL=kimi-k3.1-pro` | $2 and $10 |
| **Your own server**, running open weights such as Qwen3.8-27B | `AI_BASE_URL` and `AI_MODEL` | Your own machine |

Prices are from Qwen Cloud's list, checked on 24 Dec 2026. A question costs about a tenth of a cent with the default.

Get a key at https://home.qwencloud.com/api-keys, **set a monthly spending limit there**, and put it in `web/.env.local` on your computer and in the host's settings for the live site. Never commit it.

**Without a key** the app still greets people, answers from its own list in English and Malay, and prepares the same cards.

## Limits

- 30 questions per person every 10 minutes, and 3,000 a day in total (`AI_DAILY_LIMIT`). The counts live in memory, so each server keeps its own. The spending limit at the AI company is the real ceiling.
- Only our own pages can use the key.
- AI answers can be wrong, and the panel always says so. It's told never to promise a return, never to say what to buy, and never to guess where a price goes next.

## Tested, and not yet

Tested in a real browser with a stand-in for the AI, in light and dark, on a computer and a phone: chat, cards, yes and no, tricks, long and broken answers, secrets, addresses, the memory of two different wallets, and the private copy.

**Not tested:** real answers from Qwen or Kimi, because no key was available. Read a sample of them before a public demo.
