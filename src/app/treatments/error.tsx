"use client";

import { useEffect } from "react";
import { logger } from "@/lib/utils/logger";
import { SectionError } from "@/components/directory/SectionError";

export default function TreatmentsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("Treatments page error", error);
  }, [error]);

  return <SectionError what="the treatments" hubHref="/treatments" hubLabel="All treatments" reset={reset} />;
}
