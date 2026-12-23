"use client";
import { useState } from "react";
import { Art } from "@/lib/art";
import { Drawing } from "../ui";

/** One switch stops every moving picture on the page. */
export function HeroArt() {
  const [paused, setPaused] = useState(false);
  const flip = () => { document.documentElement.classList.toggle("paused", !paused); setPaused(!paused); };
  return (
    <figure className="pic">
      <Drawing svg={Art.hero()} />
      <button className="still" aria-pressed={paused} onClick={flip}>{paused ? "Play motion" : "Pause motion"}</button>
    </figure>
  );
}
