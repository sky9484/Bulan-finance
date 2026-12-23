import { FAQ } from "@/lib/faq";

/** Questions from the shared list, in the order asked for. With `anchors`, each keeps its own link for support and search. */
export const Questions = ({ ids, open = false, anchors = false }: { ids: string[]; open?: boolean; anchors?: boolean }) => (
  <div className="questions">
    {ids.flatMap((id) => FAQ.filter((f) => f.id === id)).map((f, i) => (
      <details key={f.id} id={anchors ? f.id : undefined} open={open && i === 0}><summary>{f.q}</summary><p>{f.a}</p></details>
    ))}
  </div>
);
