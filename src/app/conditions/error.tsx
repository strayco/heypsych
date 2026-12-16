"use client";

import { useEffect } from "react";
import { SectionError } from "@/components/directory/SectionError";

export default function ConditionsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Conditions page error:", error);
  }, [error]);

  return <SectionError what="the conditions" hubHref="/conditions" hubLabel="All conditions" reset={reset} />;
}
