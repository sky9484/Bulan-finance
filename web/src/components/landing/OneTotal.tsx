"use client";
import { useState } from "react";
import { Art } from "@/lib/art";
import { Bar, Drawing } from "../ui";

/** Why orders are added together. Sample amounts in USDT; the first one is yours. */
const ORDERS = [1_000, 12_500, 400, 8_000, 2_600, 9_500, 3_000, 5_000, 1_500, 7_200, 650, 4_000];
const ENOUGH = 5;

export function OneTotal() {
  const [n, setN] = useState(8);
  const open = n >= ENOUGH;
  const total = ORDERS.slice(0, n).reduce((a, b) => a + b, 0).toLocaleString("en-US");
  return (
    <div className="pressrow">
      <div className="slab total">
        <label htmlFor="people" className="sh"><b>How many people order today?</b><output htmlFor="people" className="d">{n}</output></label>
        <input id="people" type="range" min={1} max={ORDERS.length} value={n} onChange={(e) => setN(Number(e.target.value))} />
        <ul className="slips" aria-hidden="true">{ORDERS.map((o, i) => <li key={o} className={i >= n ? "off" : i ? "" : "you"}>{i ? <Bar w={34} /> : "You"}</li>)}</ul>
        <div className={`opened${open ? "" : " waits"}`} role="status">
          <span>The public sees</span>
          <b className="d">{open ? `${total} USDT` : "Nothing yet"}</b>
          <p>{open ? `One payment for ${n} orders. Nobody can tell which part is yours.` : n === 1 ? "Yours is the only order, so the total would be your amount. It waits for more." : `With only ${n} orders, the total could give you away. It waits for more.`}</p>
        </div>
        <p className="note">Sample amounts. Five orders is our example minimum.</p>
      </div>
      <figure><Drawing svg={Art.press(open ? total : "")} /></figure>
    </div>
  );
}
