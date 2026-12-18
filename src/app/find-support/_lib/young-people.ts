/**
 * Help for a child or teen (/find-support/young-people), from records:
 * crisis lines whose records are for young people (category "youth"),
 * numbers exactly as held; who to talk to first, in the reviewed support
 * paths' words; online services whose one-liner says they are for children,
 * teens or families; and groups whose records are for families or young
 * people. Nothing here is written that a record does not hold.
 */

import { loadCrisisHotlines, loadOrganizationsResources, type Hotline } from "@/lib/loaders/support-community-loader";
import type { Resource } from "@/lib/types/support-community";
import { loadPatientFinder } from "@/lib/tools/patient-finder-data";
import { SUPPORT_PATHS } from "@/domains/patient-support/paths";
import { pickOrderFor, type FinderApp } from "@/domains/patient-tools/finder/model";

const FOR_YOUNG = /\b(children|kids|teens?|adolescents?|young people|families)\b/i;

export async function loadYoungPeople() {
  const [hotlines, organizations, finder] = await Promise.all([loadCrisisHotlines(), loadOrganizationsResources(), loadPatientFinder(null)]);

  const lines: Hotline[] = hotlines
    .filter((h) => (h.categories ?? []).includes("youth") && h.contacts.some((c) => c.region === "US"))
    .sort((a, b) => a.name.localeCompare(b.name));

  const services: FinderApp[] = finder.apps
    .filter((a) => a.kind !== "self-guided" && FOR_YOUNG.test(a.line))
    .sort(pickOrderFor(null));

  const groups: Resource[] = organizations
    .filter((o) => (o.tags ?? []).some((t) => t === "family" || t === "youth") || /\b(children|teens?|young people|kids)\b/i.test(`${o.name} ${o.description}`))
    .sort((a, b) => a.name.localeCompare(b.name));

  const primary = SUPPORT_PATHS["primary-care"];
  return {
    lines,
    services: services.slice(0, 3),
    servicesTotal: services.length,
    groups,
    doctor: primary.description,
  };
}
