"use client";
import { Rosette } from "../ui";

/* Drawn on both sides from code. Passing drawings from a server component would send each one twice. */
export const Seal = () => <Rosette petals={18} width={0.7} rings={9} />;
