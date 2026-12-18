/**
 * What a need page in Apps and online care shows, from the finder's records:
 * the options in scope in the stated order (`pickOrder`), a few from each kind
 * of help to start with, comparisons that fit, and the other needs.
 */

import { picksByGroup, pickOrderFor, type FinderApp, type NeedId } from "@/domains/patient-tools/finder/model";
import { CARE_NEEDS } from "@/domains/patient-tools/needs";
import type { PatientFinderData } from "@/lib/tools/patient-finder-data";
import type { OptionGroup } from "@/components/patient-tools/OptionGroups";

export function catalogBody(data: PatientFinderData, matches: (a: FinderApp) => boolean, currentHref: string, need: NeedId | null = null) {
  const apps = data.apps.filter(matches).sort(pickOrderFor(need));
  const all = picksByGroup(apps, 4, need);
  const groups: OptionGroup[] = all.length === 1 ? all : all.map((g) => ({ ...g, picks: g.picks.slice(0, 2) }));
  const inScope = new Set(apps.map((a) => a.slug));
  const slugByName = Object.fromEntries(data.apps.map((a) => [a.name, a.slug] as const));
  const comparisons = data.comparisons
    .filter((c) => {
      const [a, b] = c.slug.split("-vs-");
      return inScope.has(a) && inScope.has(b);
    })
    .map((c) => ({ href: c.href, label: c.label, slugs: slugByName }));
  const others = CARE_NEEDS.filter((n) => n.href !== currentHref).map((n) => ({ label: n.label, href: n.href }));
  return { apps, groups, comparisons, others };
}

