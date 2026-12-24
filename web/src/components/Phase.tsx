import { useId } from "react";

/**
 * Your two sides as a moon phase: green for DeFi, sand for TradFi, with the logo's bend between them.
 * It only shows shares, and it goes blank when you hide your amounts.
 */
export function Phase({ defi, tradfi }: { defi: bigint; tradfi: bigint }) {
  const id = useId();
  const all = defi + tradfi;
  if (all <= 0n) return null;
  const share = Number((defi * 1000n) / all) / 1000;
  const x = -58 + 116 * share; // where the bend sits
  const bend = `${x - 9} -60V-16C${x - 9} 4 ${x + 9} -4 ${x + 9} 16V60`; // top to bottom
  const pct = Math.round(share * 100);
  return (
    <svg viewBox="-50 -50 100 100" role="img" aria-label={`${pct}% in DeFi, ${100 - pct}% in TradFi`}>
      <clipPath id={id}><circle r="48" /></clipPath>
      <circle r="48" fill="var(--s0)" />
      <g className="cut" clipPath={`url(#${id})`}>{share > 0 && <><path d={`M-60 -60L${bend}H-60Z`} fill="#3f9478" />{share < 1 && <path d={`M${bend}`} fill="none" stroke="#fff3d3" strokeWidth="3.5" />}</>}</g>
      <circle r="48" fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.5" />
    </svg>
  );
}
