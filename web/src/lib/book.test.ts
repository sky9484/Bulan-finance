import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkFriend, cleanBook, dropFriend, getBook, lookAlike, noteSent, saveFriend } from "./book";

const ME = "0x1111111111111111111111111111111111111111", ALI = "0xabcDef0000000000000000000000000000000789", T = 1_800_000_000_000, HOUR = 3600_000;
const ali = ALI.toLowerCase() as typeof ALI, FAKE = "0xabc9999999999999999999999999999999999789", OTHER = "0x5555555555555555555555555555555555555555", FREE = { onlyBook: false, hold: 0 };
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } });
  for (const a of getBook(ME)) dropFriend(ME, a.address);
});

describe("the address book", () => {
  it("saves, renames and forgets, and remembers when money went out", () => {
    saveFriend(ME, ali, "Ali", T);
    expect(checkFriend(ali, ME, getBook(ME), FREE, T)).toEqual({ friend: { address: ali, name: "Ali", at: T } });
    noteSent(ME, ali, T + 5); saveFriend(ME, ali, "Ali’s exchange", T + 9);
    expect(getBook(ME)).toContainEqual({ address: ali, name: "Ali’s exchange", at: T, sent: T + 5 });
    dropFriend(ME, ali);
    expect(checkFriend(ali, ME, getBook(ME), FREE, T).note).toMatch(/sent to this address before/);
    // Saving it again starts the wait again.
    saveFriend(ME, ali, "Ali", T + 50);
    expect(getBook(ME).find((f) => f.address === ali)!.at).toBe(T + 50);
  });
  it("ignores an odd or edited save", () => {
    for (const bad of [null, 3, {}, "x", [null, 1, { address: "0x12", name: "a", at: 1 }, { address: ali, name: 5, at: 1 }, { address: ali, name: "a" }]]) expect(cleanBook(bad)).toEqual([]);
    expect(cleanBook([{ address: ali, name: "<b>Ali</b>", at: 1, sent: "x", extra: 1 }])).toEqual([{ address: ali, name: "bAlib", at: 1 }]);
  });
});

describe("sending to someone", () => {
  it("stops an address that only matches at both ends", () => {
    expect(lookAlike(FAKE, [ali])).toBe(ali);
    expect(lookAlike(ali, [ali])).toBeNull();
    expect(lookAlike(OTHER, [ali, ME])).toBeNull();
    const book = [{ address: ali, name: "Ali", at: 0 }];
    expect(checkFriend(FAKE, ME, book, FREE, T).stop).toMatch(/looks like Ali’s address/);
    expect(checkFriend(FAKE, ME, [{ ...book[0], name: "" }], FREE, T).stop).toMatch(/sent to before/);
    expect(checkFriend("0x1112222222222222222222222222222222222111", ME, [], FREE, T).stop).toMatch(/your own address/);
  });
  it("warns the first time, and keeps their own rules", () => {
    expect(checkFriend(OTHER, ME, [], FREE, T).note).toMatch(/never sent to this address/);
    expect(checkFriend(OTHER, ME, [], { onlyBook: true, hold: 0 }, T).stop).toMatch(/Save this one first/);
    const book = [{ address: ali, name: "Ali", at: T }];
    expect(checkFriend(ali, ME, book, { onlyBook: true, hold: 24 }, T + HOUR).stop).toMatch(/you can send in 23 hours/);
    expect(checkFriend(ali, ME, book, { onlyBook: true, hold: 24 }, T + 23.5 * HOUR).stop).toMatch(/in 30 minutes/);
    expect(checkFriend(ali, ME, book, { onlyBook: true, hold: 24 }, T + 24 * HOUR).stop).toBeUndefined();
  });
});
