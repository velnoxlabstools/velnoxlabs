'use client';

import React, { useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  PptxConvertMode,
  SlideAspectMode,
  LoadedPptxPdfData,
  loadPdfForPptx,
  exportPdfToPptxBlob,
} from './pdfToPptxEngine';
import {
  Upload,
  Download,
  Presentation,
  ShieldCheck,
  Sparkles,
  Loader2,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Layers,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'presentation';
}

export default function PdfToPowerPointConverterPage() {
  const t = useTranslations('ToolUI.pdfToPowerpointConverter');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pdfData, setPdfData] = useState<LoadedPptxPdfData | null>(null);
  const [mode, setMode] = useState<PptxConvertMode>('layout-exact');
  const [aspectMode, setAspectMode] = useState<SlideAspectMode>('match-pdf');
  const [qualityScale, setQualityScale] = useState<number>(2);
  const [pageRangeStr, setPageRangeStr] = useState<string>('');

  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<{ cur: number; tot: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const handleFilePick = async (file?: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg(t('errInvalidPdf'));
      return;
    }
    setErrorMsg(null);
    setDoneMsg(null);
    setIsLoading(true);
    setProgress({ cur: 0, tot: 1 });
    try {
      const loaded = await loadPdfForPptx(file, (cur, tot) => setProgress({ cur, tot }));
      setPdfData(loaded);
      setPageRangeStr('');
    } catch {
      setErrorMsg(t('errInvalidPdf'));
      setPdfData(null);
    } finally {
      setIsLoading(false);
      setProgress(null);
    }
  };

  const handleExport = async () => {
    if (!pdfData) return;
    setIsExporting(true);
    setErrorMsg(null);
    setDoneMsg(null);
    setProgress({ cur: 0, tot: pdfData.pageCount });
    try {
      const res = await exportPdfToPptxBlob(pdfData, {
        mode,
        aspectMode,
        qualityScale,
        pageRangeStr,
        onProgress: (cur, tot) => setProgress({ cur, tot }),
      });
      const url = URL.createObjectURL(res.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stripPdfExt(pdfData.fileName)}.pptx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDoneMsg(t('doneSummary', { slides: res.slidesCount, size: formatBytes(res.blob.size) }));
    } catch {
      setErrorMsg(t('errExportFailed'));
    } finally {
      setIsExporting(false);
      setProgress(null);
    }
  };

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '1120px',
          margin: '0 auto',
        }}
      >
        <SectionHeading as="h1" title={t('title')} subtitle={t('subtitle')} />

        {/* Badges */}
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
            <Sparkles size={14} />
            {t('noLimitBadge')}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          style={{ display: 'none' }}
          onChange={(e) => void handleFilePick(e.target.files?.[0])}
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

        {doneMsg && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#34d399',
              fontSize: '0.86rem',
              fontWeight: 600,
              marginBottom: '14px',
            }}
          >
            <CheckCircle2 size={16} />
            <span>{doneMsg}</span>
          </div>
        )}

        {/* Workspace Card */}
        <div
          style={{
            padding: '18px',
            borderRadius: '18px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              void handleFilePick(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            style={{
              padding: pdfData ? '14px 16px' : '34px 18px',
              borderRadius: '14px',
              border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
              background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
              textAlign: 'center',
              cursor: 'pointer',
              marginBottom: pdfData ? '16px' : 0,
            }}
          >
            {isLoading ? (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontWeight: 700,
                  color: '#38bdf8',
                }}
              >
                <Loader2 size={20} className="animate-spin" />
                <span>
                  {progress
                    ? t('loadingProgress', { cur: progress.cur, tot: progress.tot })
                    : t('loadingStatus')}
                </span>
              </div>
            ) : pdfData ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Presentation size={20} color="#f97316" />
                  <div style={{ textAlign: 'left' }}>
                    <div
                      style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-main)' }}
                    >
                      {pdfData.fileName}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t('fileMetaSummary', {
                        pages: pdfData.pageCount,
                        size: formatBytes(pdfData.fileSize),
                      })}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPdfData(null);
                    setDoneMsg(null);
                    setPageRangeStr('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    background: 'transparent',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {t('resetBtn')}
                </button>
              </div>
            ) : (
              <div>
                <Upload size={34} color="#38bdf8" style={{ margin: '0 auto 10px' }} />
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '1.02rem',
                    color: 'var(--text-main)',
                    marginBottom: '4px',
                  }}
                >
                  {t('dropTitle')}
                </div>
                <div
                  style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '14px' }}
                >
                  {t('dropSubtitle')}
                </div>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '9px 18px',
                    borderRadius: '10px',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                  }}
                >
                  {t('chooseFileBtn')}
                </span>
              </div>
            )}
          </div>

          {pdfData && (
            <>
              {/* Options */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                {/* Conversion Mode */}
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '12px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '8px',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>
                    {t('modeSectionTitle')}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode('layout-exact')}
                    style={{
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '9px',
                      padding: '8px 10px',
                      borderRadius: '9px',
                      cursor: 'pointer',
                      background:
                        mode === 'layout-exact' ? 'rgba(37, 99, 235, 0.18)' : 'var(--bg-card)',
                      border:
                        mode === 'layout-exact'
                          ? '1px solid #38bdf8'
                          : '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <Layers
                      size={16}
                      color={mode === 'layout-exact' ? '#38bdf8' : 'var(--text-muted)'}
                    />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.8rem' }}>
                        {t('modeLayoutLabel')}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {t('modeLayoutDesc')}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode('editable-text')}
                    style={{
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '9px',
                      padding: '8px 10px',
                      borderRadius: '9px',
                      cursor: 'pointer',
                      background:
                        mode === 'editable-text' ? 'rgba(37, 99, 235, 0.18)' : 'var(--bg-card)',
                      border:
                        mode === 'editable-text'
                          ? '1px solid #38bdf8'
                          : '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <FileText
                      size={16}
                      color={mode === 'editable-text' ? '#38bdf8' : 'var(--text-muted)'}
                    />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.8rem' }}>
                        {t('modeEditableLabel')}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {t('modeEditableDesc')}
                      </div>
                    </div>
                  </button>
                </div>

                {/* Slide Size & Quality */}
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '12px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '10px',
                    alignContent: 'start',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{t('slideSizeTitle')}</div>
                  <div
                    style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}
                  >
                    {(
                      [
                        { id: 'match-pdf', label: t('sizeMatchPdf') },
                        { id: '16:9', label: '16:9' },
                        { id: '4:3', label: '4:3' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setAspectMode(s.id)}
                        style={{
                          padding: '7px 4px',
                          borderRadius: '8px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background:
                            aspectMode === s.id ? 'rgba(56, 189, 248, 0.16)' : 'var(--bg-card)',
                          border:
                            aspectMode === s.id
                              ? '1px solid #38bdf8'
                              : '1px solid var(--border-color)',
                          color: aspectMode === s.id ? '#38bdf8' : 'var(--text-main)',
                        }}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  {mode === 'layout-exact' && (
                    <div>
                      <div style={{ fontSize: '0.76rem', fontWeight: 700, marginBottom: '4px' }}>
                        {t('qualityLabel')}
                      </div>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(3, 1fr)',
                          gap: '6px',
                        }}
                      >
                        {[
                          { val: 1.5, label: 'Standard' },
                          { val: 2, label: 'HD' },
                          { val: 2.5, label: 'Ultra' },
                        ].map((q) => (
                          <button
                            key={q.val}
                            type="button"
                            onClick={() => setQualityScale(q.val)}
                            style={{
                              padding: '6px 4px',
                              borderRadius: '8px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              background:
                                qualityScale === q.val
                                  ? 'rgba(56, 189, 248, 0.16)'
                                  : 'var(--bg-card)',
                              border:
                                qualityScale === q.val
                                  ? '1px solid #38bdf8'
                                  : '1px solid var(--border-color)',
                              color: qualityScale === q.val ? '#38bdf8' : 'var(--text-main)',
                            }}
                          >
                            {q.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Page Range & Export */}
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '12px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '10px',
                    alignContent: 'start',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>
                    {t('exportSectionTitle')}
                  </div>
                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        marginBottom: '4px',
                      }}
                    >
                      {t('pageRangeLabel')}
                    </label>
                    <input
                      type="text"
                      value={pageRangeStr}
                      onChange={(e) => setPageRangeStr(e.target.value)}
                      placeholder={t('pageRangePlaceholder')}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-main)',
                        fontSize: '0.82rem',
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => void handleExport()}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '7px',
                      padding: '12px 14px',
                      borderRadius: '10px',
                      background: '#f97316',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      border: 'none',
                      cursor: isExporting ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {isExporting ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        <span>
                          {progress
                            ? t('exportProgress', { cur: progress.cur, tot: progress.tot })
                            : t('convertBtn')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Download size={17} />
                        <span>{t('convertBtn')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Slide Thumbnail Preview Grid */}
              <div>
                <div
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    marginBottom: '8px',
                    color: 'var(--text-muted)',
                  }}
                >
                  {t('previewGridTitle', { count: pdfData.pageCount })}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                    gap: '10px',
                  }}
                >
                  {pdfData.pages.slice(0, 12).map((pg) => (
                    <div
                      key={pg.pageNumber}
                      style={{
                        borderRadius: '8px',
                        overflow: 'hidden',
                        background: '#ffffff',
                        border: '1px solid var(--border-color)',
                        position: 'relative',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pg.previewDataUrl}
                        alt={`Slide ${pg.pageNumber}`}
                        style={{ width: '100%', display: 'block' }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          bottom: '4px',
                          right: '6px',
                          background: 'rgba(15, 23, 42, 0.78)',
                          color: '#ffffff',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '999px',
                        }}
                      >
                        {pg.pageNumber}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Cross-Links */}
        <div
          style={{
            marginTop: '20px',
            padding: '16px',
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '10px' }}>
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
                { href: '/tools/pdf-to-word-converter', label: t('linkPdfToWord') },
                { href: '/tools/pdf-to-excel-converter', label: t('linkPdfToExcel') },
                { href: '/tools/pdf-to-image-online', label: t('linkPdfToImage') },
                { href: '/tools/compress-pdf-online', label: t('linkCompress') },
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
            toolSlug="pdf-to-powerpoint-converter"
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
