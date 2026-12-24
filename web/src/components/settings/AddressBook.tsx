"use client";
import { useState } from "react";
import { useAccount } from "wagmi";
import { cleanName, dropFriend, saveFriend, useBook } from "@/lib/book";
import { say } from "@/lib/flow";
import { shortAddr } from "@/lib/format";
import { askSignIn } from "@/lib/look";
import { useSafety } from "@/lib/safety";
import { checkTo } from "@/lib/sendOut";
import { askTwice } from "@/lib/twice";
import type { Address } from "viem";
import { CopyButton } from "../CopyButton";
import { FullAddr } from "../FullAddr";
import { Icon } from "../icons";

const HOUR = 3600_000;
/** The name and the whole address go into the message the wallet shows, so a swapped address can be seen in two places. */
export function useSaveFriend() {
  const { address } = useAccount(), { hold } = useSafety();
  return async (to: Address, name: string): Promise<boolean> => {
    if (!address) { askSignIn(); return false; }
    const yes = await askTwice({ title: `Save ${name}?`, text: `Check the whole address here and in your wallet: ${to}`, yes: "Save it", no: "Cancel", kind: "safety", lines: [`Save ${name} in my address book:`, to] });
    if (yes) { saveFriend(address, to, name); say(hold ? `Saved. You can send there in ${hold} hours` : `Saved ${name}`); }
    return yes;
  };
}
export function AddressBook() {
  const { address } = useAccount(), book = useBook().filter((f) => f.name), { hold } = useSafety(), save = useSaveFriend();
  const [name, setName] = useState(""), [who, setWho] = useState(""), [drop, setDrop] = useState<string | null>(null), to = checkTo(who, address), ok = to && "to" in to ? to.to : null, bad = to && "problem" in to ? to.problem : null;
  const left = (at: number) => { const ms = at + hold * HOUR - Date.now(); return ms <= 0 ? "You can send now" : ms > HOUR ? `Opens in ${Math.ceil(ms / HOUR)} hours` : `Opens in ${Math.max(1, Math.ceil(ms / 60_000))} minutes`; };
  return (
    <div className="book">
      {book.length > 0 && (
        <ul className="friends">
          {book.map((f) => (
            <li key={f.address}>
              <div><b>{f.name}</b><small className="num">{shortAddr(f.address)}</small></div><small>{left(f.at)}</small><CopyButton text={f.address} label={`Copy ${f.name}’s address`} said="Address copied" bare />
              {drop === f.address ? <button type="button" className="btn line sm" onClick={() => { dropFriend(address!, f.address); setDrop(null); say(`${f.name} is out of your address book`); }}>Yes, remove</button> : <button type="button" className="iconbtn mini" aria-label={`Remove ${f.name}`} title={`Remove ${f.name}`} onClick={() => setDrop(f.address)}><Icon name="Trash" /></button>}
            </li>
          ))}
        </ul>
      )}
      <form className="addfriend" onSubmit={(e) => { e.preventDefault(); const n = cleanName(name).trim(); if (ok && n) void save(ok, n).then((yes) => { if (yes) { setName(""); setWho(""); } }); }}>
        <div className="field"><label htmlFor="bk-name">Name</label><div className="inp t"><input id="bk-name" autoComplete="off" placeholder="My exchange" value={name} onChange={(e) => setName(cleanName(e.target.value))} /></div></div>
        <div className="field"><label htmlFor="bk-to">Address</label><div className="inp t"><input id="bk-to" autoComplete="off" spellCheck={false} placeholder="0x…" value={who} onChange={(e) => setWho(e.target.value)} aria-invalid={!!bad} aria-describedby={bad ? "bk-bad" : undefined} /></div></div>
        <button type="submit" className="btn line" disabled={!ok || !name.trim()}><Icon name="Seal" />Save</button>
      </form>
      {bad && <p className="note bad" id="bk-bad">{bad}</p>}
      {ok && <FullAddr a={ok} />}
    </div>
  );
}
