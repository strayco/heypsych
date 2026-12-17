import type { Metadata } from "next";
import ForCampuses from "./_components/ForCampuses";

// The page itself is interactive (a client component); its title and
// description are in layout.tsx. The canonical is page-level, never in a
// layout.
export const metadata: Metadata = {
  alternates: { canonical: "/for-campuses" },
};

export default function ForCampusesPage() {
  return <ForCampuses />;
}
