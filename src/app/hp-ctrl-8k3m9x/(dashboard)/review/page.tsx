/**
 * HeyPsych Admin — intelligence review.
 *
 * Top: what the native product cannot answer yet (knowledge gaps), ranked
 * with the factors behind each rank. Below: candidate updates the foundry
 * researched, with their evidence, machine checks, downstream impact and
 * the approval each one needs. Approving publishes through live updates.
 * Protected by the dashboard layout's admin session; the action route
 * checks the session again.
 */

import { approvalRequirement, CHANGE_KIND_LABELS, type CandidateUpdate } from "@/domains/intelligence/asset";
import { detectKnowledgeGaps, type KnowledgeGap } from "@/domains/intelligence/gaps";
import { loadGapProducts } from "@/lib/foundry/catalog";
import { gapEncounterCounts, listCandidates, type StoredCandidate } from "@/lib/foundry/store";

export const metadata = { title: "Intelligence review", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function show(attribute: string, value: unknown): string {
  if (value === undefined || value === null) return "None on record";
  if (attribute.endsWith("_cents") && typeof value === "number") return `$${(value / 100).toFixed(2)}`;
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function money(cents: number | null) {
  if (cents === null) return "not computable";
  const sign = cents > 0 ? "+" : cents < 0 ? "−" : "";
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

const STATE_TONE: Record<string, string> = {
  candidate: "bg-amber-50 text-amber-900",
  validated: "bg-fill-quaternary text-label-primary",
  corrected: "bg-fill-quaternary text-label-primary",
  published: "bg-emerald-50 text-emerald-900",
  rejected: "bg-fill-quaternary text-label-secondary",
  "rolled-back": "bg-fill-quaternary text-label-secondary",
  approved: "bg-emerald-50 text-emerald-900",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[9rem_1fr]">
      <dt className="text-xs text-label-tertiary">{label}</dt>
      <dd className="text-sm text-label-primary">{children}</dd>
    </div>
  );
}

function Actions({ c, published }: { c: CandidateUpdate; published: boolean }) {
  const req = approvalRequirement(c);
  const input = "w-full rounded-md border border-separator bg-surface px-2 py-1 text-sm";
  const button = "rounded-md px-3 py-1.5 text-sm font-medium";
  if (published) {
    return (
      <form method="post" action="/api/hp-ctrl-8k3m9x/review" className="flex items-center gap-2">
        <input type="hidden" name="action" value="rollback" />
        <input type="hidden" name="id" value={c.id} />
        <button className={`${button} border border-separator bg-surface text-label-primary`}>Roll back</button>
        <span className="text-xs text-label-tertiary">Restores what was live before this change.</span>
      </form>
    );
  }
  if (c.reviewState === "candidate" && c.verification === "fetch-blocked") {
    return (
      <form method="post" action="/api/hp-ctrl-8k3m9x/review" className="space-y-2">
        <input type="hidden" name="action" value="validate-override" />
        <input type="hidden" name="id" value={c.id} />
        <label className="block text-xs text-label-secondary">
          The page blocked automated reading. Open it, confirm the quote, and say how you checked it:
          <input name="note" className={input} required minLength={10} />
        </label>
        <button className={`${button} bg-label-primary text-white`}>Mark source checked</button>
      </form>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-xs text-label-secondary">Needs: {req.label}</p>
      <form method="post" action="/api/hp-ctrl-8k3m9x/review" className="space-y-2">
        <input type="hidden" name="action" value="approve" />
        <input type="hidden" name="id" value={c.id} />
        {req.needsOverrideNote && (
          <label className="block text-xs text-label-secondary">
            Override note (how you confirmed it)
            <input name="overrideNote" className={input} required minLength={10} />
          </label>
        )}
        {req.needsBoardReviewer && (
          <label className="block text-xs text-label-secondary">
            Board reviewer id
            <input name="boardReviewerId" className={input} required />
          </label>
        )}
        <label className="block text-xs text-label-secondary">
          Note (optional)
          <input name="note" className={input} />
        </label>
        <button className={`${button} bg-label-primary text-white`}>Approve and publish</button>
      </form>
      <details>
        <summary className="cursor-pointer text-xs font-medium text-label-secondary">Correct, then approve</summary>
        <form method="post" action="/api/hp-ctrl-8k3m9x/review" className="mt-2 space-y-2">
          <input type="hidden" name="action" value="correct" />
          <input type="hidden" name="id" value={c.id} />
          <label className="block text-xs text-label-secondary">
            Proposed value (JSON)
            <input name="proposedValue" className={`${input} font-mono`} defaultValue={JSON.stringify(c.proposedValue)} />
          </label>
          <label className="block text-xs text-label-secondary">
            Overlay to publish (JSON, editable fields only)
            <textarea name="overlay" rows={6} className={`${input} font-mono text-xs`} defaultValue={JSON.stringify(c.overlay, null, 2)} />
          </label>
          <label className="block text-xs text-label-secondary">
            What you corrected
            <input name="note" className={input} required minLength={10} />
          </label>
          {req.needsOverrideNote && (
            <label className="block text-xs text-label-secondary">
              Override note
              <input name="overrideNote" className={input} required minLength={10} />
            </label>
          )}
          <button className={`${button} border border-separator bg-surface text-label-primary`}>Save correction and publish</button>
        </form>
      </details>
      <form method="post" action="/api/hp-ctrl-8k3m9x/review" className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="action" value="reject" />
        <input type="hidden" name="id" value={c.id} />
        <label className="min-w-[14rem] flex-1 text-xs text-label-secondary">
          Reason
          <input name="reason" className={input} required minLength={5} />
        </label>
        <button className={`${button} border border-separator bg-surface text-negative`}>Reject</button>
      </form>
    </div>
  );
}

/** Field paths in reviewer terms; the path stays visible for precision. */
const ATTRIBUTE_LABELS: Record<string, string> = {
  "pricing.starting_price_cents": "Starting price",
  "pricing.starting_price_display": "Price as published",
  pricing_url: "Pricing page",
  integrations: "Integrations",
};

function CandidateCard({ s, gap, names }: { s: StoredCandidate; gap?: KnowledgeGap; names: Map<string, string> }) {
  const c = s.candidate;
  const published = c.reviewState === "published";
  const failed = c.checks.filter((k) => !k.ok);
  return (
    <article className="rounded-xl border border-separator bg-surface p-4" id={c.id}>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold text-label-primary">
          {names.get(c.entity.slug) ?? c.entity.slug} · {ATTRIBUTE_LABELS[c.attribute] ?? c.attribute}{" "}
          <span className="font-mono text-xs font-normal text-label-tertiary">{c.attribute}</span>
        </h3>
        <span className="flex items-center gap-2 text-xs">
          <span className={`rounded px-2 py-0.5 font-medium ${STATE_TONE[c.reviewState] ?? ""}`}>{c.reviewState}</span>
          <span className="text-label-tertiary">priority {s.priority}</span>
        </span>
      </header>
      <dl className="mt-3 space-y-2">
        <Field label="Change">
          <span className="text-label-secondary">{show(c.attribute, c.existingValue)}</span> → <strong>{show(c.attribute, c.proposedValue)}</strong>{" "}
          <span className="text-xs text-label-secondary">({CHANGE_KIND_LABELS[c.changeKind]})</span>
        </Field>
        {gap && <Field label="Why">{gap.title}</Field>}
        <Field label="Evidence">
          <ul className="space-y-1">
            {c.sources.map((src, i) => (
              <li key={i}>
                <q className="italic">{src.quote}</q>{" "}
                <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-xs underline">
                  {new URL(src.url).hostname}
                </a>{" "}
                <span className="text-xs text-label-tertiary">read {src.retrievedAt.slice(0, 10)} · {src.publisher}</span>
              </li>
            ))}
          </ul>
        </Field>
        <Field label="Verification">
          {c.verification}
          {failed.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-xs text-negative">
              {failed.map((k, i) => (
                <li key={i}>
                  {k.check}: {k.detail}
                </li>
              ))}
            </ul>
          )}
        </Field>
        {c.uncertainty.length > 0 && <Field label="Uncertainty">{c.uncertainty.join(" · ")}</Field>}
        {c.contradictions.length > 0 && <Field label="Contradictions">{c.contradictions.join(" · ")}</Field>}
        {c.downstream && (
          <Field label="Affects">
            {c.downstream.functions.length ? c.downstream.functions.join(", ") : "No Architect function"} · on {c.downstream.frontierAppearances} frontier setups · monthly{" "}
            {money(c.downstream.monthlyDeltaCents.one)} (1 clinician), {money(c.downstream.monthlyDeltaCents.three)} (3)
          </Field>
        )}
        <Field label="Produced by">
          {c.producedBy.pipeline} v{c.producedBy.version} ({c.producedBy.researcher === "ai-agent" ? "AI research, not proof" : "human"}) · risk {c.riskTier}
        </Field>
        {c.history.length > 0 && (
          <Field label="History">
            <ul className="text-xs text-label-secondary">
              {c.history.map((h, i) => (
                <li key={i}>
                  {h.at.slice(0, 16).replace("T", " ")} · {h.by} · {h.action}
                  {h.note ? ` · ${h.note}` : ""}
                </li>
              ))}
            </ul>
          </Field>
        )}
      </dl>
      {["candidate", "validated", "corrected", "published"].includes(c.reviewState) && (
        <div className="mt-4 border-t border-separator pt-3">
          <Actions c={c} published={published} />
        </div>
      )}
    </article>
  );
}

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string; id?: string }> }) {
  const { done, error, id } = await searchParams;
  let candidates: StoredCandidate[] = [];
  let gaps: KnowledgeGap[] = [];
  let names = new Map<string, string>();
  let loadError: string | null = null;
  try {
    const [stored, encounters, catalog] = await Promise.all([listCandidates(), gapEncounterCounts(30), loadGapProducts()]);
    candidates = stored;
    gaps = detectKnowledgeGaps({ products: catalog.products, now: Date.now(), encounters }).gaps;
    names = new Map(catalog.products.map((p) => [p.slug, p.name]));
  } catch (e) {
    loadError = e instanceof Error ? e.message : "Could not load the review queue";
  }
  const gapById = new Map(gaps.map((g) => [g.id, g]));
  const open = candidates.filter((s) => ["candidate", "validated", "corrected"].includes(s.candidate.reviewState)).sort((a, b) => b.priority - a.priority);
  const live = candidates.filter((s) => s.candidate.reviewState === "published");
  const closed = candidates.filter((s) => ["rejected", "rolled-back"].includes(s.candidate.reviewState));
  const answered = new Set(candidates.map((s) => s.candidate.gapId).filter(Boolean));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-label-primary">Intelligence review</h1>
        <p className="mt-1 max-w-3xl text-sm text-label-secondary">
          Research the foundry prepared. Nothing here is live until you approve it; approving publishes through live updates, with history and rollback. AI research is a
          lead, not proof: approval needs the source quote matched on the page or your written check.
        </p>
        {done && <p className="mt-2 text-sm text-emerald-800">Done: {done} {id}</p>}
        {error && <p className="mt-2 text-sm text-negative">Not done: {error}</p>}
        {loadError && <p className="mt-2 text-sm text-negative">{loadError}</p>}
      </div>

      <section aria-labelledby="gaps-title">
        <h2 id="gaps-title" className="text-lg font-semibold text-label-primary">
          What the product cannot answer yet
        </h2>
        <p className="text-sm text-label-secondary">
          {gaps.length} knowledge gaps, from five fictional practice shapes run through the optimizer (no customer data). Top 12:
        </p>
        <ol className="mt-2 divide-y divide-separator rounded-xl border border-separator bg-surface">
          {gaps.slice(0, 12).map((g) => (
            <li key={g.id} className="px-4 py-2.5 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium text-label-primary">{g.title}</span>
                <span className="text-xs text-label-tertiary">
                  priority {g.priority}
                  {answered.has(g.id) ? " · candidate in queue" : g.researchable ? "" : " · no public source"}
                </span>
              </div>
              <p className="text-xs text-label-secondary">
                {g.factors
                  .filter((f) => f.contribution > 0)
                  .map((f) => `${f.factor} ${f.contribution} (${f.detail})`)
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="queue-title" className="space-y-3">
        <h2 id="queue-title" className="text-lg font-semibold text-label-primary">
          Waiting for review ({open.length})
        </h2>
        {open.length === 0 && <p className="text-sm text-label-secondary">Nothing waiting.</p>}
        {open.map((s) => (
          <CandidateCard key={s.candidate.id} s={s} names={names} gap={s.candidate.gapId ? gapById.get(s.candidate.gapId) : undefined} />
        ))}
      </section>

      <section aria-labelledby="live-title" className="space-y-3">
        <h2 id="live-title" className="text-lg font-semibold text-label-primary">
          Published ({live.length})
        </h2>
        {live.map((s) => (
          <CandidateCard key={s.candidate.id} s={s} names={names} />
        ))}
      </section>

      {closed.length > 0 && (
        <details>
          <summary className="cursor-pointer text-lg font-semibold text-label-primary">Rejected and rolled back ({closed.length})</summary>
          <div className="mt-3 space-y-3">
            {closed.map((s) => (
              <CandidateCard key={s.candidate.id} s={s} names={names} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
