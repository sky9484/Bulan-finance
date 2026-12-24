"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { ASK_EVENT, openAsk, type AskDetail } from "@/lib/ask";
import { SHORT } from "@/lib/brand";
import { Icon } from "./icons";

export const AskButton = () => <button type="button" className="askbtn" data-guide="ask" aria-label={`Ask ${SHORT}`} onClick={() => openAsk()}><Icon name="Ask" /><span>Ask {SHORT}</span></button>;

/** The panel loads the first time it's opened, so it costs nothing until then. */
const Panel = dynamic(() => import("./AskPanel").then((m) => m.AskPanel), { ssr: false });
export type Asked = AskDetail & { n: number };

export function Ask() {
  const [asked, setAsked] = useState<Asked | null>(null), [open, setOpen] = useState(false);
  const back = useRef<Element | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      if (!document.activeElement?.closest(".ask")) back.current = document.activeElement;
      setAsked((x) => ({ ...(e as CustomEvent<AskDetail>).detail, n: (x?.n ?? 0) + 1 }));
      setOpen(true);
    };
    addEventListener(ASK_EVENT, on);
    return () => removeEventListener(ASK_EVENT, on);
  }, []);
  return open && asked ? <Panel asked={asked} onClose={() => { setOpen(false); (back.current as HTMLElement | null)?.focus?.(); }} /> : null;
}
