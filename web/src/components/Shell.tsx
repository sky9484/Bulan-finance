"use client";
import { BRAND, SHORT } from "@/lib/brand";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { activeHref, NAV, screenAt, SHORT_LABEL, TABS } from "@/lib/nav";
import { isDeployed } from "@/lib/deployment";
import { Ask, AskButton } from "./Ask";
import { DisclaimerGate } from "./DisclaimerGate";
import { Icon } from "./icons";
import { Mark, Wordmark } from "./Logo";
import { NetworkGuard } from "./NetworkGuard";
import { Search } from "./Search";
import { Msg, StatusTag, Tag } from "./ui";
import { WalletButton } from "./WalletButton";
import { WalletGate } from "./WalletGate";

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const here = activeHref(path), screen = screenAt(path);
  const tab = TABS.some((t) => t.href === here) ? here : "/app/more";
  return (
    <div className="app">
      <nav className="side" aria-label="App">
        <Link href="/" className="brand" aria-label={`${BRAND} home`}><Wordmark /></Link>
        {NAV.map((g) => (
          <div key={g.title || "top"}>
            {g.title && <h2 className="navhead">{g.title}</h2>}
            {g.items.map((n) => (
              <Link key={n.href} href={n.href} title={n.what} aria-current={n.href === here ? "page" : undefined}>
                <Icon name={n.icon} />{n.label}{n.status === "Coming next" && <small>Next</small>}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <div className="page">
        <header className="top">
          <Link href="/" className="phonemark" aria-label={`${BRAND} home`}><Mark size={30} /></Link>
          <h1>{screen.label}</h1>
          <Search />
          <AskButton />
          <WalletButton />
        </header>
        <main className="mainp">
          <div className="intro"><p>{screen.what}</p><span className="tags">{screen.status !== "Testnet" && <StatusTag s={screen.status} />}<Tag>BNB testnet</Tag></span></div>
          {!isDeployed && <Msg kind="warn">The fund contracts aren’t deployed yet, so buying is off. Live rates still work.</Msg>}
          <NetworkGuard />
          <WalletGate screen={screen}>{children}</WalletGate>
          <p className="note foot">BNB Smart Chain testnet. Test tokens have no value, and nothing here is an offer. {SHORT} never holds your money.</p>
        </main>
      </div>
      <nav className="tabbar" aria-label="App sections">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={t.href === tab ? "page" : undefined}><Icon name={t.icon} />{SHORT_LABEL[t.href] ?? t.label}</Link>
        ))}
      </nav>
      <Ask />
      <DisclaimerGate />
    </div>
  );
}
