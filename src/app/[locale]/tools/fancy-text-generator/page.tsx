'use client';

import React, { useState, useMemo, useCallback, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { siteConfig } from '@/config';
import {
  STYLES_CONFIG,
  STYLES_BY_ID,
  SYMBOL_CATEGORIES,
  PLATFORM_CONFIGS,
  PLATFORM_IDS,
  type PlatformId,
} from './unicodeEngine';
import {
  Copy,
  Check,
  RotateCcw,
  Trash2,
  Sparkles,
  CheckCircle2,
  MessageSquare,
  Gamepad2,
  Heart,
  Palette,
  Layers,
  Search,
  PenTool,
  Star,
  Share2,
  Info,
  ShieldCheck,
  Globe,
  AlertTriangle,
} from 'lucide-react';

async function safeCopyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy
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

const EXAMPLE_SLOTS = ['bio', 'name', 'caption', 'profile'] as const;

export default function FancyTextGeneratorPage() {
  const t = useTranslations('ToolUI.fancyTextGenerator');
  const locale = useLocale();
  const topAnchorRef = useRef<HTMLDivElement>(null);

  const [input, setInput] = useState(() => t('sampleText'));
  const [activePlatform, setActivePlatform] = useState<PlatformId>('all');
  const [recommendedOnly, setRecommendedOnly] = useState<boolean>(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showOriginal, setShowOriginal] = useState<boolean>(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [allCopied, setAllCopied] = useState<boolean>(false);

  const charCount = useMemo(() => Array.from(input).length, [input]);
  const wordCount = useMemo(() => {
    const trimmed = input.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [input]);

  const activePlatformConfig = useMemo(
    () =>
      activePlatform === 'all'
        ? null
        : PLATFORM_CONFIGS.find((p) => p.id === activePlatform) || null,
    [activePlatform]
  );

  const filteredStyles = useMemo(() => {
    let styles = STYLES_CONFIG;

    // Platform ordering / recommendation filter
    if (activePlatformConfig) {
      const recSet = new Set(activePlatformConfig.recommendedStyleIds);
      const recommended = activePlatformConfig.recommendedStyleIds
        .map((id) => STYLES_BY_ID.get(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));

      if (recommendedOnly && activeCategory === 'all' && !searchQuery.trim()) {
        styles = recommended;
      } else {
        const rest = STYLES_CONFIG.filter((s) => !recSet.has(s.id));
        styles = [...recommended, ...rest];
      }
    }

    if (activeCategory === 'popular21') {
      styles = styles.filter((s) => s.isPopular21);
    } else if (activeCategory !== 'all') {
      styles = styles.filter((s) => s.category === activeCategory);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      styles = styles.filter(
        (s) =>
          s.id.toLowerCase().includes(q) ||
          t(s.nameKey).toLowerCase().includes(q) ||
          (s.badge && s.badge.toLowerCase().includes(q))
      );
    }

    return styles;
  }, [activePlatformConfig, recommendedOnly, activeCategory, searchQuery, t]);

  const handleCopy = useCallback(async (id: string, text: string) => {
    if (!text) return;
    const ok = await safeCopyToClipboard(text);
    if (!ok) return;
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1800);
  }, []);

  const handleShareWhatsApp = useCallback((text: string) => {
    if (!text) return;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }, []);

  const handleCopyAll = useCallback(async () => {
    if (!input) return;
    const parts: string[] = [];
    if (showOriginal) {
      parts.push(`${t('originalTextLabel')}:\n${input}`);
    }
    for (const style of filteredStyles) {
      parts.push(`${t(style.nameKey)}:\n${style.transform(input)}`);
    }
    const ok = await safeCopyToClipboard(parts.join('\n\n'));
    if (!ok) return;
    setAllCopied(true);
    window.setTimeout(() => setAllCopied(false), 2000);
  }, [filteredStyles, input, showOriginal, t]);

  const handleClear = useCallback(() => {
    setInput('');
  }, []);

  const handleReset = useCallback(() => {
    setInput(t('sampleText'));
    setActivePlatform('all');
    setActiveCategory('all');
    setRecommendedOnly(true);
    setSearchQuery('');
    setShowOriginal(true);
  }, [t]);

  const handleInsertSymbol = useCallback((sym: string) => {
    setInput((prev) => (prev ? `${prev} ${sym}` : sym));
  }, []);

  const handleSelectPlatformFromGuide = useCallback((id: PlatformId) => {
    setActivePlatform(id);
    setActiveCategory('all');
    setRecommendedOnly(true);
    topAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleTabKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % PLATFORM_IDS.length
        : (idx - 1 + PLATFORM_IDS.length) % PLATFORM_IDS.length;
    const nextId = PLATFORM_IDS[nextIdx];
    setActivePlatform(nextId);
    setActiveCategory('all');
    const el = document.getElementById(`platform-tab-${nextId}`);
    el?.focus();
  }, []);

  // BreadcrumbList structured data (matches siteConfig.url & locale; no fake ratings)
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
          item: `${baseOrigin}${localePrefix}/tools/fancy-text-generator`,
        },
      ],
    }),
    [baseOrigin, localePrefix, t]
  );

  const platformExamples = useMemo(() => {
    if (!activePlatformConfig) return [];
    return EXAMPLE_SLOTS.map((slot, i) => {
      const styleId = activePlatformConfig.exampleStyleIds[i];
      const style = STYLES_BY_ID.get(styleId);
      const raw = t(`ex_${activePlatformConfig.id}_${slot}`);
      return {
        slot,
        label: t(`exampleSlot_${slot}`),
        raw,
        styled: style ? style.transform(raw) : raw,
        styleName: style ? t(style.nameKey) : '',
      };
    });
  }, [activePlatformConfig, t]);

  const categoryButtons = [
    { id: 'all', label: t('categoryAll'), icon: Layers, color: '#3b82f6' },
    { id: 'popular21', label: t('categoryPopular21'), icon: Star, color: '#f59e0b' },
    { id: 'calligraphy', label: t('categoryCalligraphy'), icon: PenTool, color: '#a855f7' },
    { id: 'blue', label: t('categoryBlue'), icon: Palette, color: '#0284c7' },
    { id: 'badges', label: t('categoryBlueTick'), icon: CheckCircle2, color: '#0ea5e9' },
    { id: 'whatsapp', label: t('categoryWhatsApp'), icon: MessageSquare, color: '#10b981' },
    { id: 'gaming', label: t('categoryGaming'), icon: Gamepad2, color: '#8b5cf6' },
    { id: 'aesthetic', label: t('categoryAesthetic'), icon: Heart, color: '#ec4899' },
  ];

  const faqs = useMemo(
    () => [
      { q: t('faq1Q'), a: t('faq1A') },
      { q: t('faq2Q'), a: t('faq2A') },
      { q: t('faq3Q'), a: t('faq3A') },
      { q: t('faq4Q'), a: t('faq4A') },
      { q: t('faq5Q'), a: t('faq5A') },
      { q: t('faq6Q'), a: t('faq6A') },
      { q: t('faq7Q'), a: t('faq7A') },
      { q: t('faq8Q'), a: t('faq8A') },
      { q: t('faq9Q'), a: t('faq9A') },
      { q: t('faq10Q'), a: t('faq10A') },
    ],
    [t]
  );

  return (
    <GlobalContainer maxWidth="2xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div
        ref={topAnchorRef}
        style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}
      >
        {/* HERO SECTION (semantic H1 matching VelnoxLabs SectionHeading tokens) */}
        <header
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-8)',
            maxWidth: '46rem',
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

        {/* Privacy & Browser-Local Trust Pills */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            marginTop: '14px',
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
              color: '#34d399',
            }}
          >
            <ShieldCheck size={14} />
            {t('privacyBadge')}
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
              backgroundColor: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              color: '#38bdf8',
            }}
          >
            <Globe size={14} />
            {t('platformsCountBadge')}
          </span>
        </div>

        {/* 12 PLATFORM TABS */}
        <div style={{ marginTop: '20px' }}>
          <div
            role="tablist"
            aria-label={t('platformTabsAriaLabel')}
            style={{
              display: 'flex',
              gap: '8px',
              overflowX: 'auto',
              paddingBottom: '6px',
              WebkitOverflowScrolling: 'touch',
            }}
          >
            {PLATFORM_IDS.map((pid, idx) => {
              const selected = activePlatform === pid;
              const cfg = pid === 'all' ? null : PLATFORM_CONFIGS.find((p) => p.id === pid);
              const accent = cfg?.accent || '#3b82f6';
              return (
                <button
                  key={pid}
                  id={`platform-tab-${pid}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  onClick={() => {
                    setActivePlatform(pid);
                    setActiveCategory('all');
                    setRecommendedOnly(true);
                  }}
                  style={{
                    flexShrink: 0,
                    padding: '8px 14px',
                    borderRadius: '999px',
                    fontSize: '0.83rem',
                    fontWeight: selected ? 700 : 600,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    border: selected ? `1px solid ${accent}` : '1px solid var(--border-color)',
                    backgroundColor: selected ? `${accent}22` : 'var(--bg-card)',
                    color: selected ? 'var(--text-main)' : 'var(--text-muted)',
                    transition: 'border-color 0.15s ease, background-color 0.15s ease',
                  }}
                >
                  {t(`platformTab_${pid}`)}
                </button>
              );
            })}
          </div>
        </div>

        {/* INPUT & CONTROL PANEL */}
        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '16px',
            padding: '20px',
            marginTop: '14px',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.04)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              marginBottom: '10px',
            }}
          >
            <label
              htmlFor="fancy-text-input"
              style={{
                color: 'var(--text-main)',
                fontSize: '0.95rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Sparkles size={18} style={{ color: '#3b82f6' }} />
              {t('inputLabel')}
            </label>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '20px',
                  padding: '4px 12px',
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                  fontWeight: 500,
                }}
              >
                {charCount} {t('characterCount')}
              </span>
              <span
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '20px',
                  padding: '4px 12px',
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                  fontWeight: 500,
                }}
              >
                {wordCount} {t('wordCount')}
              </span>
            </div>
          </div>

          <textarea
            id="fancy-text-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={3}
            placeholder={t('inputPlaceholder')}
            aria-describedby="unicode-compat-note"
            style={{
              width: '100%',
              backgroundColor: 'var(--bg-page)',
              border: '1px solid var(--border-color)',
              borderRadius: '12px',
              color: 'var(--text-main)',
              padding: '14px 16px',
              fontSize: '1.05rem',
              lineHeight: 1.5,
              outline: 'none',
              resize: 'vertical',
              boxSizing: 'border-box',
            }}
          />

          {/* Compact Symbol Palette */}
          <div
            style={{
              marginTop: '14px',
              paddingTop: '12px',
              borderTop: '1px dashed var(--border-color)',
            }}
          >
            <div
              style={{
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                fontWeight: 600,
                marginBottom: '8px',
              }}
            >
              {t('symbolsTitle')}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {SYMBOL_CATEGORIES.flatMap((group) => group.symbols).map((sym, idx) => (
                <button
                  key={`${sym}-${idx}`}
                  type="button"
                  onClick={() => handleInsertSymbol(sym)}
                  aria-label={`${t('insertSymbolAria')}: ${sym}`}
                  style={{
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    padding: '4px 8px',
                    fontSize: '0.85rem',
                    color: 'var(--text-main)',
                    cursor: 'pointer',
                  }}
                >
                  {sym}
                </button>
              ))}
            </div>
          </div>

          {/* Action Row */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              marginTop: '14px',
            }}
          >
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                onClick={handleClear}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-muted)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  fontSize: '0.84rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={14} />
                {t('clear')}
              </button>

              <button
                type="button"
                onClick={handleReset}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  fontSize: '0.84rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={14} />
                {t('resetBtn')}
              </button>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.82rem',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  paddingLeft: '4px',
                }}
              >
                <input
                  type="checkbox"
                  checked={showOriginal}
                  onChange={(e) => setShowOriginal(e.target.checked)}
                  style={{ accentColor: '#3b82f6' }}
                />
                {t('showOriginalToggle')}
              </label>
            </div>

            <button
              type="button"
              onClick={() => void handleCopyAll()}
              disabled={!input}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: !input ? '#334155' : allCopied ? '#059669' : '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '9px 18px',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: input ? 'pointer' : 'not-allowed',
              }}
            >
              {allCopied ? <Check size={16} /> : <Copy size={16} />}
              {allCopied ? t('allCopied') : t('copyAll')}
            </button>
          </div>
        </div>

        {/* Unicode Compatibility & Accessibility Warning */}
        <div
          id="unicode-compat-note"
          role="note"
          style={{
            marginTop: '14px',
            padding: '12px 16px',
            borderRadius: '12px',
            backgroundColor: 'rgba(245, 158, 11, 0.08)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            display: 'flex',
            gap: '10px',
            alignItems: 'flex-start',
            fontSize: '0.83rem',
            lineHeight: 1.55,
            color: 'var(--text-main)',
          }}
        >
          <AlertTriangle size={17} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>{t('unicodeNoticeTitle')}:</strong> {t('unicodeNoticeBody')}
          </div>
        </div>

        {/* Active Platform Context Panel & Ready-Made Examples */}
        {activePlatformConfig && (
          <div
            role="tabpanel"
            aria-labelledby={`platform-tab-${activePlatformConfig.id}`}
            style={{
              marginTop: '16px',
              padding: '18px 20px',
              borderRadius: '14px',
              backgroundColor: 'var(--bg-card)',
              border: `1px solid ${activePlatformConfig.accent}55`,
              display: 'grid',
              gap: '14px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div style={{ flex: 1, minWidth: '220px' }}>
                <h2
                  style={{
                    fontSize: '1.18rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                    marginBottom: '6px',
                  }}
                >
                  {t(`p_${activePlatformConfig.id}_title`)}
                </h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                  {t(`p_${activePlatformConfig.id}_desc`)}
                </p>
              </div>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.8rem',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <input
                  type="checkbox"
                  checked={recommendedOnly}
                  onChange={(e) => setRecommendedOnly(e.target.checked)}
                  style={{ accentColor: activePlatformConfig.accent }}
                />
                {t('recommendedOnlyLabel')}
              </label>
            </div>

            {activePlatformConfig.hasStrictUsernameNote && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  padding: '9px 12px',
                  borderRadius: '9px',
                  backgroundColor: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.25)',
                  fontSize: '0.81rem',
                  color: 'var(--text-main)',
                }}
              >
                <Info size={15} style={{ color: '#38bdf8', flexShrink: 0, marginTop: '2px' }} />
                <span>{t(`p_${activePlatformConfig.id}_note`)}</span>
              </div>
            )}

            {/* 4 Ready-Made Platform Examples */}
            <div>
              <div
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  marginBottom: '8px',
                }}
              >
                {t('examplesTitle')}
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '10px',
                }}
              >
                {platformExamples.map((ex) => {
                  const exKey = `ex-${activePlatformConfig.id}-${ex.slot}`;
                  const isCopied = copiedId === exKey;
                  return (
                    <div
                      key={ex.slot}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        backgroundColor: 'var(--bg-page)',
                        border: '1px solid var(--border-color)',
                        display: 'grid',
                        gap: '6px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '0.73rem',
                            fontWeight: 700,
                            color: 'var(--text-muted)',
                          }}
                        >
                          {ex.label}
                        </span>
                        <div style={{ display: 'flex', gap: '4px' }}>
                          <button
                            type="button"
                            onClick={() => setInput(ex.raw)}
                            style={{
                              fontSize: '0.7rem',
                              padding: '2px 7px',
                              borderRadius: '6px',
                              backgroundColor: 'var(--bg-card)',
                              border: '1px solid var(--border-color)',
                              color: 'var(--text-main)',
                              cursor: 'pointer',
                            }}
                          >
                            {t('useExampleBtn')}
                          </button>
                          <button
                            type="button"
                            aria-label={`${t('copy')} ${ex.label}`}
                            onClick={() => void handleCopy(exKey, ex.styled)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              padding: '3px 6px',
                              borderRadius: '6px',
                              backgroundColor: isCopied ? '#059669' : '#2563eb',
                              border: isCopied ? '1px solid #059669' : '1px solid #2563eb',
                              color: '#ffffff',
                              cursor: 'pointer',
                            }}
                          >
                            {isCopied ? <Check size={12} /> : <Copy size={12} />}
                          </button>
                        </div>
                      </div>
                      <div
                        style={{
                          fontSize: '0.94rem',
                          color: 'var(--text-main)',
                          wordBreak: 'break-word',
                        }}
                      >
                        {ex.styled}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* CATEGORY FILTER PILLS & SEARCH BAR */}
        <div style={{ marginTop: '20px', marginBottom: '14px' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
            {categoryButtons.map((cat) => {
              const Icon = cat.icon;
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 13px',
                    borderRadius: '24px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: isSelected ? `1px solid ${cat.color}` : '1px solid var(--border-color)',
                    backgroundColor: isSelected ? `${cat.color}22` : 'var(--bg-card)',
                    color: isSelected ? cat.color : 'var(--text-main)',
                  }}
                >
                  <Icon size={14} />
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchStyles')}
              aria-label={t('searchStyles')}
              style={{
                width: '100%',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                color: 'var(--text-main)',
                padding: '9px 12px 9px 34px',
                fontSize: '0.85rem',
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>
        </div>

        {/* RESULTS COUNT */}
        <div
          style={{
            fontSize: '0.8rem',
            color: 'var(--text-muted)',
            marginBottom: '10px',
          }}
        >
          {t('resultsCount', { count: filteredStyles.length })}
        </div>

        {/* FONT STYLES LIST */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {/* Optional Original Text Card */}
          {showOriginal && (
            <div
              style={{
                backgroundColor: 'var(--bg-card)',
                border:
                  copiedId === '__original__'
                    ? '1px solid #10b981'
                    : '1px dashed var(--border-color)',
                borderRadius: '12px',
                padding: '14px 18px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <div
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    marginBottom: '4px',
                  }}
                >
                  {t('originalTextLabel')}
                </div>
                <div
                  style={{
                    color: 'var(--text-main)',
                    fontSize: '1.08rem',
                    wordBreak: 'break-word',
                    userSelect: 'all',
                  }}
                >
                  {input || (
                    <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      {t('inputPlaceholder')}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={!input}
                onClick={() => void handleCopy('__original__', input)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  backgroundColor: !input
                    ? '#475569'
                    : copiedId === '__original__'
                      ? '#059669'
                      : '#2563eb',
                  color: '#ffffff',
                  border: !input
                    ? '1px solid #475569'
                    : copiedId === '__original__'
                      ? '1px solid #059669'
                      : '1px solid #2563eb',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: input ? 'pointer' : 'not-allowed',
                }}
              >
                {copiedId === '__original__' ? <Check size={15} /> : <Copy size={15} />}
                {copiedId === '__original__' ? t('copied') : t('copy')}
              </button>
            </div>
          )}

          {filteredStyles.map((style) => {
            const transformed = input ? style.transform(input) : '';
            const isCopied = copiedId === style.id;
            const styleTitle = t(style.nameKey);

            return (
              <div
                key={style.id}
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: isCopied ? '1px solid #10b981' : '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '14px 18px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                }}
              >
                <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      flexWrap: 'wrap',
                      marginBottom: '5px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.79rem',
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                      }}
                    >
                      {styleTitle}
                    </span>
                    {style.badge && (
                      <span
                        style={{
                          fontSize: '0.71rem',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '10px',
                          padding: '1px 7px',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {style.badge}
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      color: 'var(--text-main)',
                      fontSize: '1.12rem',
                      lineHeight: 1.45,
                      wordBreak: 'break-word',
                      userSelect: 'all',
                    }}
                  >
                    {transformed || (
                      <span
                        style={{
                          color: 'var(--text-muted)',
                          fontStyle: 'italic',
                          fontSize: '0.94rem',
                        }}
                      >
                        {t('inputPlaceholder')}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => handleShareWhatsApp(transformed)}
                    disabled={!transformed}
                    title={t('shareWhatsApp')}
                    aria-label={`${t('shareWhatsApp')} (${styleTitle})`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                      color: '#34d399',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      borderRadius: '8px',
                      padding: '8px 11px',
                      cursor: transformed ? 'pointer' : 'not-allowed',
                    }}
                  >
                    <Share2 size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopy(style.id, transformed)}
                    disabled={!transformed}
                    aria-label={`${t('copy')} ${styleTitle}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      backgroundColor: !transformed ? '#475569' : isCopied ? '#059669' : '#2563eb',
                      color: '#ffffff',
                      border: !transformed
                        ? '1px solid #475569'
                        : isCopied
                          ? '1px solid #059669'
                          : '1px solid #2563eb',
                      borderRadius: '8px',
                      padding: '8px 15px',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: transformed ? 'pointer' : 'not-allowed',
                    }}
                  >
                    {isCopied ? <Check size={15} /> : <Copy size={15} />}
                    {isCopied ? t('copied') : t('copy')}
                  </button>
                </div>
              </div>
            );
          })}

          {filteredStyles.length === 0 && (
            <div
              style={{
                padding: '24px',
                borderRadius: '12px',
                textAlign: 'center',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-muted)',
                fontSize: '0.9rem',
              }}
            >
              {t('noResultsText')}
            </div>
          )}
        </div>

        {/* ALL 12 SOCIAL PLATFORMS SEO & COMPATIBILITY GUIDE (visible in DOM for users & crawlers) */}
        <section
          aria-labelledby="platform-guide-heading"
          style={{
            marginTop: '40px',
            padding: '24px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <h2
            id="platform-guide-heading"
            style={{
              fontSize: '1.35rem',
              fontWeight: 700,
              color: 'var(--text-main)',
              marginBottom: '8px',
            }}
          >
            {t('platformGuideTitle')}
          </h2>
          <p
            style={{
              fontSize: '0.9rem',
              color: 'var(--text-muted)',
              lineHeight: 1.6,
              marginBottom: '18px',
            }}
          >
            {t('platformGuideSubtitle')}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '12px',
            }}
          >
            {PLATFORM_CONFIGS.map((p) => (
              <div
                key={p.id}
                style={{
                  padding: '14px 16px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    {t(`p_${p.id}_title`)}
                  </h3>
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      backgroundColor: p.accent,
                      flexShrink: 0,
                    }}
                  />
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                  {t(`p_${p.id}_desc`)}
                </p>
                <button
                  type="button"
                  onClick={() => handleSelectPlatformFromGuide(p.id)}
                  style={{
                    marginTop: 'auto',
                    alignSelf: 'flex-start',
                    padding: '4px 10px',
                    borderRadius: '7px',
                    backgroundColor: `${p.accent}1a`,
                    border: `1px solid ${p.accent}55`,
                    color: 'var(--text-main)',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {t('tryPlatformBtn', { platform: t(`platformTab_${p.id}`) })}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* TECHNICAL SEO CONTENT + 10 FAQs + WebApplication/FAQPage JSON-LD */}
        <ToolSeoContent
          toolSlug="fancy-text-generator"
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
