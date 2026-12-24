"use client";
import { PrivyProvider, type PrivyClientConfig, useCreateWallet, useExportWallet, useLoginWithEmail, useLoginWithOAuth, usePrivy, useSignMessage, useSignTransaction, useSignTypedData, useWallets } from "@privy-io/react-auth";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Hex } from "viem";
import { PRIVY_APP } from "@/lib/door";
import { type Exact, type Keys, setDoor, type Signer } from "@/lib/inapp";
import type { Typed } from "@/lib/plainly";
import { useDark } from "@/lib/prefs";
import { useDoor } from "@/lib/useDoor";
import { CHAIN } from "@/lib/wagmi";
import { cameFromGoogle, GOOGLE_RETURN } from "./back";
import { BLOCKED, lockedWindow } from "./locked";

/**
 * Everything that touches the wallet service, in one file that loads only for people who use Google or email.
 * Privy's own windows are switched off, because ours comes first (lib/inapp.ts). The one it still opens is the backup window,
 * where the key is shown: that page is Privy's, so Bulan can't read it.
 */
const QUIET = { showWalletUIs: false } as const;

const whenOpen = lockedWindow();

function Bridge() {
  const { ready, authenticated, user, logout } = usePrivy(), { wallets } = useWallets(), { at } = useDoor();
  const { createWallet } = useCreateWallet(), { signTransaction } = useSignTransaction(), { signTypedData } = useSignTypedData(), { signMessage } = useSignMessage(), { exportWallet } = useExportWallet();
  const mail = useLoginWithEmail(), google = useLoginWithOAuth();
  const [returning, setReturning] = useState(cameFromGoogle), making = useRef(false);

  // The hooks change on every render, so the app gets one steady set of handles that always calls the latest.
  const now = useRef({ mail, google, logout, createWallet, signTransaction, signTypedData, signMessage, exportWallet });
  now.current = { mail, google, logout, createWallet, signTransaction, signTypedData, signMessage, exportWallet };
  const keys = useMemo<Keys>(() => ({
    google: () => now.current.google.initOAuth({ provider: "google" }),
    sendCode: (email) => now.current.mail.sendCode({ email }),
    enterCode: async (code) => { await now.current.mail.loginWithCode({ code }); setDoor({ at: "making", error: "" }); },
    leave: async () => { await now.current.logout(); setDoor({ at: "out", signer: null, error: "" }); },
  }), []);

  const step = google.state.status;
  useEffect(() => {
    if (!returning) return;
    const fail = () => { setReturning(false); setDoor({ error: "Google sign-in didn’t finish. Try again." }); };
    if (step === "done" || authenticated) setReturning(false); else if (step === "error") fail();
    const late = setTimeout(fail, 45_000);
    return () => clearTimeout(late);
  }, [returning, step, authenticated]);

  const address = wallets.find((w) => w.walletClientType === "privy")?.address as Hex | undefined, has = !!user?.linkedAccounts.some((a) => a.type === "wallet" && a.walletClientType === "privy" && a.chainType === "ethereum");
  const who = user?.email?.address ?? user?.google?.email ?? "";
  const signer = useMemo<Signer | null>(() => (address ? {
    address,
    who,
    async signTransaction({ gas, ...tx }: Exact) {
      await whenOpen();
      return (await now.current.signTransaction({ ...tx, type: 0, gasLimit: gas }, { address, uiOptions: QUIET })).signature;
    },
    async signTyped(d: Typed) {
      await whenOpen();
      return (await now.current.signTypedData(d as never, { address, uiOptions: QUIET })).signature as Hex;
    },
    async signText(message: string) {
      await whenOpen();
      return (await now.current.signMessage({ message }, { address, uiOptions: QUIET })).signature as Hex;
    },
    async backUp() {
      await whenOpen();
      await now.current.exportWallet({ address });
    },
  } : null), [address, who]);

  useEffect(() => {
    if (!ready || returning) return;
    if (!authenticated) return setDoor({ at: "out", keys, signer: null });
    if (signer) return setDoor({ at: "in", keys, signer, error: "" });
    setDoor({ at: "making", keys });
    if (has || making.current) return;
    making.current = true;
    whenOpen().then(() => now.current.createWallet()).catch(async (e: Error) => { await now.current.logout().catch(() => {}); setDoor({ at: "out", error: e.message === BLOCKED ? BLOCKED : "Your wallet couldn’t be made. Try again in a minute." }); }).finally(() => { making.current = false; });
  }, [ready, returning, authenticated, signer, has, keys, at]);
  return null;
}

export default function PrivyDoor() {
  const dark = useDark();
  const config = useMemo<PrivyClientConfig>(() => ({
    loginMethods: ["google", "email"],
    customOAuthRedirectUrl: location.origin + GOOGLE_RETURN,
    appearance: { theme: dark ? "dark" : "light", accentColor: "#17604c", logo: "/brand/bulan.svg", walletChainType: "ethereum-only" },
    embeddedWallets: { ethereum: { createOnLogin: "off" }, showWalletUIs: false },
    // MetaMask has its own door. Nothing else may connect through this one.
    externalWallets: { disableAllExternalWallets: true, walletConnect: { enabled: false } },
    supportedChains: [CHAIN as never],
    defaultChain: CHAIN as never,
  }), [dark]);
  return <PrivyProvider appId={PRIVY_APP} config={config}><Bridge /></PrivyProvider>;
}
