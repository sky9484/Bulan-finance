"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { LIVE } from "@/lib/sealed";
import { Icon, type IconName } from "../icons";
import { Wordmark } from "../Logo";
import { Iso } from "../Marks";
import { StatusTag, type Status } from "../ui";

const Ic = ({ name }: { name: IconName }) => <span className="ic"><Icon name={name} /></span>;
const PRODUCTS: { to: string; name: string; text: string; status: Status; pic: ReactNode }[] = [
  { to: "products", name: "Funds and bonds", text: "Conventional and Shariah", status: "Testnet", pic: <Iso name="money" /> },
  { to: "/app/stocks?tab=halal", name: "Halal check", text: "Official rulings on coins", status: "Live prices", pic: <Ic name="Halal" /> },
  { to: "vault", name: "Stablecoin Vault", text: "Earn on USDT", status: "Testnet", pic: <Iso name="vault" /> },
  { to: "products", name: "Yield", text: "Fixed and floating rates", status: "Live rates", pic: <Ic name="Yield" /> },
  { to: "products", name: "Save, Borrow, Multiply", text: "On Venus", status: "Testnet", pic: <Ic name="Save" /> },
  { to: "try", name: "Private orders", text: "Your amount, sealed", status: LIVE ? "Testnet" : "Coming next", pic: <Ic name="Lock" /> },
  { to: "prove", name: "Certificates", text: "Proof, not numbers", status: LIVE ? "Testnet" : "Coming next", pic: <Ic name="Certificate" /> },
  { to: "products", name: "Swap", text: "One coin for another", status: "Testnet", pic: <Ic name="Swap" /> },
];
/** A section of the front page, or a page of its own. */
const LINKS = [["any-chain", "How it works"], ["why", "Why Bulan"], ["/questions", "Questions"], ["/questions#privacy", "Privacy"], ["/legal", "Legal"]] as const;

const To = ({ home, id, done, children }: { home: boolean; id: string; done?: () => void; children: ReactNode }) =>
  id.startsWith("/") || !home ? <Link href={id.startsWith("/") ? id : `/#${id}`} onClick={done}>{children}</Link> : <a href={`#${id}`} onClick={done}>{children}</a>;

/**
 * Clear over the hero. Once the page moves, it becomes a white bar that floats along, and it goes back to normal at
 * the top. A marker at the top of the page tells it which, so there is no scroll listener.
 */
export function LandingNav({ home = true }: { home?: boolean }) {
  const [bar, setBar] = useState(!home);
  const [open, setOpen] = useState(false);
  const mark = useRef<HTMLSpanElement>(null), drop = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!home || !mark.current) return;
    const io = new IntersectionObserver(([e]) => setBar(!e.isIntersecting));
    io.observe(mark.current);
    return () => io.disconnect();
  }, [home]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!drop.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); drop.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const products = (done: () => void) => PRODUCTS.map((p) => (
    <li key={p.name}><To home={home} id={p.to} done={done}>{p.pic}<span><b>{p.name}</b><small>{p.text}</small></span><StatusTag s={p.status} /></To></li>
  ));
  const shut = () => sheet.current?.close();
  return (
    <>
      <span ref={mark} className="topmark" aria-hidden="true" />
      <header className="lnav" data-bar={bar}>
        <div className="in">
          <Link className="brand" href="/" aria-label={`${BRAND} home`}><Wordmark size={38} /></Link>
          <nav aria-label="Main">
            <div className="drop" ref={drop} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
              <button aria-expanded={open} aria-controls="products-menu" onClick={() => setOpen(!open)}>Product<Icon name="Caret" /></button>
              <div className="dropmenu" id="products-menu" hidden={!open}><ul>{products(() => setOpen(false))}</ul></div>
            </div>
            {LINKS.map(([id, t]) => <To key={id} home={home} id={id}>{t}</To>)}
          </nav>
          <Link className="btn sm" href="/app">Open the app</Link>
          <button className="menubtn" aria-label="Open the menu" onClick={() => sheet.current?.showModal()}><Icon name="Menu" /></button>
        </div>
      </header>
      <dialog className="navsheet" ref={sheet} aria-label="Menu" onClick={(e) => { if (e.target === sheet.current) shut(); }}>
        <div className="sheetin">
          <div className="dhead"><h2>Product</h2><button className="iconbtn" aria-label="Close the menu" onClick={shut}><Icon name="Close" /></button></div>
          <ul>{products(shut)}</ul>
          <div className="sheetlinks">{LINKS.map(([id, t]) => <To key={id} home={home} id={id} done={shut}>{t}</To>)}</div>
          <Link className="btn full" href="/app">Open the app</Link>
        </div>
      </dialog>
    </>
  );
}
