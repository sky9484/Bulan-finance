"use client";
import { type ReactNode, useState } from "react";

/** A button that asks once more before it does something that can't be undone. */
export function Sure({ children, ask, yes, no = "No, keep it", onYes, disabled }: { children: ReactNode; ask: string; yes: string; no?: string; onYes: () => void; disabled?: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="btn line full" disabled={disabled} onClick={() => setAsking(true)}>{children}</button>;
  return (
    <div className="sure" role="group" aria-label={ask}>
      <p>{ask}</p>
      <div className="twobtn"><button type="button" className="btn line" autoFocus onClick={() => setAsking(false)}>{no}</button><button type="button" className="btn" onClick={() => { setAsking(false); onYes(); }}>{yes}</button></div>
    </div>
  );
}
