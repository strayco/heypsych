"use client";

/**
 * Every option on an intent page as a calm, compact list, not a wall of cards.
 * Two lenses on top (what's on your mind, how you'd pay) narrow it in place;
 * fifteen rows show, then "Show more". Each row: mark, name, what you get,
 * cost, privacy, save. The full list is also in the server HTML A–Z.
 */

import Link from "next/link";
import { useMemo, useState } from "react";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import { NEEDS, type FinderApp, type NeedId, type PayId } from "@/domains/patient-tools/finder/model";
import { whatYouGet } from "@/domains/patient-tools/shelves/model";
import { APPROACHES } from "@/domains/patient-tools/fit/model";
import { SaveButton } from "./SaveButton";

const PAGE = 15;

export function OptionList({ apps, hidePay }: { apps: FinderApp[]; hidePay?: PayId }) {
  const [need, setNeed] = useState<NeedId | null>(null);
  const [pay, setPay] = useState<PayId | null>(null);
  const [shown, setShown] = useState(PAGE);

  const needs = NEEDS.filter((n) => n.id !== "find-support")
    .map((n) => ({ ...n, count: apps.filter((a) => a.needs.includes(n.id)).length }))
    .filter((n) => n.count > 0 && n.count < apps.length);
  const pays = (
    [
      ["free", "Free to start"],
      ["insurance", "Takes insurance"],
    ] as [PayId, string][]
  ).filter(([id]) => id !== hidePay && apps.some((a) => a.pay.includes(id)));

  const list = useMemo(
    () => apps.filter((a) => (!need || a.needs.includes(need)) && (!pay || a.pay.includes(pay))),
    [apps, need, pay]
  );

  const chip = (on: boolean) =>
    `inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
      on ? "bg-evergreen-800 text-white" : "bg-white text-label-primary ring-1 ring-separator hover:ring-label-tertiary"
    }`;

  return (
    <div>
      {(needs.length > 0 || pays.length > 0) && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Narrow the list">
          {needs.map((n) => (
            <button
              key={n.id}
              type="button"
              aria-pressed={need === n.id}
              onClick={() => {
                setNeed(need === n.id ? null : n.id);
                setShown(PAGE);
              }}
              className={chip(need === n.id)}
            >
              {n.label} <span className="text-[12px] tabular-nums opacity-70">{n.count}</span>
            </button>
          ))}
          {pays.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={pay === id}
              onClick={() => {
                setPay(pay === id ? null : id);
                setShown(PAGE);
              }}
              className={chip(pay === id)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <p className="text-label-tertiary mt-4 text-[13px]" aria-live="polite">
        {list.length} {list.length === 1 ? "option" : "options"}
      </p>

      <ul className="mt-2 divide-y divide-separator overflow-hidden rounded-[22px] bg-white ring-1 ring-separator">
        {list.slice(0, shown).map((a) => (
          <li key={a.slug} className="relative flex min-h-[64px] items-center gap-3 px-4 py-3 transition-colors hover:bg-canvas">
            <ProductMonogram slug={a.slug} name={a.name} size={38} />
            <div className="min-w-0 flex-1">
              <Link href={a.href} className="block truncate text-[15.5px] font-semibold text-label-primary after:absolute after:inset-0 after:content-[''] hover:text-evergreen-800 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-accent">
                {a.name}
              </Link>
              <p className="text-label-tertiary truncate text-[13px]">
                {APPROACHES.find((x) => x.id === a.approaches[0])?.label ?? whatYouGet(a)} · {a.cost}
              </p>
            </div>
            <div className="hidden shrink-0 gap-1.5 text-[12px] sm:flex">
              {a.pay.includes("insurance") && <span className="rounded-full bg-botanical-50 px-2 py-0.5 text-botanical-800">Insurance</span>}
              <span className="rounded-full bg-fill-quaternary px-2 py-0.5 text-label-secondary">{a.privacy ? `Privacy ${a.privacy}` : "Privacy not graded"}</span>
            </div>
            <SaveButton slug={a.slug} name={a.name} />
          </li>
        ))}
      </ul>

      {list.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE * 2)} className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-white px-5 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary">
          Show {Math.min(PAGE * 2, list.length - shown)} more
        </button>
      )}
    </div>
  );
}
