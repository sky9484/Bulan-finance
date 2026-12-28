import { useMemo, type CSSProperties, type ReactNode } from "react";
import { Art } from "@/lib/art";
import { CoinPic } from "./CoinDot";

/** Inlines one of our own drawings. The markup comes only from lib/art.ts, never from data. */
/** React writes the markup again whenever it gets a new object, which would restart a drawing's motion. So the object is kept. */
export function Drawing({ svg, className = "", style }: { svg: string; className?: string; style?: CSSProperties }) {
  const html = useMemo(() => ({ __html: svg }), [svg]);
  return <span className={`art ${className}`} style={style} suppressHydrationWarning dangerouslySetInnerHTML={html} />;
}
/** The moon in the corner of the dark cards. */
export const Moonlight = () => <Drawing className="block moonlight" svg={Art.glow()} />;

/** Status words mean one thing everywhere: Testnet works now, Coming next is being built, Planned needs a partner first. */
export type Status = "Testnet" | "Live quotes" | "Live prices" | "Live rates" | "Coming next" | "Planned";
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
/** Your own balances. Settings can cover them. */
export const Mine = ({ children }: { children: ReactNode }) => <span className="mine">{children}</span>;
export const Skel = ({ w = 72 }: { w?: number }) => <span className="skeleton" style={{ width: w }} aria-label="Loading" role="img" />;

/** A figure that is loading, unavailable or real. Never a guess. */
export const Value = ({ v, loading, children }: { v: unknown; loading?: boolean; children?: ReactNode }) =>
  v === undefined || v === null ? (loading ? <Skel /> : <>unavailable</>) : <>{children ?? String(v)}</>;

export const Msg = ({ kind = "", icon, children }: { kind?: "" | "ok" | "warn" | "err"; icon?: ReactNode; children: ReactNode }) => (
  <div className={`msg ${kind}`} role={kind === "err" ? "alert" : undefined}>{icon}<div>{children}</div></div>
);

export function AmountField({ id, label, unit, known, value, onChange, hint, onPart, disabled }: { id: string; label: string; unit: string; /** False for a coin someone pasted, so it can't borrow a real coin's logo. */ known?: boolean; value: string; onChange: (v: string) => void; hint?: ReactNode; /** Fills in this many percent of what may go in. */ onPart?: (percent: number) => void; disabled?: boolean }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="inp">
        <input id={id} inputMode="decimal" autoComplete="off" placeholder="0.00" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} />
        <CoinPic sym={unit} known={known} /><b>{unit}</b>
        {onPart && <button type="button" className="max" onClick={() => onPart(100)} disabled={disabled}>Max</button>}
      </div>
      {(hint || onPart) && (
        <div className="underamt">
          {hint && <p className="note" id={`${id}-hint`}>{hint}</p>}
          {onPart && <span>{[25, 50].map((p) => <button key={p} type="button" aria-label={`${p}% of it`} onClick={() => onPart(p)} disabled={disabled}>{p}%</button>)}</span>}
        </div>
      )}
    </div>
  );
}

/** One line in a list of settings: a title, a few words, and a control. */
export const Row = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => <div className="setrow"><div><b>{title}</b><p>{text}</p></div>{children}</div>;
export const Switch = ({ title, text, on, set, disabled }: { title: string; text: string; on: boolean; set: (v: boolean) => void; disabled?: boolean }) => (
  <label className="setrow"><span><b>{title}</b><small>{text}</small></span><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(e) => set(e.target.checked)} /></label>
);

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  // Four long names don't fit beside each other on a phone. There they stand two by two.
  const long = options.length > 3 && options.reduce((n, [, t]) => n + t.length, 0) > 34;
  return (
    <div className="seg" data-long={long || undefined} role="group" aria-label={label}>
      {options.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{t}</button>
      ))}
    </div>
  );
}
