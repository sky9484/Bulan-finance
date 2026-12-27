"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { type Abi, type Address, BaseError, ContractFunctionRevertedError, encodeDeployData, type Hash, type Hex, HttpRequestError, InsufficientFundsError, TimeoutError, toEventSelector, type TransactionReceipt } from "viem";
import { useAccount, useDeployContract, usePublicClient, useSendTransaction, useWriteContract } from "wagmi";
import { closeFlow, flowChose, type FlowChoice, type FlowStep, knowStep, laid, moveFlow, PLAIN, say, startFlow } from "./flow";
import { ASSETS_ASK, COINS_ASK } from "./live";
import { askSignIn } from "./look";
import { doesWhat } from "./plainly";
import { gasFor } from "./own";
import { getPrefs } from "./prefs";
import { clearRequest, noteRequest, openRequest, walletAnswered } from "./request";
import { CANT_CHECK, getSafety, movedToday, noteMoved, overLimit } from "./safety";
import { NotWhatYouSent, settled } from "./settled";
import { dollarsOut, needsPrices } from "./spend";
import { askTwice } from "./twice";
import { useWallet } from "./useWallet";
import { CHAIN } from "./wagmi";
import { venusMessage } from "./venus";
import { cantSend } from "./wallets";
import { zamaMessage } from "./zama";

export type TxState = {
  status: "idle" | "signing" | "pending" | "success" | "error";
  hash?: Hash;
  message?: string;
  /** Where we are when one action needs several signatures. */
  step?: { at: number; of: number; label: string };
  /** Set when an earlier request may still be open in their wallet. Call it once the person says it isn't. */
  release?: () => void;
};
export type Call = Parameters<ReturnType<typeof useWriteContract>["writeContractAsync"]>[0];
/** Publishing a contract. Only the setup screen does this. */
export type Publish = { abi: Abi; bytecode: Hex; args: readonly unknown[] };
/** Sending test BNB itself. No contract is involved. */
export type Send = { to: Address; value: bigint };
/** A free signature, with no transaction of its own. A later step carries it to the chain. */
export type Sign = { sign: () => Promise<unknown> };
/**
 * `venus` marks calls that report failure with a return code instead of reverting.
 * A private step has to be made just before it's signed, so `call` can be a function that gets the last step's receipt.
 * `wait` says what it's doing meanwhile. An empty one says nothing.
 */
export type Step = { label: string; call: Call | Send | Sign | ((last: TransactionReceipt | null) => Promise<Call | Publish | Send>); venus?: boolean; note?: string; wait?: string; /** Can already be tried before the steps ahead of it, so nothing is signed for something that would be refused. */ early?: boolean; /** Names this step's own line in the window, when several steps each move money. */ part?: string; /** Reads what really happened, and says it at the end. */ after?: (r: TransactionReceipt) => string | undefined };
/** Something to ask in the window before anything is signed. `steps` run last if it's left on, `first` runs first if it's on, `without` if it's off. `picked` hears what they chose. */
export type Choice = Omit<FlowChoice, "steps" | "first" | "without"> & { steps: Step[]; first?: Step[]; without?: Step[]; done?: string; picked?: (on: boolean) => void };
/** `done` is what to say when it worked. `title` is the whole action in a few words. */
export type Say = { title?: string; done?: string; choice?: Choice };

const isSign = (c: Step["call"]): c is Sign => typeof c === "object" && "sign" in c;
/** One plain line per step for the window that opens before your wallet does. */
export const stepNote = (s: Step) => {
  const does = "functionName" in s.call ? s.call.functionName : "";
  return s.note ?? (isSign(s.call) ? "Free. It’s a signature, so nothing moves yet." : does === "approve" ? "Permission for this exact amount. No money moves yet." : does === "enterMarkets" ? "Permission only. No money moves." : PLAIN);
};

const FRIENDLY: Record<string, string> = {
  NotEligible: "This wallet isn't approved for the fund yet. Confirm eligibility first.",
  OrderReused: "This order was already sent. Check Activity before you try again.",
  Slippage: "The unit price moved while you were confirming. Check the new figures and try again.",
  StaleNav: "The fund's unit price is out of date, so orders are paused until the manager posts a new one.",
  NoNav: "The fund has no unit price yet.",
  FaucetCooldown: "You already claimed test USDT in the last 24 hours.",
  ZeroAmount: "Enter an amount above zero.",
  NotPending: "This withdrawal is no longer waiting. It was paid or cancelled.",
  SelfCertifyDisabled: "You can't approve yourself here. The fund's compliance team does it.",
  ERC20InsufficientBalance: "Your wallet doesn't have enough of this token.",
  TooFewShares: "The vault’s share price moved while you were confirming. Nothing changed. Check the new figures and try again.",
  NotOneOfOurs: "Both Sides can’t use that fund. Nothing changed.",
  TooFewOrders: "Not enough wallets are in this batch yet, so it stays shut. That protects the ones that are.",
  StillOpen: "This batch is still taking orders. Try again when its time is up.",
  // The auditors' book, and Zama's own list behind it.
  NotAnAuditor: "Only an auditor Bulan accepts can ask.",
  NotYourList: "Only the wallet that runs the investor list can change who may ask.",
  StillAsking: "You already have a question open with this person. Finish that one first.",
  NotShared: "They aren’t sharing it right now, so there’s nothing to open.",
  NotYours: "That question isn’t yours to answer or close.",
  AlreadyOver: "That’s already done. We’re reading the list again.",
  BadRequest: "The auditors’ book didn’t take that. Check the wallet and what you picked.",
  TellThemFirst: "This country already has an auditor. They get their time to say something first, and then you can decide.",
  // Full-moon savings, the family book and the sealed papers.
  TooEarly: "It isn’t time yet. Wait until the moon is full, or until the counting time is over.",
  AlreadyCounted: "Somebody just counted these people in. We’re reading it again.",
  NotHere: "This wallet has nothing in full-moon savings.",
  NotOurCoin: "Full-moon savings only take sealed shares of the Stablecoin Vault.",
  TooBig: "There’s more in there than the contract can count safely, so it stopped. Nothing changed.",
  NotAPlace: "The interest can’t go there. A fund only sends units to a wallet it has approved.",
  NothingDue: "This was already paid out.",
  NotYet: "It’s too early for this step. The time is on the page.",
  NotNamed: "This wallet isn’t named in that plan.",
  AlreadyTaken: "Somebody in the family did this already. We’re reading it again.",
  BadPlan: "The family book didn’t take that. The parts have to come to 100%, with nobody in there twice.",
  NotAChecker: "This wallet doesn’t check papers for Bulan.",
  NotAsked: "They haven’t asked this wallet to check anything, or you haven’t looked yet.",
  OnlyOnce: "You already looked. If you need to see them again, they have to ask again.",
  Changed: "Their papers changed after you looked, so this check doesn’t count for them.",
  BadDate: "Pick a date in the future, two years away at most.",
  ExpirationDateInThePast: "That took a while, and the end date passed. Press Share again.",
  ExpirationDateAlreadySetToSameValue: "It’s already shared until exactly then.",
  AlreadyDelegatedOrRevokedInSameBlock: "That was very quick. Wait a second and press again.",
  NotDelegatedYet: "They can’t read it any more. Nothing was left to stop.",
  LastBatchNotDone: "The batch before this one isn’t finished. Open its total first.",
  NothingToReturn: "You have nothing in this batch any more.",
  NothingHere: "You have nothing in this batch any more.",
  NotReady: "Someone just did this step. We’re reading the batch again.",
  PriceMoved: "The vault’s price moved too much since this batch closed, so nobody is made to trade at it. Try again later. After a day, everyone can get their own money back.",
  WaitingForTrustee: "The trustee hasn’t paid yet. Try again after they do.",
  BatchUnexpectedState: "Someone just did this step. We’re reading the batch again.",
  BadReader: "Pick someone other than yourself.",
  NewerCopyExists: "A newer copy was saved from another device. Open that one first, so nothing is lost.",
  NothingSaved: "There’s no private copy to delete.",
  InvalidUnwrapRequest: "This was already finished. The money is in the wallet it was meant for.",
  NotAnApprovedDelegate: "Venus hasn’t seen your permission yet. Wait a moment and press again.",
  VenusSaidNo: "Venus said no to this, so nothing changed. Try a smaller amount, or try again later.",
  TooSmall: "That’s too little for Venus to count, so the vault didn’t take it. Put in a bit more.",
  LostOnTheWay: "Less arrived than was sent, so the vault undid everything. Nothing changed.",
  ERC4626ExceededMaxDeposit: "The vault can’t take that much right now. Try a smaller amount.",
  ERC4626ExceededMaxWithdraw: "That’s more than can come out right now. Take out less, or try again later.",
  ERC4626ExceededMaxRedeem: "That’s more than can come out right now. Take out less, or try again later.",
  SlippageExceeded: "The price moved while you were confirming. Nothing changed. Try again.",
  // What Venus answers when it won't lend that much.
  "math error": "Venus won’t lend that much right now. After a fast price move it counts your coins at their lowest recent price, so for a while it lends less. Try a smaller size, or wait a little.",
  InsufficientFundsToRepayFlashloan: "Selling your coin wouldn’t bring in enough to repay the loan. Nothing changed.",
  OperationCausesLiquidation: "This would put you over Venus’s limit, or another loan of yours needs this as backing. Nothing changed.",
  TokenSwapCallFailed: "Venus’s test swap couldn’t fill this. Try a smaller amount or another coin. Nothing changed.",
  "Price slippage check": "The pool’s price moved while you were confirming. Check the new amounts and try again.",
  CostsTooMuch: "A move would cost more than your limit now, so nothing changed. Wait, or allow more in Settings.",
  NotNow: "The pool’s price is jumping, so nothing changed. Try again in a few minutes.",
  STF: "PancakeSwap couldn’t take the coins. Check what’s in your wallet and try again.",
  "Transaction too old": "The pool refused this as too old. Check that this device’s clock is right, then try again.",
  BadSigner: "This wallet may not post this fund’s price.",
  BadNonce: "Someone just posted a price for this fund. We’re reading it again, so press once more.",
  NotNewer: "A newer price is already posted. We’re reading it again, so press once more.",
  JumpTooLarge: "That price moves too far in one go. Nothing changed.",
  UseRequestRedeem: "Fund units can't be sent to the fund contract. Use Withdraw instead.",
};

class Refused extends Error {}
class StillOpen extends Refused {
  constructor(readonly id: string, wallet: string) {
    super(`${wallet} may still have your last request open. Confirm or decline it there first, so nothing is sent twice.`);
  }
}
const VENUS_FAILURE = toEventSelector("Failure(uint256,uint256,uint256)");

export function explain(e: unknown): string {
  const zama = zamaMessage(e);
  if (zama) return zama;
  if (e instanceof Error && e.name === "ConnectorAccountNotFoundError") return "Your wallet switched to another account, so nothing was sent. Check which one is in use, then start again.";
  if (e instanceof BaseError) {
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (revert instanceof ContractFunctionRevertedError && revert.data?.errorName) {
      // A plain Solidity error carries its reason as text, and its name is only ever "Error".
      const why = revert.data.errorName === "Error" ? String(revert.data.args?.[0] ?? "") : revert.data.errorName;
      if (/allowance/i.test(why)) return "This page was a moment behind your wallet. We’re reading it again, so press once more.";
      return FRIENDLY[why] ?? `BNB Chain refused this${why ? `: ${why.replace(/\.$/, "")}` : ""}.`;
    }
    // Some contracts refuse without a word. It's nearly always a price that moved since the page last looked.
    if (revert) return "BNB Chain refused this without saying why. The price may have just moved. Check the figures and press again.";
    if (/rejected|denied/i.test(e.shortMessage)) return "You declined it. Nothing was sent.";
    if (/insufficient funds/i.test(e.shortMessage) || e.walk((x) => x instanceof InsufficientFundsError)) return "This wallet needs a little test BNB for the network fee. The Money page shows how to get some.";
    if (/chain/i.test(e.name) && /match/i.test(e.shortMessage + e.name)) return OTHER_NET;
    return e.shortMessage;
  }
  return e instanceof Error ? e.message : "Something went wrong.";
}

/** Did Venus say no? Checks a dry run's return value, which is a code or a list of codes. */
export function venusRefusal(result: unknown): string {
  const codes = Array.isArray(result) ? result : [result];
  for (const c of codes) if (typeof c === "bigint" && c !== 0n) return venusMessage(c);
  return "";
}

const OTHER_NET = "Your wallet is on another network. Switch to BNB Chain testnet and try again.";

/** What a request takes out of the wallet, in dollars. It only asks for prices when it needs one. */
async function weigh(qc: QueryClient, me: Address, call: unknown): Promise<number | null> {
  if (!needsPrices(me, call)) return dollarsOut(me, call, () => undefined);
  const all = await Promise.all([ASSETS_ASK, COINS_ASK].map((q) => qc.fetchQuery({ ...q, staleTime: 120_000 } as never).then((r) => (r as { quotes: { ticker: string; price?: number | null }[] }).quotes, () => [])));
  return dollarsOut(me, call, (sym) => all.flat().find((q) => q.ticker === sym)?.price ?? undefined);
}

/** Try the call without sending it, so a doomed transaction never reaches the wallet or costs a fee. */
export function useTx() {
  const { address, chainId } = useAccount(), { inside, name, canSend } = useWallet();
  const { writeContractAsync } = useWriteContract();
  const { deployContractAsync } = useDeployContract();
  const { sendTransactionAsync } = useSendTransaction();
  const client = usePublicClient({ chainId: CHAIN.id });
  const [state, setState] = useState<TxState>({ status: "idle" });
  const busy = useRef(false);
  const qc = useQueryClient();

  const runAll = useCallback(
    async (steps: Step[], words: Say = {}): Promise<TransactionReceipt | null> => {
      if (busy.current || steps.length === 0 || !client) return null;
      // Looking around without a wallet: there's nothing to sign with yet.
      if (!address) { askSignIn(); return null; }
      if (!canSend) { say(cantSend(name), "warn"); return null; }
      busy.current = true;
      const title = words.title ?? steps[steps.length - 1].label;
      // Their own limits. Going past one takes a second yes from the wallet, once for the whole action.
      const rules = getSafety(address), limited = rules.perMove > 0 || rules.perDay > 0, before = limited ? movedToday(address) : 0;
      let past = false, moved = 0;
      const within = async (usd: number | null) => {
        const why = past || !limited ? null : overLimit(rules, usd === null ? null : moved + usd, before);
        if (why) past = await askTwice({ title: why === CANT_CHECK ? "Your limit can’t check this one" : "This goes past your own limit", text: why, yes: "Let this one through", no: "Stop here", kind: "safety", lines: [`Let this one go past my limit: ${title}.`] });
        return !why || past;
      };
      if (limited) {
        const known = await Promise.all(steps.map((s) => (typeof s.call === "function" || isSign(s.call) ? 0 : weigh(qc, address, s.call))));
        if (!(await within(known.some((x) => x === null) ? null : known.reduce<number>((t, x) => t + x!, 0)))) { busy.current = false; return null; }
      }
      const shown = (s: Step): FlowStep => ({ label: s.label || title, note: stepNote(s), does: typeof s.call === "function" || isSign(s.call) ? undefined : doesWhat(address, s.call), free: isSign(s.call), part: s.part });
      const { choice } = words, yes = await startFlow({ title, done: words.done, steps: steps.map(shown), choice: choice && { on: choice.on, name: choice.name, yes: choice.yes, no: choice.no, steps: choice.steps.map(shown), first: choice.first?.map(shown), without: choice.without?.map(shown) } }, getPrefs().review);
      if (!yes) { busy.current = false; return null; }
      const chose = !!choice && flowChose(), all = laid(steps, choice && { ...choice, on: chose }).steps;
      choice?.picked?.(chose);
      if (chose && choice.done) moveFlow({ done: choice.done });
      let last: TransactionReceipt | null = null;
      // A browser wallet can hold a request after a reload, so we keep a note of it. The wallet inside Bulan can't, and always asks anyway.
      const keepNote = !inside;
      let note = "";
      try {
        setState({ status: "signing" });
        const sent = address ? await client.getTransactionCount({ address }) : 0;
        const open = address && keepNote ? openRequest(address) : null;
        if (address && open) {
          if (sent <= open.nonce) throw new StillOpen(open.id, name);
          clearRequest(address, open.id);
          throw new Refused("Something was sent from this wallet after your last request here. Check your balance first, then press again if you still want this.");
        }
        let out = 0; // how many transactions this run has sent
        const ahead = all.find((s) => s.early);
        if (ahead && ahead !== all[0] && !isSign(ahead.call)) {
          moveFlow(ahead.wait ? { phase: "sealing", at: 0, hash: undefined, message: ahead.wait } : { phase: "checking", at: 0, hash: undefined });
          const call = typeof ahead.call === "function" ? await ahead.call(null) : ahead.call;
          if ("functionName" in call) await client.simulateContract({ ...call, account: address } as Parameters<typeof client.simulateContract>[0]);
        }
        for (const [i, s] of all.entries()) {
          const step = { at: i + 1, of: all.length, label: s.label };
          setState({ status: "signing", step });
          // A wallet on another network refuses to sign for this one, in words only a developer would understand.
          if (isSign(s.call) && chainId !== CHAIN.id) throw new Refused(OTHER_NET);
          if (isSign(s.call)) { moveFlow({ phase: "signing", at: i, hash: undefined }); await s.call.sign(); continue; }
          let call: Call | Publish | Send;
          if (typeof s.call === "function") {
            if (s.wait !== "") moveFlow({ phase: "sealing", at: i, hash: undefined, message: s.wait });
            call = await s.call(last);
            knowStep(i, doesWhat(address, call, sent + out));
          } else call = s.call;
          const takes = limited ? await weigh(qc, address, call) : 0;
          if (!(await within(takes))) throw new Refused("You stopped it at your own limit. Nothing more was sent.");
          moveFlow({ phase: "checking", at: i, hash: undefined });
          let gas: bigint | undefined;
          const dryRun = async () => {
            if ("bytecode" in call) { gas = gasFor(await client.estimateGas({ account: address, data: encodeDeployData(call) })); return; }
            if (!("functionName" in call)) {
              const to = (call as Send).to;
              // Some contracts can't take plain BNB. A wallet always can, so this is the only thing it can be when the money and the network are fine.
              await client.estimateGas({ account: address, to, value: call.value }).catch(async (e: unknown) => { throw e instanceof BaseError && !/insufficient funds/i.test(e.message) && !e.walk((x) => x instanceof HttpRequestError || x instanceof TimeoutError) && (await client.getCode({ address: to })) ? new Refused("That address is a contract that can’t take test BNB. Nothing was sent.") : e; });
              return;
            }
            const { result } = await client.simulateContract({ ...call, account: address } as Parameters<typeof client.simulateContract>[0]);
            const no = s.venus ? venusRefusal(result) : "";
            if (no) throw new Refused(no);
          };
          // A public RPC node can lag a block or two behind the step we just waited for, so later steps get retries.
          for (let tries = last ? 4 : 0; ; tries--) {
            try {
              await dryRun();
              break;
            } catch (e) {
              if (tries <= 0) throw e;
              await new Promise((r) => setTimeout(r, 1500));
            }
          }
          if (address && keepNote) note = noteRequest(address, sent + out);
          moveFlow({ phase: "signing" });
          // Everything above was worked out for this wallet. If another one was picked meanwhile, it must not sign it.
          const hash = "bytecode" in call ? await deployContractAsync({ ...call, account: address, chainId: CHAIN.id, gas }) : !("functionName" in call) ? await sendTransactionAsync({ account: address, to: (call as Send).to, value: call.value, chainId: CHAIN.id }) : await writeContractAsync({ ...call, account: address, chainId: CHAIN.id } as Call);
          setState({ status: "pending", hash, step });
          moveFlow({ phase: "pending", hash });
          try { last = await settled(client, hash); } catch (e) { if (e instanceof NotWhatYouSent && address) clearRequest(address, note); throw e instanceof NotWhatYouSent ? new Refused(e.message) : e; }
          out++;
          if (address) clearRequest(address, note);
          if (last.status !== "success") throw new Refused("This transaction failed on BNB Chain and only cost the network fee. Check your balance before you try again.");
          if (s.venus && last.logs.some((l) => l.topics[0] === VENUS_FAILURE)) throw new Refused(venusMessage(1n));
          if (takes) { moved += takes; noteMoved(address, takes); }
          const news = s.after?.(last);
          if (news) moveFlow({ done: news });
        }
        setState({ status: "success", hash: last?.transactionHash });
        moveFlow({ phase: "success", hash: last?.transactionHash });
        return last;
      } catch (e) {
        // Keep the note when the wallet never answered: its window may still be open.
        if (address && note && walletAnswered(e)) clearRequest(address, note);
        // Another tab may have moved the money, so read the wallet again before the next try.
        void qc.invalidateQueries();
        const release = address && e instanceof StillOpen ? () => { clearRequest(address, e.id); setState({ status: "idle" }); closeFlow(); } : undefined;
        setState((s) => ({ status: "error", hash: s.status === "pending" ? s.hash : undefined, message: explain(e), step: s.step, release }));
        moveFlow({ phase: "error", message: explain(e), release });
        return null;
      } finally {
        busy.current = false;
      }
    },
    [address, canSend, chainId, client, deployContractAsync, inside, name, qc, sendTransactionAsync, writeContractAsync],
  );
  const run = useCallback((call: Call, label = "", words?: Say) => runAll([{ label, call }], words), [runAll]);
  const reset = useCallback(() => setState({ status: "idle" }), []);
  // "Done" and its link belong to the wallet that sent it, so they go when another one comes in.
  useEffect(() => { if (!busy.current) reset(); }, [address, reset]);
  return { state, run, runAll, reset, busy: state.status === "signing" || state.status === "pending" };
}
