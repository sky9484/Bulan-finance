import { ComingNext } from "@/components/ComingNext";
import { PapersGate } from "@/components/moon/MoonGate";
import { PapersScreen } from "@/components/private/PapersScreen";
import { Art } from "@/lib/art";

export default function PapersPage() {
  return (
    <PapersGate soon={
      <ComingNext art={Art.step.seal()} lead="Who you are stays with you."
        does={[["A drawer for each answer", "Name, birthday, country, paper number, and “over 18”."], ["A checker looks once", "They say yes or no. We only get that, and an end date."], ["Share one drawer, not all", "An auditor asks, you decide, and it closes by itself."], ["We have no key", "And no copy. What we never have can’t leak from us."]]}
        today={{ text: "Today nobody here asks for papers. On testnet you confirm it yourself.", href: "/app/access", label: "See who can ask" }} />
    }><PapersScreen /></PapersGate>
  );
}
