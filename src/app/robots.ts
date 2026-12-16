import { MetadataRoute } from "next";

/**
 * robots.txt, from the Next.js Metadata API.
 *
 * A crawler that finds a group naming it obeys only that group and ignores
 * the "*" group (RFC 9309, section 2.2.1). So every named group repeats the
 * private paths: a group with only `allow: "/"` would open them to that
 * crawler.
 *
 * AI crawlers are allowed (HeyPsych wants to be found and cited), under the
 * tokens each vendor documents today (checked December 2026):
 * - OpenAI (developers.openai.com/api/docs/bots): GPTBot (training),
 *   OAI-SearchBot (search), ChatGPT-User (fetches a user asked for).
 * - Anthropic (support.claude.com, article 8896518): ClaudeBot (training),
 *   Claude-SearchBot (search), Claude-User (fetches a user asked for).
 * - Perplexity (docs.perplexity.ai/guides/bots): PerplexityBot (search),
 *   Perplexity-User (fetches a user asked for).
 * - Google (developers.google.com, common crawlers): Google-Extended is a
 *   control token for Gemini use, not a crawler of its own.
 * Fetchers a user starts may not read robots.txt at all; private pages are
 * protected by authentication and noindex, never by this file alone. The
 * admin area is deliberately not listed here, so its address is not
 * published.
 *
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots
 */

/** Paths no crawler should fetch: APIs, diagnostics, and pages that belong to one person. */
export const PRIVATE_PATHS = ["/api/", "/debug", "/test-env", "/my-path", "/blueprint/r/", "/blueprint/thanks", "/blueprint/recover"];

/** AI crawlers and fetchers, by the tokens their vendors document. */
export const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS, crawlDelay: 1 },
      { userAgent: AI_CRAWLERS, allow: "/", disallow: PRIVATE_PATHS, crawlDelay: 2 },
      // Bulk scrapers that republish the web wholesale.
      { userAgent: "CCBot", disallow: "/" },
    ],
    sitemap: "https://heypsych.com/sitemap-index.xml",
  };
}
