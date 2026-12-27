"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useAccount, useAccountEffect } from "wagmi";
import { BRAND, SHORT } from "@/lib/brand";
import { isDeployed } from "@/lib/deployment";
import { say, setSplash } from "@/lib/flow";
import { shortAddr } from "@/lib/format";
import { lessonAt } from "@/lib/guide";
import { openGuides, startGuide } from "@/lib/guideStore";
import { useLooking } from "@/lib/look";
import { useHelper } from "@/lib/helpers";
import { knowBoth, knowHelper, knowLoopHelper, knowSide, knowVaults } from "@/lib/plainly";
import { useVaultBook } from "@/lib/vaultBook";
import { ACTIVITY, activeHref, lineOf, NAV, screenAt, SETTINGS, SHORT_LABEL, sideAt, statusNow, TAB_SAYS, TABS, TOOLS } from "@/lib/nav";
import { applyPrefs, clearMarks, setPrefs, useDark, usePrefs } from "@/lib/prefs";
import { usePrivate } from "@/lib/private";
import { visited } from "@/lib/recent";
import { useLoopAuto } from "@/lib/useOneClick";
import { stayInside } from "@/lib/windows";
import { useRangeTrouble } from "@/lib/useRanges";
import { ApproveWindow } from "./Approve";
import { Ask, AskButton } from "./Ask";
import { Door } from "./door/Door";
import { FlowWindow, Notes, SplashScreen } from "./Flow";
import { Guide } from "./Guide";
import { Icon } from "./icons";
import { Mark, Wordmark } from "./Logo";
import { Iso } from "./Marks";
import { Lock } from "./Lock";
import { NetworkGuard } from "./NetworkGuard";
import { SwapButton, SwapWindow } from "./QuickSwap";
import { Search } from "./Search";
import { TermsGate } from "./Terms";
import { TwiceWindow } from "./Twice";
import { Watch } from "./Watch";
import { SecurityButton, SecurityWindow } from "./security/SecurityWindow";
import { Msg, StatusTag, Tag } from "./ui";
import { WalletButton } from "./WalletButton";
import { WalletGate } from "./WalletGate";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

function ThemeButton() {
  const dark = useDark();
  return <button type="button" className="topic" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"} onClick={() => setPrefs({ theme: dark ? "light" : "dark" })}><Icon name={dark ? "Sun" : "Moon"} /></button>;
}

/** A dot beside Pools when a price range needs a look. */
const Trouble = ({ n }: { n: number }) => (n > 0 ? <i className="needsyou" role="img" aria-label={n === 1 ? "One thing needs a look" : `${n} things need a look`} /> : null);

/** These two show nothing of yours, so they don’t wait for a wallet. On a phone, More is the way to Security and the guides. */
const OPEN = [SETTINGS.href, "/app/more"];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const small = usePrefs().menu === "small";
  const here = activeHref(path), screen = screenAt(path), sealedSide = usePrivate(), helper = useHelper("ranges"), both = useHelper("both"), auto = useLoopAuto(), out = useRangeTrouble(), close = auto.live && (auto.look?.why === "Ready" || auto.look?.why === "TooLate") ? 1 : 0, trouble = out + close, status = statusNow(screen, sealedSide);
  const line = lineOf(here), title = line?.whole ? line.label : screen.label, lesson = lessonAt(here), { status: wallet, address } = useAccount(), looking = useLooking();
  const tab = TABS.find((t) => t.href === (line?.href ?? here))?.href ?? "/app/more";
  // On this computer the private contracts may be ones you just published, so the approval window learns their names here.
  useEffect(() => knowSide(sealedSide), [sealedSide]);
  useEffect(() => { knowHelper(helper); knowLoopHelper(auto.helper); knowBoth(both); }, [helper, auto.helper, both]);
  const vaultBook = useVaultBook();
  useEffect(() => knowVaults(vaultBook), [vaultBook]);
  // Switching accounts happens inside the wallet, so we say which one is in use now. Signing in and out has news of its own.
  useEffect(() => visited(path), [path]);
  // Every screen has its own name in the tab, and a screen reader says it first. Next.js writes the site's own title a moment later, so ours is put back.
  useEffect(() => {
    const name = `${screen.label} | ${SHORT}`, say = () => { if (document.title !== name) document.title = name; }, eyes = new MutationObserver(say);
    say(); eyes.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => eyes.disconnect();
  }, [screen.label, path]);
  useEffect(() => { addEventListener("keydown", stayInside); return () => removeEventListener("keydown", stayInside); }, []);
  const using = useRef(address);
  useEffect(() => { if (using.current && address && using.current !== address) say(`You’re now using ${shortAddr(address)}`); using.current = address; }, [address]);
  // The landing page has one look, so your theme comes off again when you leave the app.
  useBeforePaint(() => { applyPrefs(); return clearMarks; }, []);
  useAccountEffect({
    onConnect: ({ isReconnected }) => { if (!isReconnected) { scrollTo(0, 0); setSplash("in"); say("You’re signed in"); } },
    onDisconnect: () => { setSplash("out"); say("Signed out. Your money stays in your wallet"); },
  });
  return (
    <div className="app" data-side={sideAt(path)}>
      <nav className="side" aria-label="App">
        <button type="button" className="brand" aria-expanded={!small} aria-label={`${BRAND} menu`} title={small ? "Open the menu" : "Shrink the menu"} onClick={() => setPrefs({ menu: small ? "open" : "small" })}><Wordmark /></button>
        <div className="sidelist">{NAV.map((g) => (
          <div key={g.title} role="group" aria-label={g.title} data-side={g.side ?? (g.full ? "full" : undefined)}>
            {!g.bare && <h2 className="navhead" aria-hidden="true">{g.title}{g.note && <small>{g.note}</small>}</h2>}
            {g.items.map((n) => (
              <Link key={n.href} href={n.href} title={small ? n.label : n.under ?? n.what} aria-current={n.href === line?.href ? "page" : undefined}>
                <Iso name={n.art} size={34} /><span className="itxt">{n.label}{n.under && <span className="itwo">{n.under}</span>}</span>{n.href === "/app/pools" && <Trouble n={trouble} />}{statusNow(n, sealedSide) === "Coming next" && <small>Next</small>}
              </Link>
            ))}
          </div>
        ))}</div>
        <div className="sidefoot">
          {[ACTIVITY, TOOLS].map((n) => <Link key={n.href} href={n.href} title={small ? n.label : n.what} aria-current={here === n.href ? "page" : undefined}><Iso name={n.art} size={30} /><span className="itxt">{n.label}</span></Link>)}
          <SecurityButton />
          <button type="button" className="homelink it" title="Guides" onClick={() => openGuides()}><Icon name="Cursor" /><span className="itxt">Guides</span></button>
        </div>
      </nav>
      <div className="page">
        <header className="top">
          <Link href="/" className="phonemark" aria-label={`${BRAND} home`}><Mark size={30} /></Link>
          <h1 data-long={title.length > 15 || undefined}>{title}</h1>
          <Search />
          <SwapButton />
          <AskButton />
          <WalletButton main />
          <ThemeButton />
          <Link href={SETTINGS.href} className="topic" aria-label="Settings" title="Settings" aria-current={here === SETTINGS.href ? "page" : undefined}><Icon name="Settings" /></Link>
        </header>
        <main className="mainp">
          {line?.tabs && (
            <nav className="doors" aria-label={line.label} data-n={line.tabs.length}>{line.tabs.map((t) => <Link key={t.href} href={t.href} aria-current={t.href === here ? "page" : undefined}><Iso name={t.art} size={46} /><span><b>{t.label}</b><small>{TAB_SAYS[t.href]}</small></span>{(t.href === "/app/pools" || t.href === "/app/loop") && <Trouble n={t.href === "/app/loop" ? close : out} />}</Link>)}</nav>
          )}
          <div className="intro"><p>{screen.what}{lesson && <> <button type="button" className="textbtn showme" onClick={() => startGuide([lesson.id], path, wallet !== "connected" && !looking && here !== SETTINGS.href)}>Show me how</button></>}</p><span className="tags">{status !== "Testnet" && <StatusTag s={status} />}<Tag>BNB testnet</Tag></span></div>
          {!isDeployed && <Msg kind="warn">The fund contracts aren’t deployed yet, so buying is off. Live rates still work.</Msg>}
          <NetworkGuard />
          {OPEN.includes(path) ? children : <WalletGate screen={screen}>{children}</WalletGate>}
          <p className="note foot">BNB Smart Chain testnet. Test tokens have no value, and nothing here is an offer. {SHORT} never holds your money.</p>
        </main>
      </div>
      <nav className="tabbar" aria-label="App sections">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={t.href === tab ? "page" : undefined}><Iso name={t.art} size={28} />{SHORT_LABEL[t.href] ?? t.label}{t.href === "/app/more" && <Trouble n={trouble} />}</Link>
        ))}
      </nav>
      <Ask />
      <SwapWindow />
      <FlowWindow />
      <ApproveWindow />
      <SecurityWindow />
      <Door />
      <Watch />
      <Notes />
      <SplashScreen />
      <Lock />
      <TwiceWindow />
      <TermsGate><Guide /></TermsGate>
    </div>
  );
}
