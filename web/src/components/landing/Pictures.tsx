"use client";
import { Art } from "@/lib/art";
import { Drawing, Rosette } from "../ui";

/* The big drawings, drawn on both sides from code. Passing them from a server component would send each one twice. */
export const Edge = () => <Drawing svg={Art.edge()} />;
export const Press = () => <Drawing svg={Art.press()} />;
export const Shelf = () => <Drawing svg={Art.foot()} />;
export const Watermark = () => <Rosette petals={24} width={0.28} rings={10} />;
export const Seal = () => <Rosette petals={18} width={0.7} rings={9} />;
