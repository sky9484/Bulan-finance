"use client";
import { useState, type FormEvent } from "react";
import { parseEventLogs, type Address } from "viem";
import { useReadContract } from "wagmi";
import { readFact } from "@/lib/actions";
import { shortAddr } from "@/lib/format";
import { say } from "@/lib/flow";
import { changeMemory, dropSaved, EMPTY, MAX_FACTS, memoryNow, mergeMemory, newId, useMemory } from "@/lib/memory";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { fetchCopy, hexToId, KEEP_DAYS, labelFor, lock, newKey, store, unlock } from "@/lib/privatecopy";
import { usePrivate } from "@/lib/private";
import { memoryAbi, PLACE } from "@/lib/sealed";
import { useZama } from "@/lib/useSealed";
import { useTx } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";
import { zamaMessage } from "@/lib/zama";
import { CopyButton } from "./CopyButton";
import { Icon } from "./icons";
import { Kv, Msg } from "./ui";

const date = (sec: number) => new Date(sec * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** What the assistant remembers, where it is, and who can read it. Everything here can be deleted. */
export function AskMemory({ owner, address, ai, onBack }: { owner: string; address?: Address; /** The model's maker, or null while the AI is off. */ ai: string | null; onBack: () => void }) {
  const m = useMemory(owner), p = usePrefs(), [draft, setDraft] = useState(""), [bad, setBad] = useState(false), [sure, setSure] = useState(false);
  const addNote = (e: FormEvent) => {
    e.preventDefault();
    const text = readFact(draft);
    if (!text) return setBad(true);
    changeMemory(owner, (x) => ({ ...x, facts: [...x.facts, { id: newId(), at: Date.now(), text }] }));
    setDraft(""); setBad(false);
  };
  const wipe = () => {
    changeMemory(owner, (x) => ({ ...EMPTY, base: x.base, gone: [...x.gone, ...x.lines.map((l) => l.id), ...x.facts.map((f) => f.id)] }));
    setSure(false); say("Deleted from this device");
  };
  return (
    <div className="asklog asknotes">
      <button type="button" className="linkish" onClick={onBack}><Icon name="Back" />Back to the chat</button>
      <section>
        <h3>What I remember about you</h3>
        {m.facts.length ? <ul className="askfacts">{m.facts.map((f) => <li key={f.id}><span>{f.text}</span><button type="button" className="iconbtn" aria-label={`Delete “${f.text}”`} title="Delete" onClick={() => changeMemory(owner, (x) => ({ ...x, facts: x.facts.filter((y) => y.id !== f.id), gone: [...x.gone, f.id] }))}><Icon name="Trash" /></button></li>)}</ul> : <p>Nothing yet. Say “remember that…” in the chat, or write it here.</p>}
        {m.facts.length < MAX_FACTS && (
          <form className="askadd" onSubmit={addNote}>
            <label className="sr" htmlFor="ask-note">Something to remember</label>
            <input id="ask-note" maxLength={200} autoComplete="off" placeholder="I prefer low risk" value={draft} onChange={(e) => { setDraft(e.target.value); setBad(false); }} />
            <button className="btn sm" disabled={draft.trim().length < 3}>Add</button>
          </form>
        )}
        {bad && <p className="note bad">I can’t keep passwords, secret phrases, keys, or card and identity numbers.</p>}
      </section>
      <section>
        <h3>Where it’s kept</h3>
        <p>{p.keepChat ? `In this browser${address ? `, for ${shortAddr(address)} only` : ""}. We don’t keep a copy.` : "Nothing is saved. It all goes when you close this tab."}</p>
        <label className="sw"><span>Keep my chat on this device</span><input type="checkbox" role="switch" checked={p.keepChat} onChange={(e) => { setPrefs({ keepChat: e.target.checked }); if (e.target.checked) changeMemory(owner, (x) => x); else dropSaved(); }} /></label>
        {(m.lines.length > 0 || m.facts.length > 0) && (sure
          ? <div className="askyn"><button type="button" className="btn line" onClick={() => setSure(false)}>Keep it</button><button type="button" className="btn" onClick={wipe}>Yes, delete it</button></div>
          : <button type="button" className="btn line full" onClick={() => setSure(true)}><Icon name="Trash" />Delete my chat and notes</button>)}
      </section>
      <PrivateCopy owner={owner} address={address} />
      <section>
        <h3>What the AI sees</h3>
        <p>{ai ? `Your last few messages, the screen you’re on and your notes go to ${ai} to be answered. Wallet addresses are taken out first, and nothing you seal is ever sent.` : "Nothing yet. The AI isn’t switched on, so every answer is made on this device."}</p>
        <label className="sw"><span>Let it see my public balances</span><input type="checkbox" role="switch" checked={p.seeWallet} onChange={(e) => setPrefs({ seeWallet: e.target.checked })} /></label>
      </section>
    </div>
  );
}

/** An encrypted copy that only this wallet can open, so the same notes can follow it to another device. */
function PrivateCopy({ owner, address }: { owner: string; address?: Address }) {
  const book = usePrivate()?.memory, m = useMemory(owner), z = useZama(), tx = useTx();
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const at = { address: book, abi: memoryAbi } as const;
  const q = useReadContract({ ...at, functionName: "memoryOf", args: [address ?? "0x0000000000000000000000000000000000000000"], query: { enabled: !!book && !!address, refetchInterval: 20_000 } });
  const saved = q.data && !/^0x0+$/.test(q.data.file) ? q.data : null, ahead = !!q.data && q.data.version > m.base;
  if (!book || !address) return (
    <section>
      <h3>A copy for your other devices</h3>
      <p>{book ? "Connect your wallet to save an encrypted copy that only it can open." : "Next on testnet: an encrypted copy that only your wallet can open. The file sits on Walrus, and Zama seals its key."}</p>
    </section>
  );
  const label = labelFor(CHAIN.id, book, address);
  const save = async () => {
    setError(null);
    const done = await tx.runAll([{
      label: "Save the private copy", note: "Public: that you saved something, and when. Sealed: everything in it.",
      wait: "Encrypting your notes here, then storing the locked file. This takes about 15 seconds.",
      call: async () => {
        const key = newKey(), file = await store(await lock(memoryNow(owner), key, label));
        return { ...at, address: book, functionName: "save", args: [PLACE.walrus, file, ...(await z.sealKey(key)), memoryNow(owner).base] };
      },
    }], { title: "Save a private copy of my notes", done: "Saved. Only this wallet can open it." });
    if (done) { const version = saveVersion(done.logs); if (version) changeMemory(owner, (x) => ({ ...x, base: version })); }
    void q.refetch();
  };
  const open = async () => {
    if (!saved) return;
    setBusy(true); setError(null);
    try {
      const got = await unlock(await fetchCopy(saved.file), await z.openKey(saved.key), label);
      changeMemory(owner, (mine) => ({ ...mergeMemory(mine, got), base: saved.version }));
      say("Your notes are here");
    } catch (e) { setError(zamaMessage(e) ?? (e instanceof Error ? e.message.split("\n")[0] : "Couldn’t open it.")); }
    finally { setBusy(false); }
  };
  const forget = async () => {
    if (await tx.run({ ...at, address: book, functionName: "forget" }, "Delete the private copy", { done: "Deleted. The key is gone, so nobody can open the old file." })) { const now = await q.refetch(); if (now.data) changeMemory(owner, (x) => ({ ...x, base: now.data.version })); }
  };
  const id = saved && hexToId(saved.file);
  return (
    <section>
      <h3>A copy for your other devices</h3>
      <p>Encrypted here first. Walrus stores the locked file, and Zama seals its key so only your wallet can open it.</p>
      {saved && id && <Kv rows={[["Saved", date(saved.savedAt)], ["Kept until about", date(saved.savedAt + KEEP_DAYS * 86_400)], ["Memory ID", <span key="id" className="askid"><code>{id.slice(0, 6)}…{id.slice(-4)}</code><CopyButton text={id} said="Memory ID copied" quiet /></span>]]} />}
      {saved && ahead && <Msg icon={<Icon name="Info" />}>There’s a newer copy from another device. Open it first, and your notes are joined together.</Msg>}
      {error && <Msg kind="err">{error}</Msg>}
      <div className="askyn">
        {saved && <button type="button" className={`btn${ahead ? "" : " line"}`} disabled={busy || tx.busy || !z.ready} onClick={() => void open()}><Icon name="Eye" />{busy ? "Opening…" : "Open it here"}</button>}
        {!(saved && ahead) && <button type="button" className="btn" disabled={busy || tx.busy || !z.ready || (!m.lines.length && !m.facts.length)} onClick={() => void save()}><Icon name="Lock" />{saved ? "Save again" : "Save a copy"}</button>}
      </div>
      {saved && <button type="button" className="linkish" disabled={tx.busy} onClick={() => void forget()}>Delete the private copy</button>}
    </section>
  );
}
const saveVersion = (logs: Parameters<typeof parseEventLogs>[0]["logs"]) => { try { return parseEventLogs({ abi: memoryAbi, eventName: "MemorySaved", logs })[0]?.args.version ?? null; } catch { return null; } };
