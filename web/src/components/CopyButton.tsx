"use client";
import { say } from "@/lib/flow";
import { Icon } from "./icons";

export const CopyButton = ({ text, label = "Copy", said = "Copied", quiet }: { text: string; label?: string; said?: string; /** For a small detail, not the main thing on the page. */ quiet?: boolean }) => (
  <button type="button" className={quiet ? "linkish" : "btn sm"} onClick={() => void navigator.clipboard.writeText(text).then(() => say(said), () => say("Couldn’t copy. Select the text instead", "warn"))}>{!quiet && <Icon name="Copy" />}{label}</button>
);
