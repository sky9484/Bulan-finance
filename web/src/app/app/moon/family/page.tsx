import { ComingNext } from "@/components/ComingNext";
import { FamilyScreen } from "@/components/moon/FamilyScreen";
import { MoonGate } from "@/components/moon/MoonGate";
import { Art } from "@/lib/art";

export default function FamilyPage() {
  return (
    <MoonGate soon={
      <ComingNext art={Art.iso.family()} lead="If something happens to you, your savings aren’t lost."
        does={[["Name the people", "Their wallets stay private. The chain only gets a fingerprint."], ["Go quiet, and a clock runs", "Anything you do in Bulan sets it back to zero."], ["Hospital first", "After 3 quiet moons your interest can pay the bills, while your savings stay put."], ["Then it’s theirs", "After the time you chose, and 30 days’ notice, each collects their part."]]}
        today={{ text: "Today a lost wallet means lost money, here and everywhere else.", href: "/app/moon", label: "See payday" }} />
    }><FamilyScreen /></MoonGate>
  );
}
