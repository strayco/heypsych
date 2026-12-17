import { Metadata } from "next";
import { ReadingList, ReadingPage, ReadingSection } from "@/components/directory/ReadingPage";

export const metadata: Metadata = {
  alternates: { canonical: "/terms" },
  title: "Terms of Service",
  description: "HeyPsych terms of service - Terms and conditions for using our platform.",
};

const SECTIONS = [
  { id: "agreement", label: "Agreement to terms" },
  { id: "medical", label: "Medical disclaimer" },
  { id: "emergency", label: "Emergency situations" },
  { id: "use", label: "Use of service" },
  { id: "ip", label: "Intellectual property" },
  { id: "accuracy", label: "Accuracy of information" },
  { id: "links", label: "Third-party links" },
  { id: "liability", label: "Limitation of liability" },
  { id: "warranties", label: "Disclaimer of warranties" },
  { id: "indemnification", label: "Indemnification" },
  { id: "changes", label: "Changes to terms" },
  { id: "law", label: "Governing law" },
  { id: "contact", label: "Contact information" },
];

export default function TermsPage() {
  const lastUpdated = "August 2026";

  return (
    <ReadingPage
      title="Terms of Service"
      tone="mist"
      seed="terms"
      updated={`Last updated ${lastUpdated}`}
      sections={SECTIONS}
      related={[
        { label: "Privacy Policy", href: "/privacy" },
        { label: "About HeyPsych", href: "/about" },
      ]}
    >
      <ReadingSection id="agreement" title="Agreement to terms">
        <p>
          By accessing or using HeyPsych, you agree to be bound by these Terms of Service and all applicable laws and regulations. If you do not agree with any of these terms, you are prohibited from using this site.
        </p>
      </ReadingSection>

      <ReadingSection id="medical" title="Medical disclaimer">
        <div className="rounded-[22px] bg-caution-50 p-5 ring-1 ring-caution-100 sm:p-6">
          <p className="text-[16px] font-semibold text-label-primary">Important medical disclaimer:</p>
          <div className="mt-3">
            <ReadingList
              items={[
                "HeyPsych is a decision-support platform, not a medical provider",
                "We do not provide medical advice, diagnosis, or treatment",
                "Information on this site should not replace professional medical advice",
                "Always consult with qualified healthcare providers for medical decisions",
                "Never disregard professional medical advice based on information from this site",
                "We are not liable for any health-related decisions you make",
              ]}
            />
          </div>
        </div>
      </ReadingSection>

      <ReadingSection id="emergency" title="Emergency situations">
        <div className="rounded-[22px] bg-terracotta-50 p-5 ring-1 ring-terracotta-100 sm:p-6">
          <p className="text-[16px] leading-relaxed text-label-primary">
            <strong>Crisis support:</strong> If you are experiencing a mental health emergency or having thoughts of suicide, please:
          </p>
          <div className="mt-3">
            <ReadingList
              tone="terracotta"
              items={[
                <>
                  Call{" "}
                  <a href="tel:988" className="font-semibold text-label-primary underline decoration-terracotta-300 underline-offset-4">
                    988
                  </a>{" "}
                  (Suicide &amp; Crisis Lifeline) immediately
                </>,
                <>
                  Call{" "}
                  <a href="tel:911" className="font-semibold text-label-primary underline decoration-terracotta-300 underline-offset-4">
                    911
                  </a>{" "}
                  or go to your nearest emergency room
                </>,
                "Contact a mental health professional",
              ]}
            />
          </div>
        </div>
      </ReadingSection>

      <ReadingSection id="use" title="Use of service">
        <p>You agree to use HeyPsych only for lawful purposes and in accordance with these Terms. You agree not to:</p>
        <ReadingList
          items={[
            "Use the site in any way that violates applicable laws or regulations",
            "Attempt to gain unauthorized access to any part of the site",
            "Interfere with or disrupt the site or servers",
            "Use automated systems to access the site without permission",
            "Copy, modify, or distribute content without authorization",
          ]}
        />
      </ReadingSection>

      <ReadingSection id="ip" title="Intellectual property">
        <p>
          The content, features, and functionality of HeyPsych are owned by us and are protected by copyright, trademark, and other intellectual property laws. You may not reproduce, distribute, or create derivative works without our express written permission.
        </p>
      </ReadingSection>

      <ReadingSection id="accuracy" title="Accuracy of information">
        <p>
          While we strive to provide accurate and up-to-date information, we make no representations or warranties about the completeness, accuracy, reliability, or suitability of any information on the site. Medical knowledge evolves rapidly, and information may become outdated.
        </p>
      </ReadingSection>

      <ReadingSection id="links" title="Third-party links">
        <p>
          HeyPsych may contain links to third-party websites. We are not responsible for the content, privacy practices, or terms of these external sites. Accessing third-party links is at your own risk.
        </p>
      </ReadingSection>

      <ReadingSection id="liability" title="Limitation of liability">
        <p>
          To the fullest extent permitted by law, HeyPsych and its affiliates shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising from your use of the site or reliance on any information provided.
        </p>
      </ReadingSection>

      <ReadingSection id="warranties" title="Disclaimer of warranties">
        <p>
          The site is provided on an &quot;as is&quot; and &quot;as available&quot; basis without warranties of any kind, either express or implied, including but not limited to warranties of merchantability, fitness for a particular purpose, or non-infringement.
        </p>
      </ReadingSection>

      <ReadingSection id="indemnification" title="Indemnification">
        <p>You agree to indemnify and hold harmless HeyPsych and its affiliates from any claims, damages, or expenses arising from your use of the site or violation of these Terms.</p>
      </ReadingSection>

      <ReadingSection id="changes" title="Changes to terms">
        <p>
          We reserve the right to modify these Terms at any time. Changes will be effective immediately upon posting. Your continued use of the site after changes constitutes acceptance of the modified Terms.
        </p>
      </ReadingSection>

      <ReadingSection id="law" title="Governing law">
        <p>These Terms shall be governed by and construed in accordance with applicable laws, without regard to conflict of law principles.</p>
      </ReadingSection>

      <ReadingSection id="contact" title="Contact information">
        <p>If you have questions about these Terms of Service, please contact us.</p>
      </ReadingSection>
    </ReadingPage>
  );
}
