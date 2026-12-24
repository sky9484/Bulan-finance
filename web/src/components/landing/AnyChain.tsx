"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Art } from "@/lib/art";
import { fmtPct } from "@/lib/format";
import { useQuote, useVenusRates } from "@/lib/live";
import { ROUTES } from "@/lib/quotes";
import { Icon, type IconName } from "../icons";
import { Iso, LogoPic, type LogoName } from "../Marks";
import { Drawing } from "../ui";
import { LIVE } from "@/lib/sealed";

const AMOUNT = 500;
const Ic = ({ name }: { name: IconName }) => <span className="ic"><Icon name={name} /></span>;
type Dest = { id: string; name: string; kind: string; href: string; get: (rate: string) => string; sees: string; pic: ReactNode };
const DESTS: Dest[] = [
  { id: "vault", name: "Stablecoin Vault", kind: "Conventional", href: "/app/vault", get: () => "Vault shares in your wallet", sees: "Your deposit, until shares are sealed", pic: <Iso name="vault" size={40} /> },
  { id: "money", name: "Money Market Fund", kind: "Conventional", href: "/app/funds/money-market", get: () => "Fund units in your wallet", sees: LIVE ? "Your order, unless you pick Private" : "Your order, until orders are sealed", pic: <Iso name="money" size={40} /> },
  { id: "shariah", name: "Shariah Income Fund", kind: "Shariah", href: "/app/funds/shariah-income", get: () => "Fund units in your wallet", sees: LIVE ? "Your order, unless you pick Private" : "Your order, until orders are sealed", pic: <Iso name="shariah" size={40} /> },
  { id: "save", name: "Save on Venus", kind: "Conventional", href: "/app/lend", get: (r) => `A Venus receipt${r}`, sees: "Everything. Venus is public", pic: <Ic name="Save" /> },
  { id: "borrow", name: "Borrow", kind: "Conventional", href: "/app/lend?do=borrow", get: () => "Up to 75% of what you save", sees: "Everything. Venus is public", pic: <Ic name="Borrow" /> },
];
const LOGO: Record<string, LogoName> = { Solana: "solana", Ethereum: "ethereum", Tron: "tron" };

export function AnyChain() {
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState("vault");
  const quotes = [useQuote("sol-usdc", AMOUNT), useQuote("eth-usdc", AMOUNT), useQuote("tron-usdt", AMOUNT)];
  const rates = useVenusRates();
  const net = useRef<HTMLDivElement>(null);
  const wires = useRef<SVGSVGElement>(null);

  const sources = [
    ...ROUTES.map((r, i) => {
      const q = quotes[i].data?.status === "live" ? quotes[i].data : null;
      const failed = quotes[i].isError || quotes[i].data?.status === "unavailable";
      return { key: r.id as string, logo: LOGO[r.chain], title: `${AMOUNT} ${r.symbol} on ${r.chain}`, out: q?.amountOut ?? null, seconds: q?.seconds ?? null, line: q ? `${q.amountOut} USDT in ${q.seconds} seconds` : failed ? "No quote right now" : "Getting a live quote…" };
    }),
    { key: "bnb", logo: "bnb" as LogoName, title: `${AMOUNT} USDT on BNB`, out: "500.00", seconds: 0, line: "Already here" },
  ];
  const s = sources[from];
  const d = DESTS.find((x) => x.id === to)!;
  const rate = rates.data ? `, ${fmtPct(rates.data.USDT.supply)} a year today` : "";

  const draw = useCallback(() => {
    const box = net.current, svg = wires.current, fig = box?.querySelector("figure");
    if (!box || !svg || !fig) return;
    if (innerWidth < 1081) { svg.innerHTML = ""; return; }
    const o = box.getBoundingClientRect(), h = fig.getBoundingClientRect();
    const y0 = h.top + h.height / 2 - o.top, L = h.left - o.left + h.width * 0.2, R = h.right - o.left - h.width * 0.2;
    let off = "", on = "";
    box.querySelectorAll<HTMLElement>(".node").forEach((e) => {
      const r = e.getBoundingClientRect(), right = !!e.closest(".to"), y = r.top + r.height / 2 - o.top, x = right ? r.left - o.left - 8 : r.right - o.left, X = right ? R : L, m = (x + X) / 2;
      const path = right ? `M${X} ${y0}C${m} ${y0} ${m} ${y} ${x} ${y}` : `M${x} ${y}C${m} ${y} ${m} ${y0} ${X} ${y0}`;
      if (e.getAttribute("aria-pressed") === "true") on += `<path d="${path}" class="under"/><path d="${path}" class="on"/>`;
      else off += `<path d="${path}"/>`;
    });
    svg.setAttribute("viewBox", `0 0 ${o.width} ${o.height}`);
    svg.innerHTML = off + on;
  }, []);
  useEffect(() => {
    draw();
    const ro = new ResizeObserver(draw);
    if (net.current) ro.observe(net.current);
    return () => ro.disconnect();
  }, [draw, from, to]);

  return (
    <>
      <div className="net" ref={net}>
        <svg id="wires" ref={wires} aria-hidden="true" />
        <div className="from"><h3>From</h3><ul className="swipe">{sources.map((x, i) => <li key={x.key}><button className="node" aria-pressed={i === from} onClick={() => setFrom(i)}><LogoPic name={x.logo} size={34} /><span><b>{x.title}</b><small>{x.line}</small></span></button></li>)}</ul></div>
        <figure><Drawing svg={Art.vault()} /><figcaption role="status">{s.out ? `${s.out} USDT arrives` : "USDT arrives"}</figcaption></figure>
        <div className="to"><h3>Into</h3><ul className="swipe">{DESTS.map((x) => <li key={x.id}><button className="node" aria-pressed={x.id === to} onClick={() => setTo(x.id)}>{x.pic}<span><b>{x.name}</b><small>{x.kind}</small></span></button></li>)}</ul></div>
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
