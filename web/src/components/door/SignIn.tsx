"use client";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useConnect } from "wagmi";
import { DOOR_OPEN } from "@/lib/door";
import { getKeys, INAPP, openDoor } from "@/lib/inapp";
import { useDoor } from "@/lib/useDoor";
import { Icon } from "../icons";
import { Msg, Tag } from "../ui";
import { keepPlace } from "./back";

const Google = () => (
  <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
const WAIT = 30;
const why = (e: unknown, plain: string) => {
  const code = String((e as { privyErrorCode?: string })?.privyErrorCode ?? "");
  return /too_many|rate/.test(code) ? "Too many tries. Wait a few minutes, then try again." : /invalid_data/.test(code) ? "That doesn’t look like an email we can use." : plain;
};

/** Google or email. Either one makes a wallet for you inside Bulan, or opens the one you already have. */
export function SignIn({ onDone, onCode }: { onDone: () => void; onCode: (on: boolean) => void }) {
  const { connectors, connectAsync } = useConnect(), door = useDoor();
  const [step, setStep] = useState<"start" | "code" | "making">("start"), [busy, setBusy] = useState<"" | "google" | "email" | "code">("");
  const [email, setEmail] = useState(""), [code, setCode] = useState(""), [error, setError] = useState(""), [left, setLeft] = useState(0);
  const digits = useRef<HTMLInputElement>(null);
  // Load it while they read, so the first press is quick.
  useEffect(() => { if (DOOR_OPEN) openDoor(); }, []);
  useEffect(() => { onCode(step !== "start"); if (step === "code") digits.current?.focus(); }, [step, onCode]);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);

  const google = async () => {
    setBusy("google"); setError("");
    keepPlace();
    try { await (await getKeys()).google(); } catch (e) { setBusy(""); setError(why(e, "Google sign-in didn’t open. Try again, or use your email.")); }
  };
  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const to = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) return setError("Type your full email address.");
    setBusy("email"); setError("");
    try { await (await getKeys()).sendCode(to); setCode(""); setStep("code"); setLeft(WAIT); } catch (x) { setError(why(x, "We couldn’t send the code. Try again in a moment.")); }
    setBusy("");
  };
  const enter = async (value: string) => {
    setBusy("code"); setError("");
    try { await (await getKeys()).enterCode(value); } catch (x) { setBusy(""); setCode(""); digits.current?.focus(); return setError(why(x, "That code didn’t work. Check it, or send a new one.")); }
    setBusy(""); setStep("making");
    try { await connectAsync({ connector: connectors.find((c) => c.id === INAPP)! }); onDone(); } catch (x) { setStep("start"); setError((x as Error).message.split("\n")[0]); }
  };

  if (step === "making") return <Msg icon={<Icon name="Wallet" />}>You’re in. Opening your wallet…</Msg>;
  if (step === "code") return (
    <form className="gap s" onSubmit={(e) => { e.preventDefault(); if (code.length === 6) void enter(code); }}>
      <p>We sent six digits to <b>{email.trim()}</b>.</p>
      <div className="field">
        <label htmlFor="w-code">Your code</label>
        <div className="inp digits"><input ref={digits} id="w-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="••••••" value={code} disabled={busy === "code"} onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(v); if (v.length === 6) void enter(v); }} /></div>
      </div>
      {error && <Msg kind="err">{error}</Msg>}
      <button type="submit" className="btn full" disabled={code.length !== 6 || busy !== ""}>{busy === "code" ? "Checking…" : "Sign in"}</button>
      <div className="twobtn">
        <button type="button" className="btn line" disabled={busy !== ""} onClick={() => { setStep("start"); setError(""); }}>Change email</button>
        <button type="button" className="btn line" disabled={busy !== "" || left > 0} onClick={() => void send()}>{left > 0 ? `New code in ${left}s` : "Send a new code"}</button>
      </div>
    </form>
  );
  return (
    <div className="gap s">
      {!DOOR_OPEN && <p className="soon"><Tag kind="next">Coming soon</Tag>For now, use MetaMask below.</p>}
      <button type="button" className="btn line full brandbtn" disabled={!DOOR_OPEN || busy !== ""} onClick={() => void google()}><Google />{busy === "google" ? "Opening Google…" : "Continue with Google"}</button>
      <form className="field" onSubmit={(e) => void send(e)} noValidate>
        <label htmlFor="w-email">Or use your email</label>
        <div className="inp mail"><input id="w-email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} disabled={!DOOR_OPEN || busy !== ""} onChange={(e) => setEmail(e.target.value)} /></div>
        <button type="submit" className="btn full" disabled={!DOOR_OPEN || busy !== "" || !email.trim()}>{busy === "email" ? "Sending your code…" : "Send me a code"}</button>
      </form>
      {(error || door.error) && <Msg kind="err">{error || door.error}</Msg>}
      <p className="note">You get a wallet inside Bulan, with nothing to install. Privy, the wallet service, keeps your email and knows which wallet is yours.</p>
    </div>
  );
}
