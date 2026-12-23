import { Seal } from "./landing/Pictures";
import { Bar, Kv, Tag } from "./ui";

/** What a certificate will look like. Always marked as a sample until certificates are real. */
export const ProofCard = () => (
  <div className="cert proof"><div className="in">
    <div className="proofhead"><div><p>Certificate of holding</p><p className="d h34">Shariah Income Fund</p></div><Seal /></div>
    <p className="d yesbig">Yes</p>
    <p>Holds at least 1,000 USDT</p>
    <Kv rows={[["Exact amount", <Bar key="b" />], ["Can be read by", "The person you name"]]} />
    <p className="tags"><Tag>Sample</Tag></p>
  </div></div>
);
