"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import type { IsoName } from "@/lib/art";
import { Iso } from "./Marks";

/** A drawing with one or two words under it: a page to open, or something to do right here. */
export const Tile = ({ art, name, href, onPress, label }: { art: IsoName; name: string; href?: string; onPress?: () => void; /** What a screen reader says, when two words aren't enough. */ label?: string }) => {
  const face = <><Iso name={art} size={54} /><span>{name}</span></>;
  return href ? <Link className="tile" href={href} aria-label={label}>{face}</Link> : <button type="button" className="tile" aria-label={label} onClick={onPress}>{face}</button>;
};
export const TileRow = ({ title, children }: { title: string; children: ReactNode }) => <section className="tilerow4"><h2>{title}</h2><div className="tiles4">{children}</div></section>;
