/**
 * Support organisation / hotline page
 *
 * In the reference language: where you are, who they are, then the thing
 * people came for: how to reach them (call, text, chat, web) in one
 * prominent panel, with hours, cost and who it is for beside it.
 * Everything comes from the record.
 */

import Link from "next/link";
import { Phone } from "lucide-react";
import { Waves } from "@/components/illustrations/Waves";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import type { Channel, SupportView } from "@/domains/resources/experience/support";
import { textToBlocks } from "@/domains/articles/experience/model";

const VERB: Record<Channel["kind"], string> = {
  call: "Call",
  text: "Text",
  chat: "Chat",
  whatsapp: "WhatsApp",
  tty: "TTY",
  video: "Video",
  web: "Web",
};

function ChannelRow({ c, primary }: { c: Channel; primary: boolean }) {
  const external = c.href?.startsWith("http");
  const body = (
    <>
      <span
        aria-hidden="true"
        className={`flex h-11 w-16 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold uppercase tracking-[0.06em] ${
          primary ? "bg-terracotta-600 text-white" : "bg-surface text-terracotta-800 ring-1 ring-terracotta-200"
        }`}
      >
        {VERB[c.kind]}
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-label-primary block text-[16px] leading-snug font-medium">
          {c.label}
          {c.region && <span className="text-label-tertiary font-normal"> · {c.region}</span>}
        </span>
        {c.value && <span className={`block tabular-nums ${primary ? "text-label-primary text-[22px] font-semibold tracking-[-0.01em]" : "text-label-secondary text-[15px]"}`}>{c.value}</span>}
        {c.note && <span className="text-label-tertiary block text-[14px]">{c.note}</span>}
      </span>
      {c.href && (
        <span aria-hidden="true" className="text-[18px] text-label-tertiary group-hover:text-terracotta-700">
          {external ? "↗" : "→"}
        </span>
      )}
    </>
  );
  const cls = "group flex min-h-[64px] items-center gap-4 rounded-[18px] px-3 py-3 transition-colors";
  if (!c.href) return <li className={cls}>{body}</li>;
  return (
    <li>
      <a
        href={c.href}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className={`${cls} hover:bg-surface/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent`}
      >
        {body}
      </a>
    </li>
  );
}

export function SupportExperience({ support: x }: { support: SupportView }) {
  const firstDialable = x.channels.findIndex((c) => c.kind !== "web" && c.value);
  const facts = [
    x.availability ? { label: "Hours", value: x.availability } : null,
    x.cost.length ? { label: "Cost", value: x.cost.join(", ") } : x.free ? { label: "Cost", value: "Free" } : null,
    x.audience.length ? { label: "Who it's for", value: x.audience.join(", ") } : null,
    x.regions.length ? { label: "Where", value: x.regions.join(", ") } : null,
  ].filter((f): f is { label: string; value: string } => Boolean(f));
  const org = x.org && x.org !== x.name ? x.org : null;
  const kinds = [x.is247 ? "Open 24/7" : null, x.free ? "Free" : null, ...x.focus].filter(Boolean);

  return (
    <div className="bg-canvas">
      <header className="relative isolate overflow-hidden">
        <Waves tone="terracotta" seed={x.name} className="absolute right-0 top-0 -z-10 h-[130px] w-full opacity-70 sm:h-[280px] sm:w-[62%] sm:opacity-95 [mask-image:linear-gradient(to_right,transparent,black_40%)]" />
        <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8">
          <Breadcrumbs
            trail={[
              { label: "Find care", href: "/find-support" },
              { label: x.crisis ? "Crisis helplines" : "Support & community", href: x.crisis ? "/resources/support-community/immediate-crisis" : "/resources/support-community" },
            ]}
            current={x.name}
          />
          <p className="mt-6 text-[13px] font-semibold uppercase tracking-[0.08em] text-terracotta-800">
            {x.crisis ? "Helpline" : "Support organization"}
            {x.verified && <span className="font-medium normal-case tracking-normal text-label-tertiary"> · Details verified</span>}
          </p>
          <h1 className="hp-display mt-3 max-w-[20ch] text-[44px] sm:text-[64px] lg:text-[76px]">{x.name}</h1>
          {x.summary && <p className="mt-5 max-w-[44rem] text-[18px] leading-relaxed text-label-primary sm:text-[20px]">{x.summary}</p>}
          {org && <p className="mt-3 text-[14px] text-label-tertiary">Run by {org}</p>}
          {kinds.length > 0 && <p className="mt-4 text-[14.5px] font-medium text-label-secondary">{kinds.join(" · ")}</p>}
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        <div className="grid gap-3 sm:gap-4 lg:grid-cols-12">
          {x.channels.length > 0 && (
            <section aria-labelledby="reach-title" className="rounded-[28px] bg-terracotta-50 p-4 ring-1 ring-terracotta-100 sm:p-7 lg:col-span-8">
              <h2 id="reach-title" className="hp-title px-3 text-[28px] sm:text-[34px]">
                How to reach them
              </h2>
              <ul className="mt-3 space-y-1">
                {x.channels.map((c, i) => (
                  <ChannelRow key={`${c.kind}-${c.label}-${c.value}-${i}`} c={c} primary={i === firstDialable} />
                ))}
              </ul>
            </section>
          )}

          {facts.length > 0 && (
            <dl className={`grid content-start gap-2.5 sm:grid-cols-2 ${x.channels.length > 0 ? "lg:col-span-4 lg:grid-cols-1" : "lg:col-span-12 lg:grid-cols-4"}`}>
              {facts.map((f) => (
                <div key={f.label} className="rounded-[20px] bg-surface p-5 ring-1 ring-separator">
                  <dt className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">{f.label}</dt>
                  <dd className="mt-1.5 text-[16px] leading-snug text-label-primary">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {(x.bestFor.length > 0 || x.notFor.length > 0) && (
          <div className="mt-3 grid gap-3 sm:mt-4 sm:grid-cols-2 sm:gap-4">
            {[
              { title: "A good fit for", items: x.bestFor, dot: "bg-botanical-500" },
              { title: "Not the right place for", items: x.notFor, dot: "bg-label-tertiary" },
            ]
              .filter((g) => g.items.length > 0)
              .map((g) => (
                <div key={g.title} className="rounded-[22px] bg-surface p-5 ring-1 ring-separator sm:p-6">
                  <h2 data-heading="sans" className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">
                    {g.title}
                  </h2>
                  <ul className="mt-3 space-y-2">
                    {g.items.map((item) => (
                      <li key={item} className="flex gap-2.5 text-[15px] leading-snug text-label-primary">
                        <span aria-hidden="true" className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${g.dot}`} />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        )}

        {x.sections.length > 0 && (
          <div className="max-w-[46rem] pb-4 pt-6">
            {x.sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-28 pt-10">
                <h2 id={`${s.id}-title`} className="hp-heading text-[26px] sm:text-[30px]">
                  {s.title}
                </h2>
                <div className="mt-4">
                  {textToBlocks(s.text).map((b, i) =>
                    b.kind === "list" ? (
                      <ul key={i} className="mb-5 space-y-2">
                        {b.items.map((item, j) => (
                          <li key={j} className="flex gap-3 text-[17px] leading-[1.6] text-label-primary">
                            <span aria-hidden="true" className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-600" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : b.kind === "p" ? (
                      <p key={i} className="mb-4 text-[17px] leading-[1.7] text-label-primary">
                        {b.text}
                      </p>
                    ) : null
                  )}
                </div>
              </section>
            ))}
          </div>
        )}

        <section aria-label="If you need help now" className="mt-10 flex flex-col gap-4 rounded-[24px] bg-terracotta-50 p-5 ring-1 ring-terracotta-100 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <p className="flex items-start gap-3 text-[16px] leading-relaxed text-label-primary">
            <span aria-hidden className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-terracotta-400 text-white">
              <Phone className="h-4 w-4" />
            </span>
            <span>
              <strong className="font-semibold">In immediate danger?</strong> Call 911 or your local emergency number. In the US you can call or text{" "}
              <a href="tel:988" className="font-semibold underline decoration-terracotta-300 underline-offset-4">
                988
              </a>{" "}
              any time.
            </span>
          </p>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-[15px] sm:shrink-0">
            <Link href="/resources" className="inline-flex min-h-10 items-center font-semibold text-terracotta-800 underline decoration-terracotta-200 underline-offset-4 hover:decoration-terracotta-700">
              More support options
            </Link>
            <Link href="/psychiatrists" className="inline-flex min-h-10 items-center text-label-secondary hover:text-label-primary">
              Find a psychiatrist
            </Link>
          </p>
        </section>

        <footer className="pt-6">
          <p className="max-w-3xl text-[13px] leading-relaxed text-label-tertiary">
            Details come from the organization&apos;s public information. Check their website for the latest hours and services.
          </p>
        </footer>
      </div>
    </div>
  );
}
