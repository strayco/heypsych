"use client";

/**
 * The practice's Blueprint: what Practice Architect produces. The chosen
 * configuration, the tools already in use, what is still open, the costs,
 * the money, the decisions, what to ask each vendor and the steps in order,
 * composed by the same composer and renderer as every Blueprint
 * (`composeBlueprint`, `BlueprintReport`) from the practice in this browser.
 * It prints on its own and can be kept as text.
 */

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, Printer } from "lucide-react";
import type { PracticeProject } from "@/domains/architect/schemas/practice-project";
import type { ProductArchitectureMetadata } from "@/domains/architect/schemas/product-metadata";
import type { ArchitectProductDisplay } from "@/domains/architect/services/architect-product-service";
import { composeBlueprint } from "@/domains/blueprint/compose";
import { blueprintToMarkdown } from "@/domains/blueprint/markdown";
import type { BlueprintDocument } from "@/domains/blueprint/types";
import { BlueprintReport } from "@/components/blueprint/BlueprintReport";

export function BlueprintView({
  project,
  title,
  facets,
  metadataMap,
  displayMap,
  catalogVersion,
  printOnOpen,
  onPrinted,
  onBack,
}: {
  project: PracticeProject;
  /** The practice in words ("A solo therapy practice"), when it has no name of its own. */
  title: string;
  facets: string[];
  metadataMap: Map<string, ProductArchitectureMetadata>;
  displayMap: Map<string, ArchitectProductDisplay>;
  catalogVersion: string;
  printOnOpen: boolean;
  onPrinted: () => void;
  onBack: () => void;
}) {
  const [doc, setDoc] = useState<BlueprintDocument | null>(null);
  const named = useMemo(() => ({ ...project, name: !project.name || project.name === "My Practice" ? title : project.name }), [project, title]);

  // Composed after the view paints: the composer runs the optimizer and the recommendations once per tool.
  useEffect(() => {
    setDoc(null);
    const t = window.setTimeout(() => {
      setDoc(composeBlueprint({ project: named, metadataMap, displayMap, catalogVersion, id: project.id, generatedAt: project.updatedAt, sample: false }));
    }, 0);
    return () => window.clearTimeout(t);
  }, [named, metadataMap, displayMap, catalogVersion, project.id, project.updatedAt]);

  useEffect(() => {
    if (!doc || !printOnOpen) return;
    const t = window.setTimeout(() => {
      window.print();
      onPrinted();
    }, 150);
    return () => window.clearTimeout(t);
  }, [doc, printOnOpen, onPrinted]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const download = () => {
    if (!doc) return;
    const text = blueprintToMarkdown(doc, { preface: [facets.join(" · "), "A model, not a forecast: figures follow from the assumptions listed, and example values are marked."] });
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `heypsych-blueprint-${project.updatedAt.slice(0, 10)}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div>
      <div className="mx-auto flex max-w-[1080px] flex-wrap items-center justify-between gap-3 px-5 pt-6 sm:px-8 print:hidden">
        <button type="button" onClick={onBack} className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3 text-[14.5px] font-medium text-label-secondary hover:bg-fill-quaternary hover:text-label-primary">
          <ArrowLeft aria-hidden className="h-4 w-4" /> Back to the design
        </button>
        <span className="flex flex-wrap gap-2">
          <button type="button" disabled={!doc} onClick={() => window.print()} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-evergreen-800 px-5 text-[14.5px] font-semibold text-white hover:bg-evergreen-900 disabled:opacity-50">
            <Printer aria-hidden className="h-4 w-4" /> Print or save as PDF
          </button>
          <button type="button" disabled={!doc} onClick={download} className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 text-[14.5px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300 disabled:opacity-50">
            <Download aria-hidden className="h-4 w-4" /> Download as text
          </button>
        </span>
      </div>
      {doc ? (
        <BlueprintReport doc={doc} kicker="Practice Architect · Blueprint" subtitle={facets.join(" · ")} />
      ) : (
        <div role="status" className="mx-auto max-w-[1080px] px-5 py-16 text-[15px] text-label-secondary sm:px-8">
          Working out your Blueprint…
        </div>
      )}
    </div>
  );
}
