"use client";
import Link from "next/link";
import { useAccount } from "wagmi";
import { askSignIn } from "@/lib/look";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { STEPS } from "@/lib/steps";
import { useFirstSteps } from "@/lib/useFirstSteps";
import { useMounted } from "@/lib/useMounted";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { MoonFill } from "../MoonFill";

export const filled = (n: number) => `${n} of ${STEPS.length} parts of your moon are filled`;

/** All eight, each with one button. The signed-out button is the same for all of them. */
export function StepCards({ s }: { s: ReturnType<typeof useFirstSteps> }) {
  const { address } = useAccount();
  return (
    <ul className="steps8">
      {STEPS.map((x) => {
        const on = s.done[x.id], next = s.ready && s.next?.id === x.id;
        return (
          <li key={x.id} data-on={on || undefined} data-next={next || undefined}>
            <Iso name={x.art} size={54} />
            <div><b>{x.title}</b><p>{!on && x.id === "fund" && s.waiting ? "Buying opens when a manager posts the next price." : x.text}</p></div>
            {on ? <span className="did"><Icon name="Seal" />Done</span>
              : address ? <Link className={`btn sm${next ? "" : " line"}`} href={x.href}>{x.go}</Link> : <button type="button" className="btn line sm" onClick={askSignIn}>Sign in</button>}
          </li>
        );
      })}
    </ul>
  );
}

/** On the Portfolio, until the moon is full or they send it away: what to try next. */
export function NextStep() {
  const { address } = useAccount(), { firstSteps } = usePrefs(), mounted = useMounted();
  return mounted && address && firstSteps ? <NextRow /> : null;
}
function NextRow() {
  const s = useFirstSteps();
  if (!s.ready || !s.next) return null;
  return (
    <section className="panel nextstep" aria-label="Your first steps">
      <MoonFill done={s.count} of={STEPS.length} size={58} label={filled(s.count)} />
      <div><b>{s.next.title}</b><p>{s.next.text}</p></div>
      <div className="btns"><Link className="btn sm" href={s.next.href}>{s.next.go}</Link><Link className="btn line sm" href="/app/profile">See all {STEPS.length}</Link></div>
      <button type="button" className="iconbtn" aria-label="Hide my first steps" onClick={() => setPrefs({ firstSteps: false })}><Icon name="Close" /></button>
    </section>
  );
}
