import { describe, expect, it } from "vitest";
import { canSendWith, cantSend, inItsApp, walletById, WALLETS } from "./wallets";

describe("the wallets people can bring", () => {
  it("knows each by the name it announces itself with", () => {
    expect(walletById("io.metamask")?.name).toBe("MetaMask");
    expect(walletById("app.phantom")?.name).toBe("Phantom");
    for (const no of [undefined, "", "phantom", "io.metamask.flask", "com.fake.metamask"]) expect(walletById(no)).toBeUndefined();
    expect(new Set(WALLETS.map((w) => w.id)).size).toBe(WALLETS.length);
    for (const w of WALLETS) expect(w.get).toMatch(/^https:\/\/(metamask\.io|phantom\.com)\//);
  });
  it("lets Phantom look around on testnet, and send on mainnet", () => {
    expect(canSendWith("io.metamask", 97)).toBe(true);
    expect(canSendWith("app.phantom", 97)).toBe(false);
    expect(canSendWith("app.phantom", 56)).toBe(true);
    // The wallet inside Bulan, and our own tests, aren't on the list and can always send.
    expect(canSendWith("bulan", 97)).toBe(true);
    expect(canSendWith(undefined, 97)).toBe(true);
  });
  it("opens this page inside a wallet's app, the way each one asks for", () => {
    const [metamask, phantom] = WALLETS, page = "https://earn.splashz.xyz/app/settings?tab=alerts#top";
    expect(inItsApp(metamask, page)).toBe("https://link.metamask.io/dapp/earn.splashz.xyz/app/settings?tab=alerts");
    expect(inItsApp(phantom, page)).toBe("https://phantom.com/ul/browse/https%3A%2F%2Fearn.splashz.xyz%2Fapp%2Fsettings%3Ftab%3Dalerts?ref=https%3A%2F%2Fearn.splashz.xyz");
    for (const w of WALLETS) expect(inItsApp(w, "http://localhost:3101/app")).toBeNull();
  });
  it("says why, and what to do instead", () => expect(cantSend("Phantom")).toMatch(/^Phantom works on BNB, but not on its test network yet.*Use MetaMask/));
});
