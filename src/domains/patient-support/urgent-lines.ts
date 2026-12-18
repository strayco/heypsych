/**
 * The urgent-help lines shown on Find care pages, read from the crisis
 * records (data/resources/support-community/immediate-crisis) so the numbers
 * are exactly what the records hold. If a record is missing or unreadable,
 * the hardcoded crisis resources from the patient pilot contract
 * (./paths.ts, CRISIS_RESOURCES) stand in: urgent help never depends on a
 * data file loading. Pure.
 */

import { CRISIS_RESOURCES } from "./paths";

/** The fields of a crisis record this needs (see src/lib/types/support-community.ts). */
export interface CrisisRecordLike {
  id: string;
  name: string;
  phones?: { label: string; number: string }[];
  access?: string[];
  actions?: { chat_url?: string | null };
}

export interface UrgentLines {
  lifeline: { name: string; call: string; text: string | null; chatUrl: string | null };
  textLine: { name: string; keyword: string | null; number: string } | null;
}

const digits = (n: string) => n.replace(/[^\d]/g, "");

export function urgentLinesFrom(records: CrisisRecordLike[]): UrgentLines {
  const lifeline = records.find((r) => r.id === "988-lifeline");
  const textLine = records.find((r) => r.id === "crisis-text-line");

  const lifelineNumber = lifeline?.phones?.[0]?.number ? digits(lifeline.phones[0].number) : null;
  const fallbackLifeline = CRISIS_RESOURCES.find((c) => c.phone === "988");
  const call = lifelineNumber || fallbackLifeline?.phone || "988";

  const textPhone = textLine?.phones?.[0];
  const keyword = textPhone?.label.match(/^text\s+(\S+)\s+to$/i)?.[1] ?? null;
  const fallbackText = CRISIS_RESOURCES.find((c) => c.text)?.text?.match(/^(\S+)\s+to\s+(\d+)$/i);

  return {
    lifeline: {
      name: lifeline?.name ?? fallbackLifeline?.name ?? "988 Suicide & Crisis Lifeline",
      call,
      text: !lifeline || lifeline.access?.includes("text") ? call : null,
      chatUrl: lifeline?.actions?.chat_url ?? null,
    },
    textLine: textPhone
      ? { name: textLine!.name, keyword, number: digits(textPhone.number) }
      : fallbackText
        ? { name: "Crisis Text Line", keyword: fallbackText[1], number: fallbackText[2] }
        : null,
  };
}
