"use client";
import { say } from "@/lib/flow";
import { SHORT } from "@/lib/brand";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { LOAN_LINE } from "@/lib/watch";
import { Switch } from "./ui";

/** What Bulan may speak up about. The same switches show on Tools and in Settings. */
export function AlertSwitches() {
  const p = usePrefs();
  const notes = async (on: boolean) => {
    if (!on) return setPrefs({ browserNotes: false });
    if (typeof Notification === "undefined") return say("This browser can’t show notes", "warn");
    if ((await Notification.requestPermission()) !== "granted") return say("Your browser said no. You can allow notes for this site in its settings", "warn");
    setPrefs({ browserNotes: true });
    say("Done. Notes show when you’re in another tab");
  };
  return (
    <>
      <Switch title="A private order needs me, or it’s payday" text="When a batch can close, when your units are ready, and at full moon." on={p.orderAlerts} set={(orderAlerts) => setPrefs({ orderAlerts })} />
      <Switch title="A price range is nearly out, or out" text="In the last tenth of your range, and again when it stops earning." on={p.rangeAlerts} set={(rangeAlerts) => setPrefs({ rangeAlerts })} />
      <Switch title={`My loan passes ${LOAN_LINE}% of its limit`} text="At 100%, Venus can sell part of what backs it." on={p.loanAlerts} set={(loanAlerts) => setPrefs({ loanAlerts })} />
      <Switch title="The savings rate moves half a point" text="For USDT on Venus." on={p.rateAlerts} set={(rateAlerts) => setPrefs({ rateAlerts })} />
      <Switch title="A fund I hold has a new price" text="When its manager posts one." on={p.priceAlerts} set={(priceAlerts) => setPrefs({ priceAlerts })} />
      <Switch title="Show them outside Bulan too" text="As a note from your browser, while you’re in another tab." on={p.browserNotes} set={(on) => void notes(on)} />
      <p className="note">{SHORT} watches while it’s open in a tab. When it’s closed, nobody is looking. Messages for that come later.</p>
    </>
  );
}
