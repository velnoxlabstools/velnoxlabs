'use client';

import React, { useState, useRef, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  LoadedPdfInfo,
  loadPdfInfo,
  parsePageSelection,
  buildFilteredPdf,
} from './pageRangeEngine';
import {
  Upload,
  Scissors,
  Trash2,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Download,
  ArrowRight,
  CheckCircle2,
  FileText,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'pages';
}

export default function DeleteExtractPdfPagesPage() {
  const t = useTranslations('ToolUI.deleteExtractPdfPages');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [info, setInfo] = useState<LoadedPdfInfo | null>(null);
  const [mode, setMode] = useState<'delete' | 'extract'>('extract');
  const [rangeInput, setRangeInput] = useState('');

  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const selectedPages = useMemo(() => {
    if (!info) return [];
    return parsePageSelection(rangeInput, info.pageCount);
  }, [info, rangeInput]);

  const selectedSet = useMemo(() => new Set(selectedPages), [selectedPages]);

  const handleFilePick = async (picked?: File | null) => {
    if (!picked) return;
    if (!picked.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    setErrorMsg(null);
    setDoneMsg(null);
    setIsLoading(true);
    try {
      const loaded = await loadPdfInfo(picked);
      setInfo(loaded);
      setRangeInput(loaded.pageCount > 1 ? '1' : '1');
    } catch {
      setErrorMsg(t('errReadFailed'));
      setInfo(null);
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const togglePage = (pageNum: number) => {
    if (!info) return;
    const next = new Set(selectedSet);
    if (next.has(pageNum)) next.delete(pageNum);
    else next.add(pageNum);
    const sorted = Array.from(next).sort((a, b) => a - b);
    setRangeInput(sorted.join(', '));
  };

  const handleRun = async () => {
    if (!info) return;
    if (selectedPages.length === 0) {
      setErrorMsg(t('errNoPagesSelected'));
      return;
    }

    setErrorMsg(null);
    setDoneMsg(null);
    setIsProcessing(true);
    try {
      const { blob, outputPageCount } = await buildFilteredPdf(info.rawBytes, selectedPages, mode);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stripPdfExt(info.fileName)}-${mode === 'extract' ? 'extracted' : 'cleaned'}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDoneMsg(t('doneSummary', { pages: outputPageCount, size: formatBytes(blob.size) }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'NO_PAGES_LEFT') {
        setErrorMsg(t('errNoPagesLeft'));
      } else {
        setErrorMsg(t('errProcessFailed'));
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '1080px',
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
            <Scissors size={14} />
            {t('losslessBadge')}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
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
              padding: info ? '14px 16px' : '34px 18px',
              borderRadius: '14px',
              border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
              background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
              textAlign: 'center',
              cursor: 'pointer',
              marginBottom: info ? '16px' : 0,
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
                <span>{t('loadingStatus')}</span>
              </div>
            ) : info ? (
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
                  <FileText size={20} color="#38bdf8" />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{info.fileName}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t('fileMetaSummary', {
                        pages: info.pageCount,
                        size: formatBytes(info.fileSize),
                      })}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setInfo(null);
                    setDoneMsg(null);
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
                <Upload size={32} color="#38bdf8" style={{ margin: '0 auto 8px' }} />
                <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '4px' }}>
                  {t('dropTitle')}
                </div>
                <div
                  style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '12px' }}
                >
                  {t('dropSubtitle')}
                </div>
                <span
                  style={{
                    display: 'inline-block',
                    padding: '8px 16px',
                    borderRadius: '10px',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                  }}
                >
                  {t('chooseFileBtn')}
                </span>
              </div>
            )}
          </div>

          {info && (
            <div style={{ display: 'grid', gap: '14px' }}>
              {/* Mode Toggle */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '10px',
                }}
              >
                <button
                  type="button"
                  onClick={() => setMode('extract')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    background: mode === 'extract' ? 'rgba(37, 99, 235, 0.22)' : 'var(--bg-main)',
                    border:
                      mode === 'extract' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                    color: mode === 'extract' ? '#38bdf8' : 'var(--text-main)',
                  }}
                >
                  <Scissors size={16} />
                  <span>{t('modeExtractLabel')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('delete')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    background: mode === 'delete' ? 'rgba(239, 68, 68, 0.16)' : 'var(--bg-main)',
                    border:
                      mode === 'delete' ? '1px solid #f87171' : '1px solid var(--border-color)',
                    color: mode === 'delete' ? '#fca5a5' : 'var(--text-main)',
                  }}
                >
                  <Trash2 size={16} />
                  <span>{t('modeDeleteLabel')}</span>
                </button>
              </div>

              {/* Range Input */}
              <div style={{ display: 'grid', gap: '6px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                  {t('rangeLabel', { count: selectedPages.length, total: info.pageCount })}
                </label>
                <input
                  value={rangeInput}
                  onChange={(e) => setRangeInput(e.target.value)}
                  placeholder="1-3, 5, 8"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-main)',
                    fontSize: '0.9rem',
                  }}
                />
              </div>

              {/* Quick Page Chip Grid */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '6px',
                  maxHeight: '180px',
                  overflowY: 'auto',
                }}
              >
                {Array.from({ length: Math.min(info.pageCount, 200) }, (_, i) => i + 1).map((p) => {
                  const active = selectedSet.has(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePage(p)}
                      style={{
                        minWidth: '38px',
                        padding: '6px 8px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        background: active
                          ? mode === 'delete'
                            ? 'rgba(239, 68, 68, 0.25)'
                            : 'rgba(37, 99, 235, 0.28)'
                          : 'var(--bg-main)',
                        border: active
                          ? mode === 'delete'
                            ? '1px solid #f87171'
                            : '1px solid #38bdf8'
                          : '1px solid var(--border-color)',
                        color: active ? '#ffffff' : 'var(--text-muted)',
                      }}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => void handleRun()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '12px 18px',
                  borderRadius: '10px',
                  background: '#10b981',
                  color: '#052e16',
                  border: 'none',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                }}
              >
                {isProcessing ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Download size={16} />
                )}
                <span>{mode === 'extract' ? t('extractBtn') : t('deleteBtn')}</span>
              </button>
            </div>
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
                { href: '/tools/pdf-merge-split-organizer', label: t('linkMerge') },
                { href: '/tools/compress-pdf-online', label: t('linkCompress') },
                { href: '/tools/repair-pdf', label: t('linkRepair') },
                { href: '/tools/pdf-metadata-editor', label: t('linkMetadata') },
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
            toolSlug="delete-extract-pdf-pages"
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
