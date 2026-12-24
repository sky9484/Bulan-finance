import { ComingNext } from "@/components/ComingNext";
import { CertificatesScreen } from "@/components/private/CertificatesScreen";
import { PrivateGate } from "@/components/private/parts";
import { ProofCard } from "@/components/ProofCard";
import { Art } from "@/lib/art";

export default function CertificatesPage() {
  return (
    <PrivateGate soon={
      <ComingNext art={Art.icon.prove()} lead="Prove you hold enough. Keep the number."
        does={[["Name a figure and a person", "A landlord, a lender or a business partner."], ["The contract checks", "It compares your sealed balance with the figure, at the day’s price."], ["They get yes or no", "Only the person you name can open the answer. Your amount stays sealed."]]}
        today={{ text: "Certificates need a sealed balance, so that comes first.", href: "/app/markets", label: "See the funds" }}>
        <div className="g2"><ProofCard /><section className="panel"><h2>Good to know</h2><p>A certificate is true at the moment it’s issued. Once someone has read it, it can’t be taken back.</p></section></div>
      </ComingNext>
    }><CertificatesScreen /></PrivateGate>
  );
}
