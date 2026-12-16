/**
 * SEO SITEMAP INTEGRITY TESTS
 *
 * Critical CI gates for the multi-sitemap architecture:
 * - sitemap-index.xml (orchestrator)
 * - sitemap-*.xml (individual sitemaps)
 *
 * Tests prevent:
 * - Fake freshness timestamps
 * - Missing sitemaps from index
 * - Deleted routes in sitemap
 * - Noindex pages in sitemap
 * - Sitemap/robots conflicts
 * - Missing AI crawler support
 *
 * @see https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
 */

import { describe, it, expect, beforeAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

// Sitemap source files
const sitemapGeneratorPath = path.join(process.cwd(), 'src/lib/seo/sitemap-generator.ts');
const sitemapToolsPath = path.join(process.cwd(), 'src/app/sitemap-tools.xml/route.ts');
const sitemapGuidePath = path.join(process.cwd(), 'src/app/sitemap-guide.xml/route.ts');
const robotsPath = path.join(process.cwd(), 'src/app/robots.ts');

// Read files once
let sitemapGeneratorSource: string;
let sitemapToolsSource: string;
let sitemapGuideSource: string;
let robotsSource: string;

beforeAll(() => {
  sitemapGeneratorSource = fs.readFileSync(sitemapGeneratorPath, 'utf-8');
  sitemapToolsSource = fs.readFileSync(sitemapToolsPath, 'utf-8');
  // The route renders XML built in guide-sitemap.ts; check both.
  sitemapGuideSource =
    fs.readFileSync(sitemapGuidePath, 'utf-8') +
    fs.readFileSync(path.join(process.cwd(), 'src/lib/programmatic-seo/guide-sitemap.ts'), 'utf-8');
  robotsSource = fs.readFileSync(robotsPath, 'utf-8');
});

describe('Sitemap Generator Integrity', () => {
  describe('No Fake Freshness', () => {
    it('should NOT use new Date() for static page lastmod', () => {
      // Patterns that indicate fake freshness
      const fakePatterns = [
        /url\.lastmod\s*=\s*new Date\(\)\.toISOString\(\)/,
        /lastmod:\s*new Date\(\)\.toISOString\(\)/,
        /lastmod:\s*now/,
      ];

      for (const pattern of fakePatterns) {
        const match = sitemapGeneratorSource.match(pattern);
        expect(match, `sitemap-generator.ts contains fake freshness: ${pattern}`).toBeNull();
      }
    });

    it('should have documented freshness policy', () => {
      expect(sitemapGeneratorSource).toContain('SITEMAP FRESHNESS POLICY');
    });

    it('should omit lastmod from static pages', () => {
      // The static URL generation should NOT add lastmod
      // Check that the comment about removed fake lastmod is present
      expect(sitemapGeneratorSource).toContain('REMOVED: Fake lastmod');
    });
  });

  describe('Sitemap Index Completeness', () => {
    it('should include sitemap-tools.xml in index', () => {
      expect(sitemapGeneratorSource).toContain('sitemap-tools.xml');
    });

    it('should include sitemap-guide.xml in index', () => {
      expect(sitemapGeneratorSource).toContain('sitemap-guide.xml');
    });

    it('should include all required sitemaps', () => {
      const requiredSitemaps = [
        'sitemap-conditions.xml',
        'sitemap-treatments.xml',
        'sitemap-assessments.xml',
        'sitemap-resources.xml',
        'sitemap-hubs.xml',
        'sitemap-static.xml',
        'sitemap-guide.xml',
        'sitemap-tools.xml',
      ];

      for (const sitemap of requiredSitemaps) {
        expect(sitemapGeneratorSource, `Missing ${sitemap} from sitemap index`).toContain(sitemap);
      }
    });
  });
});

describe('Sitemap Tools Integrity', () => {
  describe('No Fake Freshness', () => {
    it('should NOT use new Date() for hub page lastmod', () => {
      // Count occurrences of fake freshness patterns
      const fakePattern = /lastmod:\s*new Date\(\)/g;
      const matches = sitemapToolsSource.match(fakePattern);
      expect(matches, 'sitemap-tools.xml contains fake freshness for hub pages').toBeNull();
    });

    it('should have documented freshness policy', () => {
      expect(sitemapToolsSource).toContain('SITEMAP FRESHNESS POLICY');
    });

    it('should only use real dates for tool pages with governance data', () => {
      // Check that tool pages use governance.last_reviewed, not new Date()
      expect(sitemapToolsSource).toContain('governance?.last_reviewed');
      expect(sitemapToolsSource).not.toContain('|| new Date()');
    });
  });
});

describe('Sitemap Guide Integrity', () => {
  describe('No Fake Freshness', () => {
    it('should NOT use new Date() for guide page lastmod', () => {
      const fakePatterns = [
        /const now = new Date\(\)/,
        /<lastmod>\$\{now\}<\/lastmod>/,
      ];

      for (const pattern of fakePatterns) {
        const match = sitemapGuideSource.match(pattern);
        expect(match, `sitemap-guide.xml contains fake freshness: ${pattern}`).toBeNull();
      }
    });

    it('should have documented freshness policy', () => {
      expect(sitemapGuideSource).toContain('SITEMAP FRESHNESS POLICY');
    });

    it('should omit lastmod from programmatic pages', () => {
      // Guide pages should not have lastmod since they're generated dynamically
      expect(sitemapGuideSource).not.toContain('<lastmod>');
    });
  });
});

describe('Robots.txt Integrity', () => {
  type Rule = { userAgent?: string | string[]; allow?: string | string[]; disallow?: string | string[] };
  const agents = (r: Rule) => (Array.isArray(r.userAgent) ? r.userAgent : [r.userAgent ?? '']);
  const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

  it('allows the AI crawlers by the tokens their vendors document', async () => {
    const { default: robots } = await import('@/app/robots');
    const rules = robots().rules as Rule[];
    for (const crawler of ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended']) {
      const group = rules.find((r) => agents(r).includes(crawler));
      expect(group, crawler).toBeTruthy();
      expect(list(group!.allow), crawler).toContain('/');
    }
  });

  it('every group that allows crawling also keeps out the private paths (a named group ignores "*")', async () => {
    const { default: robots, PRIVATE_PATHS } = await import('@/app/robots');
    expect(PRIVATE_PATHS).toEqual(expect.arrayContaining(['/api/', '/debug', '/test-env', '/my-path', '/blueprint/r/']));
    for (const rule of robots().rules as Rule[]) {
      if (list(rule.disallow).includes('/')) continue;
      for (const path of PRIVATE_PATHS) expect(list(rule.disallow), `${agents(rule).join(',')} ${path}`).toContain(path);
    }
  });

  it('blocks Common Crawl and does not publish the admin address', async () => {
    const { default: robots } = await import('@/app/robots');
    const rules = robots().rules as Rule[];
    expect(list(rules.find((r) => agents(r).includes('CCBot'))?.disallow)).toContain('/');
    expect(JSON.stringify(rules)).not.toContain('hp-ctrl');
  });

  it('references sitemap-index.xml (not sitemap.xml)', async () => {
    const { default: robots } = await import('@/app/robots');
    expect(robots().sitemap).toBe('https://heypsych.com/sitemap-index.xml');
    expect(robotsSource).not.toMatch(/sitemap:\s*["'][^"']*\/sitemap\.xml["']/);
  });
});

describe('No Deleted Routes', () => {
  const deletedRoutes = [
    '/psychtrails/map',
    '/psychtrails/play/',
  ];

  it('should not include deleted routes in any sitemap file', () => {
    const allSitemapFiles = [sitemapGeneratorSource, sitemapToolsSource, sitemapGuideSource];

    for (const route of deletedRoutes) {
      for (const source of allSitemapFiles) {
        expect(source, `Found deleted route ${route} in sitemap`).not.toContain(`"${route}"`);
        expect(source, `Found deleted route ${route} in sitemap`).not.toContain(`'${route}'`);
      }
    }
  });
});

describe('Architecture Integrity', () => {
  it('should NOT have redundant sitemap.ts file', () => {
    // The old sitemap.ts was deleted - it was 100% redundant with the custom routes
    const oldSitemapPath = path.join(process.cwd(), 'src/app/sitemap.ts');
    expect(fs.existsSync(oldSitemapPath), 'Redundant sitemap.ts should be deleted').toBe(false);
  });

  it('should have all required sitemap route files', () => {
    const requiredFiles = [
      'src/app/sitemap-index.xml/route.ts',
      'src/app/sitemap-conditions.xml/route.ts',
      'src/app/sitemap-treatments.xml/route.ts',
      'src/app/sitemap-tools.xml/route.ts',
      'src/app/sitemap-guide.xml/route.ts',
      'src/app/sitemap-hubs.xml/route.ts',
      'src/app/sitemap-static.xml/route.ts',
    ];

    for (const file of requiredFiles) {
      const fullPath = path.join(process.cwd(), file);
      expect(fs.existsSync(fullPath), `Missing required sitemap file: ${file}`).toBe(true);
    }
  });
});
