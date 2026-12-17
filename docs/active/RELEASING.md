# Releasing HeyPsych

Releases are small, frequent and reversible. Detection is automatic: no
manual approval step sits between a push and production.

## How a release ships

- A release is one push of `main`, fast-forwarded from the working branch.
  Vercel builds it and promotes it to heypsych.com, usually within two minutes.
- Documentation ships with the change it documents. Every push to `main` is a
  production build, so documentation-only commits wait on the branch for the
  next release.
- Before pushing, run:
  - `tsc --noEmit`, `eslint src`, `vitest run` and `next build`.
  - Then, on `next start` (launch config `web-prod-egress`):
    `scripts/verify/native-runtime-e2e.mjs`, `scripts/verify/release.mjs`
    and `node scripts/verify/production-integrity.mjs http://localhost:3400`.

## After it ships: the integrity check

When Vercel reports a production deployment as successful,
`.github/workflows/production-integrity.yml` runs
`scripts/verify/production-integrity.mjs`.

The check first waits until heypsych.com carries the deployed commit, which
every page states in `<meta name="hp-release">`. For a few seconds after a
deploy, caches can still serve a page from the previous release. The check
re-fetches such a page for up to 90 seconds before treating it as a mixed
release. Then it checks:
- **Pages:** key pages load, carry that release and name themselves canonical.
- **Assets:** every stylesheet and script those pages reference is served,
  with its content type.
- **Stylesheet:** the global stylesheet holds every `hp-*` class that
  `src/app/globals.css` defines, and the core utilities carry their token
  values. Every page uses the same global stylesheet.
- **Computed styles:** in Chromium, elements with token backgrounds compute to
  those tokens, and the page background is the canvas token. Filled buttons
  have a solid background and at least 4.5:1 contrast.
- **Crawl files:** robots.txt, the sitemap index and each sitemap respond,
  and sampled sitemap URLs name themselves canonical.
- **Canonicals:** every indexable static route in `src/app` names itself
  canonical.

The intended release is the source in the checkout. Tokens, classes and routes
are read from it, so the check follows the design as it changes. If the design
retires a core utility, update `CORE_UTILITIES` in the script.

A failure opens the issue "Production integrity check failed", or comments on
it if it is already open. The repository is public, so the issue is too. The
next passing check closes it.

The workflow runs on `ubuntu-24.04`, because Playwright 1.57 cannot install
Chromium on 26.04, which is what `ubuntu-latest` now gives. Move the runner
with Playwright upgrades.

You can run the check by hand at any time with
`node scripts/verify/production-integrity.mjs`. Add `--no-browser` to skip
Chromium.

## Rolling back

- Prefer Vercel's Instant Rollback (Deployments, then the previous production
  deployment). It re-promotes the earlier build without rebuilding it.
- Pushing an older commit to `main` rebuilds it. That commit's `next.config.ts`
  must keep `turbopackFileSystemCacheForBuild: false`, or the restored cache
  can mix releases.
- The tag `rollback/pre-visual-renaissance` (`0f64c1a1`) marks the last
  release before the visual renaissance.

## Canonical URLs

- Every indexable page sets its own canonical on the page, as a path relative
  to the root layout's `metadataBase`: `alternates: { canonical: "/learn" }`.
- Never set a canonical in a layout. Next.js merges metadata shallowly, so a
  layout's canonical is inherited by every page below it that does not set
  its own.
- An interactive (client) page gets a small server `page.tsx` that sets the
  canonical and renders the client component. See `/psychiatrists`.
- Next.js cannot give a shared layout the current path without making every
  page dynamic, so canonicals cannot be filled in for you. The integrity check
  makes coverage automatic instead: it walks every static route in `src/app`
  and samples every sitemap. A new page without a canonical fails the first
  check after it ships.
- Redirects belong in `redirects()` in `next.config.ts`, which sends a real
  308. A static page that calls `redirect()` is served as a 200 with a
  one-second meta refresh.

## The Turbopack build-cache workaround

- `next.config.ts` sets `experimental.turbopackFileSystemCacheForBuild: false`.
- **Why:** Next 16 turns Turbopack's filesystem cache on for `next build`, and
  Vercel restores `.next/cache` between builds. On 2026-12-16 the production
  build shipped the previous release's stylesheet beside the new pages, for
  about four hours.
  - The same commit built locally was correct.
  - The symptoms match the open upstream issue
    [vercel/next.js#100326](https://github.com/vercel/next.js/issues/100326):
    after a cache restore, loaders run on the previous build's file content.
- **Cost:** every production build compiles from source. The first build with
  the flag off took under two minutes.
- **When to revisit:** once #100326 is fixed in a Next.js release we run, drop
  the flag in an ordinary release. The integrity check then confirms the
  release within minutes, or fails, and Instant Rollback restores the
  previous build.
