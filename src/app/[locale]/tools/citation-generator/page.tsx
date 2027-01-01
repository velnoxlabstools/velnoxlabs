'use client';

import React, { useState, useMemo, useCallback, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import { siteConfig } from '@/config';
import {
  MONTHS_LONG,
  SAMPLE_CITATIONS,
  formatCitation,
  sortBibliography,
  buildBibtex,
  buildRis,
  type CitationStyle,
  type SourceType,
  type AuthorEntry,
  type CitationInput,
  type CitationSegment,
} from './citationEngine';
import {
  BookOpen,
  Globe,
  FileText,
  Video,
  Newspaper,
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  RotateCcw,
  ShieldCheck,
  ArrowRight,
  Info,
  ListPlus,
  Sparkles,
} from 'lucide-react';

const STYLE_IDS: CitationStyle[] = ['apa7', 'mla9', 'chicago_nb', 'chicago_ad'];
const SOURCE_IDS: SourceType[] = ['website', 'book', 'journal', 'pdf', 'video'];

function cloneCitation(src: CitationInput, newId: string): CitationInput {
  return {
    ...src,
    id: newId,
    authors: src.authors.map((a, idx) => ({ ...a, id: `${newId}-a${idx}` })),
  };
}

function makeEmptyCitation(sourceType: SourceType, id: string): CitationInput {
  return {
    id,
    sourceType,
    authors: [
      { id: `${id}-a1`, firstName: '', middleName: '', lastName: '', isOrganization: false },
    ],
    title: '',
    containerTitle: sourceType === 'video' ? 'YouTube' : '',
    publisher: '',
    year: '',
    month: '',
    day: '',
    accessDate: '',
    volume: '',
    issue: '',
    pages: '',
    edition: '',
    city: '',
    doi: '',
    url: '',
    channelName: '',
    preserveTitleCase: false,
  };
}

async function safeCopyPlain(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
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

async function safeCopyRich(html: string, plainText: string): Promise<boolean> {
  if (!plainText) return false;
  try {
    if (
      typeof ClipboardItem !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.write === 'function'
    ) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
      return true;
    }
  } catch {
    // fallback to plain text
  }
  return safeCopyPlain(plainText);
}

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function renderSegments(segments: CitationSegment[]): React.ReactNode {
  return segments.map((seg, i) =>
    seg.italic ? <em key={i}>{seg.text}</em> : <span key={i}>{seg.text}</span>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 11px',
  borderRadius: '10px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.88rem',
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.78rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '5px',
};

export default function CitationGeneratorPage() {
  const t = useTranslations('ToolUI.citationGenerator');
  const locale = useLocale();

  const idRef = useRef(100);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const [style, setStyle] = useState<CitationStyle>('apa7');
  const [form, setForm] = useState<CitationInput>(() =>
    cloneCitation(SAMPLE_CITATIONS.website, 'draft-1')
  );
  const [bibliography, setBibliography] = useState<CitationInput[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [addedToast, setAddedToast] = useState(false);

  const flashCopied = useCallback((key: string) => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  }, []);

  const live = useMemo(() => formatCitation(form, style), [form, style]);

  const sortedBib = useMemo(() => sortBibliography(bibliography, style), [bibliography, style]);

  const exampleItems = useMemo(
    () =>
      SOURCE_IDS.map((st) => ({
        sourceType: st,
        input: SAMPLE_CITATIONS[st],
        formatted: formatCitation(SAMPLE_CITATIONS[st], style),
      })),
    [style]
  );

  const updateField = useCallback(
    <K extends keyof CitationInput>(key: K, value: CitationInput[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleSourceChange = useCallback((nextType: SourceType) => {
    setForm((prev) => ({
      ...prev,
      sourceType: nextType,
      containerTitle:
        nextType === 'video' && !prev.containerTitle ? 'YouTube' : prev.containerTitle,
    }));
  }, []);

  const updateAuthor = useCallback((authorId: string, patch: Partial<AuthorEntry>) => {
    setForm((prev) => ({
      ...prev,
      authors: prev.authors.map((a) => (a.id === authorId ? { ...a, ...patch } : a)),
    }));
  }, []);

  const addAuthor = useCallback(() => {
    const aid = nextId('au');
    setForm((prev) => ({
      ...prev,
      authors: [
        ...prev.authors,
        { id: aid, firstName: '', middleName: '', lastName: '', isOrganization: false },
      ],
    }));
  }, [nextId]);

  const removeAuthor = useCallback((authorId: string) => {
    setForm((prev) => ({
      ...prev,
      authors:
        prev.authors.length <= 1 ? prev.authors : prev.authors.filter((a) => a.id !== authorId),
    }));
  }, []);

  const handleLoadExample = useCallback(
    (sourceType: SourceType) => {
      setForm(cloneCitation(SAMPLE_CITATIONS[sourceType], nextId('draft')));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [nextId]
  );

  const handleClearForm = useCallback(() => {
    setForm(makeEmptyCitation(form.sourceType, nextId('draft')));
  }, [form.sourceType, nextId]);

  const handleAddToBibliography = useCallback(() => {
    if (!live.plainText.trim()) return;
    const entryId = nextId('bib');
    setBibliography((prev) => [...prev, cloneCitation(form, entryId)]);
    setAddedToast(true);
    window.setTimeout(() => setAddedToast(false), 1800);
  }, [form, live.plainText, nextId]);

  const handleRemoveFromBib = useCallback((id: string) => {
    setBibliography((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleCopyRichSingle = useCallback(async () => {
    const html = `<p style="padding-left:0.5in;text-indent:-0.5in;margin:0 0 8pt 0;">${live.html}</p>`;
    const ok = await safeCopyRich(html, live.plainText);
    if (ok) flashCopied('rich-single');
  }, [live, flashCopied]);

  const handleCopyPlainSingle = useCallback(async () => {
    const ok = await safeCopyPlain(live.plainText);
    if (ok) flashCopied('plain-single');
  }, [live.plainText, flashCopied]);

  const handleCopyMarkdownSingle = useCallback(async () => {
    const ok = await safeCopyPlain(live.markdown);
    if (ok) flashCopied('md-single');
  }, [live.markdown, flashCopied]);

  const handleCopyInText = useCallback(
    async (text: string, key: string) => {
      const ok = await safeCopyPlain(text);
      if (ok) flashCopied(key);
    },
    [flashCopied]
  );

  const handleCopyBibRich = useCallback(async () => {
    if (sortedBib.length === 0) return;
    const html = sortedBib
      .map(
        (item) =>
          `<p style="padding-left:0.5in;text-indent:-0.5in;margin:0 0 10pt 0;">${item.formatted.html}</p>`
      )
      .join('\n');
    const plain = sortedBib.map((item) => item.formatted.plainText).join('\n\n');
    const ok = await safeCopyRich(html, plain);
    if (ok) flashCopied('bib-rich');
  }, [sortedBib, flashCopied]);

  const handleCopyBibPlain = useCallback(async () => {
    if (sortedBib.length === 0) return;
    const plain = sortedBib.map((item) => item.formatted.plainText).join('\n\n');
    const ok = await safeCopyPlain(plain);
    if (ok) flashCopied('bib-plain');
  }, [sortedBib, flashCopied]);

  const handleDownloadBibtex = useCallback(() => {
    if (sortedBib.length === 0) return;
    const content = buildBibtex(sortedBib.map((x) => x.input));
    triggerDownload(content, 'citations.bib', 'application/x-bibtex;charset=utf-8');
  }, [sortedBib]);

  const handleDownloadRis = useCallback(() => {
    if (sortedBib.length === 0) return;
    const content = buildRis(sortedBib.map((x) => x.input));
    triggerDownload(content, 'citations.ris', 'application/x-research-info-systems;charset=utf-8');
  }, [sortedBib]);

  const handleDownloadTxt = useCallback(() => {
    if (sortedBib.length === 0) return;
    const heading =
      style === 'mla9' ? 'Works Cited' : style === 'chicago_nb' ? 'Bibliography' : 'References';
    const content = `${heading}\n${'='.repeat(heading.length)}\n\n${sortedBib
      .map((item) => item.formatted.plainText)
      .join('\n\n')}\n`;
    triggerDownload(content, 'bibliography.txt', 'text/plain;charset=utf-8');
  }, [sortedBib, style]);

  const handleStyleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const nextIdx =
        e.key === 'ArrowRight'
          ? (idx + 1) % STYLE_IDS.length
          : (idx - 1 + STYLE_IDS.length) % STYLE_IDS.length;
      const nextStyle = STYLE_IDS[nextIdx];
      setStyle(nextStyle);
      document.getElementById(`cite-style-${nextStyle}`)?.focus();
    },
    []
  );

  const sourceIcons: Record<SourceType, React.ComponentType<{ size?: number }>> = {
    website: Globe,
    book: BookOpen,
    journal: Newspaper,
    pdf: FileText,
    video: Video,
  };

  const styleLabels: Record<CitationStyle, string> = {
    apa7: t('styleApa7'),
    mla9: t('styleMla9'),
    chicago_nb: t('styleChicagoNb'),
    chicago_ad: t('styleChicagoAd'),
  };

  const sourceLabels: Record<SourceType, string> = {
    website: t('sourceWebsite'),
    book: t('sourceBook'),
    journal: t('sourceJournal'),
    pdf: t('sourcePdf'),
    video: t('sourceVideo'),
  };

  const bibHeadingLabel =
    style === 'mla9'
      ? t('headingWorksCited')
      : style === 'chicago_nb'
        ? t('headingBibliography')
        : t('headingReferences');

  const containerLabel =
    form.sourceType === 'journal'
      ? t('labelJournalName')
      : form.sourceType === 'video'
        ? t('labelPlatform')
        : form.sourceType === 'pdf'
          ? t('labelOrganization')
          : t('labelWebsiteName');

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
          item: `${baseOrigin}${localePrefix}/tools/citation-generator`,
        },
      ],
    }),
    [baseOrigin, localePrefix, t]
  );

  const faqs = useMemo(
    () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ q: t(`faq${i}Q`), a: t(`faq${i}A`) })),
    [t]
  );

  const canShowLive = Boolean(live.plainText.trim());

  return (
    <GlobalContainer maxWidth="2xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-6)',
            maxWidth: '50rem',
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

        {/* Privacy badge */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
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
              color: '#059669',
            }}
          >
            <ShieldCheck size={14} />
            {t('privacyBadge')}
          </span>
        </div>

        {/* Style Tabs */}
        <div
          role="tablist"
          aria-label={t('stylesAriaLabel')}
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '16px',
          }}
        >
          {STYLE_IDS.map((sid, idx) => {
            const selected = style === sid;
            return (
              <button
                key={sid}
                id={`cite-style-${sid}`}
                role="tab"
                type="button"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setStyle(sid)}
                onKeyDown={(e) => handleStyleKeyDown(e, idx)}
                style={{
                  padding: '9px 16px',
                  borderRadius: '10px',
                  border: selected ? '1px solid #2563eb' : '1px solid var(--border-color)',
                  backgroundColor: selected ? '#2563eb' : 'var(--bg-card)',
                  color: selected ? '#ffffff' : 'var(--text-main)',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {styleLabels[sid]}
              </button>
            );
          })}
        </div>

        {/* Main 2-column Generator Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
            gap: '20px',
            alignItems: 'start',
          }}
        >
          {/* LEFT: Form Panel */}
          <section
            aria-label={t('formAriaLabel')}
            style={{
              padding: '20px',
              borderRadius: '16px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
            }}
          >
            {/* Source Type Pills */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ ...labelStyle, marginBottom: '8px' }}>{t('sourceTypeLabel')}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {SOURCE_IDS.map((srcId) => {
                  const Icon = sourceIcons[srcId];
                  const active = form.sourceType === srcId;
                  return (
                    <button
                      key={srcId}
                      type="button"
                      onClick={() => handleSourceChange(srcId)}
                      aria-pressed={active}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '7px 12px',
                        borderRadius: '10px',
                        border: active ? '1px solid #2563eb' : '1px solid var(--border-color)',
                        backgroundColor: active ? 'rgba(37, 99, 235, 0.12)' : 'var(--bg-page)',
                        color: active ? '#2563eb' : 'var(--text-main)',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Icon size={14} />
                      <span>{sourceLabels[srcId]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick actions */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '18px' }}>
              <button
                type="button"
                onClick={() => handleLoadExample(form.sourceType)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 11px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Sparkles size={13} color="#2563eb" />
                {t('loadExampleBtn')}
              </button>
              <button
                type="button"
                onClick={handleClearForm}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 11px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-muted)',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={13} />
                {t('clearBtn')}
              </button>
            </div>

            {/* Authors */}
            <div style={{ marginBottom: '16px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px',
                }}
              >
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  {t('authorsLabel')}
                </span>
                <button
                  type="button"
                  onClick={addAuthor}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 10px',
                    borderRadius: '8px',
                    border: '1px solid #2563eb',
                    backgroundColor: 'transparent',
                    color: '#2563eb',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Plus size={13} />
                  {t('addAuthorBtn')}
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {form.authors.map((author, idx) => (
                  <div
                    key={author.id}
                    style={{
                      padding: '10px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '8px',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <label
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '0.76rem',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={author.isOrganization}
                          onChange={(e) =>
                            updateAuthor(author.id, { isOrganization: e.target.checked })
                          }
                        />
                        {t('orgAuthorLabel')}
                      </label>
                      {form.authors.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeAuthor(author.id)}
                          aria-label={`${t('removeAuthorAria')} ${idx + 1}`}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: '#dc2626',
                            cursor: 'pointer',
                            padding: '2px',
                            display: 'inline-flex',
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>

                    {author.isOrganization ? (
                      <div>
                        <label htmlFor={`au-org-${author.id}`} style={labelStyle}>
                          {t('orgNamePlaceholder')}
                        </label>
                        <input
                          id={`au-org-${author.id}`}
                          type="text"
                          value={author.lastName}
                          onChange={(e) => updateAuthor(author.id, { lastName: e.target.value })}
                          placeholder="World Health Organization"
                          style={inputStyle}
                        />
                      </div>
                    ) : (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
                          gap: '8px',
                        }}
                      >
                        <div>
                          <label htmlFor={`au-first-${author.id}`} style={labelStyle}>
                            {t('firstNameLabel')}
                          </label>
                          <input
                            id={`au-first-${author.id}`}
                            type="text"
                            value={author.firstName}
                            onChange={(e) => updateAuthor(author.id, { firstName: e.target.value })}
                            placeholder="Elena"
                            style={inputStyle}
                          />
                        </div>
                        <div>
                          <label htmlFor={`au-mid-${author.id}`} style={labelStyle}>
                            {t('middleNameLabel')}
                          </label>
                          <input
                            id={`au-mid-${author.id}`}
                            type="text"
                            value={author.middleName}
                            onChange={(e) =>
                              updateAuthor(author.id, { middleName: e.target.value })
                            }
                            placeholder="S."
                            style={inputStyle}
                          />
                        </div>
                        <div>
                          <label htmlFor={`au-last-${author.id}`} style={labelStyle}>
                            {t('lastNameLabel')}
                          </label>
                          <input
                            id={`au-last-${author.id}`}
                            type="text"
                            value={author.lastName}
                            onChange={(e) => updateAuthor(author.id, { lastName: e.target.value })}
                            placeholder="Rostova"
                            style={inputStyle}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Title */}
            <div style={{ marginBottom: '12px' }}>
              <label htmlFor="cite-title" style={labelStyle}>
                {t('titleFieldLabel')}
              </label>
              <input
                id="cite-title"
                type="text"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                placeholder={t('titlePlaceholder')}
                style={inputStyle}
              />
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginTop: '6px',
                  fontSize: '0.76rem',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={form.preserveTitleCase}
                  onChange={(e) => updateField('preserveTitleCase', e.target.checked)}
                />
                {t('preserveCaseLabel')}
              </label>
            </div>

            {/* Container / Publisher / Channel */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
                marginBottom: '12px',
              }}
            >
              {form.sourceType !== 'book' && (
                <div>
                  <label htmlFor="cite-container" style={labelStyle}>
                    {containerLabel}
                  </label>
                  <input
                    id="cite-container"
                    type="text"
                    value={form.containerTitle}
                    onChange={(e) => updateField('containerTitle', e.target.value)}
                    style={inputStyle}
                  />
                </div>
              )}

              {(form.sourceType === 'book' ||
                form.sourceType === 'pdf' ||
                form.sourceType === 'website') && (
                <div>
                  <label htmlFor="cite-publisher" style={labelStyle}>
                    {t('labelPublisher')}
                  </label>
                  <input
                    id="cite-publisher"
                    type="text"
                    value={form.publisher}
                    onChange={(e) => updateField('publisher', e.target.value)}
                    style={inputStyle}
                  />
                </div>
              )}

              {form.sourceType === 'video' && (
                <div>
                  <label htmlFor="cite-channel" style={labelStyle}>
                    {t('labelChannel')}
                  </label>
                  <input
                    id="cite-channel"
                    type="text"
                    value={form.channelName}
                    onChange={(e) => updateField('channelName', e.target.value)}
                    placeholder="3Blue1Brown"
                    style={inputStyle}
                  />
                </div>
              )}
            </div>

            {/* Journal / Book Extra Fields */}
            {form.sourceType === 'journal' && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))',
                  gap: '10px',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <label htmlFor="cite-volume" style={labelStyle}>
                    {t('labelVolume')}
                  </label>
                  <input
                    id="cite-volume"
                    type="text"
                    value={form.volume}
                    onChange={(e) => updateField('volume', e.target.value)}
                    placeholder="117"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="cite-issue" style={labelStyle}>
                    {t('labelIssue')}
                  </label>
                  <input
                    id="cite-issue"
                    type="text"
                    value={form.issue}
                    onChange={(e) => updateField('issue', e.target.value)}
                    placeholder="4"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="cite-pages" style={labelStyle}>
                    {t('labelPages')}
                  </label>
                  <input
                    id="cite-pages"
                    type="text"
                    value={form.pages}
                    onChange={(e) => updateField('pages', e.target.value)}
                    placeholder="512-528"
                    style={inputStyle}
                  />
                </div>
              </div>
            )}

            {form.sourceType === 'book' && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '10px',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <label htmlFor="cite-edition" style={labelStyle}>
                    {t('labelEdition')}
                  </label>
                  <input
                    id="cite-edition"
                    type="text"
                    value={form.edition}
                    onChange={(e) => updateField('edition', e.target.value)}
                    placeholder="2"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="cite-city" style={labelStyle}>
                    {t('labelCity')}
                  </label>
                  <input
                    id="cite-city"
                    type="text"
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    placeholder="New York"
                    style={inputStyle}
                  />
                </div>
              </div>
            )}

            {form.sourceType === 'pdf' && (
              <div style={{ marginBottom: '12px' }}>
                <label htmlFor="cite-pdf-pages" style={labelStyle}>
                  {t('labelPages')}
                </label>
                <input
                  id="cite-pdf-pages"
                  type="text"
                  value={form.pages}
                  onChange={(e) => updateField('pages', e.target.value)}
                  placeholder="1-45"
                  style={inputStyle}
                />
              </div>
            )}

            {/* Publication Date */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))',
                gap: '10px',
                marginBottom: '12px',
              }}
            >
              <div>
                <label htmlFor="cite-year" style={labelStyle}>
                  {t('labelYear')}
                </label>
                <input
                  id="cite-year"
                  type="text"
                  inputMode="numeric"
                  value={form.year}
                  onChange={(e) => updateField('year', e.target.value)}
                  placeholder="2026"
                  style={inputStyle}
                />
              </div>
              {form.sourceType !== 'book' && (
                <>
                  <div>
                    <label htmlFor="cite-month" style={labelStyle}>
                      {t('labelMonth')}
                    </label>
                    <select
                      id="cite-month"
                      value={form.month}
                      onChange={(e) => updateField('month', e.target.value)}
                      style={inputStyle}
                    >
                      <option value="">—</option>
                      {MONTHS_LONG.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="cite-day" style={labelStyle}>
                      {t('labelDay')}
                    </label>
                    <input
                      id="cite-day"
                      type="text"
                      inputMode="numeric"
                      value={form.day}
                      onChange={(e) => updateField('day', e.target.value)}
                      placeholder="14"
                      style={inputStyle}
                    />
                  </div>
                </>
              )}
            </div>

            {/* URL / DOI / Access Date */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '10px',
              }}
            >
              {(form.sourceType === 'journal' ||
                form.sourceType === 'book' ||
                form.sourceType === 'pdf') && (
                <div>
                  <label htmlFor="cite-doi" style={labelStyle}>
                    {t('labelDoi')}
                  </label>
                  <input
                    id="cite-doi"
                    type="text"
                    value={form.doi}
                    onChange={(e) => updateField('doi', e.target.value)}
                    placeholder="10.1037/edu0000123"
                    style={inputStyle}
                  />
                </div>
              )}
              <div>
                <label htmlFor="cite-url" style={labelStyle}>
                  {t('labelUrl')}
                </label>
                <input
                  id="cite-url"
                  type="url"
                  value={form.url}
                  onChange={(e) => updateField('url', e.target.value)}
                  placeholder="https://example.org/article"
                  style={inputStyle}
                />
              </div>
              {(form.sourceType === 'website' || form.sourceType === 'pdf') && (
                <div>
                  <label htmlFor="cite-access" style={labelStyle}>
                    {t('labelAccessDate')}
                  </label>
                  <input
                    id="cite-access"
                    type="date"
                    value={form.accessDate}
                    onChange={(e) => updateField('accessDate', e.target.value)}
                    style={inputStyle}
                  />
                </div>
              )}
            </div>
          </section>

          {/* RIGHT: Live Citation Preview */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <section
              aria-live="polite"
              aria-label={t('previewAriaLabel')}
              style={{
                padding: '20px',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('previewHeading')} — {styleLabels[style]}
                </h2>
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: '999px',
                    backgroundColor: 'rgba(37, 99, 235, 0.12)',
                    color: '#2563eb',
                  }}
                >
                  {sourceLabels[form.sourceType]}
                </span>
              </div>

              {/* Hanging Indent Reference Box */}
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  fontSize: '0.96rem',
                  lineHeight: 1.65,
                  paddingLeft: '2.2rem',
                  textIndent: '-1.2rem',
                  overflowWrap: 'anywhere',
                  minHeight: '64px',
                }}
              >
                {canShowLive ? (
                  renderSegments(live.segments)
                ) : (
                  <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                    {t('emptyPreviewText')}
                  </span>
                )}
              </div>

              {/* Action buttons */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                <button
                  type="button"
                  disabled={!canShowLive}
                  onClick={handleCopyRichSingle}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: 'none',
                    backgroundColor: copiedKey === 'rich-single' ? '#047857' : '#2563eb',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: canShowLive ? 'pointer' : 'not-allowed',
                    opacity: canShowLive ? 1 : 0.5,
                  }}
                >
                  {copiedKey === 'rich-single' ? <Check size={14} /> : <Copy size={14} />}
                  {copiedKey === 'rich-single' ? t('copiedBtn') : t('copyRichBtn')}
                </button>
                <button
                  type="button"
                  disabled={!canShowLive}
                  onClick={handleCopyPlainSingle}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: canShowLive ? 'pointer' : 'not-allowed',
                    opacity: canShowLive ? 1 : 0.5,
                  }}
                >
                  {copiedKey === 'plain-single' ? (
                    <Check size={14} color="#059669" />
                  ) : (
                    <Copy size={14} />
                  )}
                  {copiedKey === 'plain-single' ? t('copiedBtn') : t('copyPlainBtn')}
                </button>
                <button
                  type="button"
                  disabled={!canShowLive}
                  onClick={handleCopyMarkdownSingle}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: canShowLive ? 'pointer' : 'not-allowed',
                    opacity: canShowLive ? 1 : 0.5,
                  }}
                >
                  {copiedKey === 'md-single' ? (
                    <Check size={14} color="#059669" />
                  ) : (
                    <Copy size={14} />
                  )}
                  {t('copyMarkdownBtn')}
                </button>
                <button
                  type="button"
                  disabled={!canShowLive}
                  onClick={handleAddToBibliography}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    border: '1px solid #059669',
                    backgroundColor: addedToast ? '#047857' : 'rgba(5, 150, 105, 0.1)',
                    color: addedToast ? '#ffffff' : '#059669',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: canShowLive ? 'pointer' : 'not-allowed',
                    opacity: canShowLive ? 1 : 0.5,
                  }}
                >
                  {addedToast ? <Check size={14} /> : <ListPlus size={14} />}
                  {addedToast ? t('addedToListBtn') : t('addToListBtn')}
                </button>
              </div>

              {/* In-Text / Notes Boxes */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                  gap: '10px',
                  marginTop: '14px',
                }}
              >
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    {style === 'chicago_nb' ? t('fullNoteLabel') : t('inTextParenLabel')}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      marginTop: '4px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.84rem',
                        color: 'var(--text-main)',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {canShowLive ? live.inText : '—'}
                    </span>
                    <button
                      type="button"
                      disabled={!canShowLive}
                      aria-label={t('copyInTextAria')}
                      onClick={() => handleCopyInText(live.inText, 'intext-1')}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#2563eb',
                        cursor: canShowLive ? 'pointer' : 'not-allowed',
                        flexShrink: 0,
                      }}
                    >
                      {copiedKey === 'intext-1' ? (
                        <Check size={14} color="#059669" />
                      ) : (
                        <Copy size={14} />
                      )}
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    {style === 'chicago_nb' ? t('shortNoteLabel') : t('inTextNarrativeLabel')}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                      marginTop: '4px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: '0.84rem',
                        color: 'var(--text-main)',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {canShowLive ? live.narrativeInText : '—'}
                    </span>
                    <button
                      type="button"
                      disabled={!canShowLive}
                      aria-label={t('copyNarrativeAria')}
                      onClick={() => handleCopyInText(live.narrativeInText, 'intext-2')}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#2563eb',
                        cursor: canShowLive ? 'pointer' : 'not-allowed',
                        flexShrink: 0,
                      }}
                    >
                      {copiedKey === 'intext-2' ? (
                        <Check size={14} color="#059669" />
                      ) : (
                        <Copy size={14} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Saved Reference List / Bibliography Builder */}
            <section
              aria-labelledby="bib-list-heading"
              style={{
                padding: '20px',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  marginBottom: '10px',
                }}
              >
                <h2
                  id="bib-list-heading"
                  style={{
                    margin: 0,
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {bibHeadingLabel} ({sortedBib.length})
                </h2>
                {sortedBib.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBibliography([])}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: '#dc2626',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t('clearListBtn')}
                  </button>
                )}
              </div>

              {sortedBib.length === 0 ? (
                <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {t('emptyBibHint')}
                </p>
              ) : (
                <>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      marginBottom: '12px',
                    }}
                  >
                    {sortedBib.map(({ input, formatted }) => (
                      <div
                        key={input.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '10px',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          backgroundColor: 'var(--bg-page)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '0.86rem',
                            lineHeight: 1.55,
                            color: 'var(--text-main)',
                            paddingLeft: '1.2rem',
                            textIndent: '-1.2rem',
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {renderSegments(formatted.segments)}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFromBib(input.id)}
                          aria-label={t('removeBibAria')}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: '#dc2626',
                            cursor: 'pointer',
                            flexShrink: 0,
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={handleCopyBibRich}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '7px 12px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: copiedKey === 'bib-rich' ? '#047857' : '#2563eb',
                        color: '#ffffff',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {copiedKey === 'bib-rich' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedKey === 'bib-rich' ? t('copiedBtn') : t('copyBibRichBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyBibPlain}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '7px 12px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-main)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {copiedKey === 'bib-plain' ? (
                        <Check size={13} color="#059669" />
                      ) : (
                        <Copy size={13} />
                      )}
                      {t('copyPlainBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadBibtex}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '7px 11px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-main)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Download size={13} />
                      .bib
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadRis}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '7px 11px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-main)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Download size={13} />
                      .ris
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadTxt}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '7px 11px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-main)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Download size={13} />
                      .txt
                    </button>
                  </div>
                </>
              )}
            </section>

            {/* Accuracy Notice */}
            <div
              role="note"
              style={{
                display: 'flex',
                gap: '8px',
                alignItems: 'flex-start',
                padding: '12px 14px',
                borderRadius: '12px',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                fontSize: '0.81rem',
                color: 'var(--text-main)',
                lineHeight: 1.5,
              }}
            >
              <Info size={15} style={{ color: '#d97706', flexShrink: 0, marginTop: '2px' }} />
              <span>{t('manualNotice')}</span>
            </div>
          </div>
        </div>

        {/* LIVE CITATION EXAMPLES */}
        <section
          aria-labelledby="cite-examples-heading"
          style={{
            marginTop: '24px',
            padding: '20px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <h2
            id="cite-examples-heading"
            style={{
              margin: '0 0 6px 0',
              fontSize: '1.2rem',
              fontWeight: 700,
              color: 'var(--text-main)',
            }}
          >
            {t('examplesHeading')} ({styleLabels[style]})
          </h2>
          <p style={{ margin: '0 0 14px 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            {t('examplesSubtitle')}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {exampleItems.map(({ sourceType, formatted }) => (
              <div
                key={sourceType}
                style={{
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      color: '#2563eb',
                      marginBottom: '4px',
                    }}
                  >
                    {sourceLabels[sourceType]}
                  </div>
                  <div
                    style={{
                      fontSize: '0.88rem',
                      lineHeight: 1.55,
                      color: 'var(--text-main)',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {renderSegments(formatted.segments)}
                  </div>
                  <div
                    style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '4px' }}
                  >
                    {style === 'chicago_nb' ? t('shortNoteLabel') : t('inTextParenLabel')}:{' '}
                    {style === 'chicago_nb' ? formatted.shortNote : formatted.inText}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleLoadExample(sourceType)}
                  style={{
                    padding: '6px 11px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-card)',
                    color: 'var(--text-main)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {t('useExampleBtn')}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* STYLE COMPARISON TABLE */}
        <section
          aria-labelledby="cite-compare-heading"
          style={{
            marginTop: '24px',
            padding: '20px',
            borderRadius: '16px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <h2
            id="cite-compare-heading"
            style={{
              margin: '0 0 12px 0',
              fontSize: '1.2rem',
              fontWeight: 700,
              color: 'var(--text-main)',
            }}
          >
            {t('compareHeading')}
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('colStyle')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('colBestFor')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('colInText')}
                  </th>
                  <th style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('colTitleCase')}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--text-main)' }}>
                    {t('styleApa7')}
                  </td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-main)' }}>
                    {t('apaBestFor')}
                  </td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>(Smith, 2025)</td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('caseSentence')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--text-main)' }}>
                    {t('styleMla9')}
                  </td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-main)' }}>
                    {t('mlaBestFor')}
                  </td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>(Smith 42)</td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('caseTitle')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--text-main)' }}>
                    {t('styleChicagoNb')}
                  </td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-main)' }}>
                    {t('chicagoNbBestFor')}
                  </td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('chicagoNbInText')}
                  </td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('caseTitle')}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '8px 10px', fontWeight: 700, color: 'var(--text-main)' }}>
                    {t('styleChicagoAd')}
                  </td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-main)' }}>
                    {t('chicagoAdBestFor')}
                  </td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    (Smith 2025, 42)
                  </td>
                  <td style={{ padding: '8px 10px', color: 'var(--text-muted)' }}>
                    {t('caseTitle')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Related Tools Cross-links */}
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
                { href: '/tools/gpa-calculator', label: t('linkGpaCalc') },
                { href: '/tools/grade-calculator', label: t('linkGradeCalc') },
                { href: '/tools/word-counter', label: t('linkWordCounter') },
                { href: '/tools/markdown-to-html-live-converter', label: t('linkMarkdown') },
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
                <ArrowRight size={15} color="#2563eb" />
              </Link>
            ))}
          </div>
        </div>

        {/* SEO Content + 10 FAQs + WebApplication / FAQPage JSON-LD */}
        <NextStepTools currentSlug="citation-generator" />
        <ToolSeoContent
          toolSlug="citation-generator"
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
