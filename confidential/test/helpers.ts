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
/** Fails unless the person is not allowed to open this. */
export async function sealedFrom(open: () => Promise<unknown>) {
  let seen: unknown;
  try {
    seen = await open();
  } catch {
    return;
  }
  assert.fail(`someone opened a value they must not see: ${seen}`);
}
