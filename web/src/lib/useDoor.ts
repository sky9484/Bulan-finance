"use client";
import { useSyncExternalStore } from "react";
import { useAccount } from "wagmi";
import { getAsk, getDoor, hearAsk, hearDoor, INAPP, SHUT } from "./inapp";

/** Where Google and email sign-in has got to. */
export const useDoor = () => useSyncExternalStore(hearDoor, getDoor, () => SHUT);
/** The request that's waiting for a yes or a no, if there is one. */
export const useAsk = () => useSyncExternalStore(hearAsk, getAsk, () => null);
/** True when the wallet in use is the one made inside Bulan, not MetaMask. */
export const useInside = () => useAccount().connector?.id === INAPP;
