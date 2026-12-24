"use client";
import { useAccount } from "wagmi";
import { SHORT } from "@/lib/brand";
import { MOVE_COSTS, setPrefs, usePrefs } from "@/lib/prefs";
import { RULE } from "@/lib/ranges";
import { useHelper, useMyRanges } from "@/lib/usePool3";
import { usePermissions } from "@/lib/usePermissions";
import { useTx } from "@/lib/useTx";
import { Iso } from "../Marks";
import { TxNote } from "../TxNote";
import { Choice, Row, StatusTag, Switch } from "../ui";

/** Whether Bulan's helper may keep price ranges in range, and on what terms. */
export function RangeRules() {
  const p = usePrefs(), helper = useHelper(), { address } = useAccount(), mine = useMyRanges(), perms = usePermissions(), tx = useTx(), given = perms.data?.find((x) => x.id === "helper"), watched = (mine.data?.all ?? []).filter((h) => h.rule).length;
  return (
    <section className="panel">
      <div className="sethead"><Iso name="pools" size={48} /><h2>Price ranges</h2>{!helper && <StatusTag s="Coming next" />}</div>
      <Switch title="Keep new ranges in range for me" text={helper ? `When the price leaves, ${SHORT}’s helper moves the range back around it.` : "The helper that does this isn’t on testnet yet. Until then, we tell you when to move one."} on={p.autoRange && !!helper} disabled={!helper} set={(autoRange) => setPrefs({ autoRange })} />
      <Row title="One move may cost up to" text={`Each move swaps half and pays a fee. It also locks in what the price did. At most once in ${RULE.rest / 3600} hours, for ${RULE.days} days.`}><Choice label="The most one move may cost" value={String(p.rangeCost)} onChange={(x) => setPrefs({ rangeCost: Number(x) })} options={MOVE_COSTS.map((c) => [String(c), `${c / 100}%`] as const)} /></Row>
      {address && given && (
        <div className="setrow"><div><b>The helper has your permission</b><p>{watched ? `It looks after ${watched} ${watched === 1 ? "range" : "ranges"}. Cancelling stops that at once.` : "It isn’t looking after anything now."}</p></div>
          <button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void tx.runAll([{ label: "Take back the helper’s permission", call: given.end }], { title: "Take back the helper’s permission", done: "Done. Nothing moves unless you move it." }).then(() => { void perms.refetch(); void mine.refetch(); })}>Take it back</button>
        </div>
      )}
      <TxNote state={tx.state} />
    </section>
  );
}
