/**
 * The starting points on /find-support, in the visitor's words, each leading
 * to the existing place that answers it. Choosing one is navigation, not
 * assessment: nothing is scored, stored or inferred. The guided start is one
 * route among the others, never a gate in front of them.
 */

export interface CareRoute {
  id: string;
  title: string;
  /** One line on what is there. */
  line: string;
  href: string;
  /** An in-page anchor for the row, for links that point at it (search sends "therapist without insurance" to #affordable). */
  anchor?: string;
}

export const CARE_ROUTES: CareRoute[] = [
  {
    id: "therapist",
    title: "Talk to a therapist",
    line: "Licensed therapists you can see online, with what each costs and whether it takes insurance.",
    href: "/tools/online-therapy",
  },
  {
    id: "psychiatrist",
    title: "See a psychiatrist",
    line: "Psychiatrists near you from the national provider registry, or medication help online.",
    href: "/psychiatrists",
  },
  {
    id: "young-people",
    title: "Help for a child or teen",
    line: "Who to talk to first, support for parents and carers, and lines young people can call or text.",
    href: "/find-support/young-people",
  },
  {
    id: "affordable",
    title: "Something affordable or free",
    line: "Sliding-scale fees, community clinics, insurance and Medicaid, and support that costs nothing.",
    href: "/find-support/affordable",
    anchor: "affordable",
  },
  {
    id: "between",
    title: "Support between appointments",
    line: "Apps, peer support and coaching for the days in between.",
    href: "/tools",
  },
];

/** The guided start: optional, and last. Wording authorized at launch (PATIENT_PILOT_CONTRACT §12.2–12.3). */
export const GUIDED_ROUTE: CareRoute = {
  id: "unsure",
  title: "Not sure yet",
  line: "One safety question, then a next step that updates as you answer. About a minute. Your answers stay on this device.",
  href: "/find-support?need=support",
};
