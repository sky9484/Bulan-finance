"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";
import type { Address } from "viem";
import { useAccount } from "wagmi";
import { SHORT } from "@/lib/brand";
import { deployment } from "@/lib/deployment";
import { say } from "@/lib/flow";
import { fmtAmount } from "@/lib/format";
import { useVenusRates } from "@/lib/live";
import { pairName, shownPrice } from "@/lib/pool3";
import { getPrefs, usePrefs } from "@/lib/prefs";
import { spotOf, toEdge } from "@/lib/ranges";
import { useFunds } from "@/lib/useFunds";
import { useMyRanges } from "@/lib/usePool3";
import { useVenus } from "@/lib/useVenus";
import { limitUsed } from "@/lib/venus";
import { cleanSeen, loanNews, type News, priceNews, rangeNews, rateNews, type Seen } from "@/lib/watch";

const SLOT = "bulan.watch.v1";
const all = (): Record<string, unknown> => { try { const x: unknown = JSON.parse(localStorage.getItem(SLOT) ?? "{}"); return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {}; } catch { return {}; } };

/** Shows a note outside the page. Only when they said yes, and only when they're looking at something else. */
function outside(n: News, open: () => void) {
  if (!getPrefs().browserNotes || !document.hidden || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const note = new Notification(SHORT, { body: n.text, tag: `bulan-${n.key}`, icon: "/brand/bulan.svg" });
    note.onclick = () => { focus(); open(); note.close(); };
  } catch { /* phones only allow notes from an installed app */ }
}
/** Compares with what was already said for this wallet, says what's new, and remembers it. Every tab shares one memory, so two tabs don't both speak. */
function useTell(me: Address) {
  const router = useRouter();
  return useCallback((look: (seen: Seen) => { news: News[]; seen: Seen }) => {
    const { news, seen } = look(cleanSeen(all()[me]));
    try { localStorage.setItem(SLOT, JSON.stringify({ ...all(), [me]: seen })); } catch { /* private window: it may repeat itself after a reload */ }
    for (const n of news) { say(n.text, n.kind, { name: n.go, href: n.href, key: n.key }); outside(n, () => router.push(n.href)); }
  }, [me, router]);
}

/** Looks after what you have while Bulan is open, in this tab or behind others. It only speaks. It can't move anything. */
export function Watch() {
  const { address } = useAccount(), p = usePrefs();
  if (!address) return null;
  return <>{p.rangeAlerts && <Ranges key={`r${address}`} me={address} />}{p.loanAlerts && <Loan key={`l${address}`} me={address} />}{p.rateAlerts && <Rate me={address} />}{p.priceAlerts && <Prices key={`p${address}`} me={address} />}</>;
}
function Ranges({ me }: { me: Address }) {
  const { data, dataUpdatedAt } = useMyRanges(), tell = useTell(me);
  useEffect(() => {
    if (data) tell((seen) => rangeNews(seen, data.all.map((h) => ({ id: String(h.id), pair: pairName(h.pair), spot: spotOf(h), away: toEdge(h, shownPrice(h.pair, h.now)), helped: !!h.rule && data.allowed, stuck: h.waits?.cost !== undefined })), Date.now()));
  }, [data, dataUpdatedAt, tell]);
  return null;
}
function Loan({ me }: { me: Address }) {
  const v = useVenus(true), tell = useTell(me), used = v.ready && v.debtUsd > 0n ? limitUsed(v.debtUsd, v.limitUsd + v.idleUsd) : null;
  useEffect(() => { if (v.ready) tell((seen) => loanNews(seen, used, Date.now())); }, [v.ready, used, tell]);
  return null;
}
function Rate({ me }: { me: Address }) {
  const { data } = useVenusRates(), tell = useTell(me), rate = data?.USDT.supply;
  useEffect(() => { if (rate !== undefined) tell((seen) => rateNews(seen, rate)); }, [rate, tell]);
  return null;
}
function Prices({ me }: { me: Address }) {
  const { funds } = useFunds(), tell = useTell(me);
  const lines = funds.filter((f) => f.nav !== undefined && (f.units ?? 0n) > 0n).map((f) => `${f.key}|${fmtAmount(f.nav!, 18, 4)}`).join(), ready = funds.every((f) => f.nav !== undefined && f.units !== undefined);
  useEffect(() => {
    if (ready) tell((seen) => priceNews(seen, lines ? lines.split(",").map((l) => { const [key, price] = l.split("|"); return { key, price, name: deployment.funds.find((f) => f.key === key)!.name }; }) : []));
  }, [ready, lines, tell]);
  return null;
}
