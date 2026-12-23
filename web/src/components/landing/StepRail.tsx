const STEPS = [["any-chain", "Add money"], ["try", "Seal your order"], ["how", "One total opens"]] as const;

/** The same three steps above each of the three sections. A phone shows the numbers and the current step's name. */
export const StepRail = ({ at }: { at: 1 | 2 | 3 }) => (
  <nav className="rail" aria-label="Three steps"><ol>{STEPS.map(([id, t], i) => <li key={id}><a href={`#${id}`} aria-current={i + 1 === at ? "step" : undefined}><i>{i + 1}</i><span>{t}</span></a></li>)}</ol></nav>
);
