import { FUNDS, KINDS } from "../actions";
import { PLAYS } from "../leverage";
import { SCREENS } from "../nav";
import { SENDABLES } from "../sendOut";
import { STOCKS } from "../stocks";
import { COIN_IDS } from "../swap";
import { VAULTS } from "../vaults";

/** What the AI is told it can ask for. Each one only prepares a card, and lib/actions.ts checks every value it sends. */
const text = (description: string) => ({ type: "string", description });
const pick = (description: string, options: readonly (string | number)[], type = "string") => ({ type, description, enum: options });
const flag = (description: string) => ({ type: "boolean", description });
const tool = (name: string, description: string, properties: Record<string, object>, required = Object.keys(properties)) => ({ type: "function" as const, function: { name, description, parameters: { type: "object", properties, required, additionalProperties: false } } });

const AMOUNT = text("A plain number, such as 250 or 0.5. Use what the person said, or what follows from it. If they gave none, ask instead of calling.");
const FUND = pick("Which fund.", FUNDS), KIND = pick("usdt or usdc for the coin, vault for shares of the Stablecoin Vault, usdc-vault for shares of the USDC Vault, or the fund whose units they mean.", KINDS);
const PERSON = text("The person's wallet, written the way it appears in the chat, such as 'wallet 1'. If they gave none, ask for the address instead of calling.");
export const TOOLS = [
  tool("buy_fund", "Prepare buying units of a fund with test USDT.", { fund: FUND, amount: AMOUNT, hidden: flag("True only if they ask for a private or sealed order.") }, ["fund", "amount"]),
  tool("withdraw_fund", "Prepare withdrawing fund units. The amount is in units, not USDT.", { fund: FUND, units: AMOUNT }),
  tool("vault", "Prepare putting a test coin in one of the vaults, or taking it out. The Stablecoin Vault is the USDT one.", { move: pick("in or out", ["in", "out"]), coin: pick("Which vault, by its coin. USDT if they don't say.", VAULTS.map((v) => v.id)), amount: AMOUNT, hidden: flag("True only if they ask to do it in private. Only the Stablecoin Vault can. Taking out in private is counted in vault shares.") }, ["move", "coin", "amount"]),
  tool("both_sides", "Prepare Both Sides: one deposit of test USDT, part of it in the Stablecoin Vault (DeFi) and the rest in one fund (TradFi). It can also change that split later, or take money out of both.", { move: pick("in puts money in, split changes how it's divided, out takes it out.", ["in", "split", "out"]), amount: AMOUNT, defi: { type: "integer", description: "The DeFi part in percent, from 0 to 100 in steps of 5. Leave it out if they didn't say." }, fund: FUND }, ["move"]),
  tool("lend_or_borrow", "Prepare a move on Venus: save a coin to earn interest, take savings out, borrow against savings, or repay a loan.", { move: pick("Which one.", ["save", "take_out", "borrow", "repay"]), coin: pick("Which coin.", ["USDC", "USDT"]), amount: AMOUNT }),
  tool("swap", "Prepare changing one coin for another on PancakeSwap.", { from: pick("The coin they pay with.", COIN_IDS), to: pick("The coin they get.", COIN_IDS), amount: AMOUNT }),
  tool("multiply", "Prepare a loop on Venus with test USDC: borrow more USDC, buy a coin with all of it, and save that. With USDC as the coin, nothing is bought and no price can move.", { amount: AMOUNT, times: pick("Total size as a multiple of their money.", [1.5, 2, 2.5, 3], "number"), coin: pick("The coin to buy. Use USDC if they didn't name one.", [...PLAYS]) }, ["amount", "times"]),
  tool("send_out", "Prepare sending a coin from their own wallet to another wallet. It's an ordinary public payment. For a hidden amount, use sealed_money.", { coin: pick("The coin.", SENDABLES), amount: AMOUNT, person: PERSON }),
  tool("sealed_money", "Prepare sealing test USDT, test USDC, fund units or vault shares so only they can read the amount, sending sealed money, or unsealing it.", { move: pick("Which one.", ["seal", "send", "unseal"]), kind: KIND, amount: AMOUNT, person: PERSON }, ["move", "kind", "amount"]),
  tool("make_certificate", "Prepare a certificate that proves they hold at least a figure without showing how much they hold.", { kind: KIND, at_least: AMOUNT, person: PERSON }),
  tool("give_access", "Offer the page where they answer an auditor. Only auditors Bulan accepts can ask to read sealed amounts, and only the person can say yes, there. Nobody can be given access from the chat.", {}),
  tool("open_screen", "Offer to open a screen of the app.", { screen: pick("Which screen.", SCREENS.map((s) => s.label)) }),
  tool("show_around", "Offer a short walk-through that points at the right buttons. Use it when they're new, or ask where to press or how to use a screen. Leave the screen out for the whole tour.", { screen: pick("The screen to show.", SCREENS.filter((s) => s.href !== "/app/manager").map((s) => s.label)) }, []),
  tool("open_stock", "Offer to open one stock's chart.", { ticker: pick("Which stock.", STOCKS.map((s) => s.ticker)) }),
  tool("change_settings", "Offer to change how the app looks or behaves on this device. Send only what they asked to change.", {
    theme: pick("Colours.", ["light", "dark", "system"]), menu: pick("open shows names, small shows icons only.", ["open", "small"]), cover_balances: flag("Hide amounts on screen."), less_movement: flag("Turn animations off."),
    show_first: pick("Which side to show first.", ["all", "conventional", "shariah"]), swap_limit: pick("The most a swap price may slip, in percent.", [0.5, 1, 3], "number"),
  }, []),
  tool("remember", "Offer to keep one short fact about the person for next time. Only when they ask you to remember something.", { fact: text("One short sentence in their own words. Never a password, a secret phrase, a key, or a card or identity number.") }),
  tool("forget_notes", "Offer to delete everything you were asked to remember.", {}),
];
export const TOOL_NAMES = new Set(TOOLS.map((t) => t.function.name));

/** Marks on the open stock chart. It's only offered while a chart is open, and every mark is checked against the real bars. */
export const MARK_TOOL = {
  type: "function" as const,
  function: {
    name: "mark_chart",
    description: "Adds dashed marks to the stock chart the person is looking at, to show them the places your answer talks about. The person can keep or remove them. Use it at most once, after you've written your whole answer.",
    parameters: {
      type: "object",
      properties: {
        marks: {
          type: "array",
          description: "One to six marks.",
          items: {
            type: "object",
            properties: {
              kind: { type: "string", enum: ["level", "line", "zone"], description: "level: a flat line at one price. line: from one bar to another. zone: an area between two prices and two bars." },
              label: { type: "string", description: "Up to five plain words saying what already happened there, such as 'Turned here 4 times'." },
              from_bar: { type: "integer", description: "A bar number from the list." },
              from_price: { type: "number" },
              to_bar: { type: "integer", description: "A bar number from the list. For a level, repeat from_bar." },
              to_price: { type: "number", description: "For a level, repeat from_price." },
            },
            required: ["kind", "label", "from_bar", "from_price", "to_bar", "to_price"],
            additionalProperties: false,
          },
        },
      },
      required: ["marks"],
      additionalProperties: false,
    },
  },
};
