"use client";

import { useEffect } from "react";
import { logger } from "@/lib/utils/logger";
import { SectionError } from "@/components/directory/SectionError";

export default function ResourcesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("Resources page error", error);
  }, [error]);

  return <SectionError what="these resources" hubHref="/resources" hubLabel="All resources" reset={reset} />;
}
