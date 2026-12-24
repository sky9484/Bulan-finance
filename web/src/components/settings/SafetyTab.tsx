"use client";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { SHORT } from "@/lib/brand";
import { say } from "@/lib/flow";
import { lockNow } from "@/lib/lock";
import { askSignIn } from "@/lib/look";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { cleanWord, HOLDS, LOCKS, movedToday, PER_DAY, PER_MOVE, STRONG } from "@/lib/safety";
import { openSecurity } from "@/lib/securityStore";
import { useWallet } from "@/lib/useWallet";
import { useMounted } from "@/lib/useMounted";
import { usePermissions } from "@/lib/usePermissions";
import { askWeaker, useRules } from "@/lib/useRules";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { MoonFill } from "../MoonFill";
import { Choice, Row, Switch } from "../ui";
import { AddressBook } from "./AddressBook";
import { Permissions } from "./Permissions";

const money = (n: number) => (n ? `$${n.toLocaleString("en-US")}` : "No limit"), pick = <T extends readonly number[]>(list: T, name: (n: number) => string) => list.map((n) => [String(n), name(n)] as const);

export function SafetyTab() {
  const p = usePrefs(), { address } = useAccount(), [rules, change] = useRules(), mounted = useMounted(), { inside, name } = useWallet(), perms = usePermissions();
  const [word, setWord] = useState(rules.word), [today, setToday] = useState(0);
  useEffect(() => { setWord(rules.word); }, [rules.word]);
  useEffect(() => { if (address) setToday(movedToday(address)); }, [address, rules]);
  const list: [string, boolean][] = [["Check before you sign", p.review], ["A safety word", !!rules.word], ["A limit for one move", rules.perMove > 0], ["A limit for one day", rules.perDay > 0], ["New addresses wait", rules.hold > 0], ["Only saved addresses", rules.onlyBook], ["Locks by itself", rules.lock > 0], ["No permission left over", !!address && perms.data?.length === 0]];
  const on = mounted ? list.filter(([, x]) => x).length : 0, strong = p.review && rules.onlyBook && rules.perMove > 0 && rules.perMove <= STRONG.perMove && rules.perDay > 0 && rules.perDay <= STRONG.perDay && rules.hold >= STRONG.hold && rules.lock > 0 && rules.lock <= STRONG.lock;
  const review = async (x: boolean) => { if (x || !address || (await askWeaker(["Stop showing me each step before I sign."]))) setPrefs({ review: x }); };
  const all = async () => { setPrefs({ review: true }); if (await change({ perMove: rules.perMove && Math.min(rules.perMove, STRONG.perMove) || STRONG.perMove, perDay: rules.perDay && Math.min(rules.perDay, STRONG.perDay) || STRONG.perDay, onlyBook: true, hold: Math.max(rules.hold, STRONG.hold), lock: rules.lock && Math.min(rules.lock, STRONG.lock) || STRONG.lock })) say("Strong safety is on"); };
  const saveWord = async () => { const w = cleanWord(word).trim(); if (w === rules.word) return; if (await change({ word: w })) say(w ? "Your word shows in every window you sign" : "Your safety word is off"); else setWord(rules.word); };
  return (
    <div className="gap">
      <section className="panel safehead" data-guide="safety">
        <MoonFill done={on} of={list.length} size={104} label={`${on} of ${list.length} protections are on`} />
        <div className="gap s">
          <div><h2>{on} of {list.length} protections on</h2><p>Turning one on works at once. Turning one off needs a yes from your wallet.</p></div>
          <ul className="safelist">{list.map(([name, x]) => <li key={name} data-on={(mounted && x) || undefined}><Icon name={mounted && x ? "Seal" : "Empty"} />{name}<span className="sr">{mounted && x ? ", on" : ", off"}</span></li>)}</ul>
        </div>
        <div className="safebtns">
          <button type="button" className="btn" disabled={mounted && strong} onClick={() => (address ? void all() : askSignIn())}><Icon name="Shield" />{mounted && strong ? "Strong safety is on" : "Turn on strong safety"}</button>
          <button type="button" className="btn line" onClick={() => (address ? lockNow(address) : askSignIn())}><Icon name="Lock" />Lock it now</button>
          <button type="button" className="btn line" onClick={openSecurity}>How we protect you</button>
        </div>
      </section>
      <div className="g2 even">
        <section className="panel">
          <div className="sethead"><Iso name="access" size={48} /><h2>Every time you sign</h2></div>
          <Switch title="Check before you sign" text={inside ? "Each step in plain words first. Then your wallet asks again." : `Each step in plain words first. Then ${name} asks again.`} on={p.review} set={(x) => void review(x)} />
          <Row title="Your safety word" text={`It shows in every window ${SHORT} asks you to sign in. A copy of this site can’t know it.`}>
            <form className="wordform" onSubmit={(e) => { e.preventDefault(); void saveWord(); }}><div className="inp t"><input aria-label="Your safety word" autoComplete="off" placeholder="Something only you would pick" value={word} onChange={(e) => setWord(cleanWord(e.target.value))} /></div><button type="submit" className="btn line sm" disabled={cleanWord(word).trim() === rules.word}>Save</button></form>
          </Row>
          <Row title="Swap price limit" text="If the price slips past this, the swap doesn’t happen."><Choice label="Swap price limit" value={String(p.slip)} onChange={(x) => setPrefs({ slip: Number(x) })} options={[["50", "0.5%"], ["100", "1%"], ["300", "3%"]] as const} /></Row>
        </section>
        <section className="panel">
          <div className="sethead"><Iso name="vault" size={48} /><h2>Limits</h2></div>
          <Row title="One move" text="Past this, your wallet has to say yes a second time."><Choice label="Limit for one move" value={String(rules.perMove)} onChange={(x) => void change({ perMove: Number(x) })} options={pick(PER_MOVE, money)} /></Row>
          <Row title="One day" text={rules.perDay ? `About $${Math.round(today).toLocaleString("en-US")} in the last 24 hours, on this device.` : "Counts everything that leaves your wallet in 24 hours."}><Choice label="Limit for one day" value={String(rules.perDay)} onChange={(x) => void change({ perDay: Number(x) })} options={pick(PER_DAY, money)} /></Row>
          <Row title={`Lock ${SHORT} when I’m away`} text={rules.lock ? "Your wallet opens it again." : "It covers everything until your wallet says yes."}><Choice label="Lock after" value={String(rules.lock)} onChange={(x) => void change({ lock: Number(x) })} options={pick(LOCKS, (n) => (n ? `${n} min` : "Never"))} /></Row>
        </section>
      </div>
      <div className="g2 even">
        <section className="panel">
          <div className="sethead"><Iso name="certificate" size={48} /><h2>Who you send to</h2></div>
          <Switch title="Only send to addresses I saved" text="Anything else is stopped before it reaches your wallet." on={rules.onlyBook} set={(x) => void change({ onlyBook: x })} />
          <Row title="New addresses wait" text="Time to notice if someone else added one."><Choice label="Wait before sending to a new address" value={String(rules.hold)} onChange={(x) => void change({ hold: Number(x) })} options={pick(HOLDS, (n) => (n ? `${n} hours` : "No wait"))} /></Row>
          <div className="setrow"><div><b>Your address book</b><p>Names instead of 42 characters. We also catch look-alikes of these.</p></div><AddressBook /></div>
        </section>
        <section className="panel gap s">
          <div className="sethead"><Iso name="tools" size={48} /><h2>Who may act for you</h2></div>
          {mounted && address ? <Permissions /> : <p>Sign in to see what may still take coins from your wallet.</p>}
          <div className="msg"><Icon name="Warning" /><div>These rules stop {SHORT} from asking. They can’t stop another website, so never sign something you didn’t start yourself.</div></div>
        </section>
      </div>
    </div>
  );
}
