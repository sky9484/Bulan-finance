import { ComingNext } from "@/components/ComingNext";
import { AccessScreen } from "@/components/private/AccessScreen";
import { PrivateGate } from "@/components/private/parts";
import { Art } from "@/lib/art";

export default function AccessPage() {
  return (
    <PrivateGate soon={
      <ComingNext art={Art.step.units()} lead="An auditor asks. You decide."
        does={[["Only auditors we accept", "They say what they need to see, and why."], ["You press Share or No", "Nobody can say yes for you. It ends by itself, and you can stop it sooner."], ["Stop it any time", "New reading stops at once. It can’t erase what they’ve already seen."], ["Fund managers", "Each sees the holders of its own fund only, because it must keep a register."]]}
        today={{ text: "Today your amounts are public on BNB Chain, so there’s nothing to unlock yet.", href: "/app/activity", label: "See your activity" }} />
    }><AccessScreen /></PrivateGate>
  );
}
