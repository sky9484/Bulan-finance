import { ComingNext } from "@/components/ComingNext";
import { PrivateGate } from "@/components/private/parts";
import { SealedScreen } from "@/components/private/SealedScreen";
import { Art } from "@/lib/art";

export default function SealedPage() {
  return (
    <PrivateGate soon={
      <ComingNext art={Art.step.seal()} lead="Money only you can count."
        does={[["Seal", "Turn USDT or fund units into a sealed balance. One for one, both ways."], ["Send", "Only you and the person you pay can read the amount."], ["Unseal", "Take it back to a plain balance whenever you like."]]}
        today={{ text: "Today every balance on BNB Chain is public.", href: "/app/money", label: "See your wallet" }} />
    }><SealedScreen /></PrivateGate>
  );
}
