import { SHORT } from "@/lib/brand";
import { ComingNext } from "@/components/ComingNext";
import { Art } from "@/lib/art";

export default function SwapPage() {
  return (
    <ComingNext title="Swap" art={Art.icon.swap()} lead="Change one stablecoin for another."
      does={[["Quote first", "You see what you get on PancakeSwap before you sign."], ["A floor on the price", "If the price slips past your limit, nothing happens."], ["Straight to your wallet", `${SHORT} never holds the money in between.`]]}
      today={{ text: "PancakeSwap runs on this testnet, but nobody has made a pool for these test tokens. We’ll add one first.", href: "/app/add", label: "Get test tokens" }} />
  );
}
