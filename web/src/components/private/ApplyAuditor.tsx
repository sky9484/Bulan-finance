"use client";
import { useState } from "react";
import { useAccount } from "wagmi";
import { auditAbi, countryName, COUNTRIES, fromCode, goodLink } from "@/lib/audit";
import { shortAddr } from "@/lib/format";
import { askSignIn, usePress } from "@/lib/look";
import { useAudit } from "@/lib/useAudit";
import { useMounted } from "@/lib/useMounted";
import { type Call, useTx } from "@/lib/useTx";
import { Icon } from "../icons";
import { TxNote } from "../TxNote";
import { Kv, Msg } from "../ui";
import { Application, Licence } from "./AuditorList";

const day = (unix: number) => new Date(unix * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const ENDED = { open: "Waiting for a decision", accepted: "Accepted", "turned down": "Turned down", "taken back": "Taken back" } as const;

/** Becoming the official auditor for a country. It's the same form for a small firm and for the police, and nobody gets in another way. */
export function ApplyAuditor() {
  const { address } = useAccount(), a = useAudit(), mounted = useMounted(), tx = useTx(), press = usePress(), [country, setCountry] = useState("MY"), [name, setName] = useState(""), [licence, setLicence] = useState("");
  const mine = a.myApplication, open = mine?.stage === "open", good = name.trim().length > 1 && new TextEncoder().encode(name.trim()).length <= 64 && goodLink(licence), there = a.auditors.filter((x) => x.accepted && x.country === country);
  const apply = async () => {
    if (!good || !a.book) return;
    if (await tx.runAll([{ label: `Apply for ${countryName(country)}`, note: there.length ? "Their own auditor gets a note, and has some time to say something. Then we decide." : "We check your licence, and then we decide.", call: { address: a.book, abi: auditAbi, functionName: "applyFor", args: [fromCode(country), name.trim(), licence.trim()] } as unknown as Call }], { title: "Apply to be an auditor", done: "Sent. You’ll see the answer here." })) { setName(""); setLicence(""); }
    void a.refetch();
  };
  const back = async () => { await tx.runAll([{ label: "Take it back", note: "Nobody decides about it any more. You can apply again.", call: { address: a.book!, abi: auditAbi, functionName: "takeBack", args: [BigInt(mine!.id)] } as unknown as Call }], { title: "Take your application back", done: "Taken back." }); void a.refetch(); };
  return (
    <div className="gap">
      {a.toRemark.length > 0 && <section className="panel gap s"><h2>Somebody applies for {countryName(a.country!)}</h2><p>You’re the official auditor there, so you hear it first.</p>{a.toRemark.map((x) => <Application key={x.id} x={x} a={a} />)}</section>}
      <div className="g2">
        <section className="panel gap s" data-form data-guide="audit-apply">
          <h2>Become the auditor for a country</h2>
          {!a.book ? <p>This opens once our team publishes the auditors’ book. It’s built and tested.</p>
            : a.isAuditor ? <Msg kind="ok" icon={<Icon name="Seal" />}>You’re the official auditor for {countryName(a.country!)}.</Msg>
            : open ? <><p>Your application is in. {a.inCountry(mine.country) ? "The auditor who’s there now has been told." : "Nobody audits there yet."}</p><Kv rows={[["Name", mine.name], ["Country", countryName(mine.country)], ["Licence", <Licence key="l" link={mine.licence} />], ["Decided from", mine.decideFrom * 1000 > Date.now() ? new Date(mine.decideFrom * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Now"]]} /><button type="button" className="btn line" disabled={tx.busy} onClick={() => void back()}>Take it back</button></>
            : <>
              {mine && <Msg kind={mine.stage === "turned down" ? "warn" : ""}>Your last application: {ENDED[mine.stage].toLowerCase()}, {day(mine.at)}.</Msg>}
              <div className="field"><label htmlFor="ap-where">Country</label><div className="inp t"><select id="ap-where" value={country} onChange={(e) => { setCountry(e.target.value); tx.reset(); }}>{mounted && COUNTRIES().map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></div><p className="note">{there.length ? `${countryName(country)} already has ${there.length === 1 ? there[0].name : `${there.length} auditors`}. They’re told before we decide.` : `${mounted ? countryName(country) : "It"} has no auditor yet.`}</p></div>
              <div className="field"><label htmlFor="ap-name">Public name of the firm or office</label><div className="inp t"><input id="ap-name" autoComplete="off" maxLength={60} value={name} onChange={(e) => { setName(e.target.value); tx.reset(); }} /></div></div>
              <div className="field"><label htmlFor="ap-lic">Where we can check your licence</label><div className="inp t"><input id="ap-lic" autoComplete="off" inputMode="url" maxLength={160} placeholder="https://" value={licence} onChange={(e) => { setLicence(e.target.value); tx.reset(); }} aria-describedby="ap-lic-hint" /></div><p className="note" id="ap-lic-hint">A page on your regulator’s own site. Everyone can see it.</p></div>
              {address ? <button type="button" className="btn full" {...press(good && !tx.busy, apply)}><Icon name="Key" />Apply</button> : <button type="button" className="btn full" onClick={askSignIn}><Icon name="Wallet" />Sign in to apply</button>}
            </>}
          <TxNote state={tx.state} />
        </section>
        <section className="panel gap s">
          <h2>The same way in for everyone</h2>
          <ol className="does">
            <li><b>You apply for one country</b><p>With your public name and a link to your licence.</p></li>
            <li><b>Their own auditor hears it first</b><p>If there is one. They get a week to say something, and ten minutes on testnet.</p></li>
            <li><b>We check, and decide</b><p>A police force or a regulator follows the same steps. There’s no other door, and we can’t open one.</p></li>
            <li><b>Then you may ask, and only ask</b><p>People still decide themselves what they share, and it ends by itself.</p></li>
          </ol>
          <h3>Official auditors</h3>
          {a.auditors.some((x) => x.accepted) ? a.auditors.filter((x) => x.accepted).map((x) => <div className="waiting" key={x.who}><div><b>{mounted ? countryName(x.country) : x.country}</b><p className="note">{x.name}, {shortAddr(x.who)}{x.licence && <>, <Licence link={x.licence} /></>}</p></div><span className="note">Since {day(x.since)}</span></div>) : <p>Nobody yet.</p>}
        </section>
      </div>
    </div>
  );
}
