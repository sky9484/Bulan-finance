import assert from "node:assert/strict";

/** Fails unless the call is refused, and refused for the reason we expect. */
export async function refused(call: Promise<unknown>, why: string | RegExp) {
  try {
    await call;
  } catch (e) {
    const said = [e, (e as { cause?: unknown }).cause].map((x) => `${(x as Error)?.message ?? ""} ${(x as { details?: string })?.details ?? ""}`).join(" ");
    assert.match(said, typeof why === "string" ? new RegExp(why) : why);
    return;
  }
  assert.fail(`this should have been refused: ${why}`);
}
/** Fails unless the person is turned away because it isn't theirs to open. Any other error is a broken test, not a pass. */
export async function sealedFrom(open: () => Promise<unknown>) {
  let seen: unknown;
  try {
    seen = await open();
  } catch (e) {
    assert.match(String((e as Error)?.message ?? e), /is not (authorized to decrypt|allowed for public decryption|delegated by 0x\w+ to user decrypt)/);
    return;
  }
  assert.fail(`someone opened a value they must not see: ${seen}`);
}
