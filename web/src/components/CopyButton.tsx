"use client";
import { say } from "@/lib/flow";
import { Icon } from "./icons";

export const CopyButton = ({ text, label = "Copy", said = "Copied", quiet, line, bare }: { text: string; label?: string; said?: string; /** For a small detail, not the main thing on the page. */ quiet?: boolean; /** Beside other buttons of the same weight. */ line?: boolean; /** Only the picture. The label is still there for a screen reader. */ bare?: boolean }) => (
  <button type="button" className={bare ? "iconbtn mini" : quiet ? "linkish" : line ? "btn line sm" : "btn sm"} aria-label={bare ? label : undefined} title={bare ? label : undefined} onClick={() => void navigator.clipboard.writeText(text).then(() => say(said), () => say("Couldn’t copy. Select the text instead", "warn"))}>{!quiet && <Icon name="Copy" />}{!bare && label}</button>
);
