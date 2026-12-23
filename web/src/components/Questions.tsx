import { FAQ } from "@/lib/faq";

/** Questions from the shared list. Each keeps its own link, so support or a search result can point straight at it. */
export const Questions = ({ ids, open = false }: { ids?: string[]; open?: boolean }) => (
  <div className="questions">
    {FAQ.filter((f) => !ids || ids.includes(f.id)).map((f, i) => (
      <details key={f.id} id={ids ? undefined : f.id} open={open && i === 0}><summary>{f.q}</summary><p>{f.a}</p></details>
    ))}
  </div>
);
