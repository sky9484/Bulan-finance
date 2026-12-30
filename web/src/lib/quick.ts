import type { Act, Args } from "./actions";
import { SHORT } from "./brand";
import { swapIn } from "./fx";
import { SCREENS } from "./nav";
import { vaultSealed } from "./sealed";
import { STOCKS } from "./stocks";

/**
 * The assistant's own brain, for when no AI is connected or the AI is busy. It says hello, and it understands plain requests in
 * English and everyday Malay. Whatever it understands goes through the same checks as the AI's requests.
 */
export const tidy = (q: string) => q.toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}\s'.,%-]/gu, " ").replace(/[.,!]+(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
const CAN_DO = `I can answer questions, and I can get things ready for you:
- Buy or withdraw fund units, and use the vault
- Save, borrow, repay, swap or practise a loop
- Seal amounts, make certificates, and share with an auditor who asks
- Read a stock chart, open a screen or change a setting
You approve every step. Nothing moves until you sign it in your own wallet.`;
const CAN_DO_MS = `Saya boleh jawab soalan, dan sediakan perkara ini untuk anda:
- Beli atau keluarkan unit dana, dan guna peti simpanan
- Simpan, pinjam, bayar balik, tukar syiling atau cuba gandaan
- Lindungi jumlah anda, buat sijil, dan kongsi dengan juruaudit yang meminta
- Baca carta saham, buka halaman atau ubah tetapan
Anda yang luluskan setiap langkah. Tiada wang bergerak sehingga anda tandatangan dalam dompet sendiri.`;

const TALK: [RegExp, string | string[]][] = [
  [/^(as+ala+m\w*( ?alaikum\w*| ?mualaikum\w*)?|salam)( bulan)?$/, "Waalaikumsalam! Apa yang boleh saya bantu?"],
  [/^kopivosian( dikoyu| dia)?( bulan)?$/, "Kopivosian! What can I help you with?"],
  [/^(selamat (pagi|tengah ?hari|petang|malam|sejahtera|datang)|hai|helo)( bulan)?$/, "Hai! Apa yang boleh saya bantu?"],
  [/^(hi+|hey+|hello+|hye|yo|howdy|good (morning|afternoon|evening|day)|morning)( there| again| bulan)*$/, "Hi! What can I help you with?"],
  [/^(apa khabar|khabar( baik)?|apa cerita)( bulan)?$/, "Khabar baik, terima kasih. Apa yang boleh saya bantu?"],
  [/^((hi|hey|hello) )?(how are you|how's it going|how are things|how do you do|what's up|sup|you ok(ay)?)( today| doing)*( bulan)?$/, "I’m well, thanks for asking. What would you like to do?"],
  [/^(thanks?|thank you|thx|ty|cheers|much appreciated)( you| so much| a lot| very much| bulan| bro| sis| man| boss| dude| mate)*$/, "You’re welcome."],
  [/^(terima ?kasih|tq|makasih)( banyak| banyak-banyak| bulan| ya)*$/, "Sama-sama."],
  [/^(bye|goodbye|good night|see you|see ya|later|jumpa lagi|selamat tinggal)( later| bulan| soon)*$/, "Bye for now. Your chat stays on this device."],
  [/^(ok|okay|k|cool|nice|great|good|perfect|awesome|got it|alright|baik|bagus|okey|faham)( thanks?| bulan)*$/, "Good. Is there anything else?"],
  [/^(no|nope|nah|never ?mind|not now|tak|tidak|tak apa|takpe)( thanks?| thank you| bulan| lah?)*$/, "No problem. I’m here when you need me."],
  [/^(yes|yeah|yep|yup|sure|ya|boleh|please do)( please| bulan| lah?)*$/, "Good. Tell me what you’d like, such as “put 100 in the vault” or “check my wallet”."],
  [/^(lol|haha+|hehe+|lmao|xd|wkwk\w*)$/, "Ha. What would you like to know?"],
  [/^((are )?you (still )?there|anyone there|hello are you there|still there|ada tak|ada orang)$/, "I’m here. What would you like to know?"],
  [/^(who|what) are you$|^what's your name$|^are you (an? )?(real )?(ai|bot|robot|human|real|person)$|^(siapa|apa) (kamu|awak|anda|nama (kamu|awak|anda))$/, `I’m ${SHORT}, the assistant in this app. I answer questions and get things ready, and you approve every step.`],
  [/^(help( me)?|what (can|do) you do|what can i (do|ask)( here| you)?|how (can|do) you help( me)?)$/, CAN_DO],
  [/^(tolong|bantu( saya)?|(apa|kamu|awak|anda) (yang )?(boleh|buat)( kamu| awak| anda)?( buat)?( apa)?|boleh buat apa)$/, CAN_DO_MS],
  [/^(you('re| are)?|ur|this( app)? is|that('s| is| was)|bulan is) (so |very |really |just )*(stupid|dumb|useless|bad|rubbish|trash|terrible|annoying|wrong|not (helpful|right|good|working))( ai| bot| answer)*$|^(stupid|dumb|useless|wrong|bad)( bot| ai| answer)*$|^(that's )?not what i (asked|meant|mean|wanted)$/, "Sorry about that. Say it in other words, or tell me what you were after, and I’ll try again."],
  [/^(bodoh|teruk|salah|tak (betul|guna|faham))( la| lah| betul| kau| bot| ai)*$/, "Maaf. Cuba tanya dengan ayat lain, atau beritahu apa yang anda cari, dan saya cuba lagi."],
  [/^(tell me a joke|joke|buat lawak)$/, "Why did the coin stay in its seat? It was sealed."],
];
/** A greeting or a bit of small talk, or null when it's a real question. */
export function smallTalk(q: string): string | null {
  const s = tidy(q);
  if (!s || s.length > 60) return null;
  if (/^what('s| is)? (the |today's )?(day|date|time)( is it| today| now| is it today| is it now)*$|^(hari|tarikh|pukul) (apa|berapa)( hari)?( ni| ini| sekarang)*$/.test(s)) return `${/^(hari|tarikh|pukul)/.test(s) ? "Sekarang" : "It’s"} ${new Date().toLocaleString(/^(hari|tarikh|pukul)/.test(s) ? "ms-MY" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true })}, by your device’s clock.`;
  const hit = TALK.find(([r]) => r.test(s));
  return hit ? (hit[1] as string) : null;
}

/* ---------- requests ---------- */
export type Heard = { act: Act } | { ask: string; need: Act; missing: string };

const ADDRESS = /0x[0-9a-f]{40}/i;
/** The first number that isn't part of an address. "1.5k" is 1500. The digits are moved as text, so none are lost. */
export function numberIn(q: string): string | undefined {
  const m = /(?:^|[^\w.])(\d[\d,]*(?:\.\d+)?)(?:\s?(k|thousand|ribu)\b)?(?![\w]*x\b)/i.exec(q.replace(/0x[0-9a-f]+/gi, " "));
  if (!m) return undefined;
  const s = m[1].replace(/,/g, "");
  if (!m[2]) return s;
  const [a, b = ""] = s.split(".");
  return a + b.slice(0, 3).padEnd(3, "0") + (b.length > 3 ? `.${b.slice(3)}` : "");
}
const has = (s: string, ...w: string[]) => new RegExp(`(^|[^\\p{L}\\p{N}])(${w.join("|")})($|[^\\p{L}\\p{N}])`, "iu").test(s);
/** They want nobody else to read the amount. */
const inSecret = (s: string) => has(s, "private(ly)?", "sealed", "secret(ly)?", "sulit", "rahsia");
const fundIn = (s: string) => (has(s, "money market", "pasaran wang", "mmf") ? "money-market" : has(s, "government bonds?", "govt bonds?", "bonds?", "bon kerajaan", "bon") ? "govt-bond" : has(s, "shariah", "syariah", "sharia", "income fund", "dana syariah") ? "shariah-income" : undefined);
const COINS: [string, RegExp][] = [["tBNB", /(^|\W)t?bnb($|\W)/i], ["BUSD", /(^|\W)busd($|\W)/i], ["USDC", /(^|\W)usdc($|\W)/i], ["tUSDT", /(^|\W)t?usdt($|\W)/i]];
const coinsIn = (s: string) => COINS.flatMap(([id, r]) => { const m = r.exec(s); return m ? [{ id, at: m.index }] : []; }).sort((a, b) => a.at - b.at).map((c) => c.id);

const DEFI = "defi|vaults?|peti", TRADFI = "tradfi|funds?|dana|bonds?|bon|money market|pasaran wang|shariah|syariah|sharia";
/**
 * How someone wants one amount cut: "60/40", "60% in DeFi" or "half and half". It gives back the DeFi part in percent, and the sentence
 * without those figures, so they're never mistaken for money. Whoever names the fund first means the figures in that order.
 */
export function splitIn(q: string): { defi: number; rest: string } | null {
  const at = (names: string) => q.search(new RegExp(`\\b(?:${names})\\b`, "i")), v = at(DEFI), f = at(TRADFI), flip = v >= 0 && f >= 0 && f < v;
  const two = /(\d{1,3})\s?%?\s?(?:\/|:|-|to|and|dan)\s?(\d{1,3})\b\s?%?/i.exec(q);
  if (two && Number(two[1]) + Number(two[2]) === 100) return { defi: flip ? Number(two[2]) : Number(two[1]), rest: q.replace(two[0], " ") };
  const one = new RegExp(`(\\d{1,3})\\s?(?:%|percent|per cent|peratus)\\s?(?:of (?:it|that|this) )?(?:(?:to|in|into|on|for|dalam|ke|di) )?(?:the |a |my )?(?:stablecoin )?(${DEFI}|${TRADFI})\\b`, "i").exec(q);
  if (one && Number(one[1]) <= 100) return { defi: new RegExp(`^(?:${DEFI})$`, "i").test(one[2]) ? Number(one[1]) : 100 - Number(one[1]), rest: q.replace(/\d{1,3}\s?(?:%|percent|per cent|peratus)/gi, " ") };
  return /\b(half|halves|evenly|equally|fifty fifty|separuh|sama rata)\b/i.test(q) ? { defi: 50, rest: q } : null;
}

/** Which vault someone means: by its name, or by the coin they put in. */
/** The vault they name, or else the vault for the coin the amount is in. */
const vaultCoin = (s: string): string | undefined => { const m = /\b(stablecoin|usdt|usdc|bitcoin|btc|bnb|solana|sol) vault\b|\bpeti (usdt|usdc|bitcoin|btc|bnb|solana|sol)\b/.exec(s) ?? /\d\s?(?:test )?(usdt|usdc|bitcoin|btc|bnb|tbnb|solana|sol)\b/.exec(s), c = m?.[1] ?? m?.[2]; return c && ({ stablecoin: "USDT", usdt: "USDT", usdc: "USDC", bitcoin: "BTC", btc: "BTC", bnb: "BNB", tbnb: "BNB", solana: "SOL", sol: "SOL" } as Record<string, string>)[c]; };

const POLITE = "(?:(?:please|pls|plz|tolong|bulan|hey bulan|hi bulan|ok|okay|now|and|then|so|just)\\s+)*";
const WANT = "(?:(?:can|could|would|will) (?:you|u) (?:please )?|help me (?:to )?|i (?:want|need|would like|wanna) (?:to )?|i'd like to |i wanna |let'?s |let me |(?:saya |aku )?(?:nak|mahu|ingin) |boleh(?:kah)? (?:tolong )?(?:awak |kamu |anda )?)?";
/** True when the sentence tells us to do something. "What is borrowing?" doesn't. */
const tells = (s: string, verbs: string) => new RegExp(`^${POLITE}${WANT}${POLITE}(?:(?:privately|secretly|in private|in secret) )?(?:${verbs})(?:$|[^\\p{L}])`, "iu").test(s);

/** Screens people call by other names. */
const ALIAS: [string, string[]][] = [
  ["Both Sides", ["both sides?", "(ke)?dua-dua (sisi|belah)"]],
  ["Send money out", ["send (money|coins?) ?(out|page)?( page)?", "hantar (wang|duit)"]], ["Add money", ["add money", "top ?up", "faucet", "free (test )?tokens?", "test tokens?", "deposit address", "tambah (wang|duit)"]],
  ["Lend and borrow", ["lend(ing)?( and borrow(ing)?)?", "borrow(ing)?", "savings?", "venus"]], ["Funds and bonds", ["funds?( and bonds?)?", "bonds?", "dana"]], ["Vaults", ["(stablecoin |usdt |usdc |bitcoin |btc |bnb |solana |sol )?vaults?", "peti"]],
  ["Stocks", ["stocks?", "charts?", "halal check", "saham", "carta"]], ["Sealed money", ["sealed money", "private money"]], ["Settings", ["settings?", "tetapan"]], ["Home", ["home", "portfolio", "dashboard", "my money", "balances?"]], ["Add money", ["money( page)?"]],
  ["Multiply", ["multiply", "loops?", "looping"]], ["Pools", ["pools?"]], ["Rates", ["yields?", "rates"]], ["Swap", ["swaps?"]], ["Certificates", ["certificates?", "sijil"]], ["Access", ["access"]], ["Activity", ["activity", "history", "transactions?"]], ["Tools", ["tools?", "calculator"]], ["Manager desk", ["manager desk"]],
];
const screenIn = (s: string) => ALIAS.find(([, names]) => has(s, ...names))?.[0] ?? SCREENS.find((x) => has(s, x.label.toLowerCase()))?.label;
const stockIn = (s: string) => STOCKS.find((x) => has(s, x.ticker.toLowerCase(), x.name.toLowerCase().replace(/[.*+?^${}()|[\]\\&]/g, ".")));

const act = (name: string, args: Args): Heard => ({ act: { name, args } });
const ask = (question: string, name: string, args: Args, missing: string): Heard => ({ ask: question, need: { name, args }, missing });

/** Coins and currencies people name. What we can't use is here too, because it must never quietly turn into something we can. */
const NAMED: [string, string][] = [
  ["USDT", "t?usdt|tether"], ["USDC", "usdc"], ["BUSD", "busd"], ["BTC", "w?btcb?|bitcoins?"], ["BNB", "[tw]?bnb"], ["SOL", "sol|solana"], ["ETH", "w?eth|ether|ethereum"],
  ["USDG", "usdg"], ["USD1", "usd1"], ["FDUSD", "fdusd"], ["USDe", "s?usde"], ["lisUSD", "lisusd"], ["DAI", "dai"], ["PYUSD", "pyusd"], ["TUSD", "tusd"], ["USDD", "s?usdd"], ["USDY", "usdy"], ["USYC", "usyc"],
  ["MYRC", "myrc"], ["ringgit", "ringgit|myr|rm"], ["rupiah", "rupiah|idr|rp"], ["euros", "eurc?|euros?"], ["Singapore dollars", "sgd"], ["baht", "baht|thb"], ["gold", "gold|emas|paxg|xaut"], ["XRP", "xrp"], ["DOGE", "doge(?:coin)?"], ["SUI", "sui"], ["CAKE", "cake"], ["TRX", "trx|tron"],
];
/** The coin an amount is in: "100 fdusd", "5 of my eth", "RM 500". */
const unitIn = (s: string) => {
  const after = /(?:^|[^\w.])\d[\d,.]*\s?(?:k|thousand|ribu)?\s?(?:(?:of|worth of|my|test) )*([a-z][a-z0-9]*)/.exec(s)?.[1], before = /(?:^|\W)(rm|myr|rp|idr|sgd|thb|eur)\s?\d/.exec(s)?.[1];
  return NAMED.find(([, w]) => [before, after].some((x) => x && new RegExp(`^(?:${w})$`).test(x)))?.[0];
};
/** What an action can be in, and what else may be named beside it. Null when it isn't about a coin. */
function takes({ name, args }: Act): { amount: string[]; beside?: string[] } | null {
  switch (name) {
    case "vault": return { amount: [String(args.coin ?? "USDT")] };
    case "where": return { amount: ["USDT", "USDC", "BTC", "BNB", "SOL"] };
    case "both_sides": return args.move === "in" ? { amount: ["USDT"] } : null;
    case "buy_fund": return { amount: ["USDT"] };
    case "lend_or_borrow": return { amount: ["USDT", "USDC"] };
    case "send_out": return { amount: ["USDT", "USDC", "BNB"] };
    case "swap": return { amount: ["USDT", "USDC", "BNB", "BUSD"] };
    case "multiply": return { amount: ["USDC"], beside: ["BTC", "SOL", "BNB"] };
    case "sealed_money": case "make_certificate": return args.kind === "usdt" ? { amount: ["USDT"] } : args.kind === "usdc" ? { amount: ["USDC"] } : null;
    default: return null;
  }
}
/** The same request, unless it names a coin the action can't use. Then the answer says so, and nothing is filled in. */
function sameCoin(q: string, h: Heard | null): Heard | null {
  const to = h && ("act" in h ? h.act : h.need), ok = to && takes(to);
  if (!to || !ok) return h;
  const s = tidy(q), all = NAMED.filter(([, w]) => has(s, w)).map(([c]) => c), unit = unitIn(s), may = [...ok.amount, ...(ok.beside ?? [])];
  const odd = to.name === "swap" ? all.find((c) => !may.includes(c)) : unit ? (ok.amount.includes(unit) ? undefined : unit) : all.some((c) => may.includes(c)) ? undefined : all[0];
  return odd ? act(to.name, { ...to.args, cant: odd }) : h;
}
export const hear = (q: string): Heard | null => sameCoin(q, listen(q));
function listen(q: string): Heard | null {
  const s = tidy(q), n = numberIn(q), who = ADDRESS.exec(q)?.[0], coins = coinsIn(q), fund = fundIn(s);
  const shares = has(s, "shares?", "vault", "peti") && !stockIn(s), usdc = coins.includes("USDC"), kind = fund && has(s, "units?", "fund", "dana") ? fund : shares ? (usdc ? "usdc-vault" : "vault") : usdc ? "usdc" : "usdt", money = (o: Args, key = "amount") => ({ ...o, ...(n && { [key]: n }) });
  const needs = (name: string, args: Args, key = "amount", question = "How much?"): Heard => (n ? act(name, args) : ask(question, name, args, key));

  // "Save 3 months, which is better?" and "invest 500 a month for 5 years" ask something. They don't tell us to do it.
  if (/\b(mana|which)( one| satu)? (is |yang |lebih |lagi )*(better|best|good|bagus|baik|terbaik|untung)\b|\b(monthly|(a|per|every|each) month|sebulan|setiap bulan)\b/.test(s)) return null;
  // looks and settings
  if (tells(s, "dark|gelap|go dark|turn on dark|switch to dark|use dark|make it dark|tukar (ke )?(mod )?gelap|mod gelap") && (/^(dark|gelap)$/.test(s) || has(s, "mode", "theme", "colou?rs?", "mod", "tema", "dark", "gelap")) && !has(s, "fund", "vault")) return act("change_settings", { theme: "dark" });
  if (tells(s, "light mode|light theme|go light|turn on light|switch to light|use light|make it light|tukar (ke )?(mod )?(cerah|terang)|mod (cerah|terang)|turn off dark")) return act("change_settings", { theme: "light" });
  if (tells(s, "(hide|cover|sorok(kan)?|tutup) (my |the |all )*(balances?|amounts?|money|baki)")) return act("change_settings", { cover_balances: true });
  if (tells(s, "(show|uncover|unhide) (my |the |all )*(balances?|amounts?)")) return act("change_settings", { cover_balances: false });
  if (tells(s, "(shrink|collapse|close|make) (the )?menu( small(er)?)?")) return act("change_settings", { menu: "small" });
  if (tells(s, "(expand|widen|open) (the )?menu")) return act("change_settings", { menu: "open" });
  if (tells(s, "(turn off|stop|less|no) (the )?(animations?|movement|motion)")) return act("change_settings", { less_movement: true });
  // notes
  const fact = /^(?:please )?(?:remember|note(?: down)?|keep in mind|ingat(?:kan)?)(?: that| bahawa)?[:,]? (.{3,200})$/i.exec(q.trim())?.[1];
  if (fact) return act("remember", { fact });
  if (tells(s, "(forget|delete|clear|lupakan|padam) (everything|it all|all|my notes?|your notes?|semua)")) return act("forget_notes", {});
  // private
  if (tells(s, "prove|(make|issue|create|buat) .*(certificate|sijil)")) return n ? act("make_certificate", { kind, at_least: n, person: who }) : ask("At least how much should it prove?", "make_certificate", { kind, person: who }, "at_least");
  if (tells(s, "(give|grant|beri|let) .*(access|read|akses)")) return act("give_access", {});
  if (tells(s, "unseal|un-seal")) return needs("sealed_money", money({ move: "unseal", kind }));
  // "Seal 100 in the vault" puts money in. "Seal my vault shares" hides what's there already.
  if (tells(s, "seal") && /\bin(to)? (the |my |a )?(stablecoin |usdc )?vault\b/.test(s) && !has(s, "shares?")) { const coin = usdc ? { coin: "USDC" } : {}; return vaultSealed(usdc ? "USDC" : "USDT") ? needs("vault", money({ move: "in", ...coin, hidden: true }), "amount", `How much sealed ${usdc ? "USDC" : "USDT"} should go in?`) : act("vault", { move: "in", ...coin, hidden: true }); }
  if (tells(s, "seal|make .*private|sembunyikan")) return needs("sealed_money", money({ move: "seal", kind }));
  if (tells(s, "send|transfer|hantar|pay") && who && !fund && !has(s, "sealed", "private(ly)?") && !(shares && has(s, "shares?"))) { const c = coins.find((x) => x !== "BUSD") ?? "tUSDT"; return needs("send_out", money({ coin: c, person: who }), "amount", `How much ${c}?`); }
  if (tells(s, "send|transfer|hantar") && (who || has(s, "sealed", "private(ly)?"))) return needs("sealed_money", money({ move: "send", kind, person: who }));
  // loans before savings: "pay back what I borrowed"
  const coin = coins.includes("USDC") ? "USDC" : coins.includes("tUSDT") ? "USDT" : undefined;
  if (tells(s, "repay|pay back|pay off|bayar( balik)?")) return needs("lend_or_borrow", money({ move: "repay", coin: coin ?? "USDT" }), "amount", "How much do you want to repay?");
  if (tells(s, "borrow|pinjam|take (out )?a loan")) return needs("lend_or_borrow", money({ move: "borrow", coin: coin ?? "USDT" }), "amount", "How much do you want to borrow?");
  const looped = has(s, "btc", "bitcoin") ? "BTC" : has(s, "sol", "solana") ? "SOL" : has(s, "bnb", "tbnb") ? "BNB" : null;
  if (tells(s, "multiply|loop|leverage|gandakan")) return needs("multiply", { ...money({}), ...(looped && { coin: looped }), ...(/\b(1\.5|2|2\.5|3)\s?x\b/i.exec(q) && { times: Number(/\b(1\.5|2|2\.5|3)\s?x\b/i.exec(q)![1]) }) }, "amount", "With how much of your own USDC?");
  // coins
  // "Convert 50 USD to RM" asks what it's worth. Nothing here can hand out ringgit.
  if (swapIn(s)) return null;
  if (tells(s, "swap|convert|tukar(kan)?") && !coins.length && s.split(" ").length < 7) return ask("From which coin to which? For example: 0.1 tBNB to BUSD.", "swap", money({}), "pair");
  if (tells(s, "swap|convert|exchange|trade|tukar(kan)?|change") && coins.length) return coins.length > 1 ? needs("swap", money({ from: coins[0], to: coins[1] }), "amount", `How much ${coins[0]}?`) : ask("Swap it for which coin? I can use tBNB, BUSD, tUSDT and USDC.", "swap", money({ from: coins[0] }), "to");
  // where the money goes decides between the vault, a fund and savings
  const IN = "put|deposit|add|move|invest|buy|get|labur(kan)?|beli|masuk(kan)?|letak(kan)?|save|lend|simpan", OUT = "take|withdraw|pull|remove|sell|redeem|cash out|jual|keluar(kan)?";
  // one deposit on both sides: "put 1000 on both sides, 60/40", "split 1000 between the vault and a fund", "change my split to 70/30"
  const cut = splitIn(q), sides = has(s, "both sides?", "(?:ke)?dua-dua (?:sisi|belah)"), two = has(s, ...DEFI.split("|")) && has(s, ...TRADFI.split("|")), CUT = "split|divide|spread|bahagi(kan)?|agihkan", sum = cut && numberIn(cut.rest);
  if (cut && !sum && tells(s, "change|adjust|set|make|move|rebalance|drag|tukar|ubah") && (sides || two || has(s, "split", "mix", "pembahagian"))) return act("both_sides", { move: "split", defi: cut.defi, ...(fund && { fund }) });
  if (sides && tells(s, OUT)) return act("both_sides", { move: "out" });
  if ((sides && tells(s, `${IN}|${CUT}`)) || (tells(s, CUT) && (two || (cut && !has(s, "fixed", "floating", "tetap", "terapung")))) || (two && cut && tells(s, IN))) {
    const all = cut ? sum : n, args: Args = { move: "in", ...(cut && { defi: cut.defi }), ...(fund && { fund }) };
    return all ? act("both_sides", { ...args, amount: all }) : ask("How much test USDT in all?", "both_sides", args, "amount");
  }
  // "Move 200 from the money market fund to the vault": the trustee pays first, and in units, so that's where it starts.
  if (two && tells(s, "move|switch|shift|transfer|pindah(kan)?") && /\b(?:from|out of|dari(?:pada)?)\b/.test(s)) {
    const from = s.slice(s.search(/\b(?:from|out of|dari(?:pada)?)\b/)), first = (names: string) => { const i = from.search(new RegExp(`\\b(?:${names})\\b`)); return i < 0 ? 1e9 : i; };
    if (first(TRADFI) < first(DEFI) && fund) return ask("How many units should come out? The trustee pays your wallet first, and then you can put it in the vault.", "withdraw_fund", { fund }, "units");
  }
  if (has(s, "vault", "peti") && tells(s, `${IN}|${OUT}`)) { const move = tells(s, OUT) ? "out" : "in", c = vaultCoin(s), sym = c ?? "USDT", hidden = inSecret(s); if (hidden && !vaultSealed(sym)) return act("vault", { move, ...(c && { coin: c }), hidden }); return needs("vault", money({ move, ...(c && { coin: c }), ...(hidden && { hidden }) }), "amount", hidden ? (move === "in" ? `How much sealed ${sym} should go in?` : "How many sealed shares should come out?") : `How much test ${sym} should ${move === "in" ? "go in" : "come out"}?`); }
  if (fund && tells(s, OUT)) return needs("withdraw_fund", money({ fund }, "units"), "units", "How many units?");
  if (fund && tells(s, IN)) return needs("buy_fund", { ...money({ fund }), ...(inSecret(s) && { hidden: true }) }, "amount", "For how much test USDT?");
  if (has(s, "savings?", "saved", "venus", "simpanan") && tells(s, OUT)) return needs("lend_or_borrow", money({ move: "take_out", coin: coin ?? "USDC" }), "amount", "How much do you want to take out?");
  if (tells(s, "save|lend|simpan|earn interest (on|with)") && (n || coin)) return needs("lend_or_borrow", money({ move: "save", coin: coin ?? "USDC" }), "amount", "How much do you want to save?");
  if (tells(s, "invest|buy|beli|labur(kan)?") && has(s, "funds?", "dana", "units?")) return ask("Which fund: Money Market, Government Bond or Shariah Income?", "buy_fund", money({}), "fund");
  if (tells(s, "get|claim|give me|dapatkan") && has(s, "test tokens?", "free tokens?", "test (usdt|usdc|money|bnb)", "faucet")) return act("open_screen", { screen: "Add money" });
  // "deposit" or "withdraw", with no word about where
  if (s.split(" ").length <= 6 && tells(s, "deposit|invest|withdraw|cash out|labur(kan)?|masukkan (duit|wang)|keluarkan (duit|wang)")) {
    const move = tells(s, "deposit|invest|labur(kan)?|masukkan (duit|wang)") ? "in" : "out";
    const unit = unitIn(s);
    return ask(move === "in" ? "Where should it go: the vault, a fund or savings?" : "From where: the vault, a fund or savings?", "where", money({ move, ...(unit && unit !== "USDT" && { coin: unit }) }), "where");
  }
  // the guide
  if (/^(?:(?:hi|hello|hey),? )?(?:i'?m|i am|saya) (?:new|baru)(?: here| to (?:this|bulan|crypto)| di sini)?$/.test(s) || tells(s, "(show|walk|guide|bawa) (me|saya) (around|through( it| the app| this)?|the app|keliling)|(give me |take |start |open )?(a|the) (tour|guides?)|teach me how to use (this|it|the app|bulan)")) return act("show_around", {});
  if (tells(s, "(show|teach) me (how|where)|guide me|tunjuk(kan)? (cara|macam ?mana)|ajar")) { const screen = screenIn(s); if (screen) return act("show_around", { screen }); }
  // open something
  if (tells(s, "open|go to|goto|show( me)?|take me to|bring up|buka|pergi( ke)?|tunjuk(kan)?")) {
    const stock = stockIn(s), screen = screenIn(s);
    if (stock) return act("open_stock", { ticker: stock.ticker });
    if (screen) return act("open_screen", { screen });
  }
  return null;
}

/** The missing piece of our last question, when the reply is just that piece. It may lead to one more question. */
export const complete = (need: Act, missing: string, q: string): Heard | null => sameCoin(q, fillIn(need, missing, q));
function fillIn(need: Act, missing: string, q: string): Heard | null {
  const s = tidy(q), n = numberIn(q), coins = coinsIn(q);
  if (s.split(" ").length > 8) return null;
  if (missing === "where") {
    const { move, amount } = need.args, coin = typeof need.args.coin === "string" ? need.args.coin : undefined, a: Args = amount || n ? { amount: n ?? amount } : {}, fund = fundIn(s), out = move === "out";
    const next = (name: string, args: Args, key: string, question: string) => (args[key] ? act(name, args) : ask(question, name, args, key));
    // They said which coin before we asked where. Only the vaults take all of them.
    if (coin && !has(s, "vault", "peti") && !(coin === "USDC" && has(s, "savings?", "save", "venus", "lend(ing)?", "simpanan"))) return act(has(s, "savings?", "save", "venus", "lend(ing)?", "simpanan") ? "lend_or_borrow" : has(s, "both( sides?)?", "(ke)?dua-dua(nya)?") ? "both_sides" : "buy_fund", { move, cant: coin });
    if (has(s, "both( sides?)?", "(ke)?dua-dua(nya)?")) return out ? act("both_sides", { move }) : next("both_sides", { move, ...a }, "amount", "How much test USDT in all?");
    if (has(s, "vault", "peti")) return next("vault", { move, ...(coin && { coin }), ...a }, "amount", `How much test ${coin ?? "USDT"}?`);
    if (has(s, "savings?", "save", "venus", "lend(ing)?", "simpanan")) return next("lend_or_borrow", { move: out ? "take_out" : "save", coin: coins.includes("tUSDT") ? "USDT" : "USDC", ...a }, "amount", "How much?");
    if (!fund && !has(s, "funds?", "dana", "units?")) return null;
    const name = out ? "withdraw_fund" : "buy_fund", args: Args = out && a.amount ? { units: a.amount } : a, key = out ? "units" : "amount";
    return fund ? next(name, { fund, ...args }, key, out ? "How many units?" : "For how much test USDT?") : ask("Which fund: Money Market, Government Bond or Shariah Income?", name, args, "fund");
  }
  // "1000, 70/30" answers the amount and the split at once.
  const cut = need.name === "both_sides" ? splitIn(q) : null, all = cut && numberIn(cut.rest);
  if (cut && all) return act("both_sides", { ...need.args, amount: all, defi: cut.defi });
  const got: Args | null = missing === "pair" ? (coins.length === 2 ? { from: coins[0], to: coins[1] } : null) : missing === "fund" ? (fundIn(s) ? { fund: fundIn(s) } : null) : missing === "to" ? (coins[0] ? { to: coins[0] } : null) : n ? { [missing]: n } : null;
  if (!got) return null;
  const args: Args = { ...need.args, ...got };
  if (missing !== "pair" && missing !== "fund" && missing !== "to") return act(need.name, args);
  const key = need.name === "withdraw_fund" ? "units" : "amount";
  if (n) args[key] = n;
  return args[key] ? act(need.name, args) : ask(need.name === "swap" ? `How much ${args.from}?` : key === "units" ? "How many units?" : "For how much test USDT?", need.name, args, key);
}

/** `missed` is the part of a longer request that we didn't understand, so nobody thinks it was heard. */
export type Plan = { acts: Act[]; missed?: string } | Extract<Heard, { ask: string }>;
/**
 * "Put 200 in the vault, then swap 0.1 BNB to BUSD" is two requests. It counts only when every part is one we understand.
 * With `plain`, only a short single request counts, because an AI is there to read the longer ones.
 */
export function hearAll(q: string, plain = false): Plan | null {
  // "Move 200 from the vault to the money market fund" is one wish and two steps: out of the vault, then into the fund.
  const s = tidy(q), n = numberIn(q), hop = new RegExp(`\\b(?:from|out of|dari(?:pada)?)\\b.*?\\b(?:${DEFI})\\b.*\\b(?:to|into|ke|kepada)\\b.*\\b(?:${TRADFI})\\b`).test(s), to = fundIn(s);
  if (!plain && hop && n && to && !splitIn(q) && tells(s, "move|switch|shift|transfer|pindah(kan)?|take|put")) return { acts: [{ name: "vault", args: { move: "out", amount: n } }, { name: "buy_fund", args: { fund: to, amount: n } }] };
  // "Put 600 in the vault and 400 in a fund" says the verb once and means it twice.
  const verb = /^\W*(?:(?:please|can you|could you|i want to|tolong|saya nak|nak)\s+)*(put|deposit|invest|letak(?:kan)?|masuk(?:kan)?)\b/i.exec(q)?.[1];
  if (verb) q = q.replace(/(?:,\s*|\s+)(?:and|dan)\s+(?=\d[\d.,]*k?\s)/gi, `; ${verb} `);
  const parts = q.split(/\s*(?:[;,]\s+(?:and then|then|and|lepas tu|kemudian|dan)\s+|;|\band then\b|\bthen\b|\blepas tu\b|\bkemudian\b|\band\b(?=\s+(?:also\s+)?(?:put|deposit|buy|save|lend|swap|borrow|repay|take|sell|withdraw|seal|unseal|send|open|show|switch|turn|hide|remember)\b)|\bdan\b(?=\s+(?:beli|simpan|tukar|pinjam|buka|masukkan|keluarkan)\b))\s*/i).filter((p) => p.trim());
  if (plain && (parts.length > 1 || q.trim().split(/\s+/).length > 9)) return null;
  if (parts.length > 1 && parts.length <= 3) {
    const all = parts.map((p) => hear(p));
    const acts = all.flatMap((h) => (h && "act" in h ? [h.act] : []));
    if (acts.length) return { acts, ...(acts.length < all.length && { missed: parts.filter((_, i) => { const h = all[i]; return !h || !("act" in h); }).join(", ") }) };
  }
  const one = hear(q);
  return one && ("act" in one ? { acts: [one.act] } : one);
}

/** Asking about their own money. We answer from the wallet on this device, and nothing is sent to an AI. */
export const aboutMine = (q: string) => {
  const s = tidy(q);
  if (/\b(prove|proof|buktikan|certificate|sijil)\b/.test(s)) return false;
  // "Let my accountant read my balance" and "stop my auditor" are about somebody else.
  if (/\b(accountants?|auditors?|lawyers?|landlord|wife|husband|partner|boss|bank|friends?|parents?|mother|father|akauntan|juruaudit|peguam|isteri|suami|kawan|ibu|bapa)\b/.test(s) && /\b(let|give|grant|share|allow|show|send|stop|revoke|remove|beri|bagi|benarkan|kongsi|tunjuk(kan)?|henti(kan)?)\b/.test(s)) return false;
  // "How much should I save to have 50k in 5 years?" and "how much will I have if I invest 1,000?" are sums, not balances.
  if (/\d/.test(s) && /\b(if|kalau|jika|should|need to|have to|will i|would i|invest|reach|goal|a month|per month|monthly|sebulan|perlu|patut|years?|months?|tahun)\b/.test(s)) return false;
  if (/^(who|siapa|why|kenapa|is my|are my|hide|explain|can (any|some|other|people|the public|you see))/.test(s)) return false;
  // "Can the tax office see my balance?" and "my balance is missing" ask about something else.
  if (/^(can|could|does|do|will|is) (?!you\b).*\b(see|know|track|find|trace|read|check)\b.*\bmy\b|\b(not (show|updat|there|right)\w*|isn't|missing|gone|wrong|disappear\w*|hilang)\b/.test(s)) return false;
  return /\b(my|our|i|saya|aku|me)\b/.test(s) && (/\b(balances?|baki|total|holdings?|net worth|portfolio)\b/.test(s) || /\bhow much\b.*\b(have|hold|own|owe|save|saved|got|left)\b|\bberapa\b.*\b(ada|baki|duit|wang|hutang)\b|\bwhat do i (have|hold|own|owe)\b/.test(s));
};
