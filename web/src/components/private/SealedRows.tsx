"use client";
import Link from "next/link";
import { readers } from "@/lib/products";
import { useSealed } from "@/lib/useSealed";
import { Iso } from "../Marks";
import { Figure, OpenBar } from "./parts";

/** Sealed money on the portfolio. It stays out of the total, because this page can't read it until you open it. */
export function SealedRows() {
  const s = useSealed(), mine = s.held.filter((h) => h.handle && !/^0x0+$/.test(h.handle));
  if (!s.side || !mine.length) return null;
  return (
    <section className="panel gap s">
      <h2>Sealed, and not in your total</h2>
      <ul className="held">{mine.map((h) => <li key={h.id}><Iso name="sealed" size={44} /><span><b>{h.name}</b><small>{readers(h.id)}</small></span><span className="amt"><Figure value={h.value} unit={h.unit} w={84} /></span></li>)}</ul>
      <OpenBar s={s} />
      <p><Link href="/app/sealed">Seal, send or unseal</Link></p>
    </section>
  );
}
