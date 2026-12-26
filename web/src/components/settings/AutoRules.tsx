"use client";
import { useAccount } from "wagmi";
import { SHORT } from "@/lib/brand";
import { useHelper } from "@/lib/helpers";
import { MOVE_COSTS, setPrefs, usePrefs } from "@/lib/prefs";
import { LATE } from "@/lib/ranges";
import { useLoopAuto } from "@/lib/useOneClick";
import { useMyRanges } from "@/lib/usePool3";
import { type Permission, usePermissions } from "@/lib/usePermissions";
import { useTx } from "@/lib/useTx";
import { Iso } from "../Marks";
import { TxNote } from "../TxNote";
import { Choice, Row, StatusTag, Switch } from "../ui";

/** Whether Bulan's two helpers start switched on, on what terms, and the way to end what they may do. */
export function AutoRules() {
  const p = usePrefs(), ranges = useHelper("ranges"), loops = useHelper("loops"), { address } = useAccount(), mine = useMyRanges(), loop = useLoopAuto(), perms = usePermissions(), tx = useTx();
  const watched = (mine.data?.all ?? []).filter((h) => h.rule).length, given = (id: string) => (address ? perms.data?.find((x) => x.id === id) : undefined), pools = given("helper"), loopsMay = given("loop-helper");
  const end = async (x: Permission) => { await tx.runAll([{ label: "Take back the permission", call: x.end }], { title: "Turn off auto-rebalance everywhere", done: "Done. Nothing changes unless you change it." }); void perms.refetch(); void mine.refetch(); void loop.refetch(); };
  const row = (x: Permission, title: string, text: string) => <div className="setrow" key={x.id}><div><b>{title}</b><p>{text}</p></div><button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void end(x)}>Take it back</button></div>;
  return (
    <section className="panel">
      <div className="sethead"><Iso name="pools" size={48} /><h2>Auto-rebalance</h2>{!ranges && !loops && <StatusTag s="Coming next" />}</div>
      <Switch title="Start new ranges and loops with it on" text={ranges || loops ? `${SHORT} moves a range back when the price leaves it, and makes a loop smaller before Venus would sell. We ask you again each time.${LATE}` : "The contracts that do this aren’t on testnet yet. Until then, we tell you when something needs you."} on={p.autoMove && !!(ranges || loops)} disabled={!ranges && !loops} set={(autoMove) => setPrefs({ autoMove })} />
      <Row title="The most it may cost each time" text="Moving a range swaps half of it and pays a fee. Making a loop smaller sells some of the coin. If it would cost more, it waits."><Choice label="The most it may cost each time" value={String(p.rangeCost)} onChange={(x) => setPrefs({ rangeCost: Number(x) })} options={MOVE_COSTS.map((c) => [String(c), `${c / 100}%`] as const)} /></Row>
      {pools && row(pools, "It may move your pool ranges", watched ? `It looks after ${watched} ${watched === 1 ? "range" : "ranges"}. Taking this back stops that at once.` : "It isn’t looking after any now.")}
      {loopsMay && row(loopsMay, "It may make your loop smaller", loop.rule ? "It looks after your loop. Taking this back stops that at once." : "It isn’t looking after one now.")}
      <TxNote state={tx.state} />
    </section>
  );
}
