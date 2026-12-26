"use client";
import Link from "next/link";
import { useState } from "react";
import { zeroHash } from "viem";
import { useAccount } from "wagmi";
import { countryName, shareCall, stopCall } from "@/lib/audit";
import { shortAddr } from "@/lib/format";
import { usePress } from "@/lib/look";
import { answers, CHECK_FOR, DRAWERS, LOOK_FOR, MADE_UP, papersAbi, paperState, said, sealOf } from "@/lib/papers";
import { type Someone, usePapers } from "@/lib/usePapers";
import { useOpened, useZama } from "@/lib/useSealed";
import { type Call, type Step, useTx } from "@/lib/useTx";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Bar, Kv, Mine, Msg, Skel } from "../ui";
import { useNow } from "./parts";

const day = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const soon = (unix: number) => new Date(unix * 1000).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const NOW = { empty: "Nothing in the drawers", waiting: "Waiting for the checker", looked: "The checker looked", checked: "Checked", over: "The check is over" } as const;
type Papers = ReturnType<typeof usePapers>;

/** Who you are, sealed. You keep it. A licensed checker looks once, an auditor only when you press Share, and we never do. */
export function PapersScreen() {
  const { address } = useAccount(), p = usePapers(), zama = useZama(p.drawers[0]?.token), tx = useTx(), press = usePress(), seen = useOpened(), now = useNow(), [who, setWho] = useState(0);
  const mine = p.mine, state = paperState(mine?.file, mine?.until ?? 0, now), book = { address: p.at!, abi: papersAbi } as const, made = MADE_UP[who], tokens = p.drawers.map((d) => d.token);
  const run = async (steps: Step[], title: string, done: string) => { const ok = await tx.runAll(steps, { title, done }); await p.refetch(); return ok; };
  const show = (): Step => ({ label: "Show them to the checker", note: "They can read all five drawers for one day, and then it closes by itself.", call: shareCall(p.checker!, tokens, Math.floor(Date.now() / 1000) + LOOK_FOR) });
  const put = () => run([{ label: "Put the sealed papers in", note: "Sealed on this device first. Nobody can open a drawer but you.", wait: "Sealing four answers on this device.", call: async () => { const [v, proof] = await zama.sealAll(p.at!, answers(made)); return { ...book, functionName: "put", args: [v[0], v[1], v[2], v[3], proof, p.checker!] }; } }, show()], "Seal your papers", "Done. The checker can look for one day.");
  const empty = () => run([{ label: "Empty my drawers", note: "Your check ends, and nobody can be shown anything new.", call: { ...book, functionName: "empty" } as unknown as Call }], "Empty your drawers", "They’re empty.");
  const stop = () => run([{ label: "Stop the checker reading", note: "Works at once for anything they haven’t opened yet.", call: stopCall(p.checker!, tokens) }], "Stop the checker reading", "Stopped.");
  const open = () => void zama.open(mine!.values.map((handle, i) => ({ handle, contract: tokens[i] })));
  return (
    <div className="gap">
      {p.isChecker && p.asking.length > 0 && <CheckerDesk p={p} />}
      {p.isError && <Msg kind="err">Couldn’t read the papers’ contract from BNB Chain. We’ll keep trying.</Msg>}
      <div className="g2">
        <section className="panel gap s" data-form data-guide="papers">
          <h2>{NOW[state]}</h2>
          {address && !p.ready ? <Skel w={220} /> : state === "empty" ? (
            <>
              <p>Pick somebody who doesn’t exist, and try the whole way. Never put real papers here: this is a test, and what’s sealed on a chain stays on it.</p>
              <div className="field"><span id="madeup">A made-up person</span><div className="chips" role="group" aria-labelledby="madeup">{MADE_UP.map((m, i) => <button key={m.number} type="button" aria-pressed={who === i} disabled={tx.busy} onClick={() => setWho(i)}>{m.name}</button>)}</div></div>
              <Kv rows={[["Birthday", day(Date.parse(`${made.born}T12:00:00Z`) / 1000)], ["Country", countryName(made.country)], ["Paper number", made.number], ["Worked out for you", "Over 18, yes or no. It never shows the birthday"]]} />
              <button type="button" className="btn full" {...press(!!address && !!p.checker && tokens.length === 5 && !tx.busy, put)}><Icon name="Seal" />{tx.busy ? "Working…" : "Seal them and ask for a check"}</button>
              <p className="note">Two confirmations: one puts them in, one lets the checker look for a day.</p>
            </>
          ) : (
            <>
              <p>{state === "waiting" ? "The checker gets to look once. You’ll see when they did." : state === "looked" ? `They looked ${soon(mine!.file.lookedAt)}. If it’s a yes, you’ll see it here. If not, empty your drawers and start again.` : state === "checked" ? `Good until ${day(mine!.until)}. Bulan knows “yes” and this date, and nothing else.` : "Ask again whenever you need it."}</p>
              <Kv rows={DRAWERS.map((d, i) => { const v = seen[mine!.values[i]]; return [d.label, v === undefined ? <Bar key={d.id} w={110} label="Sealed" /> : <Mine key={d.id}>{said(d.id, v as bigint | boolean, countryName)}</Mine>]; })} />
              <div className="btns">
                {mine!.values.some((h) => h !== zeroHash && seen[h] === undefined) && <button type="button" className="btn line" disabled={zama.busy || !zama.ready} onClick={open}><Icon name="Eye" />{zama.busy ? "Opening…" : "Open my drawers"}</button>}
                {state === "waiting" && p.checker && <><button type="button" className="btn line" disabled={tx.busy} onClick={() => void run([show()], "Show them to the checker", "They can look for one more day.")}>Let them look again</button><button type="button" className="btn line" disabled={tx.busy} onClick={() => void stop()}>Stop them</button></>}
                <button type="button" className="btn line" disabled={tx.busy} onClick={() => void empty()}>Empty my drawers</button>
              </div>
              {zama.error && <Msg kind="err">{zama.error}</Msg>}
            </>
          )}
          <TxNote state={tx.state} />
        </section>
        <section className="panel gap s">
          <h2>One drawer for each answer</h2>
          <ol className="does">
            <li><b>You keep your papers</b><p>They’re sealed on your own device. We have no key, and there’s no copy with us.</p></li>
            <li><b>A licensed checker looks once</b><p>They answer yes or no. Bulan learns that, and an end date.</p></li>
            <li><b>An auditor asks for one drawer</b><p>“Over 18” doesn’t show your birthday. You press Share or No on the <Link href="/app/access">Access page</Link>, and it closes by itself.</p></li>
            <li><b>If something goes wrong at a fund</b><p>Its own auditor asks the people involved. Whoever says nothing can’t put new money in, and can always take theirs out.</p></li>
          </ol>
          <Msg icon={<Icon name="Info" />}>With real money, the papers would stay on your device and go to the licensed checker directly. Which country’s rules apply is for our lawyers, so that part isn’t open yet.</Msg>
        </section>
      </div>
      {p.isChecker && !p.asking.length && <CheckerDesk p={p} />}
    </div>
  );
}

/** Only for a wallet that may check papers: who asked, one look each, and a yes or a no. */
function CheckerDesk({ p }: { p: Papers }) {
  return (
    <section className="panel gap s">
      <h2>People who ask you to check them</h2>
      {!p.asking.length && <p>Nobody right now.</p>}
      {p.asking.map((x) => <OneToCheck key={x.who} x={x} p={p} />)}
      <p className="note">You can look once. Write nothing down that you don’t have to keep by law.</p>
    </section>
  );
}
function OneToCheck({ x, p }: { x: Someone; p: Papers }) {
  const tx = useTx(), zama = useZama(p.drawers[0]?.token), seen = useOpened(), now = useNow(), state = paperState(x.file, x.until, now), book = { address: p.at!, abi: papersAbi } as const, open = x.values.every((h) => seen[h] !== undefined);
  const run = async (label: string, note: string, functionName: string, args: readonly unknown[], title: string, done: string) => { const ok = await tx.runAll([{ label, note, call: { ...book, functionName, args } as unknown as Call }], { title, done }); await p.refetch(); return ok; };
  const look = async () => {
    // The person sees that somebody looked, and when. It's noted first, once.
    if (!x.file.lookedAt && !(await run("Note that you’re looking", "They can see that you looked, and when. Then the drawers open here.", "look", [x.who], "Look at their papers", "Noted. The drawers are opening now."))) return;
    await zama.open(x.values.map((handle, i) => ({ handle, contract: p.drawers[i].token })), { from: x.who });
  };
  return (
    <section className="batch" aria-label={`Papers of ${shortAddr(x.who)}`}>
      <div className="batchhead"><b>{shortAddr(x.who)}</b><span>{NOW[state]}{state === "checked" ? ` until ${day(x.until)}` : ""}</span></div>
      {open && <Kv rows={DRAWERS.map((d, i) => [d.label, said(d.id, seen[x.values[i]] as bigint | boolean, countryName)])} />}
      <div className="btns">
        {(state === "waiting" || (state === "looked" && !open)) && <button type="button" className="btn sm" disabled={tx.busy || zama.busy} onClick={() => void look()}><Icon name="Eye" />{zama.busy ? "Opening…" : "Look at the papers"}</button>}
        {state === "looked" && open && <button type="button" className="btn sm" disabled={tx.busy} onClick={() => void run("Mark them as checked", "The chain gets a date, and nothing from their papers.", "confirm", [x.who, sealOf(x.values), Math.floor(Date.now() / 1000) + CHECK_FOR], "Mark them as checked", "Checked, for one year.")}><Icon name="Seal" />They’re fine</button>}
        {(state === "looked" || state === "checked") && <button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void run("Turn them down", "They can put new papers in and ask again.", "turnDown", [x.who], "Turn their papers down", "You said no.")}>No</button>}
      </div>
      {zama.error && <Msg kind="warn">{zama.error}</Msg>}
      <TxNote state={tx.state} />
    </section>
  );
}
