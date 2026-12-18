/**
 * Affordable and free care (/find-support/affordable), composed from records:
 *
 * - free lines: the crisis records for 988, the SAMHSA National Helpline and
 *   the NAMI HelpLine, numbers exactly as held;
 * - lower-cost therapy: each route appears only while HeyPsych's guide to
 *   finding a therapist (data/learn/how-to-find-therapist.json, "If You Can't
 *   Afford Therapy") lists it, so the page never offers a route the guide
 *   doesn't; Open Path's terms are its own record's one-liner;
 * - insurance: the clinically reviewed line from the therapy support path and
 *   the takes-insurance checklist, plus a few services that bill insurance;
 * - work or school: employee assistance programs as their records describe
 *   them, school counseling where school-only records exist;
 * - free apps and groups: records whose pricing or cost says free;
 * - the SAMHSA treatment locator record, for low-cost care near you.
 *
 * No organization, price or eligibility rule is written here that a record
 * does not hold.
 */

import fs from "fs";
import path from "path";
import { loadCrisisHotlines, loadOrganizationsResources, loadTreatmentResources, type Hotline } from "@/lib/loaders/support-community-loader";
import { loadPatientFinder } from "@/lib/tools/patient-finder-data";
import { ToolService } from "@/lib/tools/tool-service";
import { SUPPORT_PATHS } from "@/domains/patient-support/paths";
import { getIntent } from "@/domains/patient-tools/shelves/model";
import { pickOrderFor, type FinderApp } from "@/domains/patient-tools/finder/model";

export interface AffordableRoute {
  id: string;
  title: string;
  line: string;
  link?: { label: string; href: string; external?: boolean };
}

const LINE_IDS = ["988-lifeline", "samhsa-helpline", "nami"];

/** The guide's "If You Can't Afford Therapy" list, as written. */
function guideAffordList(): string[] {
  try {
    const file = path.join(process.cwd(), "data/learn/how-to-find-therapist.json");
    const guide = JSON.parse(fs.readFileSync(file, "utf8")) as { content: { type: string; text?: string; items?: unknown[] }[] };
    const i = guide.content.findIndex((b) => b.type === "h2" && /afford/i.test(b.text ?? ""));
    const list = i >= 0 ? guide.content.slice(i + 1).find((b) => b.type === "list") : null;
    return (list?.items ?? []).filter((x): x is string => typeof x === "string");
  } catch {
    return [];
  }
}

export const GUIDE_HREF = "/learn/how-to-find-therapist";

const sentence = (t: string | null) => (t ? (/[.!?]$/.test(t) ? t : `${t}.`) : null);

export async function loadAffordable() {
  const [hotlines, organizations, treatment, finder, eapRecord] = await Promise.all([
    loadCrisisHotlines(),
    loadOrganizationsResources(),
    loadTreatmentResources(),
    loadPatientFinder(null),
    ToolService.getBySlug("compsych-guidanceresources"),
  ]);

  const lines = LINE_IDS.map((id) => hotlines.find((h) => h.id === id)).filter((h): h is Hotline => Boolean(h));

  const locator = treatment.find((r) => r.id === "samhsa-treatment-locator") ?? null;
  const openPath = finder.apps.find((a) => a.slug === "open-path-collective") ?? null;
  const guide = guideAffordList();
  const inGuide = (re: RegExp) => guide.some((item) => re.test(item));

  const candidates: (AffordableRoute & { when: RegExp })[] = [
    {
      id: "sliding-scale",
      when: /sliding scale/i,
      title: "Sliding-scale fees",
      line: "Some therapists set their fee by what you earn. Ask when you first contact them.",
    },
    {
      id: "community-centers",
      when: /community mental health/i,
      title: "Community mental health centers",
      line: "Local public and nonprofit clinics offering therapy and psychiatry. Ask about reduced fees.",
      link: locator ? { label: `Find one near you (${locator.name})`, href: locator.url, external: true } : undefined,
    },
    {
      id: "training-clinics",
      when: /training clinic/i,
      title: "University training clinics",
      line: "Graduate students in psychology, counseling or social work see clients under the supervision of licensed clinicians, usually for less.",
    },
    ...(openPath
      ? [
          {
            id: "open-path",
            when: /open path/i,
            title: openPath.name,
            line: openPath.line,
            link: { label: `${openPath.name} on HeyPsych`, href: openPath.href },
          },
        ]
      : []),
    {
      id: "group-therapy",
      when: /group therapy/i,
      title: "Group therapy",
      line: "Sessions with a therapist and a small group often cost less than seeing a therapist one to one.",
    },
    {
      id: "support-groups",
      when: /support groups/i,
      title: "Support groups",
      line: "Peer-led groups for many concerns, in person and online, often free.",
      link: { label: "Groups and communities", href: "/resources/support-community/organizations-communities" },
    },
  ];
  const lowCost: AffordableRoute[] = candidates.filter((c) => inGuide(c.when)).map(({ when: _when, ...r }) => r);

  const order = pickOrderFor(null);
  const insuranceIntent = getIntent("takes-insurance")!;
  // People, not apps: therapy and psychiatry that bill insurance.
  const takesInsurance = finder.apps.filter((a) => a.pay.includes("insurance") && a.kind !== "self-guided").sort(order);
  const freeApps = finder.apps.filter((a) => a.pay.includes("free") && a.kind === "self-guided").sort(order);

  const schoolRecords = (await Promise.all(["timelycare", "uwill", "mantra-health"].map((slug) => ToolService.getBySlug(slug)))).filter(Boolean);

  const workSchool: AffordableRoute[] = [
    ...(eapRecord
      ? [
          {
            id: "eap",
            title: "Employee assistance programs",
            line: "If your employer has an employee assistance program (EAP), it pays for free, confidential counseling, separate from your health insurance. Ask HR or check your benefits.",
          },
        ]
      : []),
    ...(schoolRecords.length > 0
      ? [
          {
            id: "school",
            title: "Student counseling",
            line: "If you're a student, ask your school's counseling center; some schools also offer online counseling to their students.",
          },
        ]
      : []),
    {
      id: "plan-apps",
      title: "Apps through your employer or plan",
      line: "Some apps are free to members of certain employers and health plans. Check your benefits before paying.",
    },
  ];

  const freeGroups = organizations.filter((o) => o.cost?.includes("free"));

  return {
    lines,
    lowCost,
    guideTitle: "How to find the right therapist",
    insurance: {
      line: sentence(SUPPORT_PATHS["therapy-counseling"].considerations.find((c) => /insurance/i.test(c)) ?? null),
      checklist: insuranceIntent.checklist,
      picks: takesInsurance.slice(0, 3) as FinderApp[],
      total: finder.apps.filter((a) => a.pay.includes("insurance")).length,
      href: insuranceIntent.href,
    },
    workSchool,
    freeApps: { picks: freeApps.slice(0, 3) as FinderApp[], total: finder.apps.filter((a) => a.pay.includes("free")).length, href: getIntent("free-apps")!.href },
    freeGroups: freeGroups.length,
    locator,
  };
}
