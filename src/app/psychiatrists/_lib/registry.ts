/**
 * One psychiatrist from the national provider registry (NPPES), read on the
 * server for the profile page. Only what the registry holds: the name and
 * credential exactly as registered (no credential is filled in when the
 * registry has none), the specialties it lists (the primary first), the
 * practice location and phone, the NPI, licenses and the date the record was
 * created. The registry says nothing about availability, insurance or
 * telehealth, and nothing here implies it.
 */

const NPI_API = "https://npiregistry.cms.hhs.gov/api/";

interface NpiAddress {
  address_purpose: string;
  address_1: string;
  address_2?: string;
  city: string;
  state: string;
  postal_code: string;
  telephone_number?: string;
}

interface NpiTaxonomy {
  code: string;
  desc: string;
  primary: boolean;
  state?: string;
  license?: string;
}

interface NpiResult {
  number: string;
  basic: { first_name?: string; last_name?: string; credential?: string; enumeration_date?: string; name_prefix?: string };
  addresses?: NpiAddress[];
  taxonomies?: NpiTaxonomy[];
}

export interface RegistryPsychiatrist {
  npi: string;
  slug: string;
  name: string;
  credential: string | null;
  specialties: string[];
  practice: { street: string; city: string; state: string; zip: string } | null;
  phone: string | null;
  licenses: { state: string; number: string }[];
  since: string | null;
}

/** The registry writes names and places in capitals; set them in ordinary case for reading. */
export function readable(text: string | null | undefined): string {
  if (!text) return "";
  if (text !== text.toUpperCase()) return text;
  return text.toLowerCase().replace(/(^|[\s\-'’(,.])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

/** "Psychiatry & Neurology, Child & Adolescent Psychiatry" → "Child & Adolescent Psychiatry". */
export function specialtyLabel(desc: string): string {
  return desc.replace(/^Psychiatry & Neurology,\s*/i, "").trim();
}

export function npiFromSlug(slug: string): string | null {
  return slug.match(/(\d{10})$/)?.[1] ?? null;
}

export type RegistryLookup = { status: "found"; psychiatrist: RegistryPsychiatrist } | { status: "not-found" } | { status: "unavailable" };

export async function lookupPsychiatrist(slug: string): Promise<RegistryLookup> {
  const npi = npiFromSlug(slug);
  if (!npi) return { status: "not-found" };
  let data: { results?: NpiResult[] };
  try {
    const res = await fetch(`${NPI_API}?${new URLSearchParams({ version: "2.1", number: npi })}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 86400 },
    });
    if (!res.ok) return { status: "unavailable" };
    data = await res.json();
  } catch {
    return { status: "unavailable" };
  }
  const r = data.results?.[0];
  if (!r) return { status: "not-found" };
  const taxonomies = r.taxonomies ?? [];
  if (!taxonomies.some((t) => /psychiatr/i.test(t.desc ?? "") || t.code?.startsWith("2084"))) return { status: "not-found" };

  const location = r.addresses?.find((a) => a.address_purpose === "LOCATION") ?? r.addresses?.[0] ?? null;
  const ordered = [...taxonomies].sort((a, b) => Number(b.primary) - Number(a.primary));
  const specialties = [...new Set(ordered.map((t) => specialtyLabel(t.desc ?? "")).filter(Boolean))];
  const licenses = ordered
    .filter((t) => t.state && t.license)
    .map((t) => ({ state: t.state!, number: t.license! }))
    .filter((l, i, all) => all.findIndex((x) => x.state === l.state && x.number === l.number) === i);

  return {
    status: "found",
    psychiatrist: {
      npi: r.number,
      slug,
      name: readable(`${r.basic.first_name ?? ""} ${r.basic.last_name ?? ""}`.trim()),
      credential: r.basic.credential?.trim() || null,
      specialties,
      practice: location
        ? {
            street: readable([location.address_1, location.address_2].filter(Boolean).join(", ")),
            city: readable(location.city),
            state: location.state,
            zip: location.postal_code?.slice(0, 5) ?? "",
          }
        : null,
      phone: location?.telephone_number || null,
      licenses,
      since: r.basic.enumeration_date ?? null,
    },
  };
}
