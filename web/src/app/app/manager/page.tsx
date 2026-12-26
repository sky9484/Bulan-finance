import { InterestDesk } from "@/components/InterestDesk";
import { PayDesk } from "@/components/PayDesk";
import { PriceDesk } from "@/components/PriceDesk";
import { AuditorList } from "@/components/private/AuditorList";
import { BatchTable } from "@/components/private/BatchTable";
import { Cert, Drawing, StatusTag } from "@/components/ui";
import { Art } from "@/lib/art";
import { LIVE } from "@/lib/sealed";

/** What a manager does here, in the order of a working day. `next` marks what isn't built yet. */
const DAY: { what: string; how: string; next?: boolean }[] = [
  { what: "Post the unit price", how: "Signed in the manager’s own wallet. Old, repeated or odd prices are refused." },
  { what: "Pay withdrawals", how: "Straight to each person, at that day’s price. Their units are burned." },
  { what: "Open one total per batch", how: "Sealed orders are added up while still sealed. Only the sum opens.", next: !LIVE },
  { what: "Pay the trustee once", how: "The whole batch goes over in one payment.", next: !LIVE },
  { what: "Keep the register", how: "See the holders of your own fund, and nobody else’s.", next: true },
];

export default function ManagerPage() {
  return (
    <div className="gap">
      <PriceDesk />
      <PayDesk />
      <InterestDesk />
      <BatchTable />
      <AuditorList />
      <div className="g2">
        <Cert><Drawing svg={Art.step.batch()} className="next-art" /><h2 className="h34">Many sealed orders. One total opens.</h2></Cert>
        <section className="panel gap s">
          <h2>A manager’s day</h2>
          <ol className="does">{DAY.map((d) => <li key={d.what}><b>{d.what}</b>{d.next && <> <StatusTag s="Coming next" /></>}<p>{d.how}</p></li>)}</ol>
        </section>
      </div>
      <p className="note">On testnet the funds are demos. They hold nothing, and our team posts their prices.</p>
    </div>
  );
}
