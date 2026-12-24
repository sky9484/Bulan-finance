"use client";
import { Icon } from "@/components/icons";
import { ScreenGrid } from "@/components/ScreenGrid";
import { SecurityButton } from "@/components/security/SecurityWindow";
import { openGuides } from "@/lib/guideStore";
import { TABS } from "@/lib/nav";

export default function MorePage() {
  return (
    <div className="gap">
      <div className="twobtn morebtns"><SecurityButton className="btn line" /><button type="button" className="btn line" onClick={() => openGuides()}><Icon name="Cursor" />Guides</button></div>
      <section className="panel"><ScreenGrid skip={TABS.map((t) => t.href)} /></section>
    </div>
  );
}
