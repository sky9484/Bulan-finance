import { describe, expect, it } from "vitest";
import { type Address, encodeAbiParameters, encodeDeployData, encodeEventTopics, getAddress, type Hex, parseAbiParameters } from "viem";
import launch from "@/config/treasury-launch.json";
import { deployment } from "./deployment";
import { filesFor, gasFor, launchArgs, launchEvents, MOST_GAS, type Opening, type OwnSet, readLaunch } from "./own";
import { cleanSide } from "./sealed";

const ME = getAddress("0x00000000000000000000000000000000000000aa"), LAUNCH = getAddress("0x00000000000000000000000000000000000000bb"), a = (n: number) => getAddress(`0x${n.toString(16).padStart(40, "0")}`);
const rate = { bps: 312, source: "DefiLlama test" }, opening: Opening[] = deployment.funds.map((f, i) => ({ key: f.key, name: f.name, symbol: f.symbol, market: f.market, ccy: f.ccy, nav: [10_254n, 10_004n, 9_853n][i] * 10n ** 14n }));
const log = (address: Address, eventName: "Launched" | "FundLaunched", topics: [Hex, ...Hex[]], data: Hex) => ({ address, topics, data, eventName }) as never;
const whole = (by = LAUNCH) => log(by, "Launched", encodeEventTopics({ abi: launchEvents, eventName: "Launched" }) as [Hex], encodeAbiParameters(parseAbiParameters("address, address"), [a(1), a(2)]));
const fund = (i: number, name = opening[i].name, by = LAUNCH) => log(by, "FundLaunched", encodeEventTopics({ abi: launchEvents, eventName: "FundLaunched", args: { index: BigInt(i) } }) as [Hex], encodeAbiParameters(parseAbiParameters("string, address, address, address"), [name, a(10 + i), a(20 + i), a(30 + i)]));

describe("publishing our own set", () => {
  it("fits the contract it's meant for, and one transaction", () => {
    const data = encodeDeployData({ abi: launch.abi, bytecode: launch.bytecode as Hex, args: launchArgs(ME, deployment.stable, rate, opening) });
    expect((data.length - 2) / 2).toBeLessThan(49_152);
    expect(encodeDeployData({ abi: launch.abi, bytecode: launch.bytecode as Hex, args: launchArgs(ME, deployment.stable, { bps: 0, source: "" }, opening) })).not.toBe(data);
  });
  it("reads the addresses from the receipt, each beside its own fund", () => {
    const got = readLaunch({ contractAddress: LAUNCH, logs: [fund(2), whole(), fund(0), fund(1)] }, opening)!;
    expect(got).toMatchObject({ launch: LAUNCH, registry: a(1), vault: a(2) });
    expect(got.parts).toEqual([0, 1, 2].map((i) => ({ share: a(10 + i), oracle: a(20 + i), router: a(30 + i) })));
  });
  it("takes nothing for a whole set when a part is missing, renamed, or came from somewhere else", () => {
    const all = [whole(), fund(0), fund(1), fund(2)];
    expect(readLaunch({ contractAddress: LAUNCH, logs: all.slice(1) }, opening)).toBeNull();
    expect(readLaunch({ contractAddress: LAUNCH, logs: all.slice(0, 3) }, opening)).toBeNull();
    expect(readLaunch({ contractAddress: LAUNCH, logs: [whole(), fund(0), fund(1), fund(2, "Another Fund")] }, opening)).toBeNull();
    expect(readLaunch({ contractAddress: LAUNCH, logs: [whole(ME), fund(0), fund(1), fund(2)] }, opening)).toBeNull();
    expect(readLaunch({ contractAddress: null, logs: all }, opening)).toBeNull();
  });
});

describe("the files the addresses go into", () => {
  const got = readLaunch({ contractAddress: LAUNCH, logs: [whole(), fund(0), fund(1), fund(2)] }, opening)!;
  const set: OwnSet = { chainId: 97, by: ME, block: 7, at: "2026-12-25T00:00:00.000Z", launch: got.launch, registry: got.registry, vault: got.vault, rate, funds: opening.map(({ nav, ...f }, i) => ({ ...f, nav: String(nav), ...got.parts[i] })), side: { key: "money-market" } };
  const money = { block: 5, money: a(50), memory: a(51), funds: { "money-market": { units: a(1), buy: a(2), exit: a(3) } } };
  it("keeps the test USDT, and gives every job to the wallet that published it", () => {
    const d = filesFor(set, deployment.stable, money)["deployment.bscTestnet.json"];
    expect(d).toMatchObject({ network: "bscTestnet", chainId: 97, deployBlock: 7, stable: deployment.stable, registry: a(1), vault: a(2) });
    expect(new Set(Object.values(d.roles))).toEqual(new Set([ME, 25]));
    expect(d.funds.map((f) => [f.key, f.navE18, f.router])).toEqual([["shariah-income", "1.0254", a(30)], ["money-market", "1.0004", a(31)], ["govt-bond", "0.9853", a(32)]]);
    expect(d.funds.map(({ share, oracle, router, navE18, ...f }) => { void [share, oracle, router, navE18]; return f; })).toEqual(deployment.funds.map(({ key, name, symbol, market, ccy }) => ({ key, name, symbol, market, ccy })));
  });
  it("lists every contract once, so its code can be checked on BscScan", () => {
    const { verify } = filesFor(set, deployment.stable, money)["deployment.bscTestnet.json"];
    expect(verify).toHaveLength(1 + 3 + 9); expect(new Set(verify.map((v) => v.address)).size).toBe(verify.length);
    expect(() => JSON.stringify(verify)).not.toThrow();
  });
  it("never carries the old set's private orders over, and only adds new ones once they're joined up", () => {
    const side = (s: OwnSet) => cleanSide(filesFor(s, deployment.stable, money)["private.bscTestnet.json"]);
    expect(side(set)).toMatchObject({ money: a(50), memory: a(51), funds: {} });
    const half = { ...set, side: { key: "money-market", units: a(60), buy: a(61), exit: a(62) } };
    expect(side(half)?.funds).toEqual({});
    expect(side({ ...half, side: { ...half.side, linked: true } })?.funds).toEqual({ "money-market": { units: a(60), buy: a(61), exit: a(62) } });
    expect(filesFor(set, deployment.stable, null)).not.toHaveProperty("private.bscTestnet.json");
  });
});

describe("how much gas to allow", () => {
  it("leaves it to the wallet until half as much again would be too much", () => {
    expect(gasFor(21_000n)).toBeUndefined(); expect(gasFor(4_000_000n)).toBeUndefined(); expect(gasFor(11_184_810n)).toBeUndefined();
    expect(gasFor(12_779_114n)).toBe(14_057_025n);
    expect(gasFor(16_000_000n)).toBe(MOST_GAS);
  });
});
