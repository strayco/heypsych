// src/app/architect/layout.tsx
// Practice Architect Application Shell
import { Metadata } from "next";
import { PracticeNav } from "@/components/practice/PracticeNav";

export const metadata: Metadata = {
  title: {
    default: "Practice Architect™",
    template: "%s | Practice Architect™",
  },
};

export default function ArchitectLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {/* On paper the Blueprint stands alone. */}
      <div className="print:hidden">
        <PracticeNav />
      </div>
      {children}
    </>
  );
}
