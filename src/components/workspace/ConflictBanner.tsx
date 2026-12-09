"use client";

/**
 * Shown when the same practice changed here and on another device. Both
 * versions are kept until the clinician picks one; the other stays in the
 * account's revision history.
 */

import type { SyncConflict } from "@/app/architect/_components/world/usePracticeProject";

function describe(p: SyncConflict["local"]) {
  const tools = new Set(p.assignments.map((a) => a.productSlug)).size;
  const when = new Date(p.updatedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return `${p.name}: ${tools} ${tools === 1 ? "tool" : "tools"}${p.economics ? ", numbers set" : ""}, edited ${when}`;
}

export function ConflictBanner({ conflict, onKeepLocal, onKeepServer }: { conflict: SyncConflict | null; onKeepLocal: () => void; onKeepServer: () => void }) {
  if (!conflict) return null;
  return (
    <div role="alert" className="border-t border-separator bg-caution-tint px-5 py-3 text-[14px] text-caution-900">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-2">
        <p className="min-w-0 flex-1">
          <strong className="font-semibold">This practice changed on another device.</strong> Choose which version to keep; the other stays in your account history.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onKeepLocal} className="rounded-full border border-caution-border bg-surface px-3 py-1.5 text-[13px] font-medium" title={describe(conflict.local)}>
            Keep this device&apos;s version
          </button>
          <button type="button" onClick={onKeepServer} className="rounded-full border border-caution-border bg-surface px-3 py-1.5 text-[13px] font-medium" title={describe(conflict.server)}>
            Use the other version
          </button>
        </div>
        <dl className="basis-full grid gap-1 text-[13px] sm:grid-cols-2">
          <div>
            <dt className="inline font-medium">This device: </dt>
            <dd className="inline">{describe(conflict.local)}</dd>
          </div>
          <div>
            <dt className="inline font-medium">Other device: </dt>
            <dd className="inline">{describe(conflict.server)}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
