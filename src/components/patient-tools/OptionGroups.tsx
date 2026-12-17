/**
 * A few options for a need, a few from each kind of help it has (apps on
 * your own, peer support and coaching, therapy, psychiatry), side by side on
 * wide screens so the kinds read as different things, not rungs of a ladder.
 * The order inside each group is `pickOrder`, stated on the page.
 */

import type { CareGroupId, FinderApp } from "@/domains/patient-tools/finder/model";
import { OptionRow } from "./OptionRow";

export interface OptionGroup {
  group: { id: CareGroupId; title: string };
  picks: FinderApp[];
  total: number;
}

export function OptionGroups({ groups, idPrefix, headingLevel = 3 }: { groups: OptionGroup[]; idPrefix: string; /** The group headings' level; each option is one below. */ headingLevel?: 3 | 4 }) {
  const H = headingLevel === 3 ? "h3" : "h4";
  if (groups.length === 1) {
    // One kind already (an online therapy page): the options alone, two columns wide.
    return (
      <ul role="list" className="grid gap-x-12 border-t border-separator md:grid-cols-2">
        {groups[0].picks.map((a) => (
          <li key={a.slug} className="border-b border-separator">
            <OptionRow app={a} headingLevel={headingLevel} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="grid gap-x-12 gap-y-8 md:grid-cols-2">
      {groups.map(({ group, picks }) => (
        <section key={group.id} aria-labelledby={`${idPrefix}-${group.id}`} className="min-w-0">
          <H id={`${idPrefix}-${group.id}`} className="hp-subheading border-b border-separator pb-2.5">
            {group.title}
          </H>
          <ul role="list" className="divide-y divide-separator">
            {picks.map((a) => (
              <li key={a.slug}>
                <OptionRow app={a} headingLevel={headingLevel === 3 ? 4 : 5} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
