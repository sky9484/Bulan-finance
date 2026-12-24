"use client";
import { useState, type ReactNode } from "react";
import { useAccount, useDisconnect } from "wagmi";
import { BackUp } from "@/components/door/BackUp";
import { Icon } from "@/components/icons";
import { Iso } from "@/components/Marks";
import { Choice, Kv } from "@/components/ui";
import { WalletButton } from "@/components/WalletButton";
import { say } from "@/lib/flow";
import { openSecurity } from "@/lib/securityStore";
import { openGuides, setGuideOff, useGuideOff } from "@/lib/guideStore";
import { shortAddr } from "@/lib/format";
import { DEFAULTS, setPrefs, usePrefs } from "@/lib/prefs";
import { dropSaved } from "@/lib/memory";
import { usePrivate } from "@/lib/private";
import { useDoor, useInside } from "@/lib/useDoor";
import { useMounted } from "@/lib/useMounted";
import { useZama } from "@/lib/useSealed";

const Row = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => <div className="setrow"><div><b>{title}</b><p>{text}</p></div>{children}</div>;
const Switch = ({ title, text, on, set }: { title: string; text: string; on: boolean; set: (v: boolean) => void }) => (
  <label className="setrow"><span><b>{title}</b><small>{text}</small></span><input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} /></label>
);
const DRAWINGS = "bulan.chart.";

export default function SettingsPage() {
  const p = usePrefs();
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const mounted = useMounted(), sealed = usePrivate(), zama = useZama(), inside = useInside(), { signer } = useDoor();
  const [sure, setSure] = useState(false), guideOff = useGuideOff();
  const shut = () => zama.shut().then(() => say("Closed. You’ll sign once to open them again"), () => say("Couldn’t clear it. Try again in a moment", "warn"));
  const clearDrawings = () => {
    Object.keys(localStorage).filter((k) => k.startsWith(DRAWINGS)).forEach((k) => localStorage.removeItem(k));
    say("Chart drawings cleared");
  };
  return (
    <div className="gap">
      <div className="g2 even">
        <section className="panel" data-guide="look">
          <div className="sethead"><Iso name="settings" size={48} /><h2>Look</h2></div>
          <Row title="Colours" text="Light, dark, or whatever this device uses."><Choice label="Colours" value={p.theme} onChange={(theme) => setPrefs({ theme })} options={[["light", "Light"], ["dark", "Dark"], ["system", "Same as device"]] as const} /></Row>
          <Row title="Menu" text="Click the moon at the top of the menu to change this any time."><Choice label="Menu" value={p.menu} onChange={(menu) => setPrefs({ menu })} options={[["open", "Icons and names"], ["small", "Icons only"]] as const} /></Row>
          <Row title="Show first" text="On pages that have both sides."><Choice label="Show first" value={p.side} onChange={(side) => setPrefs({ side })} options={[["all", "Everything"], ["conv", "Conventional"], ["shariah", "Shariah"]] as const} /></Row>
          <Switch title="Less movement" text="Turns off animations." on={p.calm} set={(calm) => setPrefs({ calm })} />
          <div className="sethead"><Iso name="more" size={48} /><h2>Guides</h2></div>
          <Row title="Show me around" text="A two-minute tour, or one screen at a time."><button type="button" className="btn line sm" onClick={() => openGuides()}>Open the guides</button></Row>
          <Switch title="Offer the tour when I open the app" text="Asks if you’re new here." on={!guideOff} set={(on) => setGuideOff(!on)} />
        </section>
        <section className="panel" data-guide="safety">
          <div className="sethead"><Iso name="vault" size={48} /><h2>Safety</h2></div>
          <Row title="How we protect you" text="Live checks, and what isn’t done yet."><button type="button" className="btn line sm" onClick={openSecurity}>Security</button></Row>
          <Switch title="Check before you sign" text={inside ? "See all the steps first. Your wallet asks before each one either way." : "See each step in plain words before MetaMask opens."} on={p.review} set={(review) => setPrefs({ review })} />
          <Row title="Swap price limit" text="If the price slips past this, the swap doesn’t happen."><Choice label="Swap price limit" value={String(p.slip) as "50" | "100" | "300"} onChange={(x) => setPrefs({ slip: Number(x) })} options={[["50", "0.5%"], ["100", "1%"], ["300", "3%"]] as const} /></Row>
          <div className="sethead"><Iso name="access" size={48} /><h2>Privacy and the assistant</h2></div>
          <Switch title="Cover my balances" text="Hides your amounts on screen. It doesn’t hide them on BNB Chain." on={p.hide} set={(hide) => setPrefs({ hide })} />
          <Switch title="Let it read my chart" text="It sees the stock, its prices and where your lines are. Never what you wrote on it." on={p.readChart} set={(readChart) => setPrefs({ readChart })} />
          <Switch title="Let it see my public balances" text="Off, it says it can’t see them. It never sees your address or anything you seal." on={p.seeWallet} set={(seeWallet) => setPrefs({ seeWallet })} />
          <Switch title="Keep our chat on this device" text="Each wallet has its own chat. Turning this off deletes what’s saved." on={p.keepChat} set={(keepChat) => { setPrefs({ keepChat }); if (!keepChat) dropSaved(); }} />
        </section>
      </div>
      <div className="g2 even">
        <section className="panel gap s">
          <div className="sethead"><Iso name="certificate" size={48} /><h2>Wallet</h2></div>
          {!mounted ? <p className="note">Looking for your wallet…</p> : isConnected && address ? (
            <>
              <Kv rows={[["Connected", shortAddr(address)], ["Wallet", inside ? "Made in Bulan" : "MetaMask"], inside && signer?.who ? ["Signed in as", signer.who] : null, ["Network", "BNB Smart Chain testnet"]]} />
              {inside && <BackUp />}
              <button type="button" className="btn line full" onClick={() => disconnect()}><Icon name="Out" />Sign out</button>
            </>
          ) : <><p>Your wallet is your account. There’s no password to lose.</p><WalletButton big /></>}
        </section>
        <section className="panel gap s">
          <div className="sethead"><Iso name="tools" size={48} /><h2>On this device</h2></div>
          <p>Settings, chart drawings and your chat with the assistant are saved in this browser only. We don’t keep a copy.</p>
          {mounted && isConnected && sealed && <button type="button" className="btn line full" disabled={!zama.ready} onClick={() => void shut()}><Icon name="Lock" />Close my sealed amounts</button>}
          <button type="button" className="btn line full" onClick={clearDrawings}><Icon name="Trash" />Clear my chart drawings</button>
          {sure
            ? <div className="twobtn"><button type="button" className="btn line" onClick={() => setSure(false)}>Keep them</button><button type="button" className="btn" onClick={() => { setPrefs(DEFAULTS); setSure(false); say("Settings are back to the start"); }}>Yes, reset</button></div>
            : <button type="button" className="btn line full" onClick={() => setSure(true)}><Icon name="Undo" />Reset all settings</button>}
        </section>
      </div>
    </div>
  );
}
