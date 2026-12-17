import type { Metadata } from "next";
import HowItWorks from "./_components/HowItWorks";

// The page itself is interactive (a client component); its title and
// description are in layout.tsx. The canonical is page-level, never in a
// layout.
export const metadata: Metadata = {
  alternates: { canonical: "/how-it-works" },
};

export default function HowItWorksPage() {
  return <HowItWorks />;
}
