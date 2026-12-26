"use client";
import type { KeyboardEvent } from "react";
import { fmtPct } from "@/lib/format";
import type { VaultNow } from "@/lib/useVaults";
import type { VaultId, VaultRates } from "@/lib/vaults";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { Mine, Skel, StatusTag } from "../ui";
import { coinsOf } from "./parts";

/** One card for each vault. Which coin, what it pays now, what it paid over the last seven days, and what's in it. */
export function VaultPicker({ all, rates, waiting, pick, onPick }: { all: VaultNow[]; rates?: VaultRates["rates"]; waiting: boolean; pick: VaultId; onPick: (id: VaultId) => void }) {
  const week = (id: VaultId) => rates?.[id].week?.avg, best = all.reduce<VaultId | null>((b, v) => ((week(v.spec.id) ?? -1) > (b ? week(b) ?? -1 : -1) ? v.spec.id : b), null);
  const keys = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = all[(all.findIndex((v) => v.spec.id === pick) + step + all.length) % all.length].spec.id;
    onPick(next);
    document.getElementById(`vault-${next}`)?.focus();
  };
  return (
    <div className="vpickbox"><div className="vpicks" role="radiogroup" aria-label="Pick a vault" data-guide="vault-pick" onKeyDown={keys}>
      {all.map((v) => {
        const { id, name, art, dollar, sym } = v.spec, r = rates?.[id], on = id === pick;
        return (
          <button key={id} id={`vault-${id}`} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} className="vpick" onClick={() => onPick(id)}>
            <Iso name={art} size={78} />
            <span className="vname"><b>{name}</b><small>{dollar ? "Stays near $1" : "Its price moves"}</small></span>
            <span className="vrate"><b className="d num">{r?.now != null ? fmtPct(r.now) : waiting ? <Skel w={64} /> : "—"}</b><small>a year now</small></span>
            <span className="vweek"><small>7-day average</small><b className="num">{r?.week ? fmtPct(r.week.avg) : waiting ? <Skel w={44} /> : "—"}</b></span>
            <span className="vfoot">
              {best === id && <em className="tag top">Highest this week</em>}
              {!v.at ? <StatusTag s="Coming next" /> : (v.position ?? 0n) > 0n ? <small>You have <Mine><b className="num">{coinsOf(v.position, v.spec)} {sym}</b></Mine></small> : <small className="inall">In it: <b className="num">{v.total !== undefined ? `${coinsOf(v.total, v.spec)} ${sym}` : "…"}</b></small>}
            </span>
            <i className="vmark" aria-hidden="true">{on && <Icon name="Seal" />}</i>
          </button>
        );
      })}
    </div></div>
  );
}
