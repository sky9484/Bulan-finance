"use client";
import { useRouter } from "next/navigation";
import { Component, type ComponentType, type ReactNode, useEffect, useState } from "react";
import { useAccount, useConnect, useReconnect } from "wagmi";
import { say } from "@/lib/flow";
import { DOOR_OPEN } from "@/lib/door";
import { getDoor, INAPP, openDoor, setDoor, wasInside } from "@/lib/inapp";
import { useDoor } from "@/lib/useDoor";
import { useMounted } from "@/lib/useMounted";
import { cameFromGoogle, takePlace } from "./back";

const BROKEN = "Google and email sign-in didn’t load. Reload the page, or use MetaMask for now.";
class Guard extends Component<{ children: ReactNode }, { hurt: boolean }> {
  state = { hurt: false };
  static getDerivedStateFromError = () => ({ hurt: true });
  componentDidCatch() { setDoor({ at: "broken", error: BROKEN }); }
  render() { return this.state.hurt ? null : this.props.children; }
}

/** Loads the wallet inside Bulan when it's needed, and picks it up again when you come back. */
export function Door() {
  const { wanted } = useDoor(), { status } = useAccount(), { connectors, connectAsync } = useConnect(), { reconnectAsync } = useReconnect();
  const [Room, setRoom] = useState<ComponentType | null>(null), router = useRouter();
  useEffect(() => {
    if (wanted && !Room) import("./PrivyDoor").then((m) => setRoom(() => m.default), () => setDoor({ at: "broken", error: BROKEN }));
  }, [wanted, Room]);
  useEffect(() => {
    const mine = connectors.find((c) => c.id === INAPP);
    if (!DOOR_OPEN || !mine || status === "connected") return;
    const late = () => { if (getDoor().at === "loading") setDoor({ at: "broken", error: BROKEN }); };
    if (cameFromGoogle()) {
      openDoor();
      // Signed in or not, they go back to the page they started from.
      connectAsync({ connector: mine }).catch((e: Error) => { late(); say(getDoor().error || e.message, "warn"); }).finally(() => { const place = takePlace(); if (place) router.replace(place); });
    }
    // Coming in from the front page, where no wallet is loaded.
    else if (wasInside() && status === "disconnected") reconnectAsync({ connectors: [mine] }).then((c) => { if (!c.length) late(); }, late);
    // Only when the app opens. Later changes are the person's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return Room ? <Guard><Room /></Guard> : null;
}

/** True while someone's own wallet is on its way back, so the app shows a loading moon and not the sign-in screen. */
export function useComingBack() {
  const { at } = useDoor(), { status } = useAccount(), mounted = useMounted();
  // MetaMask only gets a moment. A locked one can stall, and the app must never hang.
  const [patience, setPatience] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setPatience(false), 1500);
    return () => clearTimeout(t);
  }, []);
  if (!mounted || status === "connected") return false;
  if (status === "reconnecting" && patience) return true;
  return DOOR_OPEN && at !== "out" && at !== "broken" && (wasInside() || (cameFromGoogle() && at !== "shut"));
}
