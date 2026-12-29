import type { CSSProperties } from "react";
import LabLoader from "@/components/lab/LabLoader";
import { CHALLENGES } from "@/lib/lab/challenges";

export const metadata = {
  title: "Code Lab · Jeevant Mudgil",
  description: `Run JavaScript, Python and HTML in your browser, and solve ${CHALLENGES.length} challenges drawn from real engineering work. No account needed.`,
};

const PALETTE = {
  "--ink": "#070a0c",
  "--deep": "#0b1013",
  "--muted": "#9aa8a8",
  "--signal": "#9ad8bd",
  "--signal-soft": "rgba(154, 216, 189, 0.12)",
} as CSSProperties;

export default function LabPage() {
  return (
    <div className="palace min-h-screen" style={PALETTE}>
      <div className="mx-auto max-w-[1400px] px-5 pb-24 pt-12 sm:px-8 sm:pt-16">
        <header className="mb-10 max-w-3xl">
          <h1 className="font-serif text-[clamp(3.2rem,8vw,6rem)] leading-[0.9] tracking-[-0.05em]">
            Code Lab<span className="text-[var(--signal)]">.</span>
          </h1>
          <p className="mt-5 text-base leading-7 text-[var(--muted)]">
            {CHALLENGES.length} challenges drawn from real engineering work, and a playground for your own ideas. Code runs on your
            device and progress is saved in this browser, so there is no account to make.
          </p>
        </header>
        <LabLoader />
        <noscript>The lab needs JavaScript to run code.</noscript>
      </div>
    </div>
  );
}
