"use client";
import { useState } from "react";
import { Art } from "@/lib/art";
import { Drawing } from "../ui";

export function HeroArt() {
  const [paused, setPaused] = useState(false);
  return (
    <figure className={`pic${paused ? " paused" : ""}`}>
      <Drawing svg={Art.hero()} />
      <button className="still" aria-pressed={paused} onClick={() => setPaused(!paused)}>{paused ? "Play motion" : "Pause motion"}</button>
    </figure>
  );
}
