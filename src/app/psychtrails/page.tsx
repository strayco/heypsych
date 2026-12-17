import type { Metadata } from "next";
import PsychTrailsHome from "./_components/PsychTrailsHome";

// The page itself is interactive (a client component). A canonical set in a
// layout would leak to the pack, play and campus pages below, so it is set
// here.
export const metadata: Metadata = {
  alternates: { canonical: "/psychtrails" },
};

export default function PsychTrailsPage() {
  return <PsychTrailsHome />;
}
