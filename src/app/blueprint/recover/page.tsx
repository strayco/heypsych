import type { Metadata } from "next";
import { RecoverForm } from "@/components/blueprint/RecoverForm";

export const metadata: Metadata = {
  title: "Get your Blueprint link again",
  robots: { index: false, follow: true },
};

export default function BlueprintRecoverPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
      <h1 className="font-display text-[34px] leading-tight tracking-[-0.02em] text-label-primary">Get your Blueprint link again</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-label-secondary">
        Enter the email you paid with. If it matches a purchase, we will send the private link to that address. You are never charged again for a report you have bought.
      </p>
      <RecoverForm />
    </div>
  );
}
