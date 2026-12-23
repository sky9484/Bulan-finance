import Link from "next/link";
import type { ReactNode } from "react";
import { PageHead } from "./PageHead";
import { Cert, Drawing, StatusTag, type Status } from "./ui";

/** A page for something we haven't shipped. It says what it will do and what works today, and shows no made-up figures. */
export function ComingNext({ title, status = "Coming next", lead, art, does, today, children }: { title: string; status?: Status; lead: string; art: string; does: [string, string][]; today?: { text: string; href: string; label: string }; children?: ReactNode }) {
  return (
    <div className="gap">
      <PageHead title={title} status={status} />
      <div className="g2">
        <Cert>
          <Drawing svg={art} className="next-art" />
          <h2 className="h34">{lead}</h2>
          <p><StatusTag s={status} /></p>
        </Cert>
        <section className="panel gap s">
          <h2>What it will do</h2>
          <ol className="does">{does.map(([a, b]) => <li key={a}><b>{a}</b><p>{b}</p></li>)}</ol>
          {today && <><p>{today.text}</p><Link className="btn full" href={today.href}>{today.label}</Link></>}
        </section>
      </div>
      {children}
    </div>
  );
}
