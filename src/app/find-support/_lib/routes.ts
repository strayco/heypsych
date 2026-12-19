/**
 * The starting points on /find-support, in the visitor's words, each leading
 * to the existing place that answers it: a therapist, a psychiatrist, help
 * for a child or teen, and affordable care, all reachable from the top of the
 * hub. Choosing one is navigation, not assessment: nothing is scored, stored
 * or inferred. The guided start is one route among the others, never a gate
 * in front of them.
 */

export interface CareRoute {
  id: string;
  title: string;
  /** One line on what is there. */
  line: string;
  /** The same in a few words, for a phone, where the routes must all fit near the top. */
  short: string;
  href: string;
  /** An in-page anchor for the row, for links that point at it (search sends "therapist without insurance" to #affordable). */
  anchor?: string;
}

export const CARE_ROUTES: CareRoute[] = [
  {
    id: "therapist",
    title: "Talk to a therapist",
    line: "Licensed therapists you can see online, with what each costs and whether it takes insurance.",
    short: "Online, with costs and insurance",
    href: "/tools/online-therapy",
  },
  {
    id: "psychiatrist",
    title: "See a psychiatrist",
    line: "Psychiatrists near you from the national provider registry, or medication help online.",
    short: "Near you, or online",
    href: "/psychiatrists",
  },
  {
    id: "young-people",
    title: "Help for a child or teen",
    line: "Who to talk to first, support for parents and carers, and lines young people can call or text.",
    short: "Who to talk to first, and youth lines",
    href: "/find-support/young-people",
  },
  {
    id: "affordable",
    title: "Something affordable or free",
    line: "Sliding-scale fees, community clinics, insurance and Medicaid, and support that costs nothing.",
    short: "Sliding scale, clinics, Medicaid, free support",
    href: "/find-support/affordable",
    anchor: "affordable",
  },
];

/** What comes after care is found: the hub ends with it, beside support lines and guides (journey: Find care → resources). */
export const BETWEEN_ROUTE: CareRoute = {
  id: "between",
  title: "Support between appointments",
  line: "Apps, peer support and coaching for the days in between.",
  short: "Apps, peer support and coaching",
  href: "/tools",
};

/** The guided start: optional, and last. Wording authorized at launch (PATIENT_PILOT_CONTRACT §12.2–12.3). */
export const GUIDED_ROUTE: CareRoute = {
  id: "unsure",
  title: "Not sure yet",
  line: "One safety question, then a next step that updates as you answer. About a minute. Your answers stay on this device.",
  short: "One safety question, then a next step",
  href: "/find-support?need=support",
};
