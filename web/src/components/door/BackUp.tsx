"use client";
import { useState } from "react";
import { useDoor } from "@/lib/useDoor";
import { Icon } from "../icons";
import { Msg } from "../ui";

/** Shows the wallet's key in Privy's own window, after saying plainly what that means. */
export function BackUp() {
  const { signer } = useDoor(), [sure, setSure] = useState(false), [error, setError] = useState(false);
  if (!signer) return null;
  if (!sure) return <button type="button" className="btn line full" onClick={() => setSure(true)}><Icon name="Key" />Back up this wallet</button>;
  return (
    <div className="gap s">
      <Msg kind="warn" icon={<Icon name="Warning" />}>
        <b>This shows your wallet’s secret key.</b> It opens the same wallet in MetaMask, even without Bulan. Anyone who sees it can take everything, so keep it offline and never send it to anyone. We’ll never ask for it.
      </Msg>
      <div className="twobtn"><button type="button" className="btn" onClick={() => setSure(false)}>Not now</button><button type="button" className="btn line" onClick={() => { setError(false); signer.backUp().then(() => setSure(false), () => setError(true)); }}>Show my key</button></div>
      <p className="note">It opens in a separate window made by Privy, which Bulan can’t read.</p>
      {error && <Msg kind="err">The window didn’t open. Try again in a moment.</Msg>}
    </div>
  );
}
