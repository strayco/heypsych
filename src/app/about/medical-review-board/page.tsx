// Medical Review Board Page
// Displays all medical reviewers with credentials and expertise

import { Metadata } from "next";
import Link from "next/link";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import fs from 'fs';
import path from 'path';

// Type definitions
interface Reviewer {
  id: string;
  name: string;
  credentials: string;
  specialty: string;
  status?: string;
  board_certifications: string[];
  affiliations: string[];
  years_of_practice: number;
  clinical_expertise: string[];
  bio: string;
  image_url: string;
  profile_url: string;
}

interface Organization {
  name: string;
  description: string;
  url: string;
  established: string;
  mission: string;
}

interface ReviewBoardData {
  organization: Organization;
  reviewers: Reviewer[];
}

// Load reviewer data from JSON file
const getReviewBoardData = (): ReviewBoardData => {
  const filePath = path.join(process.cwd(), 'data', 'editorial', 'reviewers', 'medical-review-board.json');
  const content = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(content);
};

export const metadata: Metadata = {
  alternates: { canonical: "/about/medical-review-board" },
  title: "Medical Review Board",
  description: "Meet the board-certified psychiatrists and mental health professionals who review all medical content on HeyPsych to ensure accuracy and reliability.",
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: "Medical Review Board",
    description: "Board-certified psychiatrists and mental health professionals ensuring medical accuracy",
    url: "https://heypsych.com/about/medical-review-board",
    type: "website",
  },
};

export default function MedicalReviewBoardPage() {
  const reviewBoardData = getReviewBoardData();
  const { organization, reviewers } = reviewBoardData;

  // Generate Organization schema.org
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "MedicalOrganization",
    "name": organization.name,
    "description": organization.description,
    "url": organization.url,
    "foundingDate": organization.established,
    "logo": "https://heypsych.com/images/logo.png",
    "sameAs": [
      "https://twitter.com/heypsych",
      "https://linkedin.com/company/heypsych"
    ]
  };

  // Generate Person schema.org for each reviewer
  const personSchemas = reviewers.map((reviewer: Reviewer) => ({
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `https://heypsych.com/about/medical-review-board#${reviewer.id}`,
    "name": reviewer.name,
    "jobTitle": reviewer.specialty,
    "description": reviewer.bio,
    "image": `https://heypsych.com${reviewer.image_url}`,
    "credentialCategory": reviewer.credentials,
    "knowsAbout": reviewer.clinical_expertise,
    "affiliation": reviewer.affiliations.map((aff: string) => ({
      "@type": "Organization",
      "name": aff
    }))
  }));

  return (
    <>
      {/* Inject Organization Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />

      {/* Inject Person Schemas */}
      {personSchemas.map((schema: any, index: number) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <div className="bg-canvas">
        <DirectoryIntro
          title={organization.name}
          tone="sage"
          seed="medical-review-board"
          trail={[{ label: "About", href: "/about" }]}
          current="Medical review board"
          description={organization.description}
          compact
        />
        <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
          {/* Mission Statement */}
          <section aria-labelledby="mission" className="rounded-[30px] bg-ivory p-7 sm:p-10">
            <h2 id="mission" data-heading="sans" className="text-[14px] font-semibold uppercase tracking-[0.08em] text-evergreen-800">
              Our mission
            </h2>
            <p className="hp-title mt-3 max-w-[34ch] text-[26px] sm:text-[34px]">{organization.mission}</p>
          </section>

          {/* Review Board Members */}
          <section aria-labelledby="members" className="mt-14 sm:mt-16">
            <h2 id="members" className="hp-title text-[30px] sm:text-[38px]">
              Board members
            </h2>
            <ul className="mt-6 grid gap-3 sm:gap-4 lg:grid-cols-2">
              {reviewers.map((reviewer: Reviewer) => {
                const initials = reviewer.name.replace(/^Dr\.?\s+/i, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
                return (
                  <li key={reviewer.id} id={reviewer.id} data-testid="reviewer-card" className="scroll-mt-28 rounded-[28px] bg-surface p-6 ring-1 ring-separator sm:p-8">
                    <div className="flex items-start gap-5">
                      <span aria-hidden className="hp-heading flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-evergreen-50 text-[24px] text-evergreen-800 ring-1 ring-evergreen-100">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <h3 className="hp-heading text-[26px] sm:text-[30px]">{reviewer.name}</h3>
                        <p className="mt-1 text-[16px] text-label-primary">{reviewer.credentials}</p>
                        <p className="mt-1 text-[14.5px] text-label-secondary">
                          {reviewer.specialty} · {reviewer.years_of_practice}+ years of practice
                        </p>
                        {reviewer.status === "onboarding" && <p className="mt-2 text-[13.5px] font-medium text-caution-800">Currently onboarding</p>}
                      </div>
                    </div>

                    <p className="mt-6 text-[15.5px] leading-relaxed text-label-primary">{reviewer.bio}</p>

                    <dl className="mt-6 grid gap-5 border-t border-separator pt-5 sm:grid-cols-2">
                      <div>
                        <dt className="text-[13px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">Board certifications</dt>
                        <dd className="mt-2">
                          <ul className="space-y-1 text-[14.5px] leading-snug text-label-secondary">
                            {reviewer.board_certifications.map((cert: string, idx: number) => (
                              <li key={idx}>{cert}</li>
                            ))}
                          </ul>
                        </dd>
                      </div>
                      {reviewer.affiliations.length > 0 && (
                        <div>
                          <dt className="text-[13px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">Professional affiliations</dt>
                          <dd className="mt-2">
                            <ul className="space-y-1 text-[14.5px] leading-snug text-label-secondary">
                              {reviewer.affiliations.map((aff: string, idx: number) => (
                                <li key={idx}>{aff}</li>
                              ))}
                            </ul>
                          </dd>
                        </div>
                      )}
                      <div className="sm:col-span-2">
                        <dt className="text-[13px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">Clinical expertise</dt>
                        <dd className="mt-2 text-[14.5px] leading-relaxed text-label-secondary">{reviewer.clinical_expertise.join(" · ")}</dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Review Process */}
          <section aria-labelledby="process" className="mt-14 sm:mt-16">
            <h2 id="process" className="hp-title text-[30px] sm:text-[38px]">
              Our review process
            </h2>
            <ol className="mt-6 grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-4">
              {[
                { title: "Evidence-based research", body: "All content is developed using current peer-reviewed research, clinical guidelines, and evidence-based practices." },
                { title: "Medical review", body: "Each article is reviewed by board-certified psychiatrists or licensed mental health professionals with relevant expertise." },
                { title: "Regular updates", body: "Content is regularly reviewed and updated to reflect the latest research and clinical guidelines." },
                { title: "Transparency", body: "We clearly indicate when content was last reviewed and by whom, ensuring full transparency about our editorial process." },
              ].map((step, i) => (
                <li key={step.title} className="border-t-2 border-evergreen-700 pt-4">
                  <span className="hp-heading text-[28px] text-evergreen-700">{i + 1}</span>
                  <h3 className="mt-1 text-[17px] font-semibold text-label-primary">{step.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">{step.body}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* Contact */}
          <p className="mt-14 border-t border-separator pt-6 text-[15px] text-label-secondary">
            Questions about our review process? Contact us at{" "}
            <a href="mailto:hello@heypsych.com" className="font-semibold text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              hello@heypsych.com
            </a>
            . See also the{" "}
            <Link href="/about/review-methodology" className="font-semibold text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              review methodology
            </Link>
            .
          </p>
        </div>
      </div>
    </>
  );
}
