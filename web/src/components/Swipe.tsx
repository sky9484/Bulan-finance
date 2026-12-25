"use client";
import Link from "next/link";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useRef, useState } from "react";
import { onThisComputer } from "@/lib/private";
import { landsOn, MOVED } from "@/lib/swipe";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "./icons";
import { Mark } from "./Logo";

type Props = {
  on: boolean; set: (on: boolean) => void;
  /** What a screen reader calls it. */
  name: string;
  /** What it says on the track when it's on, and when it's off. */
  yes: string; no: string;
  /** A line or two about what that means now. */
  children?: ReactNode;
  disabled?: boolean; guide?: string;
};

/** How long after a swipe a click still belongs to it, in milliseconds. A key press counts as a click too, but one with no presses in it. */
const LATE = 400;

/**
 * Swipe right to hand something to Bulan, left to do it yourself. A tap, the arrow keys, Space and Enter work too. Underneath it's
 * an ordinary switch, so a screen reader says on or off. Swiping only chooses: nothing is signed until you confirm it.
 */
export function Swipe({ on, set, name, yes, no, children, disabled, guide }: Props) {
  const track = useRef<HTMLButtonElement>(null), drag = useRef<{ x: number; at: number; room: number; far: boolean } | null>(null), dropped = useRef(-LATE);
  const [x, setX] = useState<number | null>(null), at = x ?? (on ? 1 : 0);
  const turn = (v: boolean) => { if (v === on || disabled) return; navigator.vibrate?.(9); set(v); };

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (disabled || e.button > 0) return;
    const knob = track.current!.querySelector<HTMLElement>(".swipeknob")!;
    dropped.current = -LATE;
    drag.current = { x: e.clientX, at: e.timeStamp, room: track.current!.clientWidth - knob.offsetWidth, far: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const pull = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const by = e.clientX - d.x;
    if (!d.far && Math.abs(by) < MOVED) return;
    d.far = true;
    setX(Math.min(1, Math.max(0, (on ? 1 : 0) + by / d.room)));
  };
  const drop = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.far) return;
    // A mouse sends a click right after this, and that one mustn't turn it back. A finger sends none, so the wait ends by itself.
    dropped.current = e.timeStamp;
    setX(null);
    turn(landsOn(on, e.clientX - d.x, d.room, e.timeStamp - d.at));
  };
  const stop = () => { drag.current = null; setX(null); };
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowRight: true, ArrowUp: true, ArrowLeft: false, ArrowDown: false }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    turn(to);
  };

  return (
    <div className="swipe" data-on={on || undefined} data-off={disabled || undefined} data-guide={guide}>
      <button ref={track} type="button" role="switch" aria-checked={on} aria-label={name} className="swipetrack" disabled={disabled} data-held={x !== null || undefined} style={{ "--x": at } as CSSProperties}
        onPointerDown={down} onPointerMove={pull} onPointerUp={drop} onPointerCancel={stop} onKeyDown={keys} onClick={(e) => { if (e.detail > 0 && e.timeStamp - dropped.current < LATE) return; turn(!on); }}>
        <span className="swipeno" aria-hidden="true">{no}<i><Icon name="Caret" /><Icon name="Caret" /></i></span>
        <span className="swipeyes" aria-hidden="true"><Icon name="Seal" />{yes}</span>
        <span className="swipeknob" aria-hidden="true"><Mark size={30} /></span>
      </button>
      {children && <p aria-live="polite">{children}</p>}
    </div>
  );
}

/** The same swipe before the contract behind it is on testnet. It can't be turned on, and says so. */
export function SwipeLater({ guide, children }: { guide: string; children: ReactNode }) {
  const mounted = useMounted();
  return (
    <Swipe on={false} set={() => {}} name="Auto-rebalance" yes="Auto-rebalance is on" no="Auto-rebalance comes next" disabled guide={guide}>
      The contract that does this isn’t on testnet yet. {children}{mounted && onThisComputer() && <> <Link href="/app/setup">Publish it</Link></>}
    </Swipe>
  );
}
