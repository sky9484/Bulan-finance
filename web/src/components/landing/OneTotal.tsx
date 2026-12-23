"use client";
import { useState, type ReactNode } from "react";
import { Art } from "@/lib/art";
import { Bar, Drawing } from "../ui";

/** Why orders are added together. Sample amounts in USDT; the first one is yours. */
const ORDERS = [1_000, 12_500, 400, 8_000, 2_600, 9_500, 3_000, 5_000, 1_500, 7_200, 650, 4_000];
const ENOUGH = 5;

export function OneTotal({ children }: { children: ReactNode }) {
  const [n, setN] = useState(8);
  const open = n >= ENOUGH;
  const total = ORDERS.slice(0, n).reduce((a, b) => a + b, 0).toLocaleString("en-US");
  return (
    <div className="pressrow">
      <div className="presstxt">
        {children}
        <div className="slab total">
          <label htmlFor="people" className="sh"><b>People ordering today</b><output htmlFor="people" className="d">{n}</output></label>
          <input id="people" type="range" min={1} max={ORDERS.length} value={n} onChange={(e) => setN(Number(e.target.value))} />
          <ul className="slips" aria-hidden="true">{ORDERS.map((o, i) => <li key={o} className={i >= n ? "off" : i ? "" : "you"}>{i ? <Bar w={34} /> : "You"}</li>)}</ul>
          <div className={`opened${open ? "" : " waits"}`} role="status">
            <span>The public sees</span>
            <b className="d">{open ? `${total} USDT` : "Nothing yet"}</b>
            <p>{open ? "Nobody can tell which part is yours." : n === 1 ? "The total would be your amount, so it waits." : `${n} orders could give you away, so it waits.`}</p>
          </div>
          <p className="note">Sample amounts</p>
        </div>
      </div>
      <figure><Drawing svg={Art.press(open ? total : "")} /></figure>
    </div>
  );
}
