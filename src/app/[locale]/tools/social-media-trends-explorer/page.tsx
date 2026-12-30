'use client';

import React, { useState, useMemo, useCallback, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { siteConfig } from '@/config';
import {
  COUNTRY_OPTIONS,
  NICHE_CATEGORIES,
  TIME_PERIODS,
  SECTION_IDS,
  OFFICIAL_RESOURCES,
  CURATED_SOURCE_DATE,
  sanitizeHashtagToken,
  buildGoogleTrendsExploreUrl,
  type TrendSectionId,
  type NicheCategory,
  type TimePeriodId,
  type SourceKind,
  type UrlContext,
} from './trendsEngine';
import {
  Search,
  RotateCcw,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  Info,
  AlertTriangle,
  Globe,
  Hash,
  Flame,
  Lightbulb,
  Smartphone,
  ArrowRight,
  Calendar,
  TrendingUp,
} from 'lucide-react';

async function safeCopy(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

const SECTION_ACCENT: Record<TrendSectionId, string> = {
  instagram: '#e1306c',
  tiktok: '#14b8a6',
  youtube: '#ef4444',
  hashtags: '#8b5cf6',
  topics: '#2563eb',
  ideas: '#f59e0b',
};

const NICHE_TAGS: Record<NicheCategory, string[]> = {
  all: ['creator', 'tips', 'daily', 'guide'],
  entertainment: ['entertainment', 'review', 'breakdown', 'popculture'],
  music: ['newmusic', 'playlist', 'soundcheck', 'musicdiscovery'],
  gaming: ['gaming', 'gameplay', 'clips', 'gamer'],
  tech: ['tech', 'gadgets', 'workflow', 'software'],
  beauty: ['skincare', 'style', 'beauty', 'routine'],
  fitness: ['fitness', 'workout', 'wellness', 'training'],
  education: ['learn', 'tutorial', 'howto', 'study'],
  food: ['recipe', 'foodie', 'cooking', 'travel'],
};

export default function SocialMediaTrendsExplorerPage() {
  const t = useTranslations('ToolUI.socialMediaTrendsExplorer');
  const locale = useLocale();
  const resultsRef = useRef<HTMLDivElement>(null);

  const [topicInput, setTopicInput] = useState('');
  const [appliedTopic, setAppliedTopic] = useState('');
  const [activeSection, setActiveSection] = useState<TrendSectionId>('instagram');
  const [countryCode, setCountryCode] = useState('US');
  const [category, setCategory] = useState<NicheCategory>('all');
  const [timePeriod, setTimePeriod] = useState<TimePeriodId>('now 7-d');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedCountry = useMemo(
    () => COUNTRY_OPTIONS.find((c) => c.code === countryCode) || COUNTRY_OPTIONS[0],
    [countryCode]
  );

  const urlCtx: UrlContext = useMemo(
    () => ({
      topic: appliedTopic || topicInput,
      countryCode,
      timePeriod,
      category,
    }),
    [appliedTopic, topicInput, countryCode, timePeriod, category]
  );

  const activeResources = useMemo(
    () => OFFICIAL_RESOURCES.filter((r) => r.platform === activeSection),
    [activeSection]
  );

  const seedTopic = useMemo(() => {
    const clean = (appliedTopic || topicInput).trim();
    return clean || t(`nicheSeed_${category}`);
  }, [appliedTopic, topicInput, category, t]);

  // Browser-local, deterministic, AI-free rule-based ideas (fully localized via next-intl)
  const generatedIdeas = useMemo(() => {
    const topicTag = sanitizeHashtagToken(seedTopic) || 'topic';
    const regionTag = countryCode !== 'GLOBAL' ? countryCode.toLowerCase() : 'global';
    const rawTags = [
      topicTag,
      `${topicTag}tips`,
      `${topicTag}guide`,
      `${topicTag}ideas`,
      ...NICHE_TAGS[category],
      'contentideas',
      'reels',
      'youtubeshorts',
      `${regionTag}creators`,
    ];

    return {
      titles: [1, 2, 3, 4, 5].map((i) => t(`tpl_title_${i}`, { topic: seedTopic })),
      reels: [1, 2, 3, 4].map((i) => t(`tpl_reel_${i}`, { topic: seedTopic })),
      shorts: [1, 2, 3, 4].map((i) => t(`tpl_short_${i}`, { topic: seedTopic })),
      captions: [1, 2, 3, 4].map((i) => t(`tpl_caption_${i}`, { topic: seedTopic })),
      hooks: [1, 2, 3, 4, 5].map((i) => t(`tpl_hook_${i}`, { topic: seedTopic })),
      hashtags: [...new Set(rawTags.filter((tag) => tag.length >= 2))]
        .slice(0, 12)
        .map((tag) => `#${tag}`),
    };
  }, [seedTopic, category, countryCode, t]);

  const handleSearch = useCallback(
    (e?: React.FormEvent) => {
      e?.preventDefault();
      setAppliedTopic(topicInput.trim());
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [topicInput]
  );

  const handleClear = useCallback(() => {
    setTopicInput('');
    setAppliedTopic('');
    setCountryCode('US');
    setCategory('all');
    setTimePeriod('now 7-d');
  }, []);

  const handleCopyText = useCallback(async (key: string, text: string) => {
    const ok = await safeCopy(text);
    if (!ok) return;
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  }, []);

  const handleCopyAllIdeas = useCallback(async () => {
    const sections = [
      `${t('ideaGroup_titles')}:\n${generatedIdeas.titles.map((x) => `- ${x}`).join('\n')}`,
      `${t('ideaGroup_reels')}:\n${generatedIdeas.reels.map((x) => `- ${x}`).join('\n')}`,
      `${t('ideaGroup_shorts')}:\n${generatedIdeas.shorts.map((x) => `- ${x}`).join('\n')}`,
      `${t('ideaGroup_captions')}:\n${generatedIdeas.captions.map((x) => `- ${x}`).join('\n')}`,
      `${t('ideaGroup_hooks')}:\n${generatedIdeas.hooks.map((x) => `- ${x}`).join('\n')}`,
      `${t('ideaGroup_hashtags')}:\n${generatedIdeas.hashtags.join(' ')}`,
    ];
    await handleCopyText('__all_ideas__', sections.join('\n\n'));
  }, [generatedIdeas, handleCopyText, t]);

  const handleTabKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % SECTION_IDS.length
        : (idx - 1 + SECTION_IDS.length) % SECTION_IDS.length;
    const nextId = SECTION_IDS[nextIdx];
    setActiveSection(nextId);
    document.getElementById(`trends-tab-${nextId}`)?.focus();
  }, []);

  const renderSourceBadge = (kind: SourceKind) => {
    if (kind === 'official_live') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 9px',
            borderRadius: '999px',
            fontSize: '0.72rem',
            fontWeight: 700,
            backgroundColor: 'rgba(16, 185, 129, 0.14)',
            border: '1px solid rgba(16, 185, 129, 0.4)',
            color: '#10b981',
          }}
        >
          {t('badge_official_live')}
        </span>
      );
    }
    if (kind === 'google_trends') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '3px 9px',
            borderRadius: '999px',
            fontSize: '0.72rem',
            fontWeight: 700,
            backgroundColor: 'rgba(37, 99, 235, 0.14)',
            border: '1px solid rgba(37, 99, 235, 0.4)',
            color: '#3b82f6',
          }}
        >
          {t('badge_google_trends')}
        </span>
      );
    }
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '3px 9px',
          borderRadius: '999px',
          fontSize: '0.72rem',
          fontWeight: 700,
          backgroundColor: 'rgba(168, 85, 247, 0.14)',
          border: '1px solid rgba(168, 85, 247, 0.4)',
          color: '#a855f7',
        }}
      >
        {t('badge_rule_based')}
      </span>
    );
  };

  // BreadcrumbList structured data (no fake ratings or fabricated reviews)
  const baseOrigin = siteConfig.url.replace(/\/$/, '');
  const localePrefix = locale === 'en' ? '' : `/${locale}`;
  const breadcrumbJsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: siteConfig.name,
          item: `${baseOrigin}${localePrefix || '/'}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: t('breadcrumbTools'),
          item: `${baseOrigin}${localePrefix}/tools`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: t('title'),
          item: `${baseOrigin}${localePrefix}/tools/social-media-trends-explorer`,
        },
      ],
    }),
    [baseOrigin, localePrefix, t]
  );

  const faqs = useMemo(
    () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ q: t(`faq${i}Q`), a: t(`faq${i}A`) })),
    [t]
  );

  return (
    <GlobalContainer maxWidth="2xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO SECTION */}
        <header
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-6)',
            maxWidth: '48rem',
            marginLeft: 'auto',
            marginRight: 'auto',
          }}
        >
          <h1
            style={{
              margin: 0,
              fontSize: 'var(--font-size-3xl)',
              fontWeight: 'var(--font-weight-bold)',
              lineHeight: 'var(--line-height-tight)',
              letterSpacing: 'var(--letter-spacing-tight)',
              color: 'var(--text-main)',
            }}
          >
            {t('title')}
          </h1>
          <p
            style={{
              marginTop: 'var(--space-3)',
              marginBottom: 0,
              fontSize: 'var(--font-size-lg)',
              lineHeight: 'var(--line-height-relaxed)',
              color: 'var(--text-muted)',
            }}
          >
            {t('subtitle')}
          </p>
        </header>

        {/* TRUST & DATA-SOURCE BADGES */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '8px',
            marginBottom: '20px',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 12px',
              borderRadius: '999px',
              fontSize: '0.78rem',
              fontWeight: 600,
              backgroundColor: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#10b981',
            }}
          >
            <ShieldCheck size={14} />
            {t('noApiBadge')}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 12px',
              borderRadius: '999px',
              fontSize: '0.78rem',
              fontWeight: 600,
              backgroundColor: 'rgba(37, 99, 235, 0.12)',
              border: '1px solid rgba(37, 99, 235, 0.35)',
              color: '#3b82f6',
            }}
          >
            <Calendar size={14} />
            {t('curatedDateLabel', { date: CURATED_SOURCE_DATE })}
          </span>
        </div>

        {/* TRANSPARENCY NOTICE */}
        <div
          role="note"
          style={{
            padding: '14px 16px',
            borderRadius: '14px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            display: 'grid',
            gap: '10px',
            marginBottom: '18px',
          }}
        >
          <div
            style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '0.84rem' }}
          >
            <Info size={16} style={{ color: '#3b82f6', flexShrink: 0, marginTop: '2px' }} />
            <div style={{ color: 'var(--text-main)', lineHeight: 1.55 }}>
              <strong>{t('transparencyTitle')}:</strong> {t('transparencyBody')}
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            {renderSourceBadge('official_live')}
            {renderSourceBadge('google_trends')}
            {renderSourceBadge('rule_based')}
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('availabilityDisclaimer')}
            </span>
          </div>
        </div>

        {/* SEARCH & DISCOVERY CONTROL PANEL */}
        <form
          onSubmit={handleSearch}
          style={{
            padding: '20px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            display: 'grid',
            gap: '14px',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
              gap: '12px',
            }}
          >
            {/* Topic Input */}
            <div style={{ gridColumn: '1 / -1' }}>
              <label
                htmlFor="trend-topic-input"
                style={{
                  display: 'block',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                  marginBottom: '6px',
                }}
              >
                {t('topicLabel')}
              </label>
              <div style={{ position: 'relative' }}>
                <Search
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                  }}
                />
                <input
                  id="trend-topic-input"
                  type="text"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder={t('topicPlaceholder')}
                  style={{
                    width: '100%',
                    padding: '11px 14px 11px 38px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.95rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Platform Selector */}
            <div>
              <label
                htmlFor="trend-platform-select"
                style={{
                  display: 'block',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  marginBottom: '5px',
                }}
              >
                {t('platformLabel')}
              </label>
              <select
                id="trend-platform-select"
                value={activeSection}
                onChange={(e) => setActiveSection(e.target.value as TrendSectionId)}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontSize: '0.88rem',
                }}
              >
                {SECTION_IDS.map((sid) => (
                  <option key={sid} value={sid}>
                    {t(`tab_${sid}`)}
                  </option>
                ))}
              </select>
            </div>

            {/* Country Selector (India intentionally excluded from default international list) */}
            <div>
              <label
                htmlFor="trend-country-select"
                style={{
                  display: 'block',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  marginBottom: '5px',
                }}
              >
                {t('countryLabel')}
              </label>
              <select
                id="trend-country-select"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontSize: '0.88rem',
                }}
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {t(c.nameKey)}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Selector */}
            <div>
              <label
                htmlFor="trend-category-select"
                style={{
                  display: 'block',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  marginBottom: '5px',
                }}
              >
                {t('categoryLabel')}
              </label>
              <select
                id="trend-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as NicheCategory)}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontSize: '0.88rem',
                }}
              >
                {NICHE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(`niche_${cat}`)}
                  </option>
                ))}
              </select>
            </div>

            {/* Time-Period Selector */}
            <div>
              <label
                htmlFor="trend-period-select"
                style={{
                  display: 'block',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  marginBottom: '5px',
                }}
              >
                {t('periodLabel')}
              </label>
              <select
                id="trend-period-select"
                value={timePeriod}
                onChange={(e) => setTimePeriod(e.target.value as TimePeriodId)}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontSize: '0.88rem',
                }}
              >
                {TIME_PERIODS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {t(p.labelKey)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Search & Clear Actions */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            <button
              type="submit"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '10px 20px',
                borderRadius: '10px',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                border: 'none',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              <Search size={15} />
              {t('searchBtn')}
            </button>

            <button
              type="button"
              onClick={handleClear}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 16px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-main)',
                border: '1px solid var(--border-color)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={14} />
              {t('clearBtn')}
            </button>

            <a
              href={buildGoogleTrendsExploreUrl(
                urlCtx,
                activeSection === 'youtube' ? 'youtube' : 'web'
              )}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 16px',
                borderRadius: '10px',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                color: '#10b981',
                fontWeight: 700,
                fontSize: '0.84rem',
                textDecoration: 'none',
              }}
            >
              <TrendingUp size={15} />
              <span>
                {activeSection === 'youtube'
                  ? t('quickOpenYtTrendsBtn')
                  : t('quickOpenWebTrendsBtn')}
              </span>
              <ExternalLink size={13} />
            </a>
          </div>

          {/* Country-Specific Limitation Banner */}
          {!selectedCountry.tiktokCreativeCenterRegional && selectedCountry.limitationKey && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                color: 'var(--text-main)',
                fontSize: '0.82rem',
              }}
            >
              <AlertTriangle
                size={15}
                style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }}
              />
              <span>
                <strong>
                  {selectedCountry.flag} {t(selectedCountry.nameKey)}:
                </strong>{' '}
                {t(selectedCountry.limitationKey)}
              </span>
            </div>
          )}
        </form>

        {/* 6 SECTION TABS */}
        <div ref={resultsRef} style={{ marginTop: '22px' }}>
          <div
            role="tablist"
            aria-label={t('sectionsAriaLabel')}
            style={{
              display: 'flex',
              gap: '8px',
              overflowX: 'auto',
              paddingBottom: '6px',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {SECTION_IDS.map((sid, idx) => {
              const selected = activeSection === sid;
              const accent = SECTION_ACCENT[sid];
              return (
                <button
                  key={sid}
                  id={`trends-tab-${sid}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  onClick={() => setActiveSection(sid)}
                  style={{
                    flexShrink: 0,
                    padding: '9px 15px',
                    borderRadius: '999px',
                    fontSize: '0.84rem',
                    fontWeight: selected ? 700 : 600,
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    border: selected ? `1px solid ${accent}` : '1px solid var(--border-color)',
                    backgroundColor: selected ? `${accent}22` : 'var(--bg-card)',
                    color: 'var(--text-main)',
                  }}
                >
                  {t(`tab_${sid}`)}
                </button>
              );
            })}
          </div>
        </div>

        {/* ACTIVE SECTION PANEL */}
        <section
          role="tabpanel"
          aria-labelledby={`trends-tab-${activeSection}`}
          style={{
            marginTop: '14px',
            padding: '20px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: `1px solid ${SECTION_ACCENT[activeSection]}55`,
            display: 'grid',
            gap: '16px',
          }}
        >
          <div>
            <h2
              style={{
                fontSize: '1.3rem',
                fontWeight: 700,
                color: 'var(--text-main)',
                margin: 0,
              }}
            >
              {t(`sec_${activeSection}_title`)}
            </h2>
            <p
              style={{
                marginTop: '6px',
                marginBottom: 0,
                fontSize: '0.9rem',
                color: 'var(--text-muted)',
                lineHeight: 1.55,
              }}
            >
              {t(`sec_${activeSection}_desc`)}
            </p>
          </div>

          {/* Instagram App/Login Honesty Box */}
          {activeSection === 'instagram' && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '12px',
                backgroundColor: 'rgba(225, 48, 108, 0.08)',
                border: '1px solid rgba(225, 48, 108, 0.3)',
                display: 'flex',
                gap: '10px',
                alignItems: 'flex-start',
                fontSize: '0.84rem',
                color: 'var(--text-main)',
                lineHeight: 1.55,
              }}
            >
              <Smartphone size={17} style={{ color: '#e1306c', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>{t('igAppNoticeTitle')}:</strong> {t('igAppNoticeBody')}
              </div>
            </div>
          )}

          {/* TikTok Creative Center Feature Checklist */}
          {activeSection === 'tiktok' && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '12px',
                backgroundColor: 'rgba(20, 184, 166, 0.08)',
                border: '1px solid rgba(20, 184, 166, 0.3)',
                fontSize: '0.84rem',
                color: 'var(--text-main)',
                lineHeight: 1.6,
              }}
            >
              <strong>{t('ttInsideTitle')}:</strong> {t('ttInsideBody')}
            </div>
          )}

          {/* YouTube Property Clarification Box */}
          {activeSection === 'youtube' && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '12px',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                fontSize: '0.84rem',
                color: 'var(--text-main)',
                lineHeight: 1.55,
              }}
            >
              <strong>{t('ytFilterNoteTitle')}:</strong> {t('ytFilterNoteBody')}
            </div>
          )}

          {/* Official Resource Cards */}
          {activeResources.length > 0 && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                gap: '12px',
              }}
            >
              {activeResources.map((res) => {
                const href = res.buildUrl(urlCtx);
                return (
                  <div
                    key={res.id}
                    style={{
                      padding: '14px 16px',
                      borderRadius: '12px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '6px',
                      }}
                    >
                      {renderSourceBadge(res.sourceKind)}
                      {res.requiresAppOrLogin && (
                        <span
                          style={{
                            fontSize: '0.7rem',
                            color: 'var(--text-muted)',
                            fontWeight: 600,
                          }}
                        >
                          {t('appOrLoginBadge')}
                        </span>
                      )}
                    </div>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: '0.98rem',
                        fontWeight: 700,
                        color: 'var(--text-main)',
                      }}
                    >
                      {t(res.titleKey)}
                    </h3>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.82rem',
                        color: 'var(--text-muted)',
                        lineHeight: 1.55,
                      }}
                    >
                      {t(res.descKey)}
                    </p>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        marginTop: 'auto',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '9px 14px',
                        borderRadius: '9px',
                        backgroundColor: '#2563eb',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        textDecoration: 'none',
                      }}
                    >
                      <span>{t('openOfficialBtn')}</span>
                      <ExternalLink size={13} />
                    </a>
                  </div>
                );
              })}
            </div>
          )}

          {/* Hashtag Brainstormer inside Hashtags tab */}
          {activeSection === 'hashtags' && (
            <div
              style={{
                padding: '16px',
                borderRadius: '12px',
                backgroundColor: 'var(--bg-page)',
                border: '1px solid var(--border-color)',
                display: 'grid',
                gap: '12px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}
                >
                  <Hash size={17} style={{ color: '#8b5cf6' }} />
                  <strong style={{ fontSize: '0.94rem', color: 'var(--text-main)' }}>
                    {t('suggestedHashtagsTitle', { topic: seedTopic })}
                  </strong>
                  {renderSourceBadge('rule_based')}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText('__hashtags__', generatedIdeas.hashtags.join(' '))
                  }
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 12px',
                    borderRadius: '8px',
                    backgroundColor: copiedKey === '__hashtags__' ? '#059669' : '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {copiedKey === '__hashtags__' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === '__hashtags__' ? t('copied') : t('copyAllBtn')}
                </button>
              </div>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {t('hashtagDisclaimer')}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {generatedIdeas.hashtags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => void handleCopyText(`ht-${tag}`, tag)}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '999px',
                      backgroundColor: copiedKey === `ht-${tag}` ? '#059669' : 'var(--bg-card)',
                      color: copiedKey === `ht-${tag}` ? '#ffffff' : 'var(--text-main)',
                      border: '1px solid var(--border-color)',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Browser-Local Rule-Based Content Ideas Generator */}
          {activeSection === 'ideas' && (
            <div style={{ display: 'grid', gap: '14px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}
                >
                  <Lightbulb size={18} style={{ color: '#f59e0b' }} />
                  <strong style={{ fontSize: '0.96rem', color: 'var(--text-main)' }}>
                    {t('ideasHeading', { topic: seedTopic })}
                  </strong>
                  {renderSourceBadge('rule_based')}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyAllIdeas()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '9px',
                    backgroundColor: copiedKey === '__all_ideas__' ? '#059669' : '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {copiedKey === '__all_ideas__' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === '__all_ideas__' ? t('copied') : t('copyAllBtn')}
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '12px',
                }}
              >
                {(
                  [
                    { key: 'titles', items: generatedIdeas.titles },
                    { key: 'reels', items: generatedIdeas.reels },
                    { key: 'shorts', items: generatedIdeas.shorts },
                    { key: 'captions', items: generatedIdeas.captions },
                    { key: 'hooks', items: generatedIdeas.hooks },
                  ] as const
                ).map((group) => (
                  <div
                    key={group.key}
                    style={{
                      padding: '14px',
                      borderRadius: '12px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                      display: 'grid',
                      gap: '8px',
                    }}
                  >
                    <h3
                      style={{
                        margin: 0,
                        fontSize: '0.92rem',
                        fontWeight: 700,
                        color: 'var(--text-main)',
                      }}
                    >
                      {t(`ideaGroup_${group.key}`)}
                    </h3>
                    {group.items.map((item, idx) => {
                      const k = `${group.key}-${idx}`;
                      const isCopied = copiedKey === k;
                      return (
                        <div
                          key={k}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '8px',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            backgroundColor: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            fontSize: '0.82rem',
                            color: 'var(--text-main)',
                            lineHeight: 1.45,
                          }}
                        >
                          <span style={{ flex: 1, minWidth: 0, wordBreak: 'break-word' }}>
                            {item}
                          </span>
                          <button
                            type="button"
                            aria-label={t('copy')}
                            onClick={() => void handleCopyText(k, item)}
                            style={{
                              flexShrink: 0,
                              padding: '4px 7px',
                              borderRadius: '6px',
                              backgroundColor: isCopied ? '#059669' : '#2563eb',
                              color: '#ffffff',
                              border: 'none',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                            }}
                          >
                            {isCopied ? <Check size={12} /> : <Copy size={12} />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}

                {/* Suggested Hashtags card inside Ideas */}
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '8px',
                    alignContent: 'start',
                  }}
                >
                  <h3
                    style={{
                      margin: 0,
                      fontSize: '0.92rem',
                      fontWeight: 700,
                      color: 'var(--text-main)',
                    }}
                  >
                    {t('ideaGroup_hashtags')}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {t('hashtagDisclaimer')}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {generatedIdeas.hashtags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => void handleCopyText(`idea-ht-${tag}`, tag)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '999px',
                          backgroundColor:
                            copiedKey === `idea-ht-${tag}` ? '#059669' : 'var(--bg-card)',
                          color: copiedKey === `idea-ht-${tag}` ? '#ffffff' : 'var(--text-main)',
                          border: '1px solid var(--border-color)',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ALL 6 SECTIONS OVERVIEW GRID (always in DOM for users & SEO) */}
        <section
          aria-labelledby="all-sections-overview"
          style={{
            marginTop: '34px',
            padding: '22px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <Flame size={19} style={{ color: '#f59e0b' }} />
            <h2
              id="all-sections-overview"
              style={{ margin: 0, fontSize: '1.28rem', fontWeight: 700, color: 'var(--text-main)' }}
            >
              {t('overviewTitle')}
            </h2>
          </div>
          <p
            style={{
              margin: '0 0 16px 0',
              fontSize: '0.9rem',
              color: 'var(--text-muted)',
              lineHeight: 1.55,
            }}
          >
            {t('overviewSubtitle')}
          </p>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '12px',
            }}
          >
            {SECTION_IDS.map((sid) => (
              <div
                key={sid}
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <h3
                  style={{
                    margin: 0,
                    fontSize: '0.96rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t(`sec_${sid}_title`)}
                </h3>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.82rem',
                    color: 'var(--text-muted)',
                    lineHeight: 1.5,
                  }}
                >
                  {t(`sec_${sid}_desc`)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSection(sid);
                    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  style={{
                    marginTop: 'auto',
                    alignSelf: 'flex-start',
                    padding: '5px 11px',
                    borderRadius: '7px',
                    backgroundColor: `${SECTION_ACCENT[sid]}22`,
                    border: `1px solid ${SECTION_ACCENT[sid]}66`,
                    color: 'var(--text-main)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {t('openSectionBtn')}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* INTERNATIONAL COVERAGE & NO-API LIMITATIONS BOX */}
        <section
          aria-labelledby="limitations-heading"
          style={{
            marginTop: '20px',
            padding: '20px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            display: 'grid',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Globe size={18} style={{ color: '#3b82f6' }} />
            <h2
              id="limitations-heading"
              style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-main)' }}
            >
              {t('limitationsTitle')}
            </h2>
          </div>
          <p
            style={{
              margin: 0,
              fontSize: '0.86rem',
              color: 'var(--text-muted)',
              lineHeight: 1.6,
            }}
          >
            {t('limitationsBody')}
          </p>
        </section>

        {/* CROSS-LINKS */}
        <div
          style={{
            marginTop: '20px',
            padding: '16px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div
            style={{
              fontWeight: 700,
              fontSize: '0.9rem',
              marginBottom: '10px',
              color: 'var(--text-main)',
            }}
          >
            {t('relatedToolsTitle')}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '10px',
            }}
          >
            {(
              [
                { href: '/tools/fancy-text-generator', label: t('linkFonts') },
                { href: '/tools/emoji-copy', label: t('linkEmoji') },
                { href: '/tools/word-counter', label: t('linkWordCounter') },
                { href: '/tools/slug-generator', label: t('linkSlug') },
              ] as const
            ).map((lnk) => (
              <Link
                prefetch={false}
                key={lnk.href}
                href={lnk.href}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  textDecoration: 'none',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                <span>{lnk.label}</span>
                <ArrowRight size={15} color="#3b82f6" />
              </Link>
            ))}
          </div>
        </div>

        {/* SEO CONTENT + 10 FAQs + WebApplication/FAQPage JSON-LD */}
        <ToolSeoContent
          toolSlug="social-media-trends-explorer"
          toolName={t('title')}
          description={t('subtitle')}
          customAbout={t('aboutText')}
          customFeatures={[t('feature1'), t('feature2'), t('feature3'), t('feature4')]}
          customSteps={[
            { title: t('step1Title'), body: t('step1Body') },
            { title: t('step2Title'), body: t('step2Body') },
            { title: t('step3Title'), body: t('step3Body') },
          ]}
          customFaqs={faqs}
        />
      </div>
    </GlobalContainer>
  );
}
