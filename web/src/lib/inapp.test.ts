import { beforeEach, describe, expect, it, vi } from "vitest";
import { type Address, createWalletClient, custom, encodeFunctionData, getContractAddress, type Hex, maxUint256, numberToHex, parseAbi, parseTransaction, stringToHex, type TransactionSerializedLegacy, UserRejectedRequestError, verifyMessage, verifyTypedData } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { erc20Abi, mockUsdtAbi, oracleAbi, registryAbi, routerAbi, vaultAbi } from "./abi";
import { deployment } from "./deployment";
import { answerAsk, type Exact, getAsk, getDoor, inApp, isAsking, setDoor, type Signer } from "./inapp";
import { doesWhat, knowPool, knowSide, madeBy, nameOf, plainCall, plainTyped, type Typed, WORDS } from "./plainly";
import { BUNDLER, bundlerAbi, priceMessage, submitCall, together } from "./prices";
import { ACL, aclAbi, deskAbi, memoryAbi, sealedAbi } from "./sealed";
import { textFor } from "./signText";
import { COINS, routerAbi as pancakeAbi, ROUTER } from "./swap";
import { ONE_CLICK, oneClickAbi } from "./leverage";
import { COMPTROLLER, comptrollerAbi, LOOP_COINS, testTokenAbi, VENUS, vTokenAbi } from "./venus";

/** Someone who pays the network fee, or nobody. */
const payer = vi.hoisted(() => ({ name: null as string | null, changesMind: false, got: [] as string[] }));
vi.mock("./free", () => ({
  freeFor: async () => payer.name,
  sendFree: async (signed: string) => { if (payer.changesMind) throw new Error("no"); payer.got.push(signed); return `0x${"cd".repeat(32)}`; },
}));

const me = privateKeyToAccount(generatePrivateKey()), other = privateKeyToAccount(generatePrivateKey());
const fund = deployment.funds[0], usdt = 10n ** 18n;
const approveFund = (n = 100n * usdt, who: Address = fund.router) => encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [who, n] });

/** The third and fourth contracts this wallet ever published, and the call that joins them. */
const made = (n: number) => getContractAddress({ from: me.address, nonce: BigInt(n) }), setup = parseAbi(["function setExitDesk(address desk)"]), join = (desk: Address) => encodeFunctionData({ abi: setup, args: [desk] });

describe("saying what a request does, from the request alone", () => {
  const say = (to: Address, data: Hex, value = 0n) => plainCall({ from: me.address, to, data, value });
  it("reads a permission, an order and a swap", () => {
    expect(say(deployment.stable, approveFund())).toEqual({ action: "Let a contract take coins", place: "Test USDT", lines: [["Contract", fund.name], ["Up to", "100 USDT"]], warn: undefined });
    expect(say(fund.router, encodeFunctionData({ abi: routerAbi, functionName: "subscribe", args: [100n * usdt, 97n * usdt + 1n, `0x${"11".repeat(32)}`] })).lines).toEqual([["You pay", "100 USDT"], ["You get at least", "97.000000… units"]]);
    const swap = say(ROUTER, encodeFunctionData({ abi: pancakeAbi, functionName: "swapExactETHForTokens", args: [5n * usdt, [COINS.tBNB.address, COINS.tUSDT.address], me.address, 9n] }), usdt / 100n);
    expect(swap).toMatchObject({ action: "Swap", place: "PancakeSwap", lines: [["You give", "0.01 test BNB"], ["You get at least", "5 USDT"]], warn: undefined });
  });
  it("counts each coin in its own units", () => {
    expect(say(deployment.vault, encodeFunctionData({ abi: vaultAbi, functionName: "redeem", args: [600n * 10n ** 24n, me.address, me.address] })).lines).toEqual([["You give back", "600 vault shares"]]);
    expect(say(VENUS.USDC.vToken, encodeFunctionData({ abi: vTokenAbi, functionName: "mint", args: [500n * 10n ** 6n] })).lines).toEqual([["You save", "500 USDC"]]);
    expect(say(VENUS.USDT.vToken, encodeFunctionData({ abi: vTokenAbi, functionName: "redeem", args: [25n * 10n ** 8n] })).lines).toEqual([["You give back", "25 Venus USDT savings"]]);
  });
  it("warns about no limit, a stranger, another wallet and unreadable code", () => {
    expect(say(deployment.stable, approveFund(maxUint256)).warn).toMatch(/no limit/);
    expect(say(deployment.stable, approveFund(1n, other.address)).warn).toMatch(/isn’t on Bulan’s list/);
    expect(say(other.address, approveFund()).warn).toMatch(/isn’t on Bulan’s list/);
    const away = say(deployment.vault, encodeFunctionData({ abi: vaultAbi, functionName: "redeem", args: [usdt, other.address, me.address] }));
    expect(away.warn).toMatch(/another wallet/); expect(away.lines).toContainEqual(["Goes to", other.address]);
    expect(say(deployment.stable, "0xdeadbeef")).toMatchObject({ action: "Something we can’t read" });
    expect(say(other.address, "0x", usdt)).toMatchObject({ action: "Send test BNB", lines: [["Amount", "1 test BNB"], ["To", other.address]] });
  });
  it("shows in full who takes, gets or reads something, because a look-alike address matches the ends", () => {
    knowSide({ money: made(91), funds: {} } as never);
    const box = `0x${"11".repeat(32)}`, sealed = (functionName: string, args: unknown[]) => say(made(91), encodeFunctionData({ abi: sealedAbi, functionName, args } as never)).lines;
    expect(sealed("confidentialTransfer", [other.address, box, "0x"])).toContainEqual(["To", other.address]);
    expect(sealed("issueCertificate", [other.address, box, "0x"])).toContainEqual(["Who may read the answer", other.address]);
    expect(say(ACL, encodeFunctionData({ abi: aclAbi, functionName: "delegateForUserDecryption", args: [other.address, made(91), 1_800_000_000n] } as never)).lines).toContainEqual(["Who may read", other.address]);
    expect(say(deployment.stable, approveFund(1n, other.address)).lines).toContainEqual(["Contract", other.address]);
    expect(say(other.address, approveFund()).lines[0]).toEqual(["Contract", other.address]);
  });
  it("warns about a coin that isn’t on the list, but first about money going to someone else", () => {
    const swap = (to: Address, coin: Address) => say(ROUTER, encodeFunctionData({ abi: pancakeAbi, functionName: "swapExactTokensForTokens", args: [usdt, 1n, [deployment.stable, coin], to, 9n] })).warn;
    expect(swap(me.address, COINS.BUSD.address)).toBeUndefined();
    expect(swap(me.address, other.address)).toMatch(/One of these coins/);
    expect(swap(other.address, other.address)).toMatch(/another wallet/);
  });
  it("reads a loop: what goes in, what is lent, what is bought and what comes back", () => {
    const loop = (functionName: string, args: unknown[]) => say(ONE_CLICK, encodeFunctionData({ abi: oneClickAbi, functionName, args } as never)), U = 10n ** 6n, btc = LOOP_COINS.BTC.vToken, usdc = VENUS.USDC.vToken;
    expect(loop("enterLeverageFromBorrow", [btc, usdc, 100n * U, 150n * U, 11n * 10n ** 13n, "0x1234"])).toEqual({ action: "Open a loop", place: "Venus one-click", lines: [["You put in", "100 USDC"], ["Venus lends you", "150 USDC"], ["It buys and saves at least", "0.00011 BTC"]], warn: undefined });
    expect(loop("exitLeverage", [btc, 10n ** 14n, usdc, 150n * U, 200n * U, "0x1234"]).lines).toEqual([["It sells", "0.0001 BTC"], ["For at least", "200 USDC"], ["It repays up to", "150 USDC"], ["What’s left", "Comes to your wallet"]]);
    expect(loop("enterSingleAssetLeverage", [usdc, 100n * U, 50n * U]).lines).toEqual([["You put in", "100 USDC"], ["Venus lends you", "50 USDC"], ["It saves", "150 USDC"]]);
    expect(loop("exitSingleAssetLeverage", [usdc, 50n * U]).warn).toBeUndefined();
    expect(loop("enterLeverageFromBorrow", [other.address, usdc, U, U, 1n, "0x"]).warn).toMatch(/One of these coins/);
  });
  it("warns when a permission to borrow in your name goes to anyone but Venus's own contract", () => {
    const may = (who: Address, yes: boolean) => say(COMPTROLLER, encodeFunctionData({ abi: comptrollerAbi, functionName: "updateDelegate", args: [who, yes] }));
    expect(may(ONE_CLICK, true)).toMatchObject({ action: "Let a contract act for you", warn: undefined });
    expect(may(ONE_CLICK, true).lines[0]).toEqual(["Contract", "Venus one-click"]);
    expect(may(other.address, true).warn).toMatch(/borrow in your name/); expect(may(other.address, true).lines[0]).toEqual(["Contract", other.address]);
    expect(may(other.address, false)).toMatchObject({ action: "Take back a permission", warn: undefined });
  });
  const signed = deployment.funds.map((f, i) => ({ oracle: f.oracle, update: { nav: (10_004n + BigInt(i)) * 10n ** 14n, asOf: 1_798_000_000n, nonce: 6n }, signature: `0x${"11".repeat(65)}` as Hex }));
  const carried = (all: typeof signed, change: (c: { target: Address; allowFailure: boolean; callData: Hex }) => object = () => ({})) => encodeFunctionData({ abi: bundlerAbi, functionName: "aggregate3", args: [together(all).args[0].map((c) => ({ ...c, ...change(c) }))] });
  it("reads a fund’s new price, one or several", () => {
    expect(say(signed[0].oracle, encodeFunctionData(submitCall(signed[0])))).toEqual({ action: "Post a fund’s price", place: `${fund.name} price`, lines: [["One unit costs", "1.0004 USDT"], ["Dated", "23 Dec 2026"]], warn: undefined });
    expect(say(BUNDLER, carried(signed))).toEqual({ action: "Post 3 unit prices", place: "Multicall3", lines: deployment.funds.map((f, i) => [f.name, `1.000${4 + i}`]), warn: undefined });
  });
  it("warns when something else rides along with the prices", () => {
    const odd = /can’t tell what all of this does/;
    expect(say(BUNDLER, carried(signed, () => ({ allowFailure: true }))).warn).toMatch(odd); expect(say(BUNDLER, carried(signed), 1n)).toMatchObject({ warn: expect.stringMatching(odd), lines: expect.arrayContaining([["Also sends", expect.any(String)]]) });
    expect(say(BUNDLER, carried(signed, (c) => (c.target === signed[2].oracle ? { target: deployment.stable, callData: approveFund() } : {}))).warn).toMatch(odd); expect(say(BUNDLER, carried([])).warn).toMatch(odd);
  });
  it("reads the trustee’s payment and the vault’s interest", () => {
    expect(say(fund.router, encodeFunctionData({ abi: routerAbi, functionName: "settleRedemption", args: [`0x${"ab".repeat(32)}`] }))).toEqual({ action: "Pay a withdrawal", place: fund.name, lines: [["You pay", "Today’s price for the units they gave back"], ["Never more than", "The amount you allowed before this"]], warn: undefined });
    const interest = (from: string) => say(deployment.vault, encodeFunctionData({ abi: vaultAbi, functionName: "accrue", args: [3n * usdt, 312n, from] }));
    expect(interest("DefiLlama 9f3a6015-5045-4471-ba65-ad3dc7c38269 @ 2026-12-25T06:00:00.000Z")).toMatchObject({ action: "Add interest to the vault", lines: [["You pay in", "3 USDT"], ["The rate it notes", "3.12% a year"], ["From", "DefiLlama, 25 Dec 2026"]] });
    // Anything it doesn’t know by shape is shown as it is.
    for (const odd of ["DefiLlama", "", "DefiLlama 9f3a6015-5045-4471-ba65-ad3dc7c38269 @ yesterday"]) expect(interest(odd)).toMatchObject({ lines: expect.arrayContaining([["From", odd]]) });
  });
  it("never lets a contract that takes no coins look like a safe place to approve them", () => {
    for (const who of [BUNDLER, signed[0].oracle, deployment.registry]) expect(say(deployment.stable, approveFund(1n, who)).warn, who).toMatch(/never needs your coins/);
  });
  it("has words for everything our contracts can do", () => {
    const all = [oracleAbi, bundlerAbi, erc20Abi, mockUsdtAbi, registryAbi, routerAbi, vaultAbi, aclAbi, deskAbi, memoryAbi, sealedAbi, pancakeAbi, comptrollerAbi, oneClickAbi, testTokenAbi, vTokenAbi].flatMap((abi) => [...abi] as { type: string; name?: string; stateMutability?: string }[]);
    const acts = all.filter((x) => x.type === "function" && !["view", "pure"].includes(x.stateMutability!)).map((x) => x.name!);
    expect(acts.length).toBeGreaterThan(30); expect(acts.filter((n) => !WORDS[n])).toEqual([]);
  });
  it("knows the contracts this wallet published itself, and no others", () => {
    const joined = (to: Address, desk: Address, sent: number) => plainCall({ from: me.address, to, data: join(desk) }, madeBy(me.address, sent));
    expect(joined(made(2), made(3), 5)).toMatchObject({ action: "Join two of your contracts", warn: undefined });
    expect(joined(made(2), other.address, 5).warn).toMatch(/isn’t one you published/);
    expect(joined(other.address, made(3), 5)).toMatchObject({ action: "Something we can’t read", warn: expect.stringMatching(/isn’t on Bulan’s list/) });
    expect(joined(made(9), made(3), 5).action).toBe("Something we can’t read");
  });
  it("says so in the window before MetaMask too", () => {
    const call = { address: made(2), abi: setup, functionName: "setExitDesk", args: [made(3)] };
    expect(doesWhat(me.address, call, 5)).toMatchObject({ action: "Join two of your contracts", warn: undefined, known: false });
    expect(doesWhat(me.address, { ...call, address: other.address }, 5)?.warn).toMatch(/isn’t on Bulan’s list/);
    expect(doesWhat(me.address, call)?.warn).toMatch(/isn’t on Bulan’s list/);
  });
  it("keeps the first name it learned for a contract", () => {
    knowPool(deployment.stable, "Something else"); expect(nameOf(deployment.stable)).toBe("Test USDT");
    knowPool(other.address, "A pool"); knowPool(other.address, "Another pool"); expect(nameOf(other.address)).toBe("A pool");
  });
  it("never claims to know a sealed figure", () => {
    const d = encodeFunctionData({ abi: sealedAbi, functionName: "confidentialTransfer", args: [other.address, `0x${"22".repeat(32)}`, "0x"] });
    expect(JSON.stringify(plainCall({ from: me.address, to: other.address, data: d }))).not.toMatch(/2222/);
  });
});

const permit = (over: Partial<Typed> = {}): Typed => ({ domain: { name: "Decryption", version: "1", chainId: 97, verifyingContract: other.address } as Typed["domain"], primaryType: "UserDecryptRequestVerification", types: { UserDecryptRequestVerification: [{ name: "publicKey", type: "bytes" }, { name: "contractAddresses", type: "address[]" }, { name: "startTimestamp", type: "uint256" }, { name: "durationDays", type: "uint256" }, { name: "extraData", type: "bytes" }] }, message: { publicKey: "0x00", contractAddresses: [deployment.stable], startTimestamp: "1", durationDays: "30", extraData: "0x00" }, ...over });
describe("signing a message", () => {
  it("explains Zama’s permission, and nothing else", () => {
    expect(plainTyped(permit())).toMatchObject({ action: "Read your own sealed amounts", lines: [["What", "Test USDT"], ["For", "30 days, in this browser only"]] });
    expect(plainTyped(permit({ primaryType: "Permit" }))).toBeNull();
    expect(plainTyped(permit({ domain: { name: "Test USDT" } }))).toBeNull();
  });
  it("explains a manager’s price, for our own funds on this network only", () => {
    const price = (oracle: Address, chain = 97) => JSON.parse(JSON.stringify(priceMessage(chain, oracle, { nav: 1_000_400_000_000_000_000n, asOf: 1_798_000_000n, nonce: 6n }), (_, v) => (typeof v === "bigint" ? String(v) : v))) as Typed;
    expect(plainTyped(price(fund.oracle))).toEqual({ action: "Sign a fund’s unit price", place: fund.name, lines: [["One unit costs", "1.0004 USDT"], ["Dated", "23 Dec 2026"]] });
    expect(plainTyped(price(other.address))).toBeNull(); expect(plainTyped(price(fund.oracle, 56))).toBeNull(); expect(plainTyped({ ...price(fund.oracle), primaryType: "Permit" })).toBeNull();
  });
});

describe("the wallet inside Bulan", () => {
  const sent: string[] = [], chain = { id: 97, name: "t", nativeCurrency: { name: "BNB", symbol: "tBNB", decimals: 18 }, rpcUrls: { default: { http: ["http://x"] } } };
  let funds = usdt, signs: Exact[] = [];
  const answers: Record<string, () => unknown> = { eth_estimateGas: () => numberToHex(100_000), eth_gasPrice: () => numberToHex(10n ** 8n), eth_getBalance: () => numberToHex(funds), eth_getTransactionCount: () => numberToHex(7), eth_chainId: () => "0x61", eth_getCode: () => "0x" };
  const transport = () => ({ config: { key: "t", name: "t", type: "t", retryCount: 0 }, request: async ({ method, params }: { method: string; params?: unknown[] }) => { if (method === "eth_sendRawTransaction") { sent.push(params![0] as string); return `0x${"ab".repeat(32)}`; } if (!answers[method]) throw new Error(method); return answers[method](); } });
  const connector = inApp()({ chains: [chain], transports: { 97: transport }, emitter: { emit: vi.fn() } } as never);
  const signer = (change: (t: Exact) => Exact = (t) => t, by = me): Signer => ({ address: me.address, who: "", backUp: async () => {}, signTyped: (d) => by.signTypedData(d as never), signText: (message) => by.signMessage({ message }), signTransaction: (t) => { signs.push(t); return by.signTransaction({ type: "legacy", ...change(t) }); } });
  const ask = async (method: string, params: unknown[]) => ((await connector.getProvider()) as { request(a: unknown): Promise<unknown> }).request({ method, params });
  const buy = { from: me.address, to: deployment.stable, data: approveFund() };
  const asked = async () => { await vi.waitFor(() => expect(isAsking()).toBe(true)); };
  beforeEach(() => { sent.length = 0; signs = []; funds = usdt; Object.assign(payer, { name: null, changesMind: false, got: [] }); answers.eth_getTransactionCount = () => numberToHex(7); delete answers.eth_getTransactionByHash; setDoor({ wanted: true, at: "in", signer: signer(), error: "" }); });

  it("signs nothing until someone says yes, then sends exactly that", async () => {
    const going = ask("eth_sendTransaction", [buy]); await asked();
    expect(signs).toHaveLength(0); expect(sent).toHaveLength(0);
    answerAsk(true);
    expect(await going).toMatch(/^0xabab/);
    const t = parseTransaction(sent[0] as TransactionSerializedLegacy);
    expect(t).toMatchObject({ chainId: 97, nonce: 7, data: buy.data }); expect(t.to?.toLowerCase()).toBe(deployment.stable.toLowerCase());
  });
  it("sends nothing after a no", async () => {
    const going = ask("eth_sendTransaction", [buy]); await asked(); answerAsk(false);
    await expect(going).rejects.toMatchObject({ code: 4001 }); expect(signs).toHaveLength(0);
  });
  it("asks one thing at a time", async () => {
    const one = ask("eth_sendTransaction", [buy]); await asked();
    await expect(ask("eth_sendTransaction", [buy])).rejects.toMatchObject({ code: -32002 });
    answerAsk(false); await expect(one).rejects.toBeTruthy();
  });
  it.each<[string, (t: Exact) => Exact]>([["another receiver", (t) => ({ ...t, to: other.address })], ["another amount", (t) => ({ ...t, value: 1n })], ["other instructions", (t) => ({ ...t, data: approveFund(maxUint256) })], ["a higher fee", (t) => ({ ...t, gasPrice: t.gasPrice * 9n })], ["another network", (t) => ({ ...t, chainId: 56 })]])("throws away a signature for %s", async (_, change) => {
    setDoor({ signer: signer(change) });
    const going = ask("eth_sendTransaction", [buy]); await asked(); answerAsk(true);
    await expect(going).rejects.toThrow(/something other than what you approved/); expect(sent).toHaveLength(0);
  });
  it("throws away a signature from another wallet", async () => {
    setDoor({ signer: signer((t) => t, other) });
    const going = ask("eth_sendTransaction", [buy]); await asked(); answerAsk(true);
    await expect(going).rejects.toThrow(/something other/); expect(sent).toHaveLength(0);
  });
  it("says who pays the fee, and then signs for no fee at all", async () => {
    payer.name = "Move Labs"; funds = 0n;
    const going = ask("eth_sendTransaction", [buy]); await asked();
    expect(getAsk()?.fee).toEqual({ paidBy: "Move Labs" });
    answerAsk(true);
    expect(await going).toMatch(/^0xcdcd/); expect(signs[0].gasPrice).toBe(0n); expect(payer.got).toHaveLength(1); expect(sent).toHaveLength(0);
  });
  it("asks again, with the real fee, when the payer changes its mind", async () => {
    payer.name = "Move Labs"; payer.changesMind = true;
    const going = ask("eth_sendTransaction", [buy]); await asked(); answerAsk(true);
    await vi.waitFor(() => expect(getAsk()?.fee).toEqual({ most: 125_000n * 10n ** 8n }));
    expect(sent).toHaveLength(0); answerAsk(false);
    await expect(going).rejects.toMatchObject({ code: 4001 }); expect(sent).toHaveLength(0);
  });
  it("never pays twice when the payer sent it but its answer got lost", async () => {
    payer.name = "Move Labs"; payer.changesMind = true;
    // Already on the chain, so the next number in line is 8.
    answers.eth_getTransactionByHash = () => ({ hash: `0x${"11".repeat(32)}`, blockHash: `0x${"22".repeat(32)}`, blockNumber: "0x1", transactionIndex: "0x0", from: me.address, to: buy.to, input: buy.data, value: "0x0", nonce: "0x7", gas: "0x1e848", gasPrice: "0x0", type: "0x0", v: "0x0", r: "0x1", s: "0x1" });
    const going = ask("eth_sendTransaction", [buy]); await asked(); answerAsk(true); answers.eth_getTransactionCount = () => numberToHex(8);
    expect(await going).toMatch(/^0x[0-9a-f]{64}$/); expect(isAsking()).toBe(false); expect(signs).toHaveLength(1); expect(sent).toHaveLength(0);
  });
  it("keeps the same place in line when it asks again, so only one of the two can count", async () => {
    payer.name = "Move Labs"; payer.changesMind = true;
    const going = ask("eth_sendTransaction", [buy]); await asked(); answerAsk(true);
    await vi.waitFor(() => expect(getAsk()?.fee).toHaveProperty("most")); answers.eth_getTransactionCount = () => numberToHex(8); answerAsk(true);
    await going; expect(signs.map((t) => t.nonce)).toEqual([7, 7]); expect(sent).toHaveLength(1);
  });
  it("throws away a signature that hides a fee when it was meant to be free", async () => {
    payer.name = "Move Labs";
    setDoor({ signer: { ...signer(), signTransaction: ({ gasPrice: _, ...t }) => me.signTransaction({ ...t, type: "eip1559", maxFeePerGas: 9n * 10n ** 9n, maxPriorityFeePerGas: 10n ** 9n }) } });
    const going = ask("eth_sendTransaction", [buy]); await asked(); answerAsk(true);
    await expect(going).rejects.toThrow(/something other than what you approved/); expect(payer.got).toHaveLength(0); expect(sent).toHaveLength(0);
  });
  it("stops before asking when there’s no test BNB for the fee", async () => {
    funds = 0n;
    await expect(ask("eth_sendTransaction", [buy])).rejects.toThrow(/insufficient funds/); expect(isAsking()).toBe(false);
  });
  it("refuses another sender, another network, and messages it can’t explain", async () => {
    await expect(ask("eth_sendTransaction", [{ ...buy, from: other.address }])).rejects.toMatchObject({ code: 4100 });
    await expect(ask("eth_sendTransaction", [{ ...buy, chainId: "0x38" }])).rejects.toMatchObject({ code: 4901 });
    await expect(ask("eth_signTypedData_v4", [me.address, JSON.stringify(permit({ primaryType: "Permit" }))])).rejects.toMatchObject({ code: 4200 });
    const said = (text: string) => ask("personal_sign", [stringToHex(text), me.address]);
    for (const bad of ["Sign in to Evil", textFor("out", other.address, ["Sign out."]), textFor("out", me.address, ["Sign out."]) + "\nAnd send it all"]) await expect(said(bad)).rejects.toMatchObject({ code: 4200 });
    await expect(ask("personal_sign", [stringToHex(textFor("out", me.address, ["Sign out."])), other.address])).rejects.toMatchObject({ code: 4100 });
    for (const m of ["personal_sign", "eth_sign", "eth_signTransaction", "wallet_sendCalls", "wallet_addEthereumChain"]) await expect(ask(m, ["0x00", me.address])).rejects.toMatchObject({ code: 4200 });
    expect(isAsking()).toBe(false);
  });
  it("signs Bulan’s own messages, after showing every word", async () => {
    const w = createWalletClient({ account: me.address, chain, transport: custom((await connector.getProvider()) as never) }), text = textFor("terms", me.address, ["I agree to this.", "1. One thing."]);
    const going = w.signMessage({ message: text }); await asked(); const a = getAsk()!;
    expect([a.kind, a.action, a.text, a.fee]).toEqual(["say", "Agree to the terms", "I agree to this.\n1. One thing.", undefined]);
    answerAsk(true);
    expect(await verifyMessage({ address: me.address, message: text, signature: await going })).toBe(true);
    // A signature over any other text is thrown away.
    setDoor({ signer: { ...signer(), signText: () => me.signMessage({ message: "something else" }) } });
    const odd = w.signMessage({ message: text }); await asked(); answerAsk(true);
    await expect(odd).rejects.toThrow(/threw it away/);
  });
  it("works the way the rest of the app calls a wallet", async () => {
    const w = createWalletClient({ account: me.address, chain, transport: custom((await connector.getProvider()) as never) }), d = permit();
    const reading = w.signTypedData(d as never); await asked(); answerAsk(true);
    expect(await verifyTypedData({ ...(d as object), address: me.address, signature: await reading } as never)).toBe(true);
    const paying = w.sendTransaction({ to: buy.to, data: buy.data }); await asked(); answerAsk(true);
    expect(await paying).toMatch(/^0xabab/); expect(sent).toHaveLength(1);
    const no = w.sendTransaction({ to: buy.to, data: buy.data }).catch((e) => e); await asked(); answerAsk(false);
    expect((await no).walk((x: unknown) => x instanceof UserRejectedRequestError)).toBeTruthy();
  });
  it("works out by itself which contracts came from this wallet", async () => {
    const p = ask("eth_sendTransaction", [{ from: me.address, to: made(2), data: join(made(3)) }]).catch(() => null);
    await vi.waitFor(() => expect(isAsking()).toBe(true));
    expect(getAsk()).toMatchObject({ action: "Join two of your contracts", warn: undefined });
    answerAsk(false); await p;
  });
  it("shows no wallet once signed out", async () => { setDoor({ at: "out", signer: null }); expect(await ask("eth_accounts", [])).toEqual([]); expect(getDoor().signer).toBeNull(); });
});
