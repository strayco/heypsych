"use client";

/**
 * Every option for a need, on request: the same rows as the places to start,
 * in the same stated order, narrowed in place only by distinctions that
 * change a decision (the kind of help, what's going on, how you'd pay). Every
 * row is in the server HTML, so the whole list reads without JavaScript.
 */

import { useMemo, useState } from "react";
import { CARE_GROUPS, NEEDS, type CareGroupId, type FinderApp, type NeedId, type PayId } from "@/domains/patient-tools/finder/model";
import { OptionRow } from "../OptionRow";

export function OptionList({ apps, hidePay, showNeeds = true }: { apps: FinderApp[]; hidePay?: PayId; /** Offer "what's going on" filters (off on a need's own page). */ showNeeds?: boolean }) {
  const [group, setGroup] = useState<CareGroupId | null>(null);
  const [need, setNeed] = useState<NeedId | null>(null);
  const [pay, setPay] = useState<PayId | null>(null);

  const groups = CARE_GROUPS.map((g) => ({ ...g, count: apps.filter((a) => g.kinds.includes(a.kind)).length })).filter((g) => g.count > 0);
  const needs = showNeeds
    ? NEEDS.filter((n) => n.id !== "find-support")
        .map((n) => ({ ...n, count: apps.filter((a) => a.needs.includes(n.id)).length }))
        .filter((n) => n.count > 0 && n.count < apps.length)
    : [];
  const pays = (
    [
      ["free", "Free to start"],
      ["insurance", "Takes insurance"],
    ] as [PayId, string][]
  ).filter(([id]) => id !== hidePay && apps.some((a) => a.pay.includes(id)) && !apps.every((a) => a.pay.includes(id)));

  const list = useMemo(
    () =>
      apps.filter(
        (a) =>
          (!group || CARE_GROUPS.find((g) => g.id === group)!.kinds.includes(a.kind)) &&
          (!need || a.needs.includes(need)) &&
          (!pay || a.pay.includes(pay))
      ),
    [apps, group, need, pay]
  );

  const chip = (on: boolean) =>
    `inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[14.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
      on ? "bg-evergreen-800 text-white" : "bg-white text-label-primary ring-1 ring-separator hover:ring-label-tertiary"
    }`;

  const filters = groups.length > 1 || needs.length > 0 || pays.length > 0;

  return (
    <div>
      {filters && (
        <div className="flex flex-col gap-3">
          {groups.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of help">
              {groups.map((g) => (
                <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(group === g.id ? null : g.id)} className={chip(group === g.id)}>
                  {g.title} <span className="text-[12.5px] tabular-nums opacity-70">{g.count}</span>
                </button>
              ))}
            </div>
          )}
          {(needs.length > 0 || pays.length > 0) && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Narrow the list">
              {needs.map((n) => (
                <button key={n.id} type="button" aria-pressed={need === n.id} onClick={() => setNeed(need === n.id ? null : n.id)} className={chip(need === n.id)}>
                  {n.label}
                </button>
              ))}
              {pays.map(([id, label]) => (
                <button key={id} type="button" aria-pressed={pay === id} onClick={() => setPay(pay === id ? null : id)} className={chip(pay === id)}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <p className="mt-4 text-[14px] text-label-tertiary" aria-live="polite">
        {list.length} {list.length === 1 ? "option" : "options"}
      </p>

      <ul role="list" className="mt-1 divide-y divide-separator border-t border-separator">
        {list.map((a) => (
          <li key={a.slug}>
            <OptionRow app={a} />
          </li>
        ))}
      </ul>
    </div>
  );
}
