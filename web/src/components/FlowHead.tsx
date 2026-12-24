"use client";
import { Art } from "@/lib/art";
import type { Does } from "@/lib/plainly";
import { Icon, type IconName } from "./icons";
import { Wordmark } from "./Logo";
import { useSafety } from "@/lib/safety";
import { Drawing, Msg } from "./ui";

export type Scene = keyof typeof Art.sign;
/** Drawn once. The window only swaps which one it shows. */
const SCENES = Object.fromEntries(Object.entries(Art.sign).map(([k, draw]) => [k, draw()])) as Record<Scene, string>;

/** The green top of every window you sign in: whose window it is, what's happening now, and a small scene of it. */
export function FlowHead({ id, scene, title, text, close, onClose }: { id: string; scene: Scene; title: string; text?: string; close: string; onClose: () => void }) {
  const { word } = useSafety();
  return (
    <div className="flowhead">
      <div className="flowtop">
        <span className="flowbrand"><Wordmark size={34} />{word && <span className="myword" title="Your safety word. If it isn’t here, it isn’t Bulan."><Icon name="Shield" /><b>{word}</b></span>}</span>
        <button type="button" className="iconbtn" aria-label={close} onClick={onClose}><Icon name="Close" /></button>
      </div>
      <div className="flowwords" aria-live="polite"><h2 id={id}>{title}</h2>{text && <p className="flowtitle">{text}</p>}</div>
      <div className={`flowscene ${scene}`} key={scene} aria-hidden="true"><Drawing svg={SCENES[scene]} /></div>
    </div>
  );
}

/** What the request itself says, as a slip of paper: how much, what you get, and who it goes to. The page can't change these words. */
export function Slip({ does }: { does: Does }) {
  const at = does.lines.findIndex(([, v]) => /^[\d.,]+…? \S/.test(v)), main = does.lines[at] ?? does.lines[0], rest = does.lines.filter((l) => l !== main);
  return (
    <>
      <dl className="slip">
        {main && <div className={at < 0 ? "" : "slipmain"}><dt>{main[0]}</dt><dd className="num">{main[1]}</dd></div>}
        {rest.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}
        <div className="slipwith"><dt>With</dt><dd>{does.place}{does.known && <small><Icon name="Shield" />On Bulan’s list</small>}</dd></div>
      </dl>
      {does.warn && <Msg kind="warn" icon={<Icon name="Warning" />}>{does.warn}</Msg>}
    </>
  );
}

/** Three short things to know, each with its own icon. */
export const Knows = ({ items }: { items: [IconName, string][] }) => <ul className="knows">{items.map(([icon, text]) => <li key={text}><Icon name={icon} />{text}</li>)}</ul>;
