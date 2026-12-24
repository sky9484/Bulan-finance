/** A whole address in groups of four, with the middle marked: thieves copy the two ends, so that's the part to compare. */
export function FullAddr({ a }: { a: string }) {
  const groups = a.slice(2).match(/.{1,4}/g) ?? [];
  return <code className="fulladdr" aria-label={a}><span aria-hidden="true">0x</span>{groups.map((g, i) => <span key={i} aria-hidden="true" data-mid={i > 0 && i < groups.length - 1 ? "" : undefined}>{g}</span>)}</code>;
}
