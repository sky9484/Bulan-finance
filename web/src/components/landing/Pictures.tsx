"use client";
import { Art } from "@/lib/art";
import { Drawing } from "../ui";

/** The moon stamp on a certificate. */
export const Seal = () => <Drawing className="block" svg={Art.badge()} />;
