"use client";
import type { ReactNode } from "react";
import type { IsoName } from "@/lib/art";
import { fundMeta } from "@/lib/products";
import type { Book } from "@/lib/useSealed";
import { VAULTS } from "@/lib/vaults";
import { CoinDot } from "./CoinDot";
import { Iso } from "./Marks";

/** One thing to pick, with its picture, its name and a word about it. */
export type Tile = { id: string; name: string; sub?: string; pic: ReactNode };

/** Things to pick, in straight rows. `rows` says how many stand in each row, so nobody is left alone at the end of one. */
export function Tiles({ labelledby, rows, picked, onPick, disabled }: { labelledby: string; rows: Tile[][]; picked: (id: string) => boolean; onPick: (id: string) => void; disabled?: boolean }) {
  return (
    <div className="tiles" role="group" aria-labelledby={labelledby}>
      {rows.filter((r) => r.length).map((r) => (
        <div key={r[0].id} className="tilerow" data-n={r.length}>
          {r.map((t) => <button key={t.id} type="button" aria-pressed={picked(t.id)} disabled={disabled} onClick={() => onPick(t.id)}>{t.pic}<span><b>{t.name}</b>{t.sub && <small>{t.sub}</small>}</span></button>)}
        </div>
      ))}
    </div>
  );
}

const pic = (b: Pick<Book, "id" | "unit">) => {
  const vault = b.id === "vault" ? "USDT" : b.id === "usdc-vault" ? "USDC" : null, art: IsoName | undefined = vault ? VAULTS.find((v) => v.id === vault)?.art : b.unit === "units" ? fundMeta(b.id).emblem : undefined;
  return art ? <Iso name={art} size={34} /> : b.unit === "USDT" || b.unit === "USDC" ? <CoinDot sym={b.unit} size={28} /> : <Iso name="papers" size={34} />;
};
/** Sealed money in its own order: dollars, then vault shares, then fund units, and drawers of papers last. */
export function bookRows(books: readonly Pick<Book, "id" | "name" | "unit">[]): Tile[][] {
  const kind = (b: { id: string; unit: string }) => (b.unit === "USDT" || b.unit === "USDC" ? 0 : b.unit === "shares" ? 1 : b.unit === "units" ? 2 : 3), rows: Tile[][] = [[], [], [], []];
  for (const b of books) rows[kind(b)].push({ id: b.id, name: b.name.replace("Sealed ", "").replace(/ Fund$/, ""), pic: pic(b) });
  // Five drawers don't fit in one row.
  return rows.flatMap((r) => (r.length > 3 ? [r.slice(0, 3), r.slice(3)] : [r]));
}
