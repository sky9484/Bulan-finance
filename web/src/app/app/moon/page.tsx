import { ComingNext } from "@/components/ComingNext";
import { MoonGate } from "@/components/moon/MoonGate";
import { MoonScreen } from "@/components/moon/MoonScreen";
import { Art } from "@/lib/art";

export default function MoonPage() {
  return (
    <MoonGate soon={
      <ComingNext art={Art.iso.moon()} lead="Everybody’s interest, on the same night."
        does={[["Your savings earn every day", "In the Stablecoin Vault, sealed, so only you can count them."], ["At full moon it’s payday", "Your interest becomes fund units, USDT in your wallet, more savings, or a gift."], ["Nobody sees who earned what", "Everybody is paid together, and only one total ever opens."], ["Your moon fills up", "The longer you stay, the less of your interest we keep."]]}
        today={{ text: "Today interest stays inside your vault shares until you take it out.", href: "/app/vault", label: "Open the vault" }} />
    }><MoonScreen /></MoonGate>
  );
}
