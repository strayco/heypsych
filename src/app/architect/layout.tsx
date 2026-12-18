// src/app/architect/layout.tsx
// Practice Architect: the global header only. The workspace is one screen,
// so the Practice sub-bar is not repeated here; "Practice" stays the active
// destination in the header (src/lib/navigation/destinations.ts).
import { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "Practice Architect™",
    template: "%s | Practice Architect™",
  },
};

export default function ArchitectLayout({ children }: { children: React.ReactNode }) {
  return children;
}
