import Link from "next/link";
import { Wordmark } from "../Logo";

export const Foot = () => (
  <footer><div className="wrap"><span className="brand"><Wordmark size={34} /></span><p>Testnet demo. Test tokens have no value, and nothing here is an offer or advice.</p><Link href="/legal">Legal</Link></div></footer>
);
