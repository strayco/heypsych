"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { HeartHandshake, LifeBuoy, Stethoscope } from "lucide-react";
import type { Resource } from "@/lib/types/support-community";
import type { Hotline } from "@/lib/loaders/support-community-loader";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { ImmediateCrisisTab } from "./ImmediateCrisisTab";
import { OrganizationsAtoZSection } from "./OrganizationsAtoZSection";
import { TreatmentTab } from "./TreatmentTab";

interface Props {
  crisisResources: Resource[];
  organizationsResources: Resource[];
  treatmentResources: Resource[];
  crisisHotlines: Hotline[];
  defaultTab?: TabType;
  /** The page's own title and line (each support page is its own landing page). */
  title?: string;
  description?: string;
}

type TabType = "crisis" | "organizations" | "treatment";

/**
 * `?tab=` and `?page=` are read with useSearchParams, which on its own would
 * force every page using this component to render on the server per request.
 * Behind a Suspense boundary the pages stay static: the server HTML is the
 * fallback, which is the full page at its default tab and page 1 (so crisis
 * lines are in the HTML without JavaScript), and the URL-aware version takes
 * over in the browser.
 */
export function SupportCommunityPage(props: Props) {
  return (
    <Suspense fallback={<SupportCommunityView {...props} searchParams={null} />}>
      <SupportCommunityWithParams {...props} />
    </Suspense>
  );
}

function SupportCommunityWithParams(props: Props) {
  const searchParams = useSearchParams();
  return <SupportCommunityView {...props} searchParams={searchParams} />;
}

const TABS: { id: TabType; label: string; short: string; icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }> }[] = [
  { id: "crisis", label: "Immediate & crisis help", short: "Crisis help", icon: LifeBuoy },
  { id: "organizations", label: "Organizations & communities", short: "Communities", icon: HeartHandshake },
  { id: "treatment", label: "Treatment & professional care", short: "Professional care", icon: Stethoscope },
];

function SupportCommunityView({
  crisisResources,
  organizationsResources,
  treatmentResources,
  crisisHotlines,
  defaultTab,
  title = "Support & community",
  description = "Help right now, people who understand, and ways to find professional care, for you or someone you care about.",
  searchParams,
}: Props & { searchParams: URLSearchParams | ReturnType<typeof useSearchParams> | null }) {
  const router = useRouter();
  const initialTab = defaultTab || (searchParams?.get("tab") as TabType) || "crisis";
  const [activeTab, setActiveTab] = useState<TabType>(TABS.some((t) => t.id === initialTab) ? initialTab : "crisis");
  const currentPage = parseInt(searchParams?.get("page") || "1", 10);

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    // Update URL query param
    const params = new URLSearchParams(searchParams?.toString() ?? window.location.search);
    params.set("tab", tab);
    params.delete("page"); // Reset to page 1 when switching tabs
    router.push(`?${params.toString()}`, { scroll: false });

    // Analytics
    if (typeof window !== "undefined" && (window as any).gtag) {
      (window as any).gtag("event", "tab_change", {
        event_category: "support_community",
        event_label: tab,
      });
    }
  };

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = TABS.length;
    const to = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to >= 0) {
      e.preventDefault();
      handleTabChange(TABS[to].id);
      document.getElementById(`${TABS[to].id}-tab`)?.focus();
    }
  };

  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title={title}
        tone="terracotta"
        seed="support-community"
        trail={[{ label: "Find care", href: "/find-support" }]}
        current="Support & community"
        description={description}
        footnote={
          activeTab !== "crisis" ? (
            <>
              In crisis?{" "}
              <a href="tel:988" className="font-semibold text-terracotta-800 underline decoration-terracotta-200 underline-offset-4 hover:decoration-terracotta-700">
                Call or text 988
              </a>{" "}
              any time in the US.
            </>
          ) : undefined
        }
        compact
      />

      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        {/* Tabs */}
        <div role="tablist" aria-label="Kinds of support" className="grid grid-cols-3 gap-2 sm:gap-2.5">
          {TABS.map((tab, i) => {
            const Icon = tab.icon;
            const on = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`${tab.id}-tab`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`${tab.id}-panel`}
                tabIndex={on ? 0 : -1}
                onClick={() => handleTabChange(tab.id)}
                onKeyDown={(e) => onKey(e, i)}
                className={`relative flex min-h-[56px] flex-col items-start justify-center gap-1.5 rounded-[18px] px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 sm:flex-row sm:items-center sm:gap-3 sm:rounded-[20px] sm:px-5 sm:py-4 ${
                  on ? "bg-evergreen-800 text-white shadow-elevated" : "bg-surface text-label-primary ring-1 ring-separator hover:ring-evergreen-300"
                }`}
              >
                <Icon aria-hidden className={`h-5 w-5 shrink-0 sm:h-6 sm:w-6 ${on ? "text-botanical-200" : "text-evergreen-700"}`} />
                <span className="text-[13.5px] font-semibold leading-tight sm:text-[16px]">
                  <span className="sm:hidden">{tab.short}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </span>
                {on && <span aria-hidden className="absolute -bottom-[7px] left-8 hidden h-3.5 w-3.5 rotate-45 rounded-[2px] bg-evergreen-800 sm:block" />}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="mt-8 sm:mt-10">
          <div id="crisis-panel" role="tabpanel" aria-labelledby="crisis-tab" hidden={activeTab !== "crisis"}>
            {activeTab === "crisis" && <ImmediateCrisisTab resources={crisisResources} hotlines={crisisHotlines} page={currentPage} />}
          </div>

          <div id="organizations-panel" role="tabpanel" aria-labelledby="organizations-tab" hidden={activeTab !== "organizations"}>
            {activeTab === "organizations" && <OrganizationsAtoZSection organizations={organizationsResources} page={currentPage} />}
          </div>

          <div id="treatment-panel" role="tabpanel" aria-labelledby="treatment-tab" hidden={activeTab !== "treatment"}>
            {activeTab === "treatment" && <TreatmentTab resources={treatmentResources} page={currentPage} />}
          </div>
        </div>
      </div>
    </div>
  );
}
