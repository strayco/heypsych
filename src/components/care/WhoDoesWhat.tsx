/**
 * Who does what: the kinds of help side by side, from
 * src/domains/patient-support/kinds-of-help.ts.
 *
 * A real table from a laptop up (the kinds as rows, so each one reads across
 * from what it is to how people pay); on a phone or tablet the same facts as
 * one short entry per kind, with the questions people compare most (can they
 * diagnose, can they prescribe) side by side. Both are server-rendered; one
 * shows at each size. Every answer is explicit: yes, no, or what it depends on.
 */

import Link from "next/link";
import { ArrowRight, Check, Minus } from "lucide-react";
import { KINDS_OF_HELP, KINDS_OF_HELP_NOTE, type KindOfHelp, type Scope } from "@/domains/patient-support/kinds-of-help";

function ScopeAnswer({ scope }: { scope: Scope }) {
  if (scope.answer === "depends") return <span className="text-label-primary">{scope.note}</span>;
  const yes = scope.answer === "yes";
  const Icon = yes ? Check : Minus;
  return (
    <span className="inline-flex items-start gap-1.5">
      <Icon aria-hidden className={`mt-[3px] h-4 w-4 shrink-0 ${yes ? "text-evergreen-700" : "text-label-tertiary"}`} />
      <span className={yes ? "text-label-primary" : "text-label-secondary"}>{scope.note ?? (yes ? "Yes" : "No")}</span>
    </span>
  );
}

export function WhoDoesWhat({ kinds = KINDS_OF_HELP }: { kinds?: KindOfHelp[] }) {
  return (
    <figure aria-labelledby="who-does-what-caption">
      <figcaption id="who-does-what-caption" className="sr-only">
        Kinds of mental health help, side by side: who provides each, whether they can diagnose or prescribe, the usual format and how people usually pay.
      </figcaption>

      {/* Laptop and up: one table. */}
      <div className="hidden overflow-hidden rounded-[24px] bg-white ring-1 ring-separator lg:block">
        <table className="w-full border-collapse text-left text-[15px] leading-snug">
          <thead>
            <tr className="bg-ivory text-[13px] text-label-secondary">
              <th scope="col" className="w-[21%] px-5 py-3.5 font-semibold">
                Kind of help
              </th>
              <th scope="col" className="w-[22%] px-4 py-3.5 font-semibold">
                Who provides it
              </th>
              <th scope="col" className="w-[12%] px-4 py-3.5 font-semibold">
                Can they diagnose?
              </th>
              <th scope="col" className="w-[13%] px-4 py-3.5 font-semibold">
                Can they prescribe?
              </th>
              <th scope="col" className="w-[14%] px-4 py-3.5 font-semibold">
                Usual format
              </th>
              <th scope="col" className="w-[18%] px-5 py-3.5 font-semibold">
                How people usually pay
              </th>
            </tr>
          </thead>
          <tbody>
            {kinds.map((k) => (
              <tr key={k.id} className={`border-t border-separator align-top ${k.id === "crisis" ? "bg-terracotta-50/60" : ""}`}>
                <th scope="row" className="px-5 py-4 font-normal">
                  <Link href={k.href} className="text-[15.5px] font-semibold text-label-primary underline decoration-separator-opaque underline-offset-4 hover:decoration-evergreen-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    {k.name}
                  </Link>
                  <span className="mt-1 block text-[14px] text-label-secondary">{k.what}</span>
                </th>
                <td className="px-4 py-4 text-label-secondary">{k.who}</td>
                <td className="px-4 py-4">
                  <ScopeAnswer scope={k.diagnose} />
                </td>
                <td className="px-4 py-4">
                  <ScopeAnswer scope={k.prescribe} />
                </td>
                <td className="px-4 py-4 text-label-secondary">{k.format}</td>
                <td className="px-5 py-4 text-label-secondary">{k.pay}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone and tablet: one short entry per kind, the two scope questions side by side. */}
      <ul className="divide-y divide-separator overflow-hidden rounded-[24px] bg-white ring-1 ring-separator lg:hidden">
        {kinds.map((k) => (
          <li key={k.id} className={`px-5 py-5 sm:px-6 ${k.id === "crisis" ? "bg-terracotta-50/60" : ""}`}>
            <h3 className="hp-subheading">
              <Link href={k.href} className="group inline-flex items-center gap-1.5 hover:text-evergreen-800 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                {k.name}
                <ArrowRight aria-hidden className="h-4 w-4 text-evergreen-700 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
              </Link>
            </h3>
            <p className="mt-1 text-[15px] leading-snug text-label-secondary">{k.what}</p>
            {/* Each dt/dd pair sits in one div directly inside the dl, as the HTML spec allows. */}
            <dl className="mt-3 grid grid-cols-2 gap-x-4 text-[14.5px] leading-snug">
              <div className="rounded-l-[14px] bg-canvas py-2.5 pl-3.5">
                <dt className="text-[13px] font-medium text-label-tertiary">Diagnose?</dt>
                <dd className="mt-0.5">
                  <ScopeAnswer scope={k.diagnose} />
                </dd>
              </div>
              <div className="-ml-4 rounded-r-[14px] bg-canvas py-2.5 pl-4 pr-3.5">
                <dt className="text-[13px] font-medium text-label-tertiary">Prescribe?</dt>
                <dd className="mt-0.5">
                  <ScopeAnswer scope={k.prescribe} />
                </dd>
              </div>
              <div className="col-span-2 mt-2.5">
                <dt className="inline font-medium text-label-primary">Who: </dt>
                <dd className="inline text-label-secondary">{k.who}</dd>
              </div>
              <div className="col-span-2 mt-1.5">
                <dt className="inline font-medium text-label-primary">Format: </dt>
                <dd className="inline text-label-secondary">{k.format}</dd>
              </div>
              <div className="col-span-2 mt-1.5">
                <dt className="inline font-medium text-label-primary">Pay: </dt>
                <dd className="inline text-label-secondary">{k.pay}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      <p className="mt-3 max-w-[62rem] text-[13px] leading-relaxed text-label-tertiary">{KINDS_OF_HELP_NOTE}</p>
    </figure>
  );
}
