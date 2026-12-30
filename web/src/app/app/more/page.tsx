"use client";
import { SwapTile } from "@/components/QuickSwap";
import { SecurityButton } from "@/components/security/SecurityWindow";
import { Tile, TileRow } from "@/components/TileGrid";
import { openGuides } from "@/lib/guideStore";
import { setPrefs, useDark } from "@/lib/prefs";

/** Everything in Bulan, grouped by what somebody wants to do, with one or two words each. */
export default function MorePage() {
  const dark = useDark();
  return (
    <div className="allofit">
      <TileRow title="Add, send and take out"><Tile art="add" name="Add" href="/app/money" /><Tile art="send" name="Send" href="/app/money/send" /><SwapTile /><Tile art="wallet" name="Take out" label="Take out: see what you hold" href="/app#held" /></TileRow>
      <TileRow title="Earn"><Tile art="usdcvault" name="Savings" href="/app/earn" /><Tile art="moon" name="Payday" href="/app/moon" /><Tile art="both" name="Both Sides" href="/app/both" /><Tile art="fit" name="What fits" href="/app/both/fit" /></TileRow>
      <TileRow title="DeFi"><Tile art="vault" name="Vaults" href="/app/vault" /><Tile art="yield" name="Rates" href="/app/yield" /><Tile art="lend" name="Borrow" label="Lend and borrow" href="/app/lend" /><Tile art="pools" name="Pools" href="/app/pools" /><Tile art="loop" name="Multiply" href="/app/loop" /></TileRow>
      <TileRow title="Funds and stocks"><Tile art="funds" name="Funds" label="Funds and bonds" href="/app/markets" /><Tile art="stocks" name="Stocks" href="/app/stocks" /><Tile art="halal" name="Halal check" href="/app/stocks?tab=halal" /></TileRow>
      <TileRow title="Private and family"><Tile art="order" name="Private" href="/app/private" /><Tile art="sealed" name="Hide money" href="/app/sealed" /><Tile art="certificate" name="Prove it" label="Prove I have enough" href="/app/certificates" /><Tile art="access" name="Auditors" href="/app/access" /><Tile art="papers" name="My papers" href="/app/papers" /><Tile art="family" name="Family" href="/app/moon/family" /></TileRow>
      <TileRow title="Help and settings"><Tile art="ask" name="Guides" onPress={() => openGuides()} /><Tile art="activity" name="Activity" href="/app/activity" /><SecurityButton className="tile" art /><Tile art="settings" name="Settings" href="/app/settings" /><Tile art="tools" name="Tools" href="/app/tools" /><Tile art="profile" name="Profile" href="/app/profile" /><Tile art="cover" name={dark ? "Light mode" : "Dark mode"} onPress={() => setPrefs({ theme: dark ? "light" : "dark" })} /><Tile art="manager" name="Managers" label="Manager desk" href="/app/manager" /></TileRow>
    </div>
  );
}
