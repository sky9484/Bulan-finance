"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Art } from "@/lib/art";
import { fmtPct } from "@/lib/format";
import { useQuote, useVenusRates } from "@/lib/live";
import { ROUTES } from "@/lib/quotes";
import { rail } from "@/lib/rail";
import { Icon, type IconName } from "../icons";
import { Iso, LogoPic, type LogoName } from "../Marks";
import { Drawing } from "../ui";
import { LIVE, VAULT_LIVE } from "@/lib/sealed";

const AMOUNT = 500;
type Dest = { id: string; name: string; kind: string; href: string; get: (rate: string) => string; sees: string; pic: ReactNode };
const DESTS: Dest[] = [
  { id: "vault", name: "Stablecoin Vault", kind: "Conventional", href: "/app/vault", get: () => "Vault shares in your wallet", sees: VAULT_LIVE ? "Your deposit, unless you pick Private" : "Your deposit, until shares are sealed", pic: <Iso name="vault" size={42} /> },
  { id: "money", name: "Money Market Fund", kind: "Conventional", href: "/app/funds/money-market", get: () => "Fund units in your wallet", sees: LIVE ? "Your order, unless you pick Private" : "Your order, until orders are sealed", pic: <Iso name="money" size={42} /> },
  { id: "shariah", name: "Shariah Income Fund", kind: "Shariah", href: "/app/funds/shariah-income", get: () => "Fund units in your wallet", sees: LIVE ? "Your order, unless you pick Private" : "Your order, until orders are sealed", pic: <Iso name="shariah" size={42} /> },
  { id: "save", name: "Save on Venus", kind: "Conventional", href: "/app/lend", get: (r) => `A Venus receipt${r}`, sees: "Everything. Venus is public", pic: <Iso name="lend" size={42} /> },
  { id: "borrow", name: "Borrow", kind: "Conventional", href: "/app/lend?do=borrow", get: () => "Up to 75% of what you save", sees: "Everything. Venus is public", pic: <Iso name="loop" size={42} /> },
];
const LOGO: Record<string, LogoName> = { Solana: "solana", Ethereum: "ethereum", Tron: "tron" };
const TREASURY = Art.treasury();
type Line = { key: string; d: string; on: boolean };

export function AnyChain() {
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState("vault");
  const [lines, setLines] = useState<{ w: number; h: number; all: Line[] }>({ w: 1, h: 1, all: [] });
  const quotes = [useQuote("sol-usdc", AMOUNT), useQuote("eth-usdc", AMOUNT), useQuote("tron-usdt", AMOUNT)];
  const rates = useVenusRates();
  const net = useRef<HTMLDivElement>(null);

  const sources = [
    ...ROUTES.map((r, i) => {
      const q = quotes[i].data?.status === "live" ? quotes[i].data : null;
      const failed = quotes[i].isError || quotes[i].data?.status === "unavailable";
      return { key: r.id as string, logo: LOGO[r.chain], title: `${AMOUNT} ${r.symbol} on ${r.chain}`, out: q?.amountOut ?? null, line: q ? `${q.amountOut} USDT in ${q.seconds} seconds` : failed ? "No quote right now" : "Getting a live quote…" };
    }),
    { key: "bnb", logo: "bnb" as LogoName, title: `${AMOUNT} USDT on BNB`, out: "500.00", line: "Already here" },
  ];
  const s = sources[from];
  const d = DESTS.find((x) => x.id === to)!;
  const rate = rates.data ? `, ${fmtPct(rates.data.USDT.supply)} a year today` : "";

  /** Measures where the cards and the two belts are, in the box's own pixels, and joins them. Only a computer has room for it. */
  const draw = useCallback(() => {
    const box = net.current, fig = box?.querySelector("svg.vault-art");
    if (!box || !fig || innerWidth < 1081) return setLines({ w: 1, h: 1, all: [] });
    const o = box.getBoundingClientRect(), f = fig.getBoundingClientRect(), k = o.width / parseFloat(getComputedStyle(box).width) || 1;
    const X = (x: number) => (x - o.left) / k, Y = (y: number) => (y - o.top) / k;
    // The drawing keeps its shape inside its box, so its scale is whichever side is tighter. The belts end 205 either side of its middle, 152 below.
    const scale = Math.min(f.width / 580, f.height / 448), mid = f.left + f.width / 2, port = f.top + f.height / 2 + 152 * scale;
    const all = [...box.querySelectorAll<HTMLElement>(".node")].map((e) => {
      const r = e.getBoundingClientRect(), out = !!e.closest(".to"), edge = out ? r.left - 5 : r.right, belt = mid + (out ? 1 : -1) * 205 * scale, gap = (out ? r.left : r.right) + (out ? -1 : 1) * 30;
      const a = [X(edge), Y(r.top + r.height / 2)] as const, b = [X(belt), Y(port)] as const;
      return { key: e.dataset.key!, on: e.getAttribute("aria-pressed") === "true", d: out ? rail(b[0], b[1], X(gap), a[0], a[1]) : rail(a[0], a[1], X(gap), b[0], b[1]) };
    });
    setLines({ w: o.width / k, h: o.height / k, all });
  }, []);
  useEffect(() => {
    draw();
    const ro = new ResizeObserver(draw);
    if (net.current) ro.observe(net.current);
    return () => ro.disconnect();
  }, [draw, from, to]);
  /** A new choice starts the trip again, so the coin leaves the card you just pressed. */
  const pick = (f: () => void) => {
    f();
    requestAnimationFrame(() => net.current?.getAnimations?.({ subtree: true }).forEach((a) => { if ("animationName" in a && String(a.animationName).startsWith("trip-")) a.currentTime = 0; }));
  };
  const on = lines.all.filter((l) => l.on), inn = on.find((l) => l.key === s.key), out = on.find((l) => l.key === to);

  return (
    <>
      <div className="net" ref={net}>
        <svg className="wires" viewBox={`0 0 ${lines.w} ${lines.h}`} aria-hidden="true">
          {lines.all.filter((l) => !l.on).map((l) => <path key={l.key} d={l.d} />)}
          {on.map((l) => <g key={l.key} className={l.key === to ? "on out" : "on in"}><path d={l.d} pathLength={1} /><path d={l.d} pathLength={1} className="fill" /></g>)}
        </svg>
        <div className="from"><h3>From</h3><ul className="swipe">{sources.map((x, i) => <li key={x.key}><button className="node" data-key={x.key} aria-pressed={i === from} onClick={() => pick(() => setFrom(i))}><LogoPic name={x.logo} size={34} /><span><b>{x.title}</b><small>{x.line}</small></span></button></li>)}</ul></div>
        <figure><Drawing svg={TREASURY} /><figcaption role="status"><Icon name="Wallet" />{s.out ? `${s.out} USDT arrives` : "USDT arrives"}</figcaption></figure>
        <div className="to"><h3>Into</h3><ul className="swipe">{DESTS.map((x) => <li key={x.id}><button className="node" data-key={x.id} aria-pressed={x.id === to} onClick={() => pick(() => setTo(x.id))}>{x.pic}<span><b>{x.name}</b><small>{x.kind}</small></span></button></li>)}</ul></div>
        {inn && <span className="rider in" aria-hidden="true" style={{ offsetPath: `path("${inn.d}")` }}><LogoPic name={s.logo} size={22} /></span>}
        {out && <span className="rider out" aria-hidden="true" style={{ offsetPath: `path("${out.d}")` }}>{d.pic}</span>}
      </div>
      <div className="slab route">
        <ol>
          <li><Icon name="Send" /><div><b>You send</b><p>{s.title}</p></div></li>
          <li><Icon name="Merge" /><div><b>{from === 3 ? "No conversion" : "NEAR Intents converts"}</b><p>{s.out ? `${s.out} USDT on BNB` : "USDT on BNB"}</p></div></li>
          <li><Icon name="Wallet" /><div><b>You get</b><p>{d.get(rate)}</p></div></li>
          <li><Icon name="Eye" /><div><b>The public sees</b><p>{d.sees}</p></div></li>
        </ol>
        <Link className="btn" href={d.href}>Open {d.name}</Link>
      </div>
    </>
  );
}
