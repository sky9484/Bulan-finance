"use client";
import { createContext, useContext, type ReactNode } from "react";

/** Two designs over one app, so they can be compared like for like. The server picks one with LOOK (see app/layout.tsx). */
export type Look = "certificate" | "original";
const LookContext = createContext<Look>("certificate");
export const LookProvider = ({ look, children }: { look: Look; children: ReactNode }) => <LookContext.Provider value={look}>{children}</LookContext.Provider>;
export const useLook = () => useContext(LookContext);
