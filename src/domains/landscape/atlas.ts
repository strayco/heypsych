/**
 * The atlas: the landscape of practice work grouped the way people
 * recognise it, in the order a client passes through a practice.
 *
 * Four stages (access, care, getting paid, running the practice) hold the
 * areas of work a clinician would name (scheduling, notes, prescribing,
 * insurance billing…). Each area is a set of capabilities from the
 * registry; what does it is aggregated from the landscape (which reads the
 * catalog's capability strengths), prices from the cost engine, and routes
 * from the catalog's own categories. Adding a capability, product or route
 * to the catalog updates the atlas without touching its presentation; the
 * test suite checks that every capability belongs to exactly one area.
 */

import type { CapabilityId } from "@/domains/architect/schemas/lifecycle";
import { getCapability } from "@/domains/architect/schemas/lifecycle";
import type { WorldObjectId } from "@/domains/architect/world/object-registry";
import type { Landscape, LandscapeRoute } from "./landscape";

export type StageId = "access" | "care" | "paid" | "run";

export type AreaIcon =
  | "signpost"
  | "calendar"
  | "clipboard"
  | "file"
  | "audio"
  | "video"
  | "pill"
  | "gauge"
  | "message"
  | "network"
  | "card"
  | "receipt"
  | "shield"
  | "calculator"
  | "users"
  | "lock"
  | "chart"
  | "cap";

export interface AtlasAreaDef {
  id: string;
  title: string;
  /** One line: what this work is. */
  summary: string;
  capabilities: CapabilityId[];
  icon: AreaIcon;
  /** The Practice Architect function for choosing a tool for this work. */
  job?: WorldObjectId;
  /** Catalog routes that also do this work (networks, insurers). */
  routes?: string[];
  /** Facts a practice must meet to use tools for this work. */
  requirements?: string[];
}

export interface AtlasStageDef {
  id: StageId;
  title: string;
  summary: string;
  areas: AtlasAreaDef[];
}

const BAA = "It handles client health information, so the vendor must sign a HIPAA business associate agreement with the practice.";

export const ATLAS_STAGES: AtlasStageDef[] = [
  {
    id: "access",
    title: "Access and intake",
    summary: "How people find a practice and become clients.",
    areas: [
      { id: "being-found", title: "Being found", summary: "Directories, referrals and reviews that bring new clients.", capabilities: ["patient-acquisition", "reputation-reviews", "referral-management", "crm-lead-management"], icon: "signpost", job: "practice_sign" },
      { id: "scheduling", title: "Scheduling", summary: "Booking, rescheduling, waitlists and reminders.", capabilities: ["scheduling", "waitlist-management", "appointment-reminders"], icon: "calendar", job: "reception_calendar" },
      { id: "intake", title: "Intake", summary: "Forms, consents, screening and matching before a first session.", capabilities: ["intake", "forms-e-signature", "screening-triage", "provider-matching"], icon: "clipboard", job: "intake_tablet", requirements: [BAA] },
    ],
  },
  {
    id: "care",
    title: "Deliver care",
    summary: "The clinical work and its record.",
    areas: [
      { id: "records", title: "Records and notes", summary: "The clinical record, progress notes and treatment plans.", capabilities: ["ehr-clinical-record", "clinical-documentation", "treatment-planning"], icon: "file", job: "clinical_computer", requirements: [BAA] },
      { id: "ai-notes", title: "AI-drafted notes", summary: "Notes drafted from a session for the clinician to review.", capabilities: ["ai-documentation-scribe"], icon: "audio", job: "ai_scribe", requirements: [BAA] },
      { id: "telehealth", title: "Video sessions", summary: "Seeing clients securely online.", capabilities: ["telehealth"], icon: "video", job: "telehealth_display", requirements: [BAA] },
      { id: "prescribing", title: "Prescribing", summary: "Sending prescriptions, including controlled substances.", capabilities: ["prescribing-erx", "epcs"], icon: "pill", job: "prescribing_station", requirements: ["Prescribing controlled substances electronically requires EPCS: DEA rules call for identity proofing and two-factor authentication."] },
      { id: "measurement", title: "Measurement", summary: "Validated scales and progress tracking over time.", capabilities: ["assessments-mbc"], icon: "gauge", job: "assessment_kit", requirements: [BAA] },
      { id: "communication", title: "Client messages", summary: "Secure messages, a client portal and the phone.", capabilities: ["secure-messaging", "patient-portal", "phone-contact-center"], icon: "message", job: "communication_phone", requirements: [BAA] },
      { id: "coordination", title: "Coordination", summary: "Working with other clinicians and handing care on.", capabilities: ["care-coordination", "referrals-transitions"], icon: "network" },
    ],
  },
  {
    id: "paid",
    title: "Get paid",
    summary: "Turning sessions into collected revenue.",
    areas: [
      { id: "payments", title: "Client payments", summary: "Cards on file, statements and payment plans.", capabilities: ["patient-payments", "patient-financing"], icon: "card", job: "payment_terminal" },
      { id: "insurance", title: "Insurance billing", summary: "Eligibility, claims, coding and denials.", capabilities: ["eligibility-verification", "billing-rcm", "coding", "claims-submission", "clearinghouse", "denial-management"], icon: "receipt", job: "billing_ledger", routes: ["provider-networks"], requirements: ["Billing an insurer requires being credentialed with that insurer first."] },
      { id: "credentialing", title: "Credentialing", summary: "Enrolling with insurers so their members can be seen in network.", capabilities: ["credentialing-payer-enrollment"], icon: "shield", routes: ["provider-networks"] },
    ],
  },
  {
    id: "run",
    title: "Run the practice",
    summary: "The business behind the care.",
    areas: [
      { id: "finances", title: "Books and payroll", summary: "Bookkeeping, taxes and paying the team.", capabilities: ["accounting", "payroll-compensation"], icon: "calculator", job: "accounting_folder" },
      { id: "team", title: "Team and supervision", summary: "Staff, schedules and clinical supervision.", capabilities: ["workforce-management", "clinical-supervision"], icon: "users" },
      { id: "compliance", title: "Security and compliance", summary: "Protecting records and meeting the rules.", capabilities: ["compliance-security", "quality-assurance"], icon: "lock", routes: ["malpractice-insurance"] },
      { id: "reporting", title: "Reporting", summary: "The numbers that show how the practice is going.", capabilities: ["analytics-bi"], icon: "chart" },
      { id: "licensure", title: "Licensure and education", summary: "Keeping a license current and learning.", capabilities: [], icon: "cap", routes: ["credentialing-workforce"] },
    ],
  },
];

export interface AtlasPart {
  id: CapabilityId;
  name: string;
  description: string;
  /** Products in the catalog doing this part fully. */
  doneBy: number;
}

export interface AtlasArea extends AtlasAreaDef {
  stage: StageId;
  parts: AtlasPart[];
  /** Products whose job this is, doing at least one part fully. */
  specialists: string[];
  /** Platforms doing at least one part fully, as part of running a practice. */
  platforms: string[];
  /** Products doing parts only in part (a limited version, or a paid add-on). */
  partly: string[];
  routesResolved: LandscapeRoute[];
  /** Published monthly prices among the specialists, one clinician; unknown prices are counted, never zero. */
  price: { low: number | null; high: number | null; unknown: number };
}

export interface Atlas {
  stages: (Omit<AtlasStageDef, "areas"> & { areas: AtlasArea[] })[];
  products: Landscape["products"];
  platforms: string[];
}

export function buildAtlas(landscape: Landscape): Atlas {
  const areaByCapability = new Map(landscape.domains.flatMap((d) => d.areas.map((a) => [a.capabilityId, a] as const)));
  const routes = new Map(landscape.domains.flatMap((d) => d.routes.map((r) => [r.id, r] as const)));
  const byName = (a: string, b: string) => landscape.products[a].name.localeCompare(landscape.products[b].name);
  return {
    products: landscape.products,
    platforms: landscape.platforms,
    stages: ATLAS_STAGES.map((stage) => ({
      ...stage,
      areas: stage.areas.map((def) => {
        const found = def.capabilities.map((c) => areaByCapability.get(c)).filter((a): a is NonNullable<typeof a> => !!a);
        const specialists = [...new Set(found.flatMap((a) => a.specialists))].sort(byName);
        const platforms = [...new Set(found.flatMap((a) => a.platforms))].sort(byName);
        const partly = [...new Set(found.flatMap((a) => a.partly))].filter((s) => !specialists.includes(s) && !platforms.includes(s)).sort(byName);
        const prices = specialists.map((s) => landscape.products[s].monthlyCents);
        const known = prices.filter((p): p is number => p !== null);
        return {
          ...def,
          stage: stage.id,
          parts: def.capabilities.map((id) => {
            const a = areaByCapability.get(id);
            return { id, name: getCapability(id)?.name ?? id, description: a?.description ?? getCapability(id)?.description ?? "", doneBy: (a?.specialists.length ?? 0) + (a?.platforms.length ?? 0) };
          }),
          specialists,
          platforms,
          partly,
          routesResolved: (def.routes ?? []).map((r) => routes.get(r)).filter((r): r is LandscapeRoute => !!r),
          price: { low: known.length ? Math.min(...known) : null, high: known.length ? Math.max(...known) : null, unknown: prices.length - known.length },
        };
      }),
    })),
  };
}

/** The area holding a capability, for links like /explore#ai-documentation-scribe. */
export function areaForCapability(capabilityId: string): string | null {
  for (const s of ATLAS_STAGES) for (const a of s.areas) if (a.capabilities.includes(capabilityId as CapabilityId)) return a.id;
  return null;
}
