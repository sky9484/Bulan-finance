"use client";
import { BRAND, SHORT } from "@/lib/brand";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { activeHref, NAV, TABS } from "@/lib/nav";
import { isDeployed } from "@/lib/deployment";
import { DisclaimerGate } from "./DisclaimerGate";
import { Icon } from "./icons";
import { Wordmark } from "./Logo";
import { NetworkGuard } from "./NetworkGuard";
import { Msg } from "./ui";
import { WalletGate } from "./WalletGate";

export function Shell({ children }: { children: ReactNode }) {
  const here = activeHref(usePathname());
  const tab = TABS.some((t) => t.href === here) ? here : "/app/more";
  return (
    <div className="app">
      <nav className="side" aria-label="App">
        <Link href="/" className="brand" aria-label={`${BRAND} home`}><Wordmark /></Link>
        {NAV.map((g) => (
          <div key={g.title || "top"}>
            {g.title && <h2 className="navhead">{g.title}</h2>}
            {g.items.map((n) => (
              <Link key={n.href} href={n.href} aria-current={n.href === here ? "page" : undefined}>
                <Icon name={n.icon} />{n.label}{n.next && <small>Next</small>}
              </Link>
            ))}
          </div>
        ))}
      </nav>
      <main className="mainp">
        <Link href="/" className="brand phonebrand" aria-label={`${BRAND} home`}><Wordmark size={26} /></Link>
        {!isDeployed && <Msg kind="warn">The fund contracts aren’t deployed yet, so buying is off. Live rates still work.</Msg>}
        <NetworkGuard />
        <WalletGate>{children}</WalletGate>
        <p className="note foot">BNB Smart Chain testnet. Test tokens have no value, and nothing here is an offer. {SHORT} never holds your money.</p>
      </main>
      <nav className="tabbar" aria-label="App sections">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={t.href === tab ? "page" : undefined}><Icon name={t.icon} />{t.label}</Link>
        ))}
      </nav>
      <DisclaimerGate />
    </div>
  );
}
