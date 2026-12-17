import { PracticeNav } from "@/components/practice/PracticeNav";

// Every Practice page carries the Practice bar (discover / design). Layouts
// never set a canonical; each page sets its own (docs/active/RELEASING.md).
export default function PracticeLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PracticeNav />
      {children}
    </>
  );
}
