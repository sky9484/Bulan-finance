"use client";
import Link from "next/link";
import { useAccount } from "wagmi";
import { SHORT } from "@/lib/brand";
import { explorer } from "@/lib/deployment";
import { fmtAmount } from "@/lib/format";
import { FREE_FEES } from "@/lib/free";
import { useInside } from "@/lib/useDoor";
import { useSwap } from "@/lib/useSwap";
import { useVenus } from "@/lib/useVenus";
import { askSignIn } from "@/lib/look";
import { AnyCoin } from "./AnyCoin";
import { GetPaid } from "./GetPaid";
import { CopyButton } from "./CopyButton";
import { FaucetButton } from "./FaucetButton";
import { Icon } from "./icons";
import type { IsoName } from "@/lib/art";
import { Iso } from "./Marks";
import { Mine, Msg, Skel, StatusTag } from "./ui";
import { TestTokenButton, units } from "./venusParts";

/** Your wallet is the account. This half of Money shows its address, what's in it, and every way to fill it. */
export function AddScreen() {
  const { address } = useAccount(), s = useSwap(), v = useVenus(), inside = useInside();
  const held = s.data?.held;
  const fresh = () => { void s.refetch(); void v.refetch(); };
  const rows: [IsoName, string, string, string | null, React.ReactNode][] = [
    ["add", "tBNB", "Pays network fees", held ? fmtAmount(held.tBNB, 18, 4) : null, <a key="f" className="btn line sm full" href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer"><Icon name="Drop" />Get test BNB</a>],
    ["vault", "USDT for funds", "Called tUSDT. For funds, Both Sides and the Stablecoin Vault", held ? fmtAmount(held.tUSDT) : null, <FaucetButton key="f" onDone={fresh} />],
    ["lend", "USDC", "For lending, Multiply and the USDC Vault", held ? units(held.USDC) : null, <TestTokenButton key="f" asset="USDC" onDone={fresh} />],
    ["lend", "USDT for Venus", "A different test coin. Only for lending and borrowing", v.ready ? units(v.markets.USDT.wallet) : null, <TestTokenButton key="f" asset="USDT" onDone={fresh} />],
  ];
  return (
    <div className="gap">
      <div className="g2">
        <div className="gap">
        <section className="panel gap s">
          <div className="sh"><h2>Your wallet</h2><StatusTag s="Testnet" /></div>
          <p>This is your account here. Send BNB testnet coins to it from anywhere.</p>
          {address ? <div className="addr" data-guide="address"><code>{address}</code><CopyButton text={address} said="Address copied" /><a className="btn line sm" href={`${explorer}/address/${address}`} target="_blank" rel="noreferrer">BscScan</a></div>
            : <div className="addr" data-guide="address"><p>Your address shows here once you sign in.</p><button type="button" className="btn sm" onClick={askSignIn}><Icon name="Wallet" />Sign in</button></div>}
          <Msg icon={<Icon name="Wallet" />}>{!address ? <>Your own wallet is your account here. {SHORT} never holds your money.</> : inside ? <>This wallet opens when you sign in. What’s in it is what you can use here, and a backup lets you use it anywhere else.</> : <>There’s no second wallet to fill inside {SHORT}. What’s in your own wallet is what you can use here.</>}</Msg>
          <ul className="held" data-guide="get">
            {rows.map(([art, name, what, amount, get]) => (
              <li key={name}><Iso name={art} size={40} /><div><b>{name}</b><small>{what}</small></div><span className="amt">{amount === null ? <Skel /> : <Mine>{amount}</Mine>}</span><div className="get">{get}</div></li>
            ))}
          </ul>
          {held?.tBNB === 0n && <p className="note">{inside && FREE_FEES ? "You can start without test BNB. The window shows when a fee is paid for you." : "BNB’s faucet only gives to a wallet that already holds a little real BNB. If yours doesn’t, send it some test BNB from another wallet."}</p>}
          <p className="note">These are test coins with no value. Need a different one? <Link href="/app/swap">Swap it</Link>.</p>
        </section>
        <GetPaid />
        </div>
        <AnyCoin />
      </div>
    </div>
  );
}

