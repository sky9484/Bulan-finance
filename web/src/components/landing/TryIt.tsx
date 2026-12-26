"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Art } from "@/lib/art";
import { explorer } from "@/lib/deployment";
import { shortAddr } from "@/lib/format";
import type { Rehearsal } from "@/lib/tryout";
import { Icon } from "../icons";
import { AmountField, Drawing, Msg } from "../ui";

/** Zama's kit and the chain tools are only fetched here, so no other page carries them. */
const load = () => import("@/lib/tryout");
type Slip = Awaited<ReturnType<Awaited<ReturnType<typeof load>>["sealHere"]>>;
type Step<T> = { is: "idle" } | { is: "busy" } | { is: "done"; got: T } | { is: "off"; why: string };
const IDLE = { is: "idle" } as const, BUSY = { is: "busy" } as const;
/** What one line of the first batch says: not asked yet, asking, opened, or refused. */
type Line = "sealed" | "asking" | "refused" | "silent" | bigint;

const TOTAL_TX = "0x0640a3da2d32a38d9cca93b943eeb69a882e90926188fbea7e4a805c2a4e05b8";
const usdt = (v: bigint) => `${(Number(v) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 6 })} USDT`;
const Tick = ({ children, no }: { children: ReactNode; no?: boolean }) => <li data-no={no || undefined}><Icon name={no ? "Lock" : "Seal"} /><span>{children}</span></li>;
const Card = ({ n, title, art, children, side }: { n: number; title: string; art: string; children: ReactNode; side: string }) => (
  <li className="slab trycard" data-side={side}><div className="tryhead"><Drawing svg={art} /><h2><i>{n}</i>{title}</h2></div>{children}</li>
);

/** Three steps with no wallet: seal an amount, run the order on the live contracts, and try to read other people's orders. */
export function TryIt() {
  const [text, setText] = useState("250");
  const [one, setOne] = useState<Step<{ slip: Slip; amount: bigint }>>(IDLE), [two, setTwo] = useState<Step<Rehearsal>>(IDLE);
  const [lines, setLines] = useState<Line[]>(["sealed", "sealed", "sealed", "sealed", "sealed"]);
  // The tools load while the visitor reads, so the first press has less to wait for.
  useEffect(() => { const t = setTimeout(() => void load().then((x) => x.warm()).catch(() => {}), 900); return () => clearTimeout(t); }, []);

  const edit = (v: string) => { setText(v); setOne(IDLE); setTwo(IDLE); };
  const seal = async () => {
    const t = await load(), amount = t.amountOf(text);
    if (amount === null) return setOne({ is: "off", why: "Type an amount from 1 to 10,000 USDT." });
    setOne(BUSY); setTwo(IDLE);
    try { setOne({ is: "done", got: { slip: await t.sealHere(amount), amount } }); } catch (e) { setOne({ is: "off", why: t.plain(e) }); }
  };
  const send = async () => {
    if (one.is !== "done") return;
    const t = await load();
    setTwo(BUSY);
    try { setTwo({ is: "done", got: await t.rehearse(one.got.slip) }); } catch (e) { setTwo({ is: "off", why: t.plain(e) }); }
  };
  const ask = async () => {
    const t = await load(), all = [...t.BATCH_ONE.orders, t.BATCH_ONE.total];
    setLines(all.map(() => "asking"));
    await Promise.all(all.map(async (x, i) => {
      const said: Line = await t.askZama(x.handle).then((v) => v ?? "refused", () => "silent" as const);
      setLines((now) => now.map((l, j) => (j === i ? said : l)));
    }));
  };
  const asking = lines.includes("asking"), asked = !asking && lines[4] !== "sealed", r = two.is === "done" ? two.got : null;

  return (
    <ol className="trygrid">
      <Card n={1} title="Seal an amount" art={Art.step.seal()} side="you">
        <AmountField id="try-amount" label="Your order" unit="USDT" value={text} onChange={edit} disabled={one.is === "busy"} />
        <button type="button" className="btn" onClick={seal} disabled={one.is === "busy"}><Icon name="Lock" />{one.is === "busy" ? "Sealing" : one.is === "done" ? "Seal it again" : "Seal it"}</button>
        <div className="tryout" role="status">
          {one.is === "idle" && <p className="note">Your browser encrypts it with Zama’s key. The number never leaves this page.</p>}
          {one.is === "busy" && <p className="note working">Encrypting. The first time takes about 15 seconds.</p>}
          {one.is === "off" && <Msg kind="err">{one.why}</Msg>}
          {one.is === "done" && <dl className="twoviews"><div><dt><Icon name="Eye" />You see</dt><dd>{usdt(one.got.amount)}</dd></div><div><dt><Icon name="Lock" />Everyone else sees</dt><dd className="cipher">{one.got.slip.handle}</dd></div></dl>}
        </div>
      </Card>

      <Card n={2} title="Send the order" art={Art.step.batch()} side="sealed">
        <p>Our live contracts run it on BNB testnet’s newest block. It’s a rehearsal, so nothing is saved.</p>
        <button type="button" className="btn" onClick={send} disabled={one.is !== "done" || two.is === "busy"}><Icon name="Send" />{two.is === "busy" ? "Sending" : two.is === "done" ? "Send it again" : "Send it"}</button>
        <div className="tryout" role="status">
          {one.is !== "done" && <p className="note">Seal an amount first.</p>}
          {two.is === "busy" && <p className="note working">Asking the contracts.</p>}
          {two.is === "off" && <Msg kind="err">{two.why}</Msg>}
          {r && <><ul className="tryticks">
            <Tick>You got 10,000 free test USDT and sealed it.</Tick>
            <Tick>The Money Market Fund’s desk took your order without seeing the amount.</Tick>
            <Tick>Batch {String(r.batch)} went from {r.before} to {r.after} {r.after === 1 ? "wallet" : "wallets"}.</Tick>
            {r.early.shut ? <Tick>You’re wallet number {r.after}, so the batch can close now.</Tick>
              : <Tick no>{r.early.why === "few" ? <>You tried to close it early. The desk said no: it needs {r.needed} wallets.</> : r.early.why === "time" ? "You tried to close it early. The desk said no: five minutes aren’t over." : "You tried to close it early, and the desk said no."}</Tick>}
          </ul><p className="note">On block {r.block.toLocaleString("en-US")}, the desk kept only <span className="cipher">{shortAddr(r.kept)}</span></p></>}
        </div>
      </Card>

      <Card n={3} title="Try to read them" art={Art.step.total("1,620")} side="public">
        <p>Batch 1 closed on 25 December 2026, with three wallets. All three were ours.</p>
        <button type="button" className="btn" onClick={ask} disabled={asking}><Icon name="Eye" />{asking ? "Asking Zama" : asked ? "Ask again" : "Ask Zama to open them"}</button>
        <div className="tryout" role="status">
          <ul className="trylines">{lines.map((l, i) => <li key={i} data-is={typeof l === "bigint" ? "open" : l}>
            <span>{i < 4 ? `Order ${i + 1}` : "The total"}</span>
            <b>{typeof l === "bigint" ? usdt(l) : <><Icon name="Lock" />{l === "refused" ? "Refused" : l === "asking" ? "Asking" : l === "silent" ? "No answer" : "Sealed"}</>}</b>
          </li>)}</ul>
          {asked && lines[4] !== "silent" && <p className="note">Zama’s access list opens only the total. <a href={`${explorer}/tx/${TOTAL_TX}`} target="_blank" rel="noreferrer">See it on BscScan</a></p>}
          {asked && lines.includes("silent") && <p className="note">Zama’s test service didn’t answer every time. Ask again in a minute.</p>}
        </div>
      </Card>
    </ol>
  );
}

/** After the three steps: what was real, and where to go next. */
export const TryNext = () => (
  <div className="trynext">
    <p><b>Steps 1 and 3 are the real thing.</b> Step 2 runs the real contracts too, but nothing is saved, because you have no wallet here.</p>
    <div className="btns"><Link className="btn" href="/app/funds/money-market?private">Do it for real</Link><Link className="btn line" href="/questions#who">Who can read what</Link></div>
  </div>
);
