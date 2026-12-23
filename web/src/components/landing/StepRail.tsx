const STEPS = [["any-chain", "Add money"], ["try", "Seal your order"], ["how", "One total opens"]] as const;

/** The same three steps above each of the three sections, so it's always clear which part of the trip this is. */
export const StepRail = ({ at }: { at: 1 | 2 | 3 }) => (
  <nav className="rail" aria-label="Three steps"><ol>{STEPS.map(([id, t], i) => <li key={id}><a href={`#${id}`} aria-current={i + 1 === at ? "step" : undefined}><i>{i + 1}</i>{t}</a></li>)}</ol></nav>
);
