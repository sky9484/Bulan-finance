"use client";
import { useState } from "react";
import { Art } from "@/lib/art";
import { Drawing } from "../ui";

/** A wide picture for a computer and its own smaller one for a phone. One switch stops every moving picture on the page. */
export function HeroArt() {
  const [paused, setPaused] = useState(false);
  const flip = () => { document.documentElement.classList.toggle("paused", !paused); setPaused(!paused); };
  return (
    <figure className="pic">
      <Drawing className="wide" svg={Art.hero()} />
      <Drawing className="narrow" svg={Art.pocket()} />
      <button className="still" aria-pressed={paused} onClick={flip}>{paused ? "Play motion" : "Pause motion"}</button>
    </figure>
  );
}
