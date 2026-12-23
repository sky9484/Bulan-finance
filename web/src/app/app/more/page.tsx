import { ScreenGrid } from "@/components/ScreenGrid";
import { TABS } from "@/lib/nav";

export default function MorePage() {
  return <section className="panel"><ScreenGrid skip={TABS.map((t) => t.href)} /></section>;
}
