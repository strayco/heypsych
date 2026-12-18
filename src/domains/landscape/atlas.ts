/**
 * The atlas: the landscape of practice work grouped the way people
 * recognise it, in the order a client passes through a practice.
 *
 * Four domains (access and intake, delivering care, payments and revenue,
 * practice operations) hold the needs a clinician would name (scheduling,
 * notes, prescribing, insurance billing…). Each need is a set of
 * capabilities from the registry; what does it is aggregated from the
 * landscape (which reads the catalog's capability strengths), prices from
 * the cost engine, and routes from the catalog's own categories. Adding a
 * capability, product or route to the catalog updates the atlas without
 * touching its presentation; the test suite checks that every capability
 * belongs to exactly one need.
 *
 * A few needs in each domain lead (`lead`): the work most practices set up
 * first and recognise by name. The rest stay one step away, so nobody has
 * to learn the whole taxonomy to find their way.
 */

import type { CapabilityId } from "@/domains/architect/schemas/lifecycle";
import { getCapability } from "@/domains/architect/schemas/lifecycle";
import type { WorldObjectId } from "@/domains/architect/world/object-registry";
import type { Landscape, LandscapeRoute } from "./landscape";

export type StageId = "access" | "care" | "paid" | "run";

export type StageIcon = "people" | "care" | "card" | "gear";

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
  /** One complete line: what this work is. */
  summary: string;
  /** What the work accomplishes for a practice, in a sentence or two. Says nothing about any product. */
  accomplishes: string;
  capabilities: CapabilityId[];
  icon: AreaIcon;
  /** One of the two or three needs in its domain most practices recognise; the rest open on request. */
  lead?: boolean;
  /** The Practice Architect function for choosing a tool for this work. */
  job?: WorldObjectId;
  /** Catalog routes that also do this work (networks, insurers). */
  routes?: string[];
  /** Facts a practice must meet to use tools for this work. */
  requirements?: string[];
  /**
   * A property every tool holding client records needs (security), rather
   * than work a practice buys a product for. Nearly every record claims it,
   * so listing the products that do would name the whole catalog.
   */
  baseline?: boolean;
}

export interface AtlasStageDef {
  id: StageId;
  title: string;
  summary: string;
  icon: StageIcon;
  areas: AtlasAreaDef[];
}

const BAA = "It handles client health information, so the vendor must sign a HIPAA business associate agreement with the practice.";

export const ATLAS_STAGES: AtlasStageDef[] = [
  {
    id: "access",
    title: "Access and intake",
    summary: "How people find a practice and become clients.",
    icon: "people",
    areas: [
      {
        id: "being-found",
        title: "Being found",
        summary: "Directories, referrals and reviews that bring new clients.",
        accomplishes: "Puts a practice in front of people looking for care: directory listings, referral sources and reviews, and following up with the people who reach out.",
        capabilities: ["patient-acquisition", "reputation-reviews", "referral-management", "crm-lead-management"],
        icon: "signpost",
        lead: true,
        job: "practice_sign",
      },
      {
        id: "scheduling",
        title: "Scheduling",
        summary: "Booking, rescheduling, waitlists and reminders.",
        accomplishes: "Puts sessions on the calendar and keeps them there: booking and rescheduling, a reminder before each session, and a waitlist for openings.",
        capabilities: ["scheduling", "waitlist-management", "appointment-reminders"],
        icon: "calendar",
        lead: true,
        job: "reception_calendar",
      },
      {
        id: "intake",
        title: "Intake",
        summary: "Forms, consents, screening and matching before a first session.",
        accomplishes: "Everything a new client completes before the first session: forms, consents and screening questions, and in larger practices, matching to a clinician.",
        capabilities: ["intake", "forms-e-signature", "screening-triage", "provider-matching"],
        icon: "clipboard",
        lead: true,
        job: "intake_tablet",
        requirements: [BAA],
      },
    ],
  },
  {
    id: "care",
    title: "Delivering care",
    summary: "The clinical work and its record.",
    icon: "care",
    areas: [
      {
        id: "records",
        title: "Records and notes",
        summary: "The clinical record, progress notes and treatment plans.",
        accomplishes: "The clinical record a practice must keep for every client: progress notes, treatment plans and the documents that go with them.",
        capabilities: ["ehr-clinical-record", "clinical-documentation", "treatment-planning"],
        icon: "file",
        lead: true,
        job: "clinical_computer",
        requirements: [BAA],
      },
      {
        id: "ai-notes",
        title: "AI-drafted notes",
        summary: "Notes drafted from a session for the clinician to review.",
        accomplishes: "Drafts a progress note from a session recording or a dictated summary, for the clinician to review, edit and sign.",
        capabilities: ["ai-documentation-scribe"],
        icon: "audio",
        lead: true,
        job: "ai_scribe",
        requirements: [BAA],
      },
      {
        id: "telehealth",
        title: "Telehealth",
        summary: "Seeing clients securely by video.",
        accomplishes: "Secure video sessions, so clients can be seen without coming in.",
        capabilities: ["telehealth"],
        icon: "video",
        lead: true,
        job: "telehealth_display",
        requirements: [BAA],
      },
      {
        id: "prescribing",
        title: "Prescribing",
        summary: "Sending prescriptions, including controlled substances.",
        accomplishes: "Sends prescriptions to pharmacies electronically, including controlled substances where the system supports EPCS.",
        capabilities: ["prescribing-erx", "epcs"],
        icon: "pill",
        job: "prescribing_station",
        requirements: ["Prescribing controlled substances electronically requires EPCS: DEA rules call for identity proofing and two-factor authentication."],
      },
      {
        id: "measurement",
        title: "Measurement",
        summary: "Validated scales and progress tracking over time.",
        accomplishes: "Sends validated questionnaires between sessions and charts the scores over time.",
        capabilities: ["assessments-mbc"],
        icon: "gauge",
        job: "assessment_kit",
        requirements: [BAA],
      },
      {
        id: "communication",
        title: "Client messages",
        summary: "Secure messages, a client portal and the phone.",
        accomplishes: "How clients reach the practice between sessions: secure messages, a portal for forms and documents, and the phone.",
        capabilities: ["secure-messaging", "patient-portal", "phone-contact-center"],
        icon: "message",
        job: "communication_phone",
        requirements: [BAA],
      },
      {
        id: "coordination",
        title: "Coordination",
        summary: "Working with other clinicians and handing care on.",
        accomplishes: "Sharing information with a client’s other clinicians, referring clients on, and handing care over when it moves.",
        capabilities: ["care-coordination", "referrals-transitions"],
        icon: "network",
      },
    ],
  },
  {
    id: "paid",
    title: "Payments and revenue",
    summary: "Turning sessions into collected revenue.",
    icon: "card",
    areas: [
      {
        id: "payments",
        title: "Client payments",
        summary: "Cards on file, statements and payment plans.",
        accomplishes: "Collecting what clients pay directly: cards kept on file, invoices and statements, and payment plans.",
        capabilities: ["patient-payments", "patient-financing"],
        icon: "card",
        lead: true,
        job: "payment_terminal",
      },
      {
        id: "insurance",
        title: "Insurance billing",
        summary: "Eligibility, claims, coding and denials.",
        accomplishes: "Getting paid by insurers: checking a client’s coverage, coding and sending claims, and following up when a claim is denied.",
        capabilities: ["eligibility-verification", "billing-rcm", "coding", "claims-submission", "clearinghouse", "denial-management"],
        icon: "receipt",
        lead: true,
        job: "billing_ledger",
        routes: ["provider-networks"],
        requirements: ["Billing an insurer requires being credentialed with that insurer first."],
      },
      {
        id: "credentialing",
        title: "Credentialing",
        summary: "Enrolling with insurers so their members can be seen in network.",
        accomplishes: "Joining insurers’ networks so their members can be seen in network. It comes before billing an insurer.",
        capabilities: ["credentialing-payer-enrollment"],
        icon: "shield",
        routes: ["provider-networks"],
      },
    ],
  },
  {
    id: "run",
    title: "Practice operations",
    summary: "The business behind the care.",
    icon: "gear",
    areas: [
      {
        id: "finances",
        title: "Books and payroll",
        summary: "Bookkeeping, taxes and paying the team.",
        accomplishes: "The books behind a practice: bookkeeping, taxes, and paying anyone who works for it.",
        capabilities: ["accounting", "payroll-compensation"],
        icon: "calculator",
        lead: true,
        job: "accounting_folder",
      },
      {
        id: "team",
        title: "Team and supervision",
        summary: "Staff, schedules and clinical supervision.",
        accomplishes: "Running a team: staff, schedules and roles, and the clinical supervision pre-licensed clinicians work under.",
        capabilities: ["workforce-management", "clinical-supervision"],
        icon: "users",
      },
      {
        id: "compliance",
        title: "Security and compliance",
        summary: "Protecting records and meeting the rules.",
        accomplishes: "Protecting client records and meeting privacy rules, from who can open a record to the agreements a practice signs with its vendors.",
        capabilities: ["compliance-security", "quality-assurance"],
        icon: "lock",
        lead: true,
        routes: ["malpractice-insurance"],
        baseline: true,
        requirements: [
          "Every vendor that handles client health information must sign a HIPAA business associate agreement with the practice. A signed agreement is one requirement of HIPAA, not compliance on its own.",
          "A security attestation (SOC 2 or HITRUST) is a vendor’s independent evidence of its controls. Where a vendor gives none, HeyPsych’s records say “not stated”, which is not the same as no.",
        ],
      },
      {
        id: "reporting",
        title: "Reporting",
        summary: "The numbers that show how the practice is going.",
        accomplishes: "The numbers that show how a practice is doing: sessions, revenue, cancellations and outcomes over time.",
        capabilities: ["analytics-bi"],
        icon: "chart",
      },
      {
        id: "licensure",
        title: "Licensure and education",
        summary: "Keeping a license current and learning.",
        accomplishes: "Keeping a license current: continuing-education courses that count toward renewal. Check each course’s approval with your board.",
        capabilities: [],
        icon: "cap",
        routes: ["credentialing-workforce"],
      },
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
  /**
   * Products whose job this is, doing at least one part fully. Ordered by how
   * many of the need's parts each product's record lists as done fully, then
   * A–Z: a reading order by fit to the need, never by any commercial field.
   */
  specialists: string[];
  /** Platforms doing at least one part fully, as part of running a practice. Same order as specialists. */
  platforms: string[];
  /** Products doing parts only in part (a limited version, or a paid add-on), A–Z. */
  partly: string[];
  /** For each product listed, how many of the need's parts its record lists as done fully. */
  partsDone: Record<string, number>;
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
        const partsDone: Record<string, number> = {};
        for (const a of found) for (const slug of [...a.specialists, ...a.platforms]) partsDone[slug] = (partsDone[slug] ?? 0) + 1;
        const byFit = (a: string, b: string) => (partsDone[b] ?? 0) - (partsDone[a] ?? 0) || byName(a, b);
        // A product is listed for a need only when it does the need's defining work (its first capability)
        // or most of its parts. One minor part (an AI scribe that suggests billing codes, under insurance
        // billing) puts it under "in part", never beside the products whose job this is.
        const lead = found.find((a) => a.capabilityId === def.capabilities[0]);
        const qualifies = (slug: string) =>
          !!lead && (lead.specialists.includes(slug) || lead.platforms.includes(slug)) ? true : (partsDone[slug] ?? 0) * 2 > found.length;
        const allFull = [...new Set(found.flatMap((a) => [...a.specialists, ...a.platforms]))];
        const specialists = [...new Set(found.flatMap((a) => a.specialists))].filter(qualifies).sort(byFit);
        const platforms = [...new Set(found.flatMap((a) => a.platforms))].filter(qualifies).sort(byFit);
        const partly = [...new Set([...found.flatMap((a) => a.partly), ...allFull.filter((s) => !qualifies(s))])]
          .filter((s) => !specialists.includes(s) && !platforms.includes(s))
          .sort(byName);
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
          partsDone,
          routesResolved: (def.routes ?? []).map((r) => routes.get(r)).filter((r): r is LandscapeRoute => !!r),
          price: { low: known.length ? Math.min(...known) : null, high: known.length ? Math.max(...known) : null, unknown: prices.length - known.length },
        };
      }),
    })),
  };
}

/** Every need, in domain order. */
export function allAreas(atlas: Pick<Atlas, "stages">): AtlasArea[] {
  return atlas.stages.flatMap((s) => s.areas);
}

/** The need holding a capability, for links like /practice#ai-documentation-scribe. */
export function areaForCapability(capabilityId: string): string | null {
  for (const s of ATLAS_STAGES) for (const a of s.areas) if (a.capabilities.includes(capabilityId as CapabilityId)) return a.id;
  return null;
}

/** A hash on /practice (a need's id or one of its capabilities) to the need it opens, or null. */
export function areaForHash(hash: string): string | null {
  const h = hash.replace(/^#/, "");
  if (!h) return null;
  for (const s of ATLAS_STAGES) for (const a of s.areas) if (a.id === h) return a.id;
  return areaForCapability(h);
}

/**
 * Practice Architect, choosing a tool for a need's job. Work only some
 * practices do carries the practice shape that does it, so the choice opens
 * on a practice that needs it.
 */
export function chooseToolHref(area: Pick<AtlasAreaDef, "id" | "job">): string | null {
  if (!area.job) return null;
  const shape = area.id === "prescribing" ? "&services=meds" : area.id === "insurance" ? "&payment=both" : "";
  return `/architect?plan=choose-tool&job=${area.job}${shape}`;
}
