"use client";

/**
 * One of the practice's numbers, edited where it is shown: the value reads
 * as text until it is chosen, then becomes a field; Enter or leaving the
 * field keeps it, Escape puts it back. A value the clinician has not set is
 * marked as an example, one value at a time.
 */

import { useEffect, useId, useRef, useState } from "react";
import { formatDollars } from "@/domains/practice-economics";
import type { NumberUnit } from "./stage-numbers";

export function formatNumber(value: number | null, unit: NumberUnit): string {
  if (value === null) return "Not entered";
  if (unit === "dollars") return formatDollars(value);
  if (unit === "percent") return `${Math.round(value * 1000) / 10}%`;
  return value.toLocaleString("en-US");
}

function toText(value: number | null, unit: NumberUnit): string {
  if (value === null) return "";
  if (unit === "dollars") return String(Math.round(value) / 100);
  if (unit === "percent") return String(Math.round(value * 1000) / 10);
  return String(value);
}

function fromText(text: string, unit: NumberUnit): number | null | undefined {
  const t = text.replace(/[,$%\s]/g, "");
  if (t === "") return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return undefined;
  if (unit === "dollars") return Math.round(n * 100);
  if (unit === "percent") return n / 100;
  return n;
}

export function ProvenanceTag({ entered }: { entered: boolean }) {
  return entered ? (
    <span className="text-[12px] font-medium text-label-tertiary">Yours</span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-caution-800">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-caution-500" />
      Example
    </span>
  );
}

export function InlineNumber({
  label,
  value,
  unit,
  per,
  nullable = false,
  max,
  integer = false,
  entered,
  readOnly = false,
  onCommit,
}: {
  label: string;
  value: number | null;
  unit: NumberUnit;
  per?: string;
  nullable?: boolean;
  max?: number;
  integer?: boolean;
  entered: boolean;
  readOnly?: boolean;
  onCommit: (value: number | null) => void;
}) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(toText(value, unit));
  const [invalid, setInvalid] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!editing) setText(toText(value, unit));
  }, [value, unit, editing]);
  useEffect(() => {
    if (editing) input.current?.select();
  }, [editing]);

  const commit = () => {
    let parsed = fromText(text, unit);
    if (parsed === null && !nullable) parsed = undefined;
    if (typeof parsed === "number") {
      if (integer) parsed = Math.round(parsed);
      if (max !== undefined && parsed > max) parsed = undefined;
    }
    if (parsed === undefined) {
      setInvalid(true);
      return false;
    }
    setInvalid(false);
    setEditing(false);
    if (parsed !== value) onCommit(parsed);
    return true;
  };

  const shown = (
    <>
      <span className="tabular-nums">{formatNumber(value, unit)}</span>
      {per && value !== null && <span className="font-normal text-label-tertiary"> {per}</span>}
    </>
  );

  return (
    <div className="flex min-h-[44px] items-center justify-between gap-3 py-1.5">
      <span className="min-w-0">
        <span id={`${id}-label`} className="block text-[14px] text-label-secondary">
          {label}
        </span>
        <ProvenanceTag entered={entered} />
      </span>
      {readOnly ? (
        <span className="text-right text-[15px] font-semibold text-label-primary">{shown}</span>
      ) : editing ? (
        <span className="flex flex-col items-end">
          <span className={`hp-field flex items-center rounded-lg border bg-white px-2 focus-within:ring-2 focus-within:ring-evergreen-500/40 ${invalid ? "border-negative" : "border-evergreen-300"}`}>
            {unit === "dollars" && <span aria-hidden className="text-[14px] text-label-tertiary">$</span>}
            <input
              ref={input}
              id={id}
              aria-labelledby={`${id}-label`}
              aria-invalid={invalid || undefined}
              inputMode="decimal"
              autoComplete="off"
              value={text}
              placeholder={nullable ? "Not entered" : undefined}
              onChange={(e) => {
                setText(e.target.value);
                setInvalid(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (commit()) button.current?.focus();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setEditing(false);
                  setInvalid(false);
                  window.setTimeout(() => button.current?.focus(), 0);
                }
              }}
              onBlur={() => {
                if (!commit()) {
                  setEditing(false);
                  setInvalid(false);
                }
              }}
              className="w-24 bg-transparent py-1.5 pl-1 text-right text-[15px] tabular-nums text-label-primary outline-none"
            />
            {unit === "percent" && <span aria-hidden className="text-[14px] text-label-tertiary">%</span>}
          </span>
          {invalid && <span className="mt-1 text-[12px] text-negative-700">{max !== undefined && unit === "percent" ? "Between 0 and 100" : "A number, please"}</span>}
        </span>
      ) : (
        <button
          ref={button}
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`${label}: ${formatNumber(value, unit)}${per && value !== null ? ` ${per}` : ""}${entered ? "" : " (an example)"}. Change`}
          className="-mr-2 rounded-lg px-2 py-1.5 text-right text-[15px] font-semibold text-label-primary underline decoration-separator decoration-dotted underline-offset-[5px] hover:bg-ivory hover:decoration-evergreen-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/50"
        >
          {shown}
        </button>
      )}
    </div>
  );
}
