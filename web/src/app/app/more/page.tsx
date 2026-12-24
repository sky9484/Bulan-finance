"use client";
import { Icon } from "@/components/icons";
import { ScreenGrid } from "@/components/ScreenGrid";
import { openGuides } from "@/lib/guideStore";
import { TABS } from "@/lib/nav";

export default function MorePage() {
  return (
    <div className="gap">
      <button type="button" className="btn line full" onClick={() => openGuides()}><Icon name="Cursor" />Show me how it works</button>
      <section className="panel"><ScreenGrid skip={TABS.map((t) => t.href)} /></section>
    </div>
  );
}
