"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { onThisComputer, usePrivate } from "@/lib/private";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "../icons";
import { Msg } from "../ui";

/** Shows the real screen once full-moon savings are on this network, and says so plainly when they aren't. */
export function MoonGate({ soon, children }: { soon: ReactNode; children: ReactNode }) {
  const side = usePrivate(), mounted = useMounted();
  if (side?.moon) return <>{children}</>;
  return <div className="gap">{mounted && onThisComputer() && <Msg icon={<Icon name="Key" />}><b>This is built and tested.</b> It needs its contracts published on BNB testnet, from your own wallet. <Link href="/app/setup">Publish them</Link></Msg>}{soon}</div>;
}
/** The same for sealed papers. */
export function PapersGate({ soon, children }: { soon: ReactNode; children: ReactNode }) {
  const side = usePrivate(), mounted = useMounted();
  if (side?.papers) return <>{children}</>;
  return <div className="gap">{mounted && onThisComputer() && <Msg icon={<Icon name="Key" />}><b>This is built and tested.</b> It needs its contracts published on BNB testnet, from your own wallet. <Link href="/app/setup">Publish them</Link></Msg>}{soon}</div>;
}
