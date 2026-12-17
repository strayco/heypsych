"use client";

import React from "react";
import Link from "next/link";
import { siteConfig } from "@/lib/config/site";
import { Wordmark } from "@/components/brand/Wordmark";
import { LEAF_PATHS } from "@/components/brand/Wordmark";
import { Phone } from "lucide-react";

/**
 * The HeyPsych footer: a quiet evergreen ground for the whole product
 * family, with the crisis line first and always one tap away. Sitewide link
 * grids are not prefetched (they would fetch dozens of pages on every
 * view); the crisis page keeps the default so help is instant.
 */
export function Footer() {
  const currentYear = new Date().getFullYear();

  // The four destinations (docs/active/PRODUCT.md §2), then HeyPsych itself.
  const footerSections = [
    {
      title: "Understand",
      links: [
        { name: "Conditions", href: "/conditions" },
        { name: "Symptoms", href: "/symptoms" },
        { name: "Assessments", href: "/resources/assessments-screeners" },
        { name: "Guides", href: "/learn" },
      ],
    },
    {
      title: "Treatment",
      links: [
        { name: "All treatments", href: "/treatments" },
        { name: "Medications", href: "/treatments/medications" },
        { name: "Therapies", href: "/treatments/therapy" },
        { name: "Compare treatments", href: "/treatments/compare" },
      ],
    },
    {
      title: "Find care",
      links: [
        { name: "Kinds of help", href: "/find-support" },
        { name: "Psychiatrists", href: "/psychiatrists" },
        { name: "Apps and online care", href: "/tools" },
        { name: "Support lines and groups", href: "/resources/support-community" },
      ],
    },
    {
      title: "Practice",
      links: [
        { name: "Technology landscape", href: "/practice" },
        { name: "Practice Architect", href: "/architect" },
        { name: "All practice software", href: "/tools/for-clinicians" },
      ],
    },
    {
      title: "HeyPsych",
      links: [
        { name: "About", href: "/about" },
        { name: "How we review", href: "/about/review-methodology" },
        { name: "Sponsorship policy", href: "/about/sponsorship-policy" },
        { name: "Privacy", href: "/privacy" },
        { name: "Terms", href: "/terms" },
        { name: "Contact", href: "mailto:hello@heypsych.com" },
      ],
    },
  ];

  return (
    <footer id="site-footer" className="relative overflow-hidden bg-evergreen-900 text-white">
      {/* The two leaves, large and faint, as a watermark. */}
      <svg aria-hidden className="pointer-events-none absolute -right-24 -top-10 h-[460px] w-[460px] opacity-[0.07]" viewBox="0 0 64 64">
        <path fill="#FFFFFF" d={LEAF_PATHS.sage} />
        <path fill="#FFFFFF" d={LEAF_PATHS.evergreen} />
      </svg>

      {/* Crisis support comes first and never hides. */}
      <div className="relative border-b border-white/10">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="flex items-center gap-3 text-[15px] text-white/90">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-terracotta-400 text-white">
              <Phone aria-hidden className="h-4 w-4" />
            </span>
            If you&apos;re in crisis, help is available 24/7.
          </p>
          <div className="flex items-center gap-5 text-[15px]">
            <a href="tel:988" className="font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white">
              Call or text 988
            </a>
            <Link href="/resources/support-community/immediate-crisis" className="text-white/80 underline decoration-white/25 underline-offset-4 hover:text-white">
              More crisis resources
            </Link>
          </div>
        </div>
      </div>

      <div className="relative mx-auto max-w-[1320px] px-5 py-14 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_repeat(5,minmax(0,1fr))]">
          <div>
            <Wordmark size={24} tone="reverse" />
            <p className="mt-4 max-w-[17rem] text-[14.5px] leading-relaxed text-white/75">Mental health, made clearer: what is going on, the treatments, the care, and the work of practice.</p>
            <p className="mt-4 text-[13px] text-white/60">
              <Link href="/about/review-methodology" prefetch={false} className="underline decoration-white/25 underline-offset-4 hover:text-white">
                How clinical pages are reviewed and sourced
              </Link>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-5">
            {footerSections.map((section) => (
              <div key={section.title}>
                <h2 data-heading="sans" className="text-[12px] font-semibold uppercase tracking-[0.09em] text-white/55">
                  {section.title}
                </h2>
                <ul className="mt-3 space-y-2.5">
                  {section.links.map((link) => (
                    <li key={link.name}>
                      <Link href={link.href} prefetch={false} className="text-[14.5px] text-white/85 transition-colors hover:text-white">
                        {link.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-5 py-5 text-[12.5px] text-white/55 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            © {currentYear} {siteConfig.name}. All rights reserved.
          </p>
          <p>Educational information to support decisions, not a substitute for professional medical advice.</p>
        </div>
      </div>
    </footer>
  );
}
