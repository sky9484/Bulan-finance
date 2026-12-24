"use client";
import { useAccount } from "wagmi";
import type { IsoName } from "@/lib/art";
import { shortAddr } from "@/lib/format";
import { Icon } from "./icons";
import { Iso } from "./Marks";
import { Mine } from "./ui";

/** Money never stops at an account of ours. This line shows the only two places it's ever in. */
export function FromTo({ to, name, back = false }: { to: IsoName; name: string; /** Taking out: the other way round. */ back?: boolean }) {
  const { address } = useAccount();
  const wallet = <span key="w"><Iso name="portfolio" size={34} /><span><b>Your wallet</b>{address && <small><Mine>{shortAddr(address)}</Mine></small>}</span></span>;
  const place = <span key="p"><Iso name={to} size={34} /><span><b>{name}</b><small>{back ? "Nothing in between" : "Straight there"}</small></span></span>;
  return <div className="fromto" role="img" aria-label={back ? `Straight from ${name} to your wallet` : `Straight from your wallet to ${name}`}>{back ? place : wallet}<Icon name="Back" />{back ? wallet : place}</div>;
}
