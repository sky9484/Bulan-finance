import type { CSSProperties, ReactNode } from "react";
import { Art } from "@/lib/art";

/** Inlines one of our own drawings. The markup comes only from lib/art.ts, never from data. */
export const Drawing = ({ svg, className = "", style }: { svg: string; className?: string; style?: CSSProperties }) => (
  <span className={`art ${className}`} style={style} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: svg }} />
);
/** The engraved pattern on every certificate. Each fund has its own number of petals. */
export const Rosette = ({ petals, width, rings, color, style }: { petals: number; width?: number; rings?: number; color?: string; style?: CSSProperties }) => (
  <Drawing svg={Art.flat(petals, color, width, rings)} className="block" style={style} />
);

/** Status words mean one thing everywhere: Testnet works now, Coming next is being built, Planned needs a partner first. */
export type Status = "Testnet" | "Live quotes" | "Live prices" | "Coming next" | "Planned";
export const StatusTag = ({ s }: { s: Status }) => <span className={`tag ${s === "Coming next" || s === "Planned" ? "next" : "on"}`}>{s}</span>;
export const Tag = ({ children, kind = "" }: { children: ReactNode; kind?: string }) => <span className={`tag ${kind}`}>{children}</span>;

export const Kv = ({ rows }: { rows: ([string, ReactNode] | false | null | undefined)[] }) => (
  <dl className="kv">
    {rows.filter((r) => !!r).map(([k, v]) => (
      <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>
    ))}
  </dl>
);
export const Cert = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`cert ${className}`}><div className="in">{children}</div></div>
);
/** A covered amount. */
export const Bar = ({ w = 96, label = "Hidden amount" }: { w?: number; label?: string }) => <i className="bar" style={{ width: w }} role="img" aria-label={label} />;
export const Skel = ({ w = 72 }: { w?: number }) => <span className="skeleton" style={{ width: w }} aria-label="Loading" role="img" />;

/** A figure that is loading, unavailable or real. Never a guess. */
export const Value = ({ v, loading, children }: { v: unknown; loading?: boolean; children?: ReactNode }) =>
  v === undefined || v === null ? (loading ? <Skel /> : <>unavailable</>) : <>{children ?? String(v)}</>;

export const Msg = ({ kind = "", icon, children }: { kind?: "" | "warn" | "err"; icon?: ReactNode; children: ReactNode }) => (
  <div className={`msg ${kind}`} role={kind === "err" ? "alert" : undefined}>{icon}<div>{children}</div></div>
);

export function AmountField({ id, label, unit, value, onChange, hint, onMax, disabled }: { id: string; label: string; unit: string; value: string; onChange: (v: string) => void; hint?: ReactNode; onMax?: () => void; disabled?: boolean }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="inp">
        <input id={id} inputMode="decimal" autoComplete="off" placeholder="0.00" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} />
        <b>{unit}</b>
        {onMax && <button type="button" className="max" onClick={onMax} disabled={disabled}>Max</button>}
      </div>
      {hint && <p className="note" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{t}</button>
      ))}
    </div>
  );
}
