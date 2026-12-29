"use client";

import dynamic from "next/dynamic";

// The lab reads saved work and the link's # part, which only exist in the browser.
const Lab = dynamic(() => import("./Lab"), {
  ssr: false,
  loading: () => <div className="min-h-[640px] border border-[var(--line)] p-6 text-sm text-[var(--muted)]">Opening the lab…</div>,
});

export default function LabLoader() {
  return <Lab />;
}
