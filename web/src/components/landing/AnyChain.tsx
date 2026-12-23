"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Art } from "@/lib/art";
import { fmtPct } from "@/lib/format";
import { useQuote, useVenusRates } from "@/lib/live";
import { ROUTES } from "@/lib/quotes";
import { Icon, type IconName } from "../icons";
import { Drawing, StatusTag, type Status } from "../ui";

const AMOUNT = 500;
type Dest = { id: string; name: string; kind: string; status: Status; href: string; does: (rate: string) => string; sees: string; icon: IconName };
const DESTS: Dest[] = [
  { id: "shariah", name: "Shariah Income Fund", kind: "Shariah", status: "Testnet", href: "/app/funds/shariah-income", icon: "Certificate", does: () => "Units in your own wallet, at the next unit price", sees: "Your order today. Not the amount, once private orders open" },
  { id: "money", name: "Money Market Fund", kind: "Conventional", status: "Testnet", href: "/app/funds/money-market", icon: "Certificate", does: () => "Units in your own wallet, at the next unit price", sees: "Your order today. Not the amount, once private orders open" },
  { id: "vault", name: "Stablecoin Vault", kind: "Conventional", status: "Testnet", href: "/app/vault", icon: "Vault", does: () => "Shares in your own wallet. Take them out any time", sees: "Your deposit today. Not your share, once the private version opens" },
  { id: "save", name: "Save on Venus", kind: "Conventional", status: "Testnet", href: "/app/save", icon: "Save", does: (r) => `Lent from your own wallet${r}`, sees: "Everything. Venus is public" },
  { id: "borrow", name: "Borrow", kind: "Conventional", status: "Testnet", href: "/app/borrow", icon: "Borrow", does: () => "Saved first, then you can borrow up to 75% of it", sees: "Everything. Venus is public" },
];

export function AnyChain() {
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState("shariah");
  const quotes = [useQuote("sol-usdc", AMOUNT), useQuote("eth-usdc", AMOUNT), useQuote("tron-usdt", AMOUNT)];
  const rates = useVenusRates();
  const net = useRef<HTMLDivElement>(null);
  const wires = useRef<SVGSVGElement>(null);

  const sources = [
    ...ROUTES.map((r, i) => {
      const q = quotes[i].data?.status === "live" ? quotes[i].data : null;
      const failed = quotes[i].isError || quotes[i].data?.status === "unavailable";
      return { key: r.id as string, title: `${AMOUNT} ${r.symbol} on ${r.chain}`, sent: `${AMOUNT} ${r.symbol} from ${r.chain}`, out: q?.amountOut ?? null, seconds: q?.seconds ?? null, line: q ? `${q.amountOut} USDT in ${q.seconds} seconds` : failed ? "Quote unavailable right now" : "Getting a live quote…" };
    }),
    { key: "bnb", title: `${AMOUNT} USDT on BNB Chain`, sent: `${AMOUNT} USDT on BNB Chain`, out: "500.00", seconds: 0, line: "Already here, no conversion" },
  ];
  const s = sources[from];
  const d = DESTS.find((x) => x.id === to)!;
  const rate = rates.data ? ` at ${fmtPct(rates.data.USDT.supply)} a year, variable` : "";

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
        <div className="from"><h3>Money in</h3><ul>{sources.map((x, i) => <li key={x.key}><button className="node" aria-pressed={i === from} onClick={() => setFrom(i)}><b>{x.title}</b><span>{x.line}</span></button></li>)}</ul></div>
        <figure><Drawing svg={Art.vault()} /><figcaption role="status">{s.out ? `${s.out} USDT arrives` : "USDT arrives"}</figcaption></figure>
        <div className="to"><h3>Put to use</h3><ul>{DESTS.map((x) => <li key={x.id}><button className="node" aria-pressed={x.id === to} onClick={() => setTo(x.id)}><b>{x.name}</b><span>{x.kind}{x.status === "Coming next" ? ". Coming next" : ""}</span></button></li>)}</ul></div>
      </div>
      <div className="slab route">
        <ol>
          <li><Icon name="Send" /><div><b>You send</b><p>{s.sent}</p></div></li>
          <li><Icon name="Merge" /><div><b>{from === 3 ? "It’s already here" : "NEAR Intents delivers"}</b><p>{from === 3 ? "500.00 USDT on BNB Chain" : s.out ? `${s.out} USDT on BNB Chain, in about ${s.seconds} seconds` : "USDT on BNB Chain"}</p></div></li>
          <li><Icon name={d.icon} /><div><b>{d.name}</b><p>{d.does(rate)}</p></div></li>
          <li><Icon name="Eye" /><div><b>The public sees</b><p>{d.sees}</p></div></li>
        </ol>
        <div className="routego"><StatusTag s={d.status} /><Link className="btn" href={d.href}>Open {d.name}</Link></div>
      </div>
    </>
  );
}
