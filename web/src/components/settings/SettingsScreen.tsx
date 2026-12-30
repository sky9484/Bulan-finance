"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAccount } from "wagmi";
import { BackUp } from "@/components/door/BackUp";
import { SHORT } from "@/lib/brand";
import { say } from "@/lib/flow";
import { shortAddr } from "@/lib/format";
import { openGuides, setGuideOff, useGuideOff } from "@/lib/guideStore";
import { dropSaved } from "@/lib/memory";
import { DEFAULTS, setPrefs, usePrefs } from "@/lib/prefs";
import { usePrivate } from "@/lib/private";
import { forgetPages } from "@/lib/recent";
import { useDoor } from "@/lib/useDoor";
import { useWallet } from "@/lib/useWallet";
import { useMounted } from "@/lib/useMounted";
import { useZama } from "@/lib/useSealed";
import { AlertSwitches } from "../Alerts";
import { Icon } from "../icons";
import { Iso } from "../Marks";
import { Sure } from "../Sure";
import { useSignOut } from "../Twice";
import { Choice, Kv, Row, Switch } from "../ui";
import { WalletButton } from "../WalletButton";
import { AutoRules } from "./AutoRules";
import { SafetyTab } from "./SafetyTab";

const TABS = [["safety", "Safety"], ["alerts", "Alerts"], ["privacy", "Privacy"], ["look", "Look"], ["device", "This device"]] as const;
type Tab = (typeof TABS)[number][0];
const DRAWINGS = "bulan.chart.";

export function SettingsScreen() {
  const asked = useSearchParams().get("tab"), router = useRouter(), tab: Tab = TABS.find(([id]) => id === asked)?.[0] ?? "safety";
  return (
    <div className="gap">
      <div className="ways settabs" role="group" aria-label="Settings" data-guide="set-tabs">
        {TABS.map(([id, name]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => router.push(id === "safety" ? "/app/settings" : `/app/settings?tab=${id}`, { scroll: false })}>{name}</button>)}
      </div>
      {tab === "safety" ? <SafetyTab /> : tab === "alerts" ? <AlertsTab /> : tab === "privacy" ? <PrivacyTab /> : tab === "look" ? <LookTab /> : <DeviceTab />}
    </div>
  );
}

const AlertsTab = () => (
  <div className="g2 even">
    <section className="panel"><div className="sethead"><Iso name="activity" size={48} /><h2>Tell me when</h2></div><AlertSwitches /></section>
    <AutoRules />
  </div>
);

function PrivacyTab() {
  const p = usePrefs(), { isConnected } = useAccount(), mounted = useMounted(), sealed = usePrivate(), zama = useZama();
  const shut = () => zama.shut().then(() => say("Closed. You’ll sign once to open them again"), () => say("Couldn’t clear it. Try again in a moment", "warn"));
  return (
    <div className="g2 even">
      <section className="panel">
        <div className="sethead"><Iso name="sealed" size={48} /><h2>On your screen</h2></div>
        <Switch title="Cover my balances" text="Hides your amounts on screen. It doesn’t hide them on BNB Chain." on={p.hide} set={(hide) => setPrefs({ hide })} />
        <div className="setrow"><div><b>Hide an amount for real</b><p>Seal some USDT, and only you can read it on BNB Chain too.</p></div><Link className="btn line sm" href="/app/sealed">Seal some money</Link></div>
        {mounted && isConnected && sealed && <div className="setrow"><div><b>Sealed amounts are open here</b><p>Once you’ve opened them, this browser can read them for a while.</p></div><button type="button" className="btn line sm" disabled={!zama.ready} onClick={() => void shut()}><Icon name="Lock" />Close them now</button></div>}
      </section>
      <section className="panel">
        <div className="sethead"><Iso name="access" size={48} /><h2>The assistant</h2></div>
        <Switch title="Let it read my chart" text="It sees the stock, its prices and where your lines are. Never what you wrote on it." on={p.readChart} set={(readChart) => setPrefs({ readChart })} />
        <Switch title="Let it see my public balances" text="Off, it says it can’t see them. It never sees your address or anything you seal." on={p.seeWallet} set={(seeWallet) => setPrefs({ seeWallet })} />
        <Switch title="Keep our chat on this device" text="Each wallet has its own chat. Turning this off deletes what’s saved." on={p.keepChat} set={(keepChat) => { setPrefs({ keepChat }); if (!keepChat) dropSaved(); }} />
      </section>
    </div>
  );
}

function LookTab() {
  const p = usePrefs(), guideOff = useGuideOff();
  return (
    <div className="g2 even">
      <section className="panel" data-guide="look">
        <div className="sethead"><Iso name="settings" size={48} /><h2>Look</h2></div>
        <Row title="Colours" text="Light, dark, or whatever this device uses."><Choice label="Colours" value={p.theme} onChange={(theme) => setPrefs({ theme })} options={[["light", "Light"], ["dark", "Dark"], ["system", "Same as device"]] as const} /></Row>
        <Row title="Menu" text="Click the moon at the top of the menu to change this any time."><Choice label="Menu" value={p.menu} onChange={(menu) => setPrefs({ menu })} options={[["open", "Icons and names"], ["small", "Icons only"]] as const} /></Row>
        <Row title="Show first" text="On pages that have both sides."><Choice label="Show first" value={p.side} onChange={(side) => setPrefs({ side })} options={[["all", "Everything"], ["conv", "Conventional"], ["shariah", "Shariah"]] as const} /></Row>
        <Switch title="Less movement" text="Turns off animations." on={p.calm} set={(calm) => setPrefs({ calm })} />
      </section>
      <section className="panel">
        <div className="sethead"><Iso name="more" size={48} /><h2>Guides</h2></div>
        <Row title="Show me around" text="A two-minute tour, or one screen at a time."><button type="button" className="btn line sm" onClick={() => openGuides()}>Open the guides</button></Row>
        <Switch title="Show my next first step" text="On Home, until your moon is full." on={p.firstSteps} set={(firstSteps) => setPrefs({ firstSteps })} />
        <Switch title="Let Bulan offer a guide on each page" text="A small chat at the top right. The ? button works either way." on={!guideOff} set={(on) => setGuideOff(!on)} />
      </section>
    </div>
  );
}

function DeviceTab() {
  const { address, isConnected } = useAccount(), signOut = useSignOut(), mounted = useMounted(), { inside, name } = useWallet(), { signer } = useDoor();
  const clearDrawings = () => { Object.keys(localStorage).filter((k) => k.startsWith(DRAWINGS)).forEach((k) => localStorage.removeItem(k)); say("Chart drawings cleared"); };
  return (
    <div className="g2 even">
      <section className="panel gap s">
        <div className="sethead"><Iso name="certificate" size={48} /><h2>Your account</h2></div>
        {!mounted ? <p className="note">Looking for your wallet…</p> : isConnected && address ? (
          <>
            <Kv rows={[["Connected", shortAddr(address)], ["Wallet", inside ? "Made in Bulan" : name], inside && signer?.who ? ["Signed in as", signer.who] : null, ["Network", "BNB Smart Chain testnet"]]} />
            <Link className="btn line full" href="/app/profile"><Icon name="Wallet" />Open my profile</Link>
            {inside && <BackUp />}
            <button type="button" className="btn line full" onClick={() => void signOut()}><Icon name="Out" />Sign out</button>
          </>
        ) : <><p>Your wallet is your account. There’s no password to lose.</p><WalletButton big /></>}
      </section>
      <section className="panel gap s">
        <div className="sethead"><Iso name="tools" size={48} /><h2>Kept in this browser</h2></div>
        <p>Your settings, address book, chart drawings, chat and the last pages you opened are saved here only. {SHORT} has no copy, so another device starts fresh.</p>
        <Sure ask="Every line and note on your charts goes. You can’t get them back." yes="Clear them" onYes={clearDrawings}><Icon name="Trash" />Clear my chart drawings</Sure>
        <button type="button" className="btn line full" onClick={() => { forgetPages(); say("The list of recent pages is empty"); }}><Icon name="Trash" />Forget the pages I opened</button>
        <Sure ask="Look, alerts and privacy go back to how they came. Your safety rules stay." yes="Yes, reset" onYes={() => { setPrefs(DEFAULTS); say("Settings are back to the start"); }}><Icon name="Undo" />Reset my settings</Sure>
      </section>
    </div>
  );
}
