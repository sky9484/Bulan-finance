"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { parseEventLogs, zeroAddress, type Hex } from "viem";
import { useAccount, usePublicClient } from "wagmi";
import { erc20Abi } from "@/lib/abi";
import { SHORT } from "@/lib/brand";
import { useFill } from "@/lib/fill";
import { fmtAmount, parseAmount, shortAddr } from "@/lib/format";
import { usePress } from "@/lib/look";
import { privateLink, privateVaults, sealedAbi, SEALED_DECIMALS, toPlain, toSealed } from "@/lib/sealed";
import { useSealed, type Held } from "@/lib/useSealed";
import { useTx, type Step } from "@/lib/useTx";
import { CHAIN } from "@/lib/wagmi";
import { isUnits, readers } from "@/lib/products";
import { vaultBy } from "@/lib/vaults";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { TxNote } from "../TxNote";
import { AmountField, Cert, Choice, Kv, Mine, Msg, StatusTag } from "../ui";
import { FreeCoins } from "../vaults/parts";
import { Cipher, Figure, isPerson, money, OpenBar, PersonField, plainMoney } from "./parts";

const ACTS = [["seal", "Seal"], ["send", "Send"], ["unseal", "Unseal"]] as const;
type Act = (typeof ACTS)[number][0];

/** Unsealing takes two steps. If the second one is missed, the money waits in the contract, so we remember it here. */
type Waiting = { id: Hex; token: Hex };
const slot = (me: string) => `bulan.unseal.${me}`.toLowerCase();
const readWaiting = (me: string): Waiting[] => { try { const v = JSON.parse(localStorage.getItem(slot(me)) ?? "[]"); return Array.isArray(v) ? v.filter((x) => /^0x[0-9a-f]{64}$/i.test(x?.id) && /^0x[0-9a-f]{40}$/i.test(x?.token)).slice(-20) : []; } catch { return []; } };
const writeWaiting = (me: string, v: Waiting[]) => { try { localStorage.setItem(slot(me), JSON.stringify(v)); } catch { /* no storage */ } };

export function SealedScreen() {
  const { address } = useAccount(), s = useSealed(), tx = useTx(), press = usePress(), reads = usePublicClient({ chainId: CHAIN.id });
  const [pick, setPick] = useState("usdt"), [act, setAct] = useState<Act>("seal"), [input, setInput] = useState(""), [to, setTo] = useState("");
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  useEffect(() => { if (address) setWaiting(readWaiting(address)); }, [address]);
  useFill("/app/sealed", (f) => { if (f.coin) setPick(f.coin); const a = ACTS.find(([x]) => x === f.act)?.[0]; if (a) setAct(a); setInput(f.amount ?? ""); setTo(f.who ?? ""); tx.reset(); });
  // The way on from here. Money Market first: it is the plainest fund we have.
  const funds = s.side?.funds ?? {}, first = "money-market" in funds ? "money-market" : Object.keys(funds)[0];
  const h: Held | undefined = s.held.find((x) => x.id === pick) ?? s.held[0];
  if (!h) return null;
  /** The vault this dollar can go into in private, or the vault these shares can come out of. */
  const into = privateVaults(s.side).find((v) => v.from === h.id), outOf = privateVaults(s.side).find((v) => v.to === h.id), units = isUnits(h.id), dollar = h.id === "usdt" ? "USDT" : h.id === "usdc" ? "USDC" : null;
  const plain = h.plainBalance === undefined ? undefined : toSealed(h.plainBalance, h.places);
  const have = act === "seal" ? plain : h.value, amount = parseAmount(input, SEALED_DECIMALS);
  const problem = !amount || have === undefined ? null : amount > have ? (act === "seal" ? `You have ${money(have)} ${h.unit} to seal.` : `You have ${money(have)} sealed.`) : null;
  const unit = h.unit, done = () => { setInput(""); void s.refetch(); };
  const keep = (next: Waiting[]) => { if (address) writeWaiting(address, next); setWaiting(next); };

  const finish = (id: Hex, token: Hex): Step => ({
    label: "Collect it", note: "The contract checks Zama’s proof, then pays your wallet.",
    wait: "Zama is opening the amount you asked for. This takes up to a minute.",
    call: async () => {
      const handle = await reads!.readContract({ address: token, abi: sealedAbi, functionName: "unwrapAmount", args: [id] });
      const { value, proof } = await s.zama.total(handle);
      return { address: token, abi: sealedAbi, functionName: "finalizeUnwrap", args: [id, value, proof] };
    },
  });
  const go = async () => {
    if (!amount || problem || !address) return;
    const say = `${money(amount)} ${unit}`;
    if (act === "seal") {
      const raw = toPlain(amount, h.places);
      const steps: Step[] = [
        ...((h.allowance ?? 0n) < raw ? [{ label: `Approve ${say}`, call: { address: h.plain, abi: erc20Abi, functionName: "approve", args: [h.token, raw] } } as Step] : []),
        { label: `Seal ${say}`, note: "This amount shows in public once, right now. After this it’s sealed.", call: { address: h.token, abi: sealedAbi, functionName: "wrap", args: [address, raw] } },
      ];
      if (await tx.runAll(steps, { title: `Seal ${say}`, done: "Sealed. Only you can read your balance now." })) done();
    } else if (act === "send") {
      if (!isPerson(to, address)) return;
      const person = to.trim() as Hex;
      if (await tx.runAll([{ label: `Send ${say}`, note: `To ${shortAddr(person)}. Nobody else sees how much.`, call: async () => ({ address: h.token, abi: sealedAbi, functionName: "confidentialTransfer", args: [person, ...(await s.zama.seal(h.token, amount))] }) }], { title: `Send ${say} in private`, done: "Sent. Only the two of you can read the amount." })) { setTo(""); done(); }
    } else {
      let id: Hex | undefined;
      const ok = await tx.runAll([
        { label: `Unseal ${say}`, note: "Takes it out of your sealed balance.", call: async () => ({ address: h.token, abi: sealedAbi, functionName: "unwrap", args: [address, address, ...(await s.zama.seal(h.token, amount))] }) },
        { ...finish("0x", h.token), call: async (last) => {
          id = parseEventLogs({ abi: sealedAbi, eventName: "UnwrapRequested", logs: last!.logs })[0].args.unwrapRequestId;
          keep([...waiting, { id, token: h.token }]);
          return (finish(id, h.token).call as (l: null) => Promise<never>)(null);
        } },
      ], { title: `Unseal ${say}`, done: `${say} is back in your wallet.` });
      if (ok && id) keep(readWaiting(address).filter((w) => w.id !== id));
      done();
    }
  };
  const collect = async (w: Waiting) => {
    if (!address) return;
    const who = await reads!.readContract({ address: w.token, abi: sealedAbi, functionName: "unwrapRequester", args: [w.id] }).catch(() => null);
    if (who === zeroAddress || await tx.runAll([finish(w.id, w.token)], { title: "Collect what you unsealed", done: "It’s back in your wallet." })) keep(readWaiting(address).filter((x) => x.id !== w.id));
    done();
  };

  return (
    <div className="gap">
      <div className="g2">
        <div className="gap">
          <Cert className="pcert">
            <Iso name="sealed" size={92} />
            <p>{readers(h.id)}</p>
            <p className="d h34"><Figure value={h.value} unit={h.unit} w={190} /></p>
            <p className="tags"><StatusTag s="Testnet" /></p>
            <Kv rows={[["What everyone else sees", <Cipher key="c" handle={h.handle} />], ["Plain, in your wallet", plain === undefined ? "—" : <Mine key="p">{fmtAmount(h.plainBalance, h.places)} {h.unit}</Mine>]]} />
            <OpenBar s={s} />
            {!!h.value && (dollar ? <>{into && <Link className="btn line full" href={privateLink(into.id)}>Put it in the vault in private</Link>}{first && dollar === "USDT" && <Link className="btn line full" href={`/app/funds/${first}?private`}>Buy a fund in private</Link>}</> : <Link className="btn line full" href={outOf ? privateLink(outOf.id, true) : `/app/funds/${h.id}?private&do=out`}>{outOf ? "Take it out in private" : "Withdraw in private"}</Link>)}
          </Cert>
          <Msg icon={<Icon name="Lock" />}>Zama encrypts the amounts. {!units ? `${SHORT} never sees them and can’t open them.` : "The fund’s manager can open them too, because a fund has to know who holds how much. On testnet that’s us."} These are test coins with no value.</Msg>
          {waiting.length > 0 && (
            <section className="panel gap s">
              <h2>Not collected yet</h2>
              <p>You unsealed this, but the last step didn’t finish. Your money is safe in the contract.</p>
              {waiting.map((w) => <div className="waiting" key={w.id}><b>{s.held.find((x) => x.token.toLowerCase() === w.token.toLowerCase())?.name ?? "Sealed money"}</b><button type="button" className="btn line sm" disabled={tx.busy} onClick={() => void collect(w)}>Collect it</button></div>)}
            </section>
          )}
        </div>
        <section className="panel gap s" data-form>
          {s.held.length > 1 && <div className="field"><span id="book">What</span><div className="chips" role="group" aria-labelledby="book">{s.held.map((x) => <button key={x.id} type="button" aria-pressed={x.id === h.id} onClick={() => { setPick(x.id); setInput(""); tx.reset(); }}>{x.name.replace("Sealed ", "")}</button>)}</div></div>}
          <Choice label="What to do" value={act} options={ACTS} onChange={(a) => { setAct(a); setInput(""); tx.reset(); }} />
          <AmountField id="seal-amt" label="Amount" unit={unit} value={input} onChange={(v) => { setInput(v); tx.reset(); }} onPart={have === undefined ? undefined : (p) => setInput(plainMoney((have * BigInt(p)) / 100n))} hint={have === undefined ? (act === "seal" ? "Reading your wallet…" : "Open your balance first, so we can check you have enough.") : <Mine>{act === "seal" ? `In your wallet: ${money(have)}` : `Sealed: ${money(have)}`} {unit}</Mine>} />
          {act === "send" && <PersonField id="seal-to" label="To" value={to} onChange={setTo} me={address} hint={!units ? "Any BNB Chain wallet." : "Only wallets the fund has approved can receive units."} />}
          <Kv rows={act === "seal"
            ? [["Shows in public", "This amount, once"], ["After that", "Your balance is sealed"]]
            : act === "send" ? [["Shows in public", "That you two traded"], ["Stays sealed", "How much"]]
            : [["Shows in public", "This amount, once"], ["Stays sealed", "What you have left"]]} />
          {problem && <Msg kind="err">{problem}</Msg>}
          <button type="button" className="btn full" {...press(!!amount && !problem && have !== undefined && !tx.busy && (act !== "send" || isPerson(to, address)), go)}>{ACTS.find(([a]) => a === act)![1]}</button>
          <TxNote state={tx.state} />
          {act === "seal" && dollar && plain === 0n && <FreeCoins v={vaultBy(dollar)!} onDone={() => void s.refetch()} />}
          <p className="note">Tip: seal more than you need, and do it early. An amount sealed a minute before an order is easy to guess.</p>
        </section>
      </div>
    </div>
  );
}
