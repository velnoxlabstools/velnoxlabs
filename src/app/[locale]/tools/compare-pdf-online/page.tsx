'use client';

import React, { useState, useRef, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  LoadedComparePdf,
  CompareOptions,
  loadPdfForCompare,
  compareTwoPdfDocuments,
  buildRedlineHtmlReport,
} from './comparePdfEngine';
import {
  Upload,
  Download,
  FileText,
  ShieldCheck,
  Columns2,
  SlidersHorizontal,
  AlignLeft,
  ArrowLeftRight,
  Loader2,
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Eye,
  FileDiff,
} from 'lucide-react';

type CompareViewTab = 'side-by-side' | 'swipe' | 'redline';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ComparePdfOnlinePage() {
  const t = useTranslations('ToolUI.comparePdfOnline');

  const inputARef = useRef<HTMLInputElement>(null);
  const inputBRef = useRef<HTMLInputElement>(null);

  const [pdfA, setPdfA] = useState<LoadedComparePdf | null>(null);
  const [pdfB, setPdfB] = useState<LoadedComparePdf | null>(null);
  const [loadingSide, setLoadingSide] = useState<'A' | 'B' | null>(null);
  const [dragSide, setDragSide] = useState<'A' | 'B' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [viewTab, setViewTab] = useState<CompareViewTab>('side-by-side');
  const [activePageNum, setActivePageNum] = useState<number>(1);
  const [onlyChangedPagesFilter, setOnlyChangedPagesFilter] = useState<boolean>(false);
  const [onlyChangedLinesFilter, setOnlyChangedLinesFilter] = useState<boolean>(false);
  const [showVisualDiffPanel, setShowVisualDiffPanel] = useState<boolean>(true);
  const [showPageHighlights, setShowPageHighlights] = useState<boolean>(true);
  const [swipePercent, setSwipePercent] = useState<number>(50);

  const [options, setOptions] = useState<CompareOptions>({
    ignoreWhitespace: true,
    ignoreCase: false,
    visualSensitivity: 'balanced',
  });

  const handleLoadPdf = async (side: 'A' | 'B', file?: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg(t('errInvalidPdf'));
      return;
    }
    setErrorMsg(null);
    setLoadingSide(side);
    try {
      const loaded = await loadPdfForCompare(file);
      if (side === 'A') setPdfA(loaded);
      else setPdfB(loaded);
      setActivePageNum(1);
    } catch {
      setErrorMsg(t('errInvalidPdf'));
    } finally {
      setLoadingSide(null);
    }
  };

  const handleSwapFiles = () => {
    setPdfA(pdfB);
    setPdfB(pdfA);
  };

  const comparisons = useMemo(() => {
    if (!pdfA || !pdfB) return [];
    return compareTwoPdfDocuments(pdfA, pdfB, options);
  }, [pdfA, pdfB, options]);

  const changedPages = useMemo(() => comparisons.filter((c) => c.hasAnyChange), [comparisons]);
  const totalAddedWords = useMemo(
    () => comparisons.reduce((s, c) => s + c.wordsAdded, 0),
    [comparisons]
  );
  const totalRemovedWords = useMemo(
    () => comparisons.reduce((s, c) => s + c.wordsRemoved, 0),
    [comparisons]
  );

  const visiblePageList = onlyChangedPagesFilter ? changedPages : comparisons;
  const activeComp =
    comparisons.find((c) => c.pageNumber === activePageNum) || comparisons[0] || null;
  const pageA = activeComp ? pdfA?.pages[activeComp.pageNumber - 1] : undefined;
  const pageB = activeComp ? pdfB?.pages[activeComp.pageNumber - 1] : undefined;

  const jumpNextChanged = () => {
    if (changedPages.length === 0) return;
    const next = changedPages.find((c) => c.pageNumber > activePageNum) || changedPages[0];
    setActivePageNum(next.pageNumber);
  };

  const handleDownloadReport = () => {
    if (!pdfA || !pdfB || comparisons.length === 0) return;
    const html = buildRedlineHtmlReport(pdfA, pdfB, comparisons);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pdf-comparison-report.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const visibleDiffRows = useMemo(() => {
    if (!activeComp) return [];
    if (!onlyChangedLinesFilter) return activeComp.diffRows;
    return activeComp.diffRows.filter((r) => r.leftType !== 'same' || r.rightType !== 'same');
  }, [activeComp, onlyChangedLinesFilter]);

  const renderDropBox = (side: 'A' | 'B', loaded: LoadedComparePdf | null) => {
    const isDrag = dragSide === side;
    const isLoading = loadingSide === side;
    const ref = side === 'A' ? inputARef : inputBRef;
    const accent = side === 'A' ? '#f87171' : '#34d399';

    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragSide(side);
        }}
        onDragLeave={() => setDragSide(null)}
        onDrop={(e) => {
          e.preventDefault();
          setDragSide(null);
          void handleLoadPdf(side, e.dataTransfer.files?.[0]);
        }}
        onClick={() => ref.current?.click()}
        style={{
          padding: loaded ? '14px' : '24px 14px',
          borderRadius: '14px',
          border: isDrag ? `2px dashed ${accent}` : '2px dashed var(--border-color)',
          background: isDrag ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
          cursor: 'pointer',
          display: 'grid',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              padding: '2px 8px',
              borderRadius: '999px',
              background: side === 'A' ? 'rgba(248, 113, 113, 0.14)' : 'rgba(52, 211, 153, 0.14)',
              color: accent,
            }}
          >
            {side === 'A' ? t('badgeOriginalA') : t('badgeModifiedB')}
          </span>
          {loaded && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (side === 'A') setPdfA(null);
                else setPdfB(null);
                if (ref.current) ref.current.value = '';
              }}
              style={{
                padding: '3px 9px',
                borderRadius: '7px',
                background: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-muted)',
                fontSize: '0.72rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {t('clearBtn')}
            </button>
          )}
        </div>

        {isLoading ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              color: '#38bdf8',
              fontWeight: 700,
              padding: '8px 0',
            }}
          >
            <Loader2 size={18} className="animate-spin" />
            <span>{t('loadingPdfStatus')}</span>
          </div>
        ) : loaded ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileText size={20} color={accent} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  color: 'var(--text-main)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {loaded.fileName}
              </div>
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                {t('fileMetaSummary', {
                  pages: loaded.pageCount,
                  size: formatBytes(loaded.fileSize),
                })}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <Upload size={26} color={accent} style={{ margin: '0 auto 6px' }} />
            <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-main)' }}>
              {side === 'A' ? t('dropTitleA') : t('dropTitleB')}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '3px' }}>
              {t('dropHint')}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '1160px',
          margin: '0 auto',
        }}
      >
        <SectionHeading as="h1" title={t('title')} subtitle={t('subtitle')} />

        {/* Privacy + Feature Badges */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '18px',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '6px 14px',
              borderRadius: '999px',
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              color: '#34d399',
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            <ShieldCheck size={15} />
            {t('privacyBadge')}
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '999px',
              background: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.28)',
              color: '#38bdf8',
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            <FileDiff size={14} />
            {t('featureBadge')}
          </div>
        </div>

        <input
          ref={inputARef}
          type="file"
          accept="application/pdf,.pdf"
          style={{ display: 'none' }}
          onChange={(e) => void handleLoadPdf('A', e.target.files?.[0])}
        />
        <input
          ref={inputBRef}
          type="file"
          accept="application/pdf,.pdf"
          style={{ display: 'none' }}
          onChange={(e) => void handleLoadPdf('B', e.target.files?.[0])}
        />

        {errorMsg && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              borderRadius: '12px',
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#fca5a5',
              fontSize: '0.86rem',
              marginBottom: '14px',
            }}
          >
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Dual File Picker Card */}
        <div
          style={{
            padding: '16px',
            borderRadius: '18px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
              gap: '12px',
              alignItems: 'center',
            }}
          >
            {renderDropBox('A', pdfA)}

            <button
              type="button"
              title={t('swapSidesBtn')}
              onClick={handleSwapFiles}
              disabled={!pdfA && !pdfB}
              style={{
                padding: '10px',
                borderRadius: '10px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                color: !pdfA && !pdfB ? 'var(--text-muted)' : '#38bdf8',
                cursor: !pdfA && !pdfB ? 'not-allowed' : 'pointer',
              }}
            >
              <ArrowLeftRight size={18} />
            </button>

            {renderDropBox('B', pdfB)}
          </div>

          {!pdfA || !pdfB ? (
            <div
              style={{
                textAlign: 'center',
                padding: '14px 8px 4px',
                fontSize: '0.84rem',
                color: 'var(--text-muted)',
              }}
            >
              {t('uploadBothPrompt')}
            </div>
          ) : (
            <>
              {/* Comparison Summary Banner */}
              <div
                style={{
                  marginTop: '16px',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  background:
                    changedPages.length === 0
                      ? 'rgba(16, 185, 129, 0.1)'
                      : 'rgba(56, 189, 248, 0.08)',
                  border:
                    changedPages.length === 0
                      ? '1px solid rgba(16, 185, 129, 0.35)'
                      : '1px solid rgba(56, 189, 248, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}
                >
                  <CheckCircle2
                    size={18}
                    color={changedPages.length === 0 ? '#34d399' : '#38bdf8'}
                  />
                  <span style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--text-main)' }}>
                    {changedPages.length === 0
                      ? t('identicalSummary')
                      : t('diffSummaryBanner', {
                          changed: changedPages.length,
                          total: comparisons.length,
                          added: totalAddedWords,
                          removed: totalRemovedWords,
                        })}
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {changedPages.length > 0 && (
                    <button
                      type="button"
                      onClick={jumpNextChanged}
                      style={{
                        padding: '6px 11px',
                        borderRadius: '8px',
                        background: 'rgba(245, 158, 11, 0.16)',
                        border: '1px solid rgba(245, 158, 11, 0.4)',
                        color: '#fbbf24',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {t('jumpNextChangedBtn')}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleDownloadReport}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      background: '#2563eb',
                      border: 'none',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Download size={14} />
                    <span>{t('downloadReportBtn')}</span>
                  </button>
                </div>
              </div>

              {/* Filter & Diff Options Strip */}
              <div
                style={{
                  marginTop: '12px',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                {/* View Tabs */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {(
                    [
                      {
                        id: 'side-by-side',
                        label: t('tabSideBySide'),
                        icon: <Columns2 size={15} />,
                      },
                      { id: 'swipe', label: t('tabSwipe'), icon: <SlidersHorizontal size={15} /> },
                      { id: 'redline', label: t('tabRedline'), icon: <AlignLeft size={15} /> },
                    ] as const
                  ).map((tab) => {
                    const active = viewTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setViewTab(tab.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '7px 12px',
                          borderRadius: '9px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: active ? 'rgba(37, 99, 235, 0.22)' : 'var(--bg-card)',
                          border: active ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                          color: active ? '#ffffff' : 'var(--text-main)',
                        }}
                      >
                        {tab.icon}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Comparison Toggles */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '12px',
                    fontSize: '0.78rem',
                  }}
                >
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      cursor: 'pointer',
                      fontWeight: 600,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={options.ignoreWhitespace}
                      onChange={(e) =>
                        setOptions((p) => ({ ...p, ignoreWhitespace: e.target.checked }))
                      }
                      style={{ accentColor: '#38bdf8' }}
                    />
                    <span>{t('optIgnoreSpaces')}</span>
                  </label>

                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      cursor: 'pointer',
                      fontWeight: 600,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={options.ignoreCase}
                      onChange={(e) => setOptions((p) => ({ ...p, ignoreCase: e.target.checked }))}
                      style={{ accentColor: '#38bdf8' }}
                    />
                    <span>{t('optIgnoreCase')}</span>
                  </label>

                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                      {t('sensitivityLabel')}:
                    </span>
                    <select
                      value={options.visualSensitivity}
                      onChange={(e) =>
                        setOptions((p) => ({
                          ...p,
                          visualSensitivity: e.target.value as CompareOptions['visualSensitivity'],
                        }))
                      }
                      style={{
                        padding: '4px 8px',
                        borderRadius: '7px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-main)',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                      }}
                    >
                      <option value="strict">{t('sensStrict')}</option>
                      <option value="balanced">{t('sensBalanced')}</option>
                      <option value="relaxed">{t('sensRelaxed')}</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Page Selector Strip + Filter Changed Pages Only */}
              <div
                style={{
                  marginTop: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}
                >
                  <button
                    type="button"
                    onClick={() => setOnlyChangedPagesFilter(false)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '8px',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: !onlyChangedPagesFilter
                        ? 'rgba(56, 189, 248, 0.16)'
                        : 'var(--bg-main)',
                      border: !onlyChangedPagesFilter
                        ? '1px solid #38bdf8'
                        : '1px solid var(--border-color)',
                      color: !onlyChangedPagesFilter ? '#38bdf8' : 'var(--text-muted)',
                    }}
                  >
                    {t('filterAllPages', { count: comparisons.length })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOnlyChangedPagesFilter(true)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '8px',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: onlyChangedPagesFilter
                        ? 'rgba(245, 158, 11, 0.18)'
                        : 'var(--bg-main)',
                      border: onlyChangedPagesFilter
                        ? '1px solid #f59e0b'
                        : '1px solid var(--border-color)',
                      color: onlyChangedPagesFilter ? '#fbbf24' : 'var(--text-muted)',
                    }}
                  >
                    {t('filterChangedOnly', { count: changedPages.length })}
                  </button>

                  {visiblePageList.slice(0, 24).map((pg) => {
                    const isActive = activeComp?.pageNumber === pg.pageNumber;
                    return (
                      <button
                        key={pg.pageNumber}
                        type="button"
                        onClick={() => setActivePageNum(pg.pageNumber)}
                        style={{
                          padding: '4px 9px',
                          borderRadius: '7px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: isActive
                            ? '#2563eb'
                            : pg.hasAnyChange
                              ? 'rgba(245, 158, 11, 0.12)'
                              : 'var(--bg-main)',
                          border: isActive
                            ? '1px solid #38bdf8'
                            : pg.hasAnyChange
                              ? '1px solid rgba(245, 158, 11, 0.4)'
                              : '1px solid var(--border-color)',
                          color: isActive
                            ? '#ffffff'
                            : pg.hasAnyChange
                              ? '#fbbf24'
                              : 'var(--text-muted)',
                        }}
                      >
                        #{pg.pageNumber}
                      </button>
                    );
                  })}
                </div>

                {/* Prev/Next Navigation */}
                {activeComp && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      disabled={activePageNum <= 1}
                      onClick={() => setActivePageNum((p) => Math.max(1, p - 1))}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '5px 8px',
                        borderRadius: '8px',
                        background: 'var(--bg-main)',
                        border: '1px solid var(--border-color)',
                        color: activePageNum <= 1 ? 'var(--text-muted)' : 'var(--text-main)',
                        cursor: activePageNum <= 1 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                      {t('pageIndicator', { cur: activeComp.pageNumber, tot: comparisons.length })}
                    </span>
                    <button
                      type="button"
                      disabled={activePageNum >= comparisons.length}
                      onClick={() => setActivePageNum((p) => Math.min(comparisons.length, p + 1))}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        padding: '5px 8px',
                        borderRadius: '8px',
                        background: 'var(--bg-main)',
                        border: '1px solid var(--border-color)',
                        color:
                          activePageNum >= comparisons.length
                            ? 'var(--text-muted)'
                            : 'var(--text-main)',
                        cursor: activePageNum >= comparisons.length ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                )}
              </div>

              {/* Active Page Inspection Viewport */}
              {activeComp && (
                <div style={{ marginTop: '14px' }}>
                  {/* Per-Page Stat Strip */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '8px',
                      marginBottom: '10px',
                      fontSize: '0.78rem',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        alignItems: 'center',
                      }}
                    >
                      <span
                        style={{
                          padding: '3px 9px',
                          borderRadius: '999px',
                          background: activeComp.hasAnyChange
                            ? 'rgba(245, 158, 11, 0.14)'
                            : 'rgba(16, 185, 129, 0.14)',
                          color: activeComp.hasAnyChange ? '#fbbf24' : '#34d399',
                          fontWeight: 700,
                        }}
                      >
                        {activeComp.hasAnyChange ? t('pageStatusChanged') : t('pageStatusSame')}
                      </span>
                      <span style={{ color: '#f87171', fontWeight: 700 }}>
                        -{activeComp.wordsRemoved}
                      </span>
                      <span style={{ color: '#34d399', fontWeight: 700 }}>
                        +{activeComp.wordsAdded}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        • {t('visualDeltaLabel', { pct: activeComp.visualDiffPercent })}
                      </span>
                    </div>

                    {viewTab === 'side-by-side' && (
                      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            cursor: 'pointer',
                            fontWeight: 600,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={showPageHighlights}
                            onChange={(e) => setShowPageHighlights(e.target.checked)}
                            style={{ accentColor: '#38bdf8' }}
                          />
                          <span>{t('showWordHighlightsLabel')}</span>
                        </label>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            cursor: 'pointer',
                            fontWeight: 600,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={showVisualDiffPanel}
                            onChange={(e) => setShowVisualDiffPanel(e.target.checked)}
                            style={{ accentColor: '#38bdf8' }}
                          />
                          <span>{t('showVisualMapLabel')}</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* TAB 1: Side-by-Side Pages + Optional Visual Diff Overlay Column */}
                  {viewTab === 'side-by-side' && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns:
                          showVisualDiffPanel && activeComp.visualDiffOverlayUrl
                            ? 'repeat(auto-fit, minmax(260px, 1fr))'
                            : 'repeat(auto-fit, minmax(300px, 1fr))',
                        gap: '12px',
                      }}
                    >
                      {/* Panel A */}
                      <div
                        style={{
                          padding: '10px',
                          borderRadius: '12px',
                          background: '#0b1220',
                          border: '1px solid rgba(248, 113, 113, 0.35)',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            color: '#f87171',
                            marginBottom: '6px',
                          }}
                        >
                          {t('panelALabel')}
                        </div>
                        {pageA ? (
                          <div
                            style={{
                              position: 'relative',
                              borderRadius: '4px',
                              overflow: 'hidden',
                              background: '#fff',
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={pageA.previewDataUrl}
                              alt="Original PDF page"
                              style={{ width: '100%', display: 'block' }}
                            />
                            {showPageHighlights &&
                              activeComp.highlightsA.map((box, idx) => (
                                <div
                                  key={idx}
                                  style={{
                                    position: 'absolute',
                                    left: `${box.normX * 100}%`,
                                    top: `${box.normY * 100}%`,
                                    width: `${box.normW * 100}%`,
                                    height: `${box.normH * 100}%`,
                                    background: 'rgba(239, 68, 68, 0.28)',
                                    border: '1px solid rgba(239, 68, 68, 0.85)',
                                    borderRadius: '2px',
                                    pointerEvents: 'none',
                                  }}
                                />
                              ))}
                          </div>
                        ) : (
                          <div
                            style={{
                              padding: '40px 12px',
                              textAlign: 'center',
                              color: 'var(--text-muted)',
                              fontSize: '0.82rem',
                            }}
                          >
                            {t('pageMissingNotice')}
                          </div>
                        )}
                      </div>

                      {/* Panel B */}
                      <div
                        style={{
                          padding: '10px',
                          borderRadius: '12px',
                          background: '#0b1220',
                          border: '1px solid rgba(52, 211, 153, 0.35)',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            color: '#34d399',
                            marginBottom: '6px',
                          }}
                        >
                          {t('panelBLabel')}
                        </div>
                        {pageB ? (
                          <div
                            style={{
                              position: 'relative',
                              borderRadius: '4px',
                              overflow: 'hidden',
                              background: '#fff',
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={pageB.previewDataUrl}
                              alt="Modified PDF page"
                              style={{ width: '100%', display: 'block' }}
                            />
                            {showPageHighlights &&
                              activeComp.highlightsB.map((box, idx) => (
                                <div
                                  key={idx}
                                  style={{
                                    position: 'absolute',
                                    left: `${box.normX * 100}%`,
                                    top: `${box.normY * 100}%`,
                                    width: `${box.normW * 100}%`,
                                    height: `${box.normH * 100}%`,
                                    background: 'rgba(16, 185, 129, 0.28)',
                                    border: '1px solid rgba(16, 185, 129, 0.85)',
                                    borderRadius: '2px',
                                    pointerEvents: 'none',
                                  }}
                                />
                              ))}
                          </div>
                        ) : (
                          <div
                            style={{
                              padding: '40px 12px',
                              textAlign: 'center',
                              color: 'var(--text-muted)',
                              fontSize: '0.82rem',
                            }}
                          >
                            {t('pageMissingNotice')}
                          </div>
                        )}
                      </div>

                      {/* Visual Pixel Diff Panel */}
                      {showVisualDiffPanel && activeComp.visualDiffOverlayUrl && (
                        <div
                          style={{
                            padding: '10px',
                            borderRadius: '12px',
                            background: '#0b1220',
                            border: '1px solid rgba(56, 189, 248, 0.35)',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              color: '#38bdf8',
                              marginBottom: '6px',
                            }}
                          >
                            <span
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                            >
                              <Eye size={14} />
                              {t('panelDiffMapLabel')}
                            </span>
                            <span>{t('diffMapLegend')}</span>
                          </div>
                          <div
                            style={{ borderRadius: '4px', overflow: 'hidden', background: '#fff' }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={activeComp.visualDiffOverlayUrl}
                              alt="Visual pixel difference map"
                              style={{ width: '100%', display: 'block' }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2: Swipe Curtain (Before <-> After Overlay) */}
                  {viewTab === 'swipe' && (
                    <div
                      style={{
                        padding: '14px',
                        borderRadius: '12px',
                        background: '#0b1220',
                        border: '1px solid var(--border-color)',
                        display: 'grid',
                        gap: '12px',
                        justifyItems: 'center',
                      }}
                    >
                      {pageA && pageB ? (
                        <>
                          <div
                            style={{
                              width: '100%',
                              maxWidth: '580px',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                            }}
                          >
                            <span
                              style={{ fontSize: '0.76rem', fontWeight: 700, color: '#f87171' }}
                            >
                              {t('panelALabel')}
                            </span>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={swipePercent}
                              onChange={(e) => setSwipePercent(Number(e.target.value))}
                              style={{ flex: 1, accentColor: '#38bdf8' }}
                            />
                            <span
                              style={{ fontSize: '0.76rem', fontWeight: 700, color: '#34d399' }}
                            >
                              {t('panelBLabel')}
                            </span>
                          </div>

                          <div
                            style={{
                              position: 'relative',
                              width: '100%',
                              maxWidth: '580px',
                              borderRadius: '6px',
                              overflow: 'hidden',
                              background: '#ffffff',
                            }}
                          >
                            {/* Modified B Base */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={pageB.previewDataUrl}
                              alt="Modified page"
                              style={{ width: '100%', display: 'block' }}
                            />
                            {/* Original A Clipped Overlay */}
                            <div
                              style={{
                                position: 'absolute',
                                inset: 0,
                                clipPath: `inset(0 ${100 - swipePercent}% 0 0)`,
                                pointerEvents: 'none',
                              }}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={pageA.previewDataUrl}
                                alt="Original page"
                                style={{ width: '100%', display: 'block' }}
                              />
                            </div>
                            {/* Vertical Divider Line */}
                            <div
                              style={{
                                position: 'absolute',
                                top: 0,
                                bottom: 0,
                                left: `${swipePercent}%`,
                                width: '2px',
                                background: '#38bdf8',
                                boxShadow: '0 0 8px rgba(56, 189, 248, 0.9)',
                                pointerEvents: 'none',
                              }}
                            />
                          </div>
                        </>
                      ) : (
                        <div style={{ color: 'var(--text-muted)', padding: '30px' }}>
                          {t('pageMissingNotice')}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: Structured Side-by-Side Text Redline Table */}
                  {viewTab === 'redline' && (
                    <div
                      style={{
                        borderRadius: '12px',
                        background: 'var(--bg-main)',
                        border: '1px solid var(--border-color)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          padding: '10px 14px',
                          borderBottom: '1px solid var(--border-color)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '8px',
                        }}
                      >
                        <span style={{ fontWeight: 700, fontSize: '0.84rem' }}>
                          {t('redlineTableTitle')}
                        </span>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={onlyChangedLinesFilter}
                            onChange={(e) => setOnlyChangedLinesFilter(e.target.checked)}
                            style={{ accentColor: '#38bdf8' }}
                          />
                          <span>{t('onlyChangedLinesLabel')}</span>
                        </label>
                      </div>

                      {visibleDiffRows.length === 0 ? (
                        <div
                          style={{
                            padding: '24px',
                            textAlign: 'center',
                            fontSize: '0.84rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          {activeComp.diffRows.length === 0
                            ? t('noSelectableTextNotice')
                            : t('noDiffLinesNotice')}
                        </div>
                      ) : (
                        <div style={{ overflowX: 'auto' }}>
                          <table
                            style={{
                              width: '100%',
                              borderCollapse: 'collapse',
                              fontSize: '0.82rem',
                            }}
                          >
                            <thead>
                              <tr style={{ background: 'var(--bg-card)', textAlign: 'left' }}>
                                <th
                                  style={{
                                    padding: '8px 10px',
                                    width: '44px',
                                    borderBottom: '1px solid var(--border-color)',
                                    color: 'var(--text-muted)',
                                  }}
                                >
                                  #
                                </th>
                                <th
                                  style={{
                                    padding: '8px 10px',
                                    width: '50%',
                                    borderBottom: '1px solid var(--border-color)',
                                    color: '#f87171',
                                  }}
                                >
                                  {t('panelALabel')}
                                </th>
                                <th
                                  style={{
                                    padding: '8px 10px',
                                    width: '44px',
                                    borderBottom: '1px solid var(--border-color)',
                                    color: 'var(--text-muted)',
                                  }}
                                >
                                  #
                                </th>
                                <th
                                  style={{
                                    padding: '8px 10px',
                                    width: '50%',
                                    borderBottom: '1px solid var(--border-color)',
                                    color: '#34d399',
                                  }}
                                >
                                  {t('panelBLabel')}
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {visibleDiffRows.map((row, rIdx) => (
                                <tr
                                  key={rIdx}
                                  style={{ borderBottom: '1px solid var(--border-color)' }}
                                >
                                  <td
                                    style={{
                                      padding: '6px 10px',
                                      color: 'var(--text-muted)',
                                      fontFamily: 'monospace',
                                      verticalAlign: 'top',
                                    }}
                                  >
                                    {row.leftLineNum ?? ''}
                                  </td>
                                  <td
                                    style={{
                                      padding: '6px 10px',
                                      verticalAlign: 'top',
                                      fontFamily: 'monospace',
                                      background:
                                        row.leftType === 'removed'
                                          ? 'rgba(239, 68, 68, 0.08)'
                                          : 'transparent',
                                    }}
                                  >
                                    {row.leftTokens.map((tk, ti) => (
                                      <span
                                        key={ti}
                                        style={
                                          tk.status === 'removed'
                                            ? {
                                                background: 'rgba(239, 68, 68, 0.3)',
                                                color: '#fecaca',
                                                textDecoration: 'line-through',
                                                borderRadius: '2px',
                                                padding: '0 2px',
                                              }
                                            : undefined
                                        }
                                      >
                                        {tk.text}
                                      </span>
                                    ))}
                                  </td>
                                  <td
                                    style={{
                                      padding: '6px 10px',
                                      color: 'var(--text-muted)',
                                      fontFamily: 'monospace',
                                      verticalAlign: 'top',
                                    }}
                                  >
                                    {row.rightLineNum ?? ''}
                                  </td>
                                  <td
                                    style={{
                                      padding: '6px 10px',
                                      verticalAlign: 'top',
                                      fontFamily: 'monospace',
                                      background:
                                        row.rightType === 'added'
                                          ? 'rgba(16, 185, 129, 0.08)'
                                          : 'transparent',
                                    }}
                                  >
                                    {row.rightTokens.map((tk, ti) => (
                                      <span
                                        key={ti}
                                        style={
                                          tk.status === 'added'
                                            ? {
                                                background: 'rgba(16, 185, 129, 0.3)',
                                                color: '#a7f3d0',
                                                fontWeight: 700,
                                                borderRadius: '2px',
                                                padding: '0 2px',
                                              }
                                            : undefined
                                        }
                                      >
                                        {tk.text}
                                      </span>
                                    ))}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Related Tools */}
        <div
          style={{
            marginTop: '20px',
            padding: '16px',
            borderRadius: '16px',
            background: 'var(--bg-card)',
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
                { href: '/tools/text-diff-checker', label: t('linkTextDiff') },
                { href: '/tools/pdf-editor-sign-fill', label: t('linkFillSign') },
                { href: '/tools/redact-pdf-online', label: t('linkRedact') },
                { href: '/tools/pdf-watermark-page-numbers', label: t('linkWatermarkBates') },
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
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  textDecoration: 'none',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                <span>{lnk.label}</span>
                <ArrowRight size={15} color="#38bdf8" />
              </Link>
            ))}
          </div>
        </div>

        {/* SEO Content */}
        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="compare-pdf-online"
            toolName={t('title')}
            description={t('subtitle')}
            customAbout={t('aboutText')}
            customFeatures={[t('feature1'), t('feature2'), t('feature3'), t('feature4')]}
            customSteps={[
              { title: t('step1Title'), body: t('step1Body') },
              { title: t('step2Title'), body: t('step2Body') },
              { title: t('step3Title'), body: t('step3Body') },
            ]}
            customFaqs={[
              { q: t('faq1Q'), a: t('faq1A') },
              { q: t('faq2Q'), a: t('faq2A') },
              { q: t('faq3Q'), a: t('faq3A') },
              { q: t('faq4Q'), a: t('faq4A') },
            ]}
          />
        </div>
      </div>
    </GlobalContainer>
  );
}
