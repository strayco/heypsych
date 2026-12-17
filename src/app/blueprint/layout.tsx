// The Blueprint is Practice Architect's output, so its pages sit in the
// Practice destination with the bar that moves between its two activities.
// No canonical here: every page sets its own.

import { PracticeNav } from "@/components/practice/PracticeNav";

export default function BlueprintLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="print:hidden">
        <PracticeNav />
      </div>
      {children}
    </>
  );
}
