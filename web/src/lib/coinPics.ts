/**
 * Every coin's own logo, by the name we show. The files are in `public/coins/`, so no other website learns which coins someone looks at.
 * They come from CoinGecko, or from the coin's own contract on NEAR, and were matched by CoinGecko's id or by contract address on 28 December 2026,
 * never by name, because copies share names. A coin that isn't here has no logo we could confirm, and gets a disc with its letters.
 */
const PICS: Record<string, string> = {
  AAVE: "aave", ABG: "abg", ADA: "cardano", ADI: "adi-token", ALGO: "algorand", APT: "aptos", ARB: "arbitrum", ATOM: "cosmos", AURORA: "aurora-near", AVAX: "avalanche-2",
  BCH: "bitcoin-cash", BERA: "berachain-bera", BLACKDRAGON: "black-dragon", BNB: "binancecoin", BOME: "book-of-meme", BRETT: "based-brett", BTC: "bitcoin",
  BTCB: "binance-bitcoin", BUIDL: "blackrock-usd-institutional-digital-liquidity-fund", BUSD: "binance-usd", CAKE: "pancakeswap-token", CASHCAT: "cash-cat",
  cbBTC: "coinbase-wrapped-btc", CFI: "consumerfi-protocol", cNEAR: "cnear", COCA: "coca", COW: "cow-protocol", CRV: "curve-dao-token", DAI: "dai", DASH: "dash",
  DOGE: "dogecoin", DOT: "polkadot", ETH: "ethereum", EURe: "monerium-eur-money-2", EUTBL: "eutbl", FDUSD: "first-digital-usd", FOGO: "fogo", FRAX: "frax", GMX: "gmx",
  GNEAR: "gnear", GNO: "gnosis", GRAM: "the-open-network", GRT: "the-graph", HAPI: "hapi", HBAR: "hedera-hashgraph", hemiBTC: "hemi-bitcoin", INX: "infinex-2",
  ITLX: "itlx", JAMBO: "jambo-2", JitoSOL: "jito-staked-sol", KAITO: "kaito", KNC: "kyber-network-crystal", LINK: "chainlink", lisUSD: "helio-protocol-hay", LOUD: "loud",
  LTC: "litecoin", MELANIA: "melania-meme", MKR: "maker", MOG: "mog-coin", MON: "monad", MOVE: "movement", mpDAO: "meta-pool", NEAR: "near", NearKat: "nearkat",
  NEARKAT: "nearkat-2", NOEAR: "noear", NPRO: "npro", nrUsdt: "nrusdt", OKB: "okb", OP: "optimism", PENGU: "pudgy-penguins", PEPE: "pepe", POL: "polygon-ecosystem-token",
  PONS: "pons", PUBLIC: "publicai", PURGE: "forgive-me-father", QTC: "qtc", RHEA: "rhea-2", SAFE: "safe", SHIB: "shiba-inu", SHITZU: "shitzu",
  slisBNB: "synclub-staked-bnb", SNX: "havven", SOL: "solana", SPX: "spx6900", stNEAR: "staked-near", STRK: "starknet", strkBTC: "strkbtc", SUI: "sui",
  sUSDe: "ethena-staked-usde", SWEAT: "sweatcoin", TITN: "thor-wallet", TLO: "tlo", TRUMP: "official-trump", TRX: "tron", TURBO: "turbo", U: "united-stables",
  UKTBL: "spiko-uk-t-bills-money-market-fund", UNI: "uniswap", USD1: "usd1-wlfi", USDC: "usd-coin", USDD: "usdd", USDe: "ethena-usde", USDf: "falcon-finance",
  USDG: "global-dollar", USDT: "tether", USDT0: "usdt0", USDY: "ondo-us-dollar-yield", USTBL: "spiko-us-t-bills-money-market-fund", USYC: "hashnote-usyc",
  VBILL: "vaneck-treasury-fund", VVV: "venice-token", wBETH: "wrapped-beacon-eth", wBTC: "near-wbtc", WBTC: "wrapped-bitcoin", WETH: "weth", WIF: "dogwifcoin",
  WLD: "worldcoin-wld", wNEAR: "wrapped-near", wNEARKAT: "nearkat-2", wstETH: "wrapped-steth", XAUT: "tether-gold", xBTC: "xbtc", xDAI: "xdai", XLM: "stellar",
  XPL: "plasma", XRP: "ripple", ZEC: "zcash",
};
/** Test coins and other names for the same coin. */
const SAME: Record<string, string> = { tBNB: "BNB", WBNB: "BNB", tUSDT: "USDT", Bitcoin: "BTC" };

/** The picture for a coin, or null. `known` is false for a coin someone pasted: anyone can call theirs "USDT", so it never gets the real one's logo. */
export function picOf(sym: string, known = true): string | null {
  const name = Object.hasOwn(SAME, sym) ? SAME[sym] : sym;
  return known && Object.hasOwn(PICS, name) ? `/coins/${PICS[name]}.webp` : null;
}
