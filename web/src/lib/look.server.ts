import type { Look } from "./look";

/** Read at request time, so one build can serve both designs. LOOK=original keeps the first design; anything else is Certificate. */
export const currentLook = (): Look => (process.env.LOOK === "original" ? "original" : "certificate");
