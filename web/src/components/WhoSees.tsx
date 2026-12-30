import { Iso } from "./Marks";

/** Who can see the amount: everyone, or only you. It sits right under the choice to put in or take out. `sealed` says what the second one costs. */
export const WhoSees = ({ hidden, onChange, sealed }: { hidden: boolean; onChange: (hidden: boolean) => void; sealed: string }) => (
  <div className="field"><span aria-hidden="true">Who can see the amount?</span>
    <div className="whosees" role="group" aria-label="Who can see the amount">
      <button type="button" aria-pressed={!hidden} onClick={() => onChange(false)}><Iso name="family" size={46} /><b>Everyone</b><small>Public. No waiting for others.</small></button>
      <button type="button" aria-pressed={hidden} onClick={() => onChange(true)}><Iso name="sealed" size={46} /><b>Only me</b><small>{sealed}</small></button>
    </div>
  </div>
);
