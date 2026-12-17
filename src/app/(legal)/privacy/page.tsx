import { Metadata } from "next";
import { ReadingList, ReadingPage, ReadingSection } from "@/components/directory/ReadingPage";

export const metadata: Metadata = {
  alternates: { canonical: "/privacy" },
  title: "Privacy Policy",
  description: "HeyPsych privacy policy - How we collect, use, and protect your information.",
};

const SECTIONS = [
  { id: "introduction", label: "Introduction" },
  { id: "collect", label: "Information we collect" },
  { id: "use", label: "How we use your information" },
  { id: "security", label: "Data security" },
  { id: "cookies", label: "Cookies and tracking" },
  { id: "third-party", label: "Third-party services" },
  { id: "health", label: "Health information" },
  { id: "rights", label: "Your rights" },
  { id: "children", label: "Children's privacy" },
  { id: "changes", label: "Changes to this policy" },
  { id: "contact", label: "Contact us" },
];

export default function PrivacyPage() {
  const lastUpdated = "August 2026";

  return (
    <ReadingPage
      title="Privacy Policy"
      tone="mist"
      seed="privacy"
      updated={`Last updated ${lastUpdated}`}
      sections={SECTIONS}
      related={[
        { label: "Terms of Service", href: "/terms" },
        { label: "About HeyPsych", href: "/about" },
      ]}
    >
      <ReadingSection id="introduction" title="Introduction">
        <p>
          HeyPsych (&quot;we,&quot; &quot;our,&quot; or &quot;us&quot;) respects your privacy and is committed to protecting your personal information. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website.
        </p>
      </ReadingSection>

      <ReadingSection id="collect" title="Information we collect">
        <h3 className="text-[17px] font-semibold text-label-primary">Information you provide</h3>
        <p>We may collect information that you voluntarily provide to us, including:</p>
        <ReadingList items={["Contact information (if you reach out to us)", "Feedback and correspondence", "Search queries and site usage patterns"]} />
        <h3 className="pt-2 text-[17px] font-semibold text-label-primary">Automatically collected information</h3>
        <p>When you visit our website, we may automatically collect certain information:</p>
        <ReadingList items={["Browser type and version", "Device information", "IP address", "Pages visited and time spent", "Referring website"]} />
      </ReadingSection>

      <ReadingSection id="use" title="How we use your information">
        <p>We use the information we collect to:</p>
        <ReadingList
          items={[
            "Provide, maintain, and improve our services",
            "Understand how users interact with our platform",
            "Respond to your inquiries and feedback",
            "Send administrative information",
            "Monitor and analyze usage trends",
            "Detect and prevent technical issues",
          ]}
        />
      </ReadingSection>

      <ReadingSection id="security" title="Data security">
        <p>
          We implement appropriate technical and organizational security measures to protect your information. However, no method of transmission over the Internet or electronic storage is 100% secure, and we cannot guarantee absolute security.
        </p>
      </ReadingSection>

      <ReadingSection id="cookies" title="Cookies and tracking technologies">
        <p>We may use cookies and similar tracking technologies to collect information about your browsing activities. You can control cookies through your browser settings.</p>
      </ReadingSection>

      <ReadingSection id="third-party" title="Third-party services">
        <p>
          Our website may contain links to third-party websites. We are not responsible for the privacy practices of these external sites. We encourage you to review their privacy policies before providing any personal information.
        </p>
      </ReadingSection>

      <ReadingSection id="health" title="Health information">
        <div className="rounded-[22px] bg-sky-50 p-5 ring-1 ring-sky-100 sm:p-6">
          <p className="text-[16px] leading-relaxed text-label-primary">
            <strong>Important:</strong> HeyPsych does not collect, store, or process personal health information (PHI) or protected health information as defined by HIPAA. We are a decision-support platform and do not provide medical services or maintain health records.
          </p>
        </div>
      </ReadingSection>

      <ReadingSection id="rights" title="Your rights">
        <p>Depending on your location, you may have certain rights regarding your personal information:</p>
        <ReadingList items={["Access to your personal information", "Correction of inaccurate information", "Deletion of your information", "Opt-out of certain data processing"]} />
      </ReadingSection>

      <ReadingSection id="children" title="Children's privacy">
        <p>Our website is not intended for children under 13 years of age. We do not knowingly collect personal information from children under 13.</p>
      </ReadingSection>

      <ReadingSection id="changes" title="Changes to this Privacy Policy">
        <p>
          We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the &quot;Last Updated&quot; date.
        </p>
      </ReadingSection>

      <ReadingSection id="contact" title="Contact us">
        <p>If you have questions about this Privacy Policy or our data practices, please contact us.</p>
      </ReadingSection>
    </ReadingPage>
  );
}
