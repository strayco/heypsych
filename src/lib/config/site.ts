import { featureFlags } from "./feature-flags";

export const siteConfig = {
  name: "HeyPsych",
  description: "Mental health, made clearer: understand what is going on, compare treatments, find care, and design a practice. Plain language, sourced, free.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  email: "hello@heypsych.com",

  // HeyPsych 1.0 navigation: four destinations by what people come to do
  // (docs/active/PRODUCT.md §2). The header renders its own copy of these
  // (src/components/layout/header.tsx DESTINATIONS); this list serves
  // anything that reads the site config.
  navigationInverted: [
    { name: "Understand", href: "/conditions", icon: "book-open" },
    { name: "Treatment", href: "/treatments", icon: "pill" },
    { name: "Find care", href: "/find-support", icon: "map-pin" },
    { name: "Practice", href: "/practice", icon: "layout-grid" },
  ],

  // Navigation V1 - Taxonomy-first navigation (rollback option)
  // Primary surfaces: Conditions, Treatments, Tools, Find Care, For Clinicians
  navigation: [
    { name: "Conditions", href: "/conditions", icon: "heart-pulse" },
    { name: "Treatments", href: "/treatments", icon: "pill" },
    { name: "Tools", href: "/tools", icon: "smartphone" },
    { name: "Find Care", href: "/psychiatrists", icon: "map-pin" },
    { name: "For Clinicians", href: "/tools/for-clinicians", icon: "stethoscope" },
  ],

  // Secondary navigation (footer, mobile menu expanded)
  secondaryNavigation: [
    { name: "Resources", href: "/resources", icon: "book-open" },
    { name: "About", href: "/about", icon: "info" },
  ],

  // Feature flags (turn features on/off)
  features: {
    showInvestigationalTreatments: process.env.NEXT_PUBLIC_SHOW_INVESTIGATIONAL === "true",
    enableComparisons: true,
    showCostData: true,
    enableAnimations: process.env.NEXT_PUBLIC_ENABLE_ANIMATIONS === "true",
    showProviderDirectory: true, // Enabled for Navigation V1
  },

  // Visual preferences
  ui: {
    defaultTheme: "light",
    animationSpeed: "normal" as "slow" | "normal" | "fast",
    density: "comfortable" as "compact" | "comfortable" | "spacious",
    accentColor: "slate-teal", // --hp-accent #456C7E
  },
} as const;

export type SiteConfig = typeof siteConfig;

/**
 * Get the active navigation based on feature flag.
 * When navigationInversion is enabled, uses audience-first navigation.
 * When disabled, uses taxonomy-first navigation (rollback).
 */
export function getActiveNavigation() {
  return featureFlags.navigationInversion
    ? siteConfig.navigationInverted
    : siteConfig.navigation;
}
