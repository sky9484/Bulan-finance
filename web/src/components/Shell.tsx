"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useAccount, useAccountEffect } from "wagmi";
import { BRAND, SHORT } from "@/lib/brand";
import { isDeployed } from "@/lib/deployment";
import { say, setSplash } from "@/lib/flow";
import { shortAddr } from "@/lib/format";
import { useHelper } from "@/lib/helpers";
import { knowBoth, knowHelper, knowLoopHelper, knowSide, knowVaults } from "@/lib/plainly";
import { useVaultBook } from "@/lib/vaultBook";
import { ACTIVITY, activeHref, lineOf, MORE, NAV, screenAt, SETTINGS, SHORT_LABEL, SIDE_HOME, sideAt, statusNow, tabAt, TABS, upFrom } from "@/lib/nav";
import { applyPrefs, clearMarks, setPrefs, usePrefs } from "@/lib/prefs";
import { usePrivate } from "@/lib/private";
import { visited } from "@/lib/recent";
import { useLoopAuto } from "@/lib/useOneClick";
import { stayInside } from "@/lib/windows";
import { useRangeTrouble } from "@/lib/useRanges";
import { ApproveWindow } from "./Approve";
import { Ask, AskButton } from "./Ask";
import { Door } from "./door/Door";
import { FlowWindow, Notes, SplashScreen } from "./Flow";
import { Guide, HelpButton } from "./Guide";
import { Icon } from "./icons";
import { Mark, Wordmark } from "./Logo";
import { Iso } from "./Marks";
import { Lock } from "./Lock";
import { NetworkGuard } from "./NetworkGuard";
import { SwapWindow } from "./QuickSwap";
import { Search } from "./Search";
import { TermsGate } from "./Terms";
import { TwiceWindow } from "./Twice";
import { Watch } from "./Watch";
import { SecurityButton, SecurityWindow } from "./security/SecurityWindow";
import { Msg, StatusTag, Tag } from "./ui";
import { WalletButton } from "./WalletButton";
import { WalletGate } from "./WalletGate";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** A dot beside Pools when a price range needs a look. */
const Trouble = ({ n }: { n: number }) => (n > 0 ? <i className="needsyou" role="img" aria-label={n === 1 ? "One thing needs a look" : `${n} things need a look`} /> : null);

/** These show nothing of yours, so they don’t wait for a wallet. */
const OPEN = [SETTINGS.href, MORE.href, SIDE_HOME.defi.href, SIDE_HOME.tradfi.href];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const small = usePrefs().menu === "small";
  const here = activeHref(path), screen = screenAt(path), sealedSide = usePrivate(), helper = useHelper("ranges"), both = useHelper("both"), auto = useLoopAuto(), out = useRangeTrouble(), close = auto.live && (auto.look?.why === "Ready" || auto.look?.why === "TooLate") ? 1 : 0, trouble = out + close, status = statusNow(screen, sealedSide);
  const line = lineOf(here), title = line?.whole ? line.label : screen.label, up = upFrom(here), { address } = useAccount(), tab = tabAt(path);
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
            {!g.bare && <h2 className="navhead">{g.side ? <Link href={SIDE_HOME[g.side].href} title={SIDE_HOME[g.side].what} aria-current={here === SIDE_HOME[g.side].href ? "page" : undefined}>{g.title}</Link> : g.title}</h2>}
            {g.items.map((n) => (
              <Link key={n.href} href={n.href} title={small ? n.label : n.what} aria-current={n.href === line?.href ? "page" : undefined}>
                <Iso name={n.art} size={34} /><span className="itxt">{n.label}</span>{n.href === "/app/pools" && <Trouble n={trouble} />}{statusNow(n, sealedSide) === "Coming next" && <small>Next</small>}
              </Link>
            ))}
          </div>
        ))}</div>
        <div className="sidefoot">
          {[ACTIVITY, SETTINGS, MORE].map((n) => <Link key={n.href} href={n.href} title={small ? n.label : n.what} aria-current={here === n.href ? "page" : undefined}><Iso name={n.art} size={30} /><span className="itxt">{n.label}</span></Link>)}
          <SecurityButton />
        </div>
      </nav>
      <div className="page">
        <header className="top">
          <Link href="/" className="phonemark" aria-label={`${BRAND} home`}><Mark size={30} /></Link>
          <h1 data-long={title.length > 15 || undefined}>{title}</h1>
          <Search />
          <AskButton />
          <HelpButton />
          <WalletButton main />
        </header>
        <main className="mainp">
          {up && <Link className="uplink" href={up.href}><Icon name="Back" />{up.label}</Link>}
          {line?.tabs?.length === 2 && <nav className="duo" aria-label={line.label}>{line.tabs.map((t) => <Link key={t.href} href={t.href} aria-current={t.href === here ? "page" : undefined}>{t.label}{(t.href === "/app/pools" || t.href === "/app/loop") && <Trouble n={t.href === "/app/loop" ? close : out} />}</Link>)}</nav>}
          <div className="intro"><p>{screen.what}</p><span className="tags">{status !== "Testnet" && <StatusTag s={status} />}<Tag>BNB testnet</Tag></span></div>
          {!isDeployed && <Msg kind="warn">The fund contracts aren’t deployed yet, so buying is off. Live rates still work.</Msg>}
          <NetworkGuard />
          {OPEN.includes(path) ? children : <WalletGate screen={screen}>{children}</WalletGate>}
          <p className="note foot">BNB Smart Chain testnet. Test tokens have no value, and nothing here is an offer. {SHORT} never holds your money.</p>
        </main>
      </div>
      <nav className="tabbar" aria-label="App sections">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={t.href === tab ? "page" : undefined}><Iso name={t.art} size={28} />{SHORT_LABEL[t.href] ?? t.label}{t.href === SIDE_HOME.defi.href && <Trouble n={trouble} />}</Link>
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
