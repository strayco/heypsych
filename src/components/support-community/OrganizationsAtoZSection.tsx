"use client";

import { useState, useMemo } from "react";
import { ArrowUpRight, Check, Phone, Search } from "lucide-react";
import { Pagination } from "@/components/ui/pagination";
import type { AccessType, Resource } from "@/lib/types/support-community";

interface OrganizationResource extends Resource {
  website?: string;
  categories?: string[];
  metadata?: {
    conditions?: string[];
    [key: string]: any;
  };
}

interface Props {
  organizations: OrganizationResource[];
  page?: number;
}

const ITEMS_PER_PAGE = 30;

// Category label mappings
const CATEGORY_LABELS: Record<string, string> = {
  'anxiety': 'Anxiety',
  'depression': 'Depression',
  'bipolar': 'Bipolar',
  'mood-disorders': 'Mood Disorders',
  'ocd': 'OCD',
  'trauma': 'Trauma / PTSD',
  'psychosis': 'Psychosis',
  'schizophrenia': 'Schizophrenia',
  'eating-disorders': 'Eating Disorders',
  'addiction': 'Addiction',
  'substance-use': 'Substance Use',
  'recovery': 'Recovery',
  'lgbtq+': 'LGBTQ+',
  'bipoc': 'BIPOC',
  'identity': 'Identity',
  'faith-based': 'Faith-Based',
  'youth': 'Youth',
  'students': 'Students',
  'family': 'Family',
  'caregivers': 'Caregivers',
  'mental-health': 'Mental Health',
  'suicide-prevention': 'Suicide Prevention',
  'support-groups': 'Support Groups',
  'peer-support': 'Peer Support',
  'panic': 'Panic',
};

const ACCESS_LABELS: Record<AccessType, string> = {
  hotline: "Hotline",
  text: "Text",
  chat: "Live Chat",
  online: "Online",
  "in-person": "In Person",
};

const GENERIC_CATEGORY_IDS = new Set([
  "support-groups",
  "peer-support",
  "mental-health",
  "identity",
  "support-community",
]);

const GENERIC_KEYWORD_TERMS = new Set([
  "support",
  "support group",
  "support groups",
  "group",
  "community",
  "mental health",
  "mental-health",
  "wellness",
  "resource",
  "resources",
  "program",
  "programs",
  "education",
  "info",
  "information",
  "treatment",
  "therapy",
]);

const TAG_FILTERS = [
  {
    id: "addiction",
    label: "Addiction & Recovery",
    matchers: ["addiction", "substance use", "substance-use", "alcohol", "alcohol use", "drug use", "recovery"],
  },
  {
    id: "anxiety",
    label: "Anxiety & Panic",
    matchers: ["anxiety", "panic"],
  },
  {
    id: "depression",
    label: "Depression & Mood",
    matchers: ["depression", "mood"],
  },
  {
    id: "ocd",
    label: "OCD & Related",
    matchers: ["ocd", "body focused", "hoarding", "bfrb"],
  },
  {
    id: "ptsd",
    label: "Trauma & PTSD",
    matchers: ["ptsd", "trauma"],
  },
  {
    id: "adhd",
    label: "ADHD & Neurodiversity",
    matchers: ["adhd", "add", "autism", "asd", "asperger", "neurodiversity"],
  },
  {
    id: "eating",
    label: "Eating Disorders",
    matchers: ["eating disorder", "anorexia", "bulimia", "binge eating"],
  },
  {
    id: "youth",
    label: "Youth & Students",
    matchers: ["youth", "student", "college"],
  },
  {
    id: "family",
    label: "Family & Caregivers",
    matchers: ["family", "caregiver", "parents"],
  },
  {
    id: "lgbtq",
    label: "LGBTQ+",
    matchers: ["lgbtq", "lgbtq+", "queer", "trans"],
  },
  {
    id: "bipoc",
    label: "BIPOC & Identity",
    matchers: ["bipoc", "latinx", "identity", "hispanic"],
  },
  {
    id: "faith",
    label: "Faith-Based",
    matchers: ["faith", "faith-based"],
  },
  {
    id: "suicide",
    label: "Suicide Prevention",
    matchers: ["suicide prevention", "suicide"],
  },
  {
    id: "perinatal",
    label: "Perinatal & Postpartum",
    matchers: ["postpartum", "perinatal", "maternal"],
  },
  {
    id: "psychosis",
    label: "Psychosis & Schizophrenia",
    matchers: ["psychosis", "schizo", "schizophrenia"],
  },
] as const;

const TAG_FILTER_LOOKUP = TAG_FILTERS.reduce<Record<string, (typeof TAG_FILTERS)[number]>>(
  (acc, filter) => {
    acc[filter.id] = filter;
    return acc;
  },
  {}
);

const CONDITION_KEYWORD_PATTERNS = [
  "adhd",
  "add",
  "autism",
  "asd",
  "anxiety",
  "panic",
  "depression",
  "bipolar",
  "ocd",
  "ptsd",
  "trauma",
  "substance",
  "alcohol",
  "addiction",
  "suicide",
  "psychosis",
  "schizo",
  "eating",
  "grief",
  "loss",
];

function formatTagLabel(tag: string) {
  const trimmed = tag.trim();
  if (!trimmed) return "";
  if (/^[A-Z0-9+]+$/.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-z0-9+]+$/.test(trimmed) && trimmed.length <= 6) {
    return trimmed.toUpperCase();
  }
  return trimmed
    .split(/[-_/]/)
    .map((segment) =>
      segment
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
    )
    .join(" ");
}

function isConditionKeyword(keyword: string) {
  const normalized = keyword.trim().toLowerCase();
  if (!normalized || GENERIC_KEYWORD_TERMS.has(normalized)) {
    return false;
  }
  return CONDITION_KEYWORD_PATTERNS.some((pattern) => normalized.includes(pattern));
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getOrganizationTags(organization: OrganizationResource): string[] {
  const defaultFallback = organization.subcategory || organization.category || "Community Support";
  const normalizedDefault = defaultFallback.trim().toLowerCase();
  const fallbackLabel = normalizedDefault === "support-community" ? "" : defaultFallback;

  const baseTagLabels =
    organization.tags?.map((tag) => formatTagLabel(tag)).filter(Boolean) || [];

  const categoryTags =
    organization.categories
      ?.filter((cat) => !GENERIC_CATEGORY_IDS.has(cat))
      .map((cat) => CATEGORY_LABELS[cat] || formatTagLabel(cat)) || [];

  const metadataConditionTags =
    organization.metadata?.conditions?.map((condition) => formatTagLabel(condition)) || [];

  const keywordConditionTags =
    organization.keywords
      ?.filter(isConditionKeyword)
      .map((keyword) => formatTagLabel(keyword)) || [];

  const tagCandidates = [
    ...baseTagLabels,
    ...categoryTags,
    ...metadataConditionTags,
    ...keywordConditionTags,
    ...(fallbackLabel ? [fallbackLabel] : []),
  ];

  const seen = new Set<string>();
  const tags: string[] = [];

  tagCandidates.forEach((tag) => {
    const normalized = tag.trim();
    if (!normalized) return;
    const key = normalized.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    tags.push(normalized);
  });

  if (tags.length === 0) {
    tags.push("Community Support");
  }

  return tags;
}

function tagMatches(tag: string, matcher: string): boolean {
  const pattern = new RegExp(`\\b${escapeRegExp(matcher)}\\b`, "i");
  return pattern.test(tag);
}

function doesOrganizationMatchFilter(organization: OrganizationResource, filterId: string): boolean {
  const filter = TAG_FILTER_LOOKUP[filterId];
  if (!filter) return false;
  const tags = getOrganizationTags(organization);
  return tags.some((tag) => filter.matchers.some((matcher) => tagMatches(tag, matcher)));
}

interface TagFilterProps {
  tags: Array<{ id: string; label: string; count: number }>;
  selectedTag: string | null;
  onSelectTag: (tagId: string | null) => void;
}

function TagFilter({ tags, selectedTag, onSelectTag }: TagFilterProps) {
  const chip = (on: boolean) =>
    `inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
      on ? "bg-evergreen-800 text-white" : "bg-surface text-label-primary ring-1 ring-separator hover:ring-evergreen-300"
    }`;
  return (
    <div role="group" aria-label="Filter organizations by focus" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
      <button type="button" onClick={() => onSelectTag(null)} aria-pressed={selectedTag === null} className={chip(selectedTag === null)}>
        All
      </button>
      {tags.map((tag) => {
        const on = selectedTag === tag.id;
        return (
          <button key={tag.id} type="button" onClick={() => onSelectTag(on ? null : tag.id)} aria-pressed={on} className={chip(on)}>
            {on && <Check aria-hidden className="h-3.5 w-3.5" />}
            {tag.label}
            <span className={`tabular-nums ${on ? "text-white/70" : "text-label-tertiary"}`}>{tag.count}</span>
          </button>
        );
      })}
    </div>
  );
}

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  resultCount: number;
}

function SearchInput({ value, onChange, resultCount }: SearchInputProps) {
  return (
    <div>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-label-tertiary" />
        <input
          type="search"
          placeholder="Search by name, condition, or focus"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="off"
          className="h-12 w-full rounded-full border border-separator-opaque bg-surface pl-[3.25rem] pr-5 text-[16px] text-label-primary shadow-control placeholder:text-label-tertiary focus:border-evergreen-600 focus:outline-none"
          aria-label="Search organizations"
        />
      </div>
      {value && (
        <p className="mt-2 px-2 text-[13.5px] text-label-secondary" role="status" aria-live="polite">
          Found {resultCount} {resultCount === 1 ? "organization" : "organizations"}
        </p>
      )}
    </div>
  );
}

interface OrganizationCardProps {
  organization: OrganizationResource;
}

/** "https://www.nami.org/Support-Education/…" → "nami.org". */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
  }
}

function OrganizationCard({ organization }: OrganizationCardProps) {
  const tags = getOrganizationTags(organization);
  const [primaryPillLabel = organization.subcategory || organization.category || "Community Support", ...secondaryTags] =
    tags;
  const accessLabels =
    organization.access && organization.access.length
      ? organization.access.map((access) => ACCESS_LABELS[access] || formatTagLabel(access))
      : [];
  const websiteUrl = organization.url || organization.website || null;
  const facts = [...accessLabels, ...secondaryTags, organization.regions?.includes("INTL") ? "International" : null].filter(Boolean);

  return (
    <article className="flex h-full flex-col rounded-[22px] bg-surface p-5 ring-1 ring-separator sm:p-6">
      <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-botanical-700">{primaryPillLabel}</p>
      <h3 className="mt-1.5 text-[17.5px] font-semibold leading-snug text-label-primary">{organization.name}</h3>
      <p className="mt-2 text-[14.5px] leading-relaxed text-label-secondary">{organization.description}</p>
      {facts.length > 0 && <p className="mt-3 text-[13px] text-label-tertiary">{facts.join(" · ")}</p>}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {websiteUrl ? (
          <a
            href={websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-evergreen-800 px-4 text-[14px] font-semibold text-white hover:bg-evergreen-900"
          >
            {hostOf(websiteUrl)} <ArrowUpRight aria-hidden className="h-4 w-4" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : (
          <span className="text-[13.5px] text-label-tertiary">Website not provided</span>
        )}
        {organization.phones?.map((phone, index) => (
          <a
            key={index}
            href={`tel:${phone.number}`}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-4 text-[14px] font-medium text-label-primary ring-1 ring-separator hover:ring-evergreen-300"
          >
            <Phone aria-hidden className="h-4 w-4" />
            <span>
              {phone.label}: {phone.number}
            </span>
          </a>
        ))}
      </div>
    </article>
  );
}

export function OrganizationsAtoZSection({ organizations, page = 1 }: Props) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  // Phones show the first few until asked for all (or a filter is on).
  const [showAllPhone, setShowAllPhone] = useState(false);
  const narrowed = Boolean(searchQuery.trim() || selectedTag);

  // Build tag list with curated filters
  const filterTags = TAG_FILTERS.map((filter) => {
    const count = organizations.reduce(
      (acc, org) => acc + (doesOrganizationMatchFilter(org, filter.id) ? 1 : 0),
      0
    );
    return {
      id: filter.id,
      label: filter.label,
      count,
    };
  }).filter((tag) => tag.count > 0);

  // Apply search + tag filters
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const searchFiltered = normalizedQuery
    ? organizations.filter((org) => {
        const tags = getOrganizationTags(org);
        return (
          org.name.toLowerCase().includes(normalizedQuery) ||
          org.description.toLowerCase().includes(normalizedQuery) ||
          org.organization?.toLowerCase().includes(normalizedQuery) ||
          org.subcategory?.toLowerCase().includes(normalizedQuery) ||
          tags.some((tag) => tag.toLowerCase().includes(normalizedQuery))
        );
      })
    : organizations;

  const filteredOrganizations = selectedTag
    ? searchFiltered.filter((org) => doesOrganizationMatchFilter(org, selectedTag))
    : searchFiltered;

  // Pagination logic
  const { paginatedOrganizations, totalPages } = useMemo(() => {
    const startIndex = (page - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    const paginated = filteredOrganizations.slice(startIndex, endIndex);
    const total = Math.ceil(filteredOrganizations.length / ITEMS_PER_PAGE);
    return { paginatedOrganizations: paginated, totalPages: total };
  }, [filteredOrganizations, page]);

  return (
    <section aria-labelledby="organizations-title">
      <div className="grid gap-x-12 gap-y-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-end">
        <div>
          <h2 id="organizations-title" className="hp-title text-[30px] sm:text-[38px]">
            Organizations & support groups
          </h2>
          <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-label-secondary">
            Find peer support groups, advocacy organizations, and communities for specific conditions, identities, and life situations. All organizations offer free or low-cost support.
          </p>
        </div>
        <SearchInput value={searchQuery} onChange={setSearchQuery} resultCount={filteredOrganizations.length} />
      </div>

      <div className="mt-6">
        <TagFilter tags={filterTags} selectedTag={selectedTag} onSelectTag={setSelectedTag} />
      </div>

      {paginatedOrganizations.length > 0 ? (
        <>
          <ul className="mt-6 grid gap-3 md:grid-cols-2">
            {paginatedOrganizations.map((org, index) => {
              const key = org.id ? `${org.id}-${index}` : `${org.name}-${index}`;
              return (
                <li key={key} className={!showAllPhone && !narrowed && index >= 6 ? "max-sm:hidden" : ""}>
                  <OrganizationCard organization={org} />
                </li>
              );
            })}
          </ul>
          {!showAllPhone && !narrowed && paginatedOrganizations.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAllPhone(true)}
              className="mt-4 flex min-h-12 w-full items-center justify-center rounded-full bg-surface text-[15px] font-semibold text-label-primary ring-1 ring-separator-opaque sm:hidden"
            >
              Show all {paginatedOrganizations.length} organizations
            </button>
          )}

          {totalPages > 1 && (
            <div className="mt-8">
              <Pagination currentPage={page} totalPages={totalPages} baseUrl="/resources/support-community" tabParam="organizations" />
            </div>
          )}
        </>
      ) : (
        <div className="mt-6 rounded-[22px] bg-ivory px-6 py-10 text-center">
          <p className="text-[17px] font-semibold text-label-primary">No organizations found</p>
          <p className="mt-1 text-[14.5px] text-label-secondary">
            {searchQuery
              ? `No results for "${searchQuery}". Try different keywords or clear filters.`
              : selectedTag
              ? "No organizations in this category. Try selecting a different category."
              : "No organizations available."}
          </p>
        </div>
      )}
    </section>
  );
}
