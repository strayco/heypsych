import type { Metadata } from "next";
import PsychiatristDirectory from "./_components/PsychiatristDirectory";

// The directory is interactive (a client component). Its title and description
// sit in layout.tsx, which profile pages share; the canonical belongs to this
// page alone, so it is set here, never in the layout.
export const metadata: Metadata = {
  alternates: { canonical: "/psychiatrists" },
};

export default function PsychiatristsPage() {
  return <PsychiatristDirectory />;
}
