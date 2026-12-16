'use client';

import Link from 'next/link';
import { Waves } from '@/components/illustrations/Waves';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { GeneratedContent, ContentSection, FAQ, KeyFact, ComparisonTable, RelatedPage, Breadcrumb } from '@/lib/programmatic-seo/content-engine';

interface GuidePageClientProps {
  content: GeneratedContent;
}

export function GuidePageClient({ content }: GuidePageClientProps) {
  return (
    <div className="bg-canvas">
      {/* Hero Section */}
      <HeroSection content={content} />

      {/* Quick Answer Box (for featured snippets) */}
      {content.quickAnswer && (
        <section
          className="mx-auto max-w-[1320px] px-5 sm:px-8 [&>*]:max-w-[56rem]"
        >
          <Card variant="accent" className="rounded-[24px] border-evergreen-100 bg-evergreen-50 shadow-none">
            <CardContent className="pt-0">
              <div className="flex gap-4">
                <div>
                  <h2 data-heading="sans" className="mb-2 text-[13px] font-semibold uppercase tracking-[0.08em] text-evergreen-800">Quick answer</h2>
                  <p className="text-label-secondary leading-relaxed quick-answer" itemProp="description">
                    {content.quickAnswer}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      {/* Key Facts (for featured snippets) */}
      {content.keyFacts && content.keyFacts.length > 0 && (
        <section
          className="mx-auto mt-8 max-w-[1320px] px-5 sm:px-8 [&>*]:max-w-[56rem]"
        >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {content.keyFacts.map((fact, index) => (
              <KeyFactCard key={index} fact={fact} />
            ))}
          </div>
        </section>
      )}

      {/* Comparison Table */}
      {content.comparisonTable && (
        <section
          className="mx-auto mt-10 max-w-[1320px] px-5 sm:px-8 [&>*]:max-w-[56rem]"
        >
          <ComparisonTableComponent table={content.comparisonTable} />
        </section>
      )}

      {/* Main Content Sections */}
      <section
        className="mx-auto max-w-[1320px] px-5 pb-20 pt-12 sm:px-8 [&>*]:max-w-[56rem]"
      >
        <div className="space-y-8">
          {content.sections.map((section) => (
            <div key={section.id}>
              <SectionCard section={section} />
            </div>
          ))}
        </div>

        {/* FAQs */}
        {content.faqs.length > 0 && (
          <div className="mt-16">
            <h2 className="text-2xl md:text-3xl font-bold text-slate-900 mb-8">
              Frequently Asked Questions
            </h2>
            <div className="space-y-4">
              {content.faqs.map((faq, index) => (
                <FAQCard key={index} faq={faq} />
              ))}
            </div>
          </div>
        )}

        {/* Related Pages (Internal Linking) */}
        {content.relatedPages.length > 0 && (
          <div className="mt-16">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">
              Related Guides
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {content.relatedPages.map((page, index) => (
                <RelatedPageCard key={index} page={page} />
              ))}
            </div>
          </div>
        )}

        {/* Reading Time & Word Count + HONEST Authority Signals (THE WIN PROTOCOL) */}
        <div className="mt-12">
          {/* Content Metrics */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500 mb-4">
            <span>📖 {content.readingTimeMinutes} min read</span>
            <span className="hidden sm:inline">•</span>
            <span>{content.wordCount.toLocaleString()} words</span>
          </div>
          
          {/* Medical Review Badge - HONEST Dates (not fake "Updated today") */}
          {content.medicallyReviewed && (
            <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg border border-blue-100">
              <span className="text-2xl flex-shrink-0">🩺</span>
              <div>
                <p className="text-sm font-semibold text-blue-900">Medically Reviewed</p>
                <p className="text-xs text-blue-700 mt-1">
                  <Link 
                    href="/about/medical-review-board" 
                    className="underline hover:text-blue-900 transition-colors"
                  >
                    {content.reviewedBy || 'HeyPsych Medical Review Board'}
                  </Link>
                </p>
                {content.lastReviewed && (
                  <p className="text-xs text-blue-600 mt-1">
                    Last reviewed: {new Date(content.lastReviewed).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                  </p>
                )}
                <p className="text-xs text-slate-500 mt-2 italic">
                  Reviewed for clinical accuracy against FDA labeling and current practice guidelines.
                </p>
              </div>
            </div>
          )}

          {/* Citations - Borrow Authority Pattern */}
          {content.citations && content.citations.length > 0 && (
            <div className="mt-4 p-3 bg-slate-50 rounded-lg text-xs text-slate-600">
              <p className="font-medium mb-1">Information based on:</p>
              <ul className="list-disc list-inside space-y-0.5">
                {content.citations.map((citation, i) => (
                  <li key={i}>{citation}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Medical Disclaimer */}
        <div className="mt-12">
          <DisclaimerCard level={content.disclaimerLevel} />
        </div>
      </section>
    </div>
  );
}

// ============ SUB-COMPONENTS ============

function HeroSection({ content }: { content: GeneratedContent }) {
  return (
    <section className="relative isolate overflow-hidden">
      <Waves tone="ochre" seed={content.h1} className="absolute right-0 top-0 -z-10 h-[112px] w-full opacity-60 sm:h-[230px] sm:w-[50%] sm:opacity-90 [mask-image:linear-gradient(to_right,transparent,black_45%)]" />
      <div className="hp-rise mx-auto max-w-[1320px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-[14px] text-label-tertiary">
          <ol className="flex flex-wrap items-center gap-1.5">
            {content.breadcrumbs.map((crumb, index) => (
              <li key={index} className="flex items-center gap-1.5">
                {index > 0 && <span aria-hidden>›</span>}
                {index === content.breadcrumbs.length - 1 ? (
                  <span aria-current="page" className="max-w-[220px] truncate text-label-secondary">
                    {crumb.name}
                  </span>
                ) : (
                  <Link href={crumb.url} className="font-medium text-evergreen-700 hover:underline">
                    {crumb.name}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>

        {/* H1 Title */}
        <h1 className="hp-title mt-6 max-w-[24ch] text-[36px] sm:text-[52px]" itemProp="headline">
          {content.h1}
        </h1>

        {/* Subtitle */}
        {content.subtitle && <p className="mt-3 text-[17px] font-medium text-evergreen-800">{content.subtitle}</p>}

        {/* Introduction */}
        <p className="mt-5 max-w-[48rem] text-[18px] leading-relaxed text-label-secondary sm:text-[19px]" itemProp="abstract">
          {content.introduction}
        </p>
      </div>
    </section>
  );
}

function KeyFactCard({ fact }: { fact: KeyFact }) {
  return (
    <Card variant="glass" size="sm" className="text-center">
      <CardContent className="pt-0">

        <div className="text-sm text-slate-500">{fact.label}</div>
        <div className="font-semibold text-slate-900">{fact.value}</div>
      </CardContent>
    </Card>
  );
}

function ComparisonTableComponent({ table }: { table: ComparisonTable }) {
  return (
    <Card variant="default">
      <CardHeader>
        <CardTitle>Quick Comparison</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200">
                {table.headers.map((header, index) => (
                  <th 
                    key={index} 
                    className={`py-3 px-4 text-left font-semibold text-slate-900 ${
                      index === 0 ? 'bg-slate-50' : ''
                    }`}
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-b border-slate-100 last:border-0">
                  {row.cells.map((cell, cellIndex) => (
                    <td 
                      key={cellIndex} 
                      className={`py-3 px-4 ${
                        cellIndex === 0 ? 'font-medium text-slate-700 bg-slate-50' : 'text-slate-600'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {table.caption && (
          <p className="text-xs text-slate-500 mt-3 text-center">{table.caption}</p>
        )}
      </CardContent>
    </Card>
  );
}

function SectionCard({ section }: { section: ContentSection }) {
  const getIcon = () => {
    // Kind of section shown as a quiet coloured marker, not an emoji.
    switch (section.type) {
      case 'warning':
        return <span aria-hidden className="mt-2 block h-2 w-2 rounded-full bg-terracotta-400" />;
      case 'tip':
        return <span aria-hidden className="mt-2 block h-2 w-2 rounded-full bg-botanical-500" />;
      case 'callout':
        return <span aria-hidden className="mt-2 block h-2 w-2 rounded-full bg-sky-500" />;
      default:
        return null;
    }
  };

  const getBgClass = () => {
    switch (section.type) {
      case 'warning':
        return 'bg-red-50/50 border-red-200';
      case 'tip':
        return 'bg-green-50/50 border-green-200';
      case 'callout':
        return 'bg-blue-50/50 border-blue-200';
      default:
        return '';
    }
  };

  const getVariant = (): "default" | "elevated" | "accent" | "outlined" | "subtle" | "glass" => {
    switch (section.type) {
      case 'warning':
      case 'tip':
      case 'callout':
        return 'elevated';
      default:
        return 'default';
    }
  };

  // Parse markdown-style bold text
  const parseText = (text: string) => {
    const parts = text.split(/\*\*(.+?)\*\*/g);
    return parts.map((part, index) => 
      index % 2 === 1 ? <strong key={index} className="font-semibold">{part}</strong> : part
    );
  };

  return (
    <Card variant={getVariant()} className={getBgClass()}>
      <CardHeader>
        <CardTitle className="flex items-center gap-3">
          {getIcon()}
          <span>{section.heading}</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-label-tertiary leading-relaxed mb-4">
          {section.content}
        </p>

        {section.items && Array.isArray(section.items) && section.items.length > 0 && (
          <ul className={`space-y-3 ${section.type === 'numbered-list' ? 'list-decimal list-inside' : ''}`}>
            {section.items.map((item, index) => (
              <li key={index} className={`flex gap-3 ${section.type === 'numbered-list' ? 'block' : ''}`}>
                {section.type !== 'numbered-list' && (
                  <span className={`shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full ${
                    section.type === 'warning' ? 'bg-negative-400' :
                    section.type === 'tip' ? 'bg-positive-400' :
                    'bg-accent-400'
                  }`} />
                )}
                <span className="text-label-secondary">{parseText(item)}</span>
              </li>
            ))}
          </ul>
        )}

        {/* Render subsections */}
        {section.subsections && section.subsections.length > 0 && (
          <div className="mt-6 space-y-4">
            {section.subsections.map((sub) => (
              <div key={sub.id} className="pl-4 border-l-2 border-slate-200">
                <h4 className="font-semibold text-slate-800 mb-2">{sub.heading}</h4>
                <p className="text-slate-600 text-sm">{sub.content}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FAQCard({ faq }: { faq: FAQ }) {
  return (
    <Card variant="outlined" className="overflow-hidden">
      <details className="group">
        <summary className="flex items-center justify-between cursor-pointer p-6 list-none">
          <h3 className="font-semibold text-slate-900 pr-4">
            {faq.question}
          </h3>
          <span className="flex-shrink-0 text-slate-400 group-open:rotate-180 transition-transform duration-200">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path 
                d="M5 7.5L10 12.5L15 7.5" 
                stroke="currentColor" 
                strokeWidth="2" 
                strokeLinecap="round" 
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </summary>
        <div className="px-6 pb-6 faq-answer" itemProp="text">
          <p className="text-slate-600 leading-relaxed">
            {faq.answer}
          </p>
        </div>
      </details>
    </Card>
  );
}

function RelatedPageCard({ page }: { page: RelatedPage }) {
  const getIcon = () => {
    switch (page.type) {
      case 'condition':
        return 'Condition';
      case 'treatment':
        return 'Treatment';
      case 'guide':
        return 'Guide';
      case 'resource':
        return 'Resource';
      default:
        return null;
    }
  };

  return (
    <Link href={page.url}>
      <Card 
        variant="outlined" 
        interactive 
        size="sm"
        className="h-full hover:border-blue-300 hover:bg-blue-50/30"
      >
        <CardContent className="pt-0">
          <div className="flex items-start gap-3">
            {getIcon() && <span className="mt-0.5 shrink-0 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-label-tertiary">{getIcon()}</span>}
            <div>
              <h3 className="font-semibold text-slate-900 mb-1">
                {page.title}
              </h3>
              {page.description && (
                <p className="text-sm text-slate-500 line-clamp-2">
                  {page.description}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function DisclaimerCard({ level }: { level: 'standard' | 'elevated' | 'critical' }) {
  const config = {
    standard: {
      icon: '📋',
      title: 'Medical Information Disclaimer',
      bgClass: 'bg-surface-grouped border-separator',
      textClass: 'text-label-secondary',
    },
    elevated: {
      icon: '⚕️',
      title: 'Medical Disclaimer',
      bgClass: 'bg-caution-tint border-caution-border',
      textClass: 'text-caution-700',
    },
    critical: {
      icon: '🚨',
      title: 'Important Medical Warning',
      bgClass: 'bg-negative-tint border-negative-border',
      textClass: 'text-negative-700',
    },
  };

  const c = config[level];

  return (
    <Card variant="elevated" className={c.bgClass}>
      <CardContent className="pt-0">
        <div className="flex gap-3">
          <span className="text-2xl">{c.icon}</span>
          <div>
            <h3 className={`font-semibold ${c.textClass} mb-2`}>{c.title}</h3>
            <p className={`text-sm ${c.textClass} opacity-90 leading-relaxed`}>
              This information is for educational purposes only and is not a substitute for
              professional medical advice, diagnosis, or treatment. Always seek the advice of
              your physician or other qualified health provider with any questions you may have
              regarding a medical condition. Never disregard professional medical advice or
              delay in seeking it because of something you have read on this website.
              {level === 'critical' && (
                <strong className="block mt-2">
                  If you are experiencing a medical emergency, call 911 or your local emergency services immediately.
                </strong>
              )}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
