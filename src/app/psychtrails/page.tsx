import type { Metadata } from "next";
import PsychTrailsHome from "./_components/PsychTrailsHome";

// The page itself is interactive (a client component). A canonical set in a
// layout would leak to the pack, play and campus pages below, so it is set
// here.
export const metadata: Metadata = {
  title: "PsychTrails: practice a hard moment before you meet it",
  description:
    "Short interactive stories about everyday hard moments, such as a dining hall alone or a morning you cannot get up. Choose what to do and see what helps. No account; progress stays in this browser.",
  alternates: { canonical: "/psychtrails" },
};

export default function PsychTrailsPage() {
  return <PsychTrailsHome />;
}
