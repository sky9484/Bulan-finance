"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, type ReactNode } from "react";
import { useAccount, useAccountEffect } from "wagmi";
import { BRAND, SHORT } from "@/lib/brand";
import { isDeployed } from "@/lib/deployment";
import { say, setSplash } from "@/lib/flow";
import { lessonAt } from "@/lib/guide";
import { openGuides, startGuide } from "@/lib/guideStore";
import { useLooking } from "@/lib/look";
import { knowSide } from "@/lib/plainly";
import { activeHref, lineOf, NAV, screenAt, SETTINGS, SHORT_LABEL, statusNow, TABS } from "@/lib/nav";
import { applyPrefs, clearMarks, setPrefs, useDark, usePrefs } from "@/lib/prefs";
import { usePrivate } from "@/lib/private";
import { ApproveWindow } from "./Approve";
import { Ask, AskButton } from "./Ask";
import { DisclaimerGate } from "./DisclaimerGate";
import { Door } from "./door/Door";
import { FlowWindow, Notes, SplashScreen } from "./Flow";
import { Guide } from "./Guide";
import { Icon } from "./icons";
import { Mark, Wordmark } from "./Logo";
import { Iso } from "./Marks";
import { NetworkGuard } from "./NetworkGuard";
import { Search } from "./Search";
import { SecurityButton, SecurityWindow } from "./security/SecurityWindow";
import { Msg, StatusTag, Tag } from "./ui";
import { WalletButton } from "./WalletButton";
import { WalletGate } from "./WalletGate";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

function ThemeButton() {
  const dark = useDark();
  return <button type="button" className="topic" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"} onClick={() => setPrefs({ theme: dark ? "light" : "dark" })}><Icon name={dark ? "Sun" : "Moon"} /></button>;
}

/** These two show nothing of yours, so they don’t wait for a wallet. On a phone, More is the way to Security and the guides. */
const OPEN = [SETTINGS.href, "/app/more"];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const small = usePrefs().menu === "small";
  const here = activeHref(path), screen = screenAt(path), sealedSide = usePrivate(), status = statusNow(screen, sealedSide);
  const line = lineOf(here), lesson = lessonAt(here), { status: wallet } = useAccount(), looking = useLooking();
  const tab = TABS.some((t) => t.href === here) ? here : "/app/more";
  // On this computer the private contracts may be ones you just published, so the approval window learns their names here.
  useEffect(() => knowSide(sealedSide), [sealedSide]);
  // The landing page has one look, so your theme comes off again when you leave the app.
  useBeforePaint(() => { applyPrefs(); return clearMarks; }, []);
  useAccountEffect({
    onConnect: ({ isReconnected }) => { if (!isReconnected) { scrollTo(0, 0); setSplash("in"); say("You’re signed in"); } },
    onDisconnect: () => { setSplash("out"); say("Signed out. Your money stays in your wallet"); },
  });
  return (
    <div className="app">
      <nav className="side" aria-label="App">
        <button type="button" className="brand" aria-expanded={!small} aria-label={`${BRAND} menu`} title={small ? "Open the menu" : "Shrink the menu"} onClick={() => setPrefs({ menu: small ? "open" : "small" })}><Wordmark /></button>
        <div className="sidelist">{NAV.map((g) => (
          <div key={g.title} role="group" aria-label={g.title} data-side={g.side}>
            <h2 className="navhead" aria-hidden="true">{g.title}{g.note && <small>{g.note}</small>}</h2>
            {g.items.map((n) => (
              <Link key={n.href} href={n.href} title={small ? n.label : n.under ?? n.what} aria-current={n.href === line?.href ? "page" : undefined}>
                <Iso name={n.art} size={34} /><span className="itxt">{n.label}{n.under && <span className="itwo">{n.under}</span>}</span>{statusNow(n, sealedSide) === "Coming next" && <small>Next</small>}
              </Link>
            ))}
          </div>
        ))}</div>
        <div className="sidefoot">
          <SecurityButton />
          <button type="button" className="homelink it" title="Guides" onClick={() => openGuides()}><Icon name="Cursor" /><span className="itxt">Guides</span></button>
        </div>
      </nav>
      <div className="page">
        <header className="top">
          <Link href="/" className="phonemark" aria-label={`${BRAND} home`}><Mark size={30} /></Link>
          <h1>{screen.label}</h1>
          <Search />
          <AskButton />
          <WalletButton main />
          <ThemeButton />
          <Link href={SETTINGS.href} className="topic" aria-label="Settings" title="Settings" aria-current={here === SETTINGS.href ? "page" : undefined}><Icon name="Settings" /></Link>
        </header>
        <main className="mainp">
          {line?.tabs && (
            <nav className="doors" aria-label={line.label}>{line.tabs.map((t) => <Link key={t.href} href={t.href} aria-current={t.href === here ? "page" : undefined}><Iso name={t.art} size={36} />{t.label}</Link>)}</nav>
          )}
          <div className="intro"><p>{screen.what}{lesson && <> <button type="button" className="textbtn showme" onClick={() => startGuide([lesson.id], here, wallet !== "connected" && !looking && here !== SETTINGS.href)}>Show me how</button></>}</p><span className="tags">{status !== "Testnet" && <StatusTag s={status} />}<Tag>BNB testnet</Tag></span></div>
          {!isDeployed && <Msg kind="warn">The fund contracts aren’t deployed yet, so buying is off. Live rates still work.</Msg>}
          <NetworkGuard />
          {OPEN.includes(path) ? children : <WalletGate screen={screen}>{children}</WalletGate>}
          <p className="note foot">BNB Smart Chain testnet. Test tokens have no value, and nothing here is an offer. {SHORT} never holds your money.</p>
        </main>
      </div>
      <nav className="tabbar" aria-label="App sections">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={t.href === tab ? "page" : undefined}><Iso name={t.art} size={28} />{SHORT_LABEL[t.href] ?? t.label}</Link>
        ))}
      </nav>
      <Ask />
      <FlowWindow />
      <ApproveWindow />
      <SecurityWindow />
      <Door />
      <Notes />
      <SplashScreen />
      <DisclaimerGate><Guide /></DisclaimerGate>
    </div>
  );
}
