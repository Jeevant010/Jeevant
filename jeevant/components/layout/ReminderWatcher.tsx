"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { purgeExpired, readState, writeState } from "@/lib/client/state";

const SEEN_KEY = "reminders.seen";
const DISMISSED_KEY = "reminders.prompt-dismissed";
const SEEN_TTL = 30 * 24 * 60 * 60 * 1000;

// In-app notifications for due reminders. True background push would need a
// service worker + VAPID keys; this works whenever the app is open.
export default function ReminderWatcher() {
  const [enabled, setEnabled] = useState(false);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    purgeExpired();
    if (typeof window === "undefined" || !("Notification" in window)) return;
    setEnabled(Notification.permission === "granted");
    // Once blocked, only the browser settings can undo it, so do not ask again.
    setAsking(Notification.permission === "default" && !readState<boolean>(DISMISSED_KEY, false));
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const tick = async () => {
      try {
        const res = await fetch("/api/reminders/due", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();

        const seen: string[] = readState<string[]>(SEEN_KEY, []);
        let changed = false;

        for (const task of json.tasks || []) {
          if (seen.includes(task.id)) continue;
          const due = new Date(task.dueDate).getTime();
          if (due > Date.now() + 5 * 60 * 1000) continue; // only due within 5 minutes
          new Notification("Reminder", { body: task.title });
          seen.push(task.id);
          changed = true;
        }

        if (changed) writeState(SEEN_KEY, seen.slice(-200), SEEN_TTL);
      } catch {
        // best-effort
      }
    };

    void tick();
    const interval = setInterval(tick, 60_000);
    return () => clearInterval(interval);
  }, [enabled]);

  if (!asking) return null;

  return (
    <div className="fixed bottom-[86px] right-3 z-40 flex items-center rounded-full border border-[#c8b48a]/40 bg-[#07080a]/95 text-xs font-semibold text-[#c8b48a] backdrop-blur md:bottom-4 md:right-4">
      <button
        type="button"
        className="py-2.5 pl-4 pr-2"
        onClick={async () => {
          const permission = await Notification.requestPermission();
          setEnabled(permission === "granted");
          setAsking(permission === "default");
        }}
      >
        Turn on alerts
      </button>
      <button
        type="button"
        aria-label="Dismiss alerts prompt"
        className="py-2.5 pl-1 pr-3"
        onClick={() => {
          writeState(DISMISSED_KEY, true, SEEN_TTL);
          setAsking(false);
        }}
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
