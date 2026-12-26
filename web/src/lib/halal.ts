/**
 * Halal check. We give no ruling of our own. A status here is only ever the Shariah Advisory Council of the Securities
 * Commission Malaysia (SC), with its meeting and date. "No ruling" isn't a verdict, and we never fill the gap with a guess.
 * Source: the SC's "List of Tradeable Digital Assets on Regulated Exchanges in Malaysia and the Shariah Status".
 */
import { parseCoinGecko } from "./stocks";

export const SC_LIST = "https://www.sc.com.my/digital-assets";
export const SC_RULES = "https://www.sc.com.my/development/icm/shariah/resolutions-of-the-shariah-advisory-council-of-the-sc";
export const SC_CHECKED = "24 Dec 2026";

export type Ruling = { meeting: number; date: string };
/** `listed`: on the SC's list for trading, with no Shariah status beside it. */
export type Coin = { sym: string; name: string; cmc: number; cg: string; ruling?: Ruling; listed?: true; money?: true; note?: string };

const M = (meeting: number, date: string): Ruling => ({ meeting, date });
const M234 = M(234, "20 Jul 2020"), M264 = M(264, "12 Jan 2023"), M265 = M(265, "9 Feb 2023"), M271 = M(271, "10 Aug 2023"), M279 = M(279, "16 May 2024");
const DOLLARS = "It stands for US dollars.";

export const COINS: readonly Coin[] = [
  { sym: "BTC", name: "Bitcoin", cmc: 1, cg: "bitcoin", ruling: M234 },
  { sym: "ETH", name: "Ethereum", cmc: 1027, cg: "ethereum", ruling: M234 },
  { sym: "XRP", name: "XRP", cmc: 52, cg: "ripple", ruling: M234 },
  { sym: "LTC", name: "Litecoin", cmc: 2, cg: "litecoin", ruling: M234 },
  { sym: "BCH", name: "Bitcoin Cash", cmc: 1831, cg: "bitcoin-cash", ruling: M(247, "23 Aug 2021") },
  { sym: "SOL", name: "Solana", cmc: 5426, cg: "solana", ruling: M264 },
  { sym: "ADA", name: "Cardano", cmc: 2010, cg: "cardano", ruling: M264 },
  { sym: "LINK", name: "Chainlink", cmc: 1975, cg: "chainlink", ruling: M265 },
  { sym: "UNI", name: "Uniswap", cmc: 7083, cg: "uniswap", ruling: M265 },
  { sym: "POL", name: "Polygon", cmc: 28321, cg: "polygon-ecosystem-token", ruling: M271, note: "The ruling names Polygon (MATIC), the coin POL replaced." },
  { sym: "AVAX", name: "Avalanche", cmc: 5805, cg: "avalanche-2", ruling: M271 },
  { sym: "DOT", name: "Polkadot", cmc: 6636, cg: "polkadot", ruling: M279 },
  { sym: "ATOM", name: "Cosmos", cmc: 3794, cg: "cosmos", ruling: M279 },
  { sym: "WLD", name: "Worldcoin", cmc: 13502, cg: "worldcoin-wld", ruling: M(280, "11 Jun 2024") },
  { sym: "XLM", name: "Stellar", cmc: 512, cg: "stellar", ruling: M(286, "10 Dec 2024") },
  { sym: "SNX", name: "Synthetix", cmc: 2586, cg: "havven", listed: true },
  { sym: "MKR", name: "Maker", cmc: 1518, cg: "maker", listed: true },
  { sym: "CRV", name: "Curve DAO", cmc: 6538, cg: "curve-dao-token", listed: true },
  { sym: "AAVE", name: "Aave", cmc: 7278, cg: "aave", listed: true },
  { sym: "NEAR", name: "NEAR", cmc: 6535, cg: "near", listed: true },
  { sym: "ALGO", name: "Algorand", cmc: 4030, cg: "algorand", listed: true },
  { sym: "HBAR", name: "Hedera", cmc: 4642, cg: "hedera-hashgraph", listed: true },
  { sym: "GRT", name: "The Graph", cmc: 6719, cg: "the-graph", listed: true },
  { sym: "BNB", name: "BNB", cmc: 1839, cg: "binancecoin" },
  { sym: "USDT", name: "Tether", cmc: 825, cg: "tether", money: true, note: DOLLARS },
  { sym: "USDC", name: "USD Coin", cmc: 3408, cg: "usd-coin", money: true, note: DOLLARS },
  { sym: "USD1", name: "World Liberty USD", cmc: 36148, cg: "usd1-wlfi", money: true, note: DOLLARS },
  { sym: "USDD", name: "Decentralized USD", cmc: 19891, cg: "usdd", note: "It aims to stay at one US dollar, and it’s backed by other coins." },
  { sym: "BTCB", name: "Bitcoin on BNB", cmc: 4023, cg: "binance-bitcoin", note: "The ruling names bitcoin itself. BTCB is a copy of it on BNB, and no ruling names the copy." },
  { sym: "wBETH", name: "Staked ether", cmc: 24760, cg: "wrapped-beacon-eth", note: "The ruling names ether itself. This stands for ether that’s locked up to earn, and no ruling names it." },
  { sym: "sUSDe", name: "Ethena staked USDe", cmc: 29471, cg: "ethena-staked-usde", note: "It grows with income from staking and futures trades." },
];

export const parseCoins = (body: unknown, nowSec: number) => parseCoinGecko(COINS, body, nowSec, (c) => ({ ticker: c.sym, name: c.name }));

const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
export const rulingText = (r: Ruling) => `${nth(r.meeting)} meeting, ${r.date}`;
/** The short label. The full one, with the meeting, always sits beside it. */
export const statusOf = (c: Coin) => (c.ruling ? "Shariah-compliant" : c.listed ? "Listed, no ruling" : "No ruling");

export const USES = [["hold", "Hold"], ["swap", "Swap"], ["lend", "Lend"], ["multiply", "Multiply"], ["pool", "Pool"]] as const;
export type Use = (typeof USES)[number][0];
export type Answer = { tone: "ruled" | "none" | "interest"; title: string; why: string[] };

/** Our own fixed answer. The assistant's AI is never asked what a coin's Shariah status is. */
export const statusAnswer = (c: Coin) =>
  `${c.ruling ? `**${c.name} (${c.sym}) is Shariah-compliant**, says the Shariah Advisory Council of the Securities Commission Malaysia (${rulingText(c.ruling)}).` : `**No official ruling names ${c.name === c.sym ? c.name : `${c.name} (${c.sym})`}.** ${c.listed ? "The Securities Commission Malaysia lists it for trading, with no Shariah status beside it." : "It isn’t on the Securities Commission Malaysia’s list."} That isn’t a yes or a no.`}${c.note ? ` ${c.note}` : ""}
It covers the coin, not what you do with it. In our assessment, lending any coin for interest isn’t Shariah compliant.`.replace("\nIt covers", c.ruling ? "\nThe ruling covers" : "\nA ruling covers");
/** Tickers that are also everyday words only count in capitals: "link my wallet" isn't about LINK. */
const WORDS = new Set(["LINK", "NEAR", "DOT", "ATOM", "UNI", "SOL"]);
/** Which coin a question names, if it asks about Shariah. */
export function coinAsked(q: string): Coin | null {
  if (!/\b(halal|haram|hukum|shariah?|syariah|islam\w*|muslim\w*|riba)\b/i.test(q)) return null;
  const said = (w: string) => new RegExp(`(^|[^\\p{L}\\p{N}])${w}($|[^\\p{L}\\p{N}])`, WORDS.has(w) ? "u" : "iu").test(q);
  // The longest name first, so "Bitcoin Cash" isn't read as "Bitcoin".
  return [...COINS].sort((a, b) => b.name.length - a.name.length).find((c) => said(c.name) || said(c.sym)) ?? null;
}

/** A ruling is about the coin. This adds what the person does with it, because a loan stays a loan in any coin. */
export function checkUse(c: Coin, use: Use): Answer {
  const coin = c.ruling ? `The council has ruled ${c.sym} Shariah-compliant.` : `No ruling names ${c.sym}.`;
  if (use === "lend" || use === "multiply") return {
    tone: "interest", title: use === "lend" ? "Lending earns interest" : "Multiply uses a loan with interest",
    why: ["In our assessment, interest isn’t Shariah compliant, whichever coin you use.", ...(c.ruling ? [`The ruling on ${c.sym} doesn’t change that. It covers the coin, not the loan.`] : [])],
  };
  if (use === "pool") return { tone: "none", title: "No one has ruled on these pools", why: ["Pool fees come from trades, not loans. No Shariah adviser has reviewed the pools we show.", coin] };
  const swap = use === "swap" && c.money ? ["In general, the council treats a coin backed by money as currency, so swapping it follows currency exchange rules."] : [];
  if (c.ruling) return { tone: "ruled", title: "The council has ruled on this coin", why: [`${coin} It covers trading on exchanges registered in Malaysia.`, ...swap] };
  return { tone: "none", title: "There’s no official ruling to rely on", why: ["That isn’t a yes or a no. Ask a scholar you trust before you decide.", ...swap] };
}
