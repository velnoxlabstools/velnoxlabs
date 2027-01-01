'use client';

import React, { useState, useRef, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { OcrMode, ExtractedPdfResult, extractTextFromPdfFile } from './pdfToTextEngine';
import {
  Upload,
  FileText,
  ShieldCheck,
  Layers,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  Download,
  Trash2,
  ArrowRight,
  ScanText,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'extracted-text';
}

export default function PdfToTextExtractorPage() {
  const t = useTranslations('ToolUI.pdfToTextExtractor');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [ocrMode, setOcrMode] = useState<OcrMode>('off');
  const [includePageHeaders, setIncludePageHeaders] = useState(true);
  const [results, setResults] = useState<ExtractedPdfResult[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [editorText, setEditorText] = useState('');

  const [isDragOver, setIsDragOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const wordCount = useMemo(() => {
    const trimmed = editorText.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [editorText]);

  const handleFiles = async (fileList?: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter((f) => f.name.toLowerCase().endsWith('.pdf'));
    if (files.length === 0) {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    setErrorMsg(null);
    setIsProcessing(true);
    const extracted: ExtractedPdfResult[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const res = await extractTextFromPdfFile(file, {
          ocrMode,
          includePageHeaders,
          onProgress: (cur, tot) => {
            setProgressMsg(
              t('processingProgress', {
                fileIndex: i + 1,
                totalFiles: files.length,
                cur,
                tot,
              })
            );
          },
        });
        extracted.push(res);
      }

      setResults(extracted);
      setActiveIndex(0);
      setEditorText(extracted[0]?.combinedText ?? '');
    } catch {
      setErrorMsg(t('errExtractFailed'));
    } finally {
      setIsProcessing(false);
      setProgressMsg('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const selectResult = (idx: number) => {
    setActiveIndex(idx);
    setEditorText(results[idx]?.combinedText ?? '');
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!editorText) return;
    await navigator.clipboard.writeText(editorText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadTxt = () => {
    const base = results[activeIndex]
      ? stripPdfExt(results[activeIndex].fileName)
      : 'extracted-text';
    downloadFile(editorText, `${base}.txt`, 'text/plain;charset=utf-8');
  };

  const handleDownloadMd = () => {
    const base = results[activeIndex]
      ? stripPdfExt(results[activeIndex].fileName)
      : 'extracted-text';
    downloadFile(editorText, `${base}.md`, 'text/markdown;charset=utf-8');
  };

  const handleDownloadAllCombined = () => {
    const combined = results
      .map((r) => `========== ${r.fileName} ==========\n\n${r.combinedText}`)
      .join('\n\n\n');
    downloadFile(combined, 'all-extracted-pdfs.txt', 'text/plain;charset=utf-8');
  };

  const activeResult = results[activeIndex];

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
            <Layers size={14} />
            {t('bulkBadge')}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,application/pdf"
          style={{ display: 'none' }}
          onChange={(e) => void handleFiles(e.target.files)}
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

        {/* Workspace Card */}
        <div
          style={{
            padding: '18px',
            borderRadius: '18px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          {/* Options Row */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '14px',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '14px',
              padding: '10px 12px',
              borderRadius: '12px',
              background: 'var(--bg-main)',
              border: '1px solid var(--border-color)',
            }}
          >
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={ocrMode === 'auto'}
                onChange={(e) => setOcrMode(e.target.checked ? 'auto' : 'off')}
                style={{ accentColor: '#38bdf8' }}
              />
              <ScanText size={15} color="#38bdf8" />
              <span>{t('ocrToggleLabel')}</span>
            </label>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={includePageHeaders}
                onChange={(e) => setIncludePageHeaders(e.target.checked)}
                style={{ accentColor: '#38bdf8' }}
              />
              <span>{t('pageHeadersLabel')}</span>
            </label>
          </div>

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
              void handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            style={{
              padding: results.length > 0 ? '18px 16px' : '34px 18px',
              borderRadius: '14px',
              border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
              background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
              textAlign: 'center',
              cursor: 'pointer',
              marginBottom: results.length > 0 ? '16px' : 0,
            }}
          >
            {isProcessing ? (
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
                <span>{progressMsg || t('processingStatus')}</span>
              </div>
            ) : (
              <div>
                <Upload size={32} color="#38bdf8" style={{ margin: '0 auto 8px' }} />
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '1rem',
                    color: 'var(--text-main)',
                    marginBottom: '4px',
                  }}
                >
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
                  {t('chooseFilesBtn')}
                </span>
              </div>
            )}
          </div>

          {/* Results + Editor */}
          {results.length > 0 && (
            <div style={{ display: 'grid', gap: '12px' }}>
              {/* Bulk file tabs */}
              {results.length > 1 && (
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}
                >
                  {results.map((r, idx) => (
                    <button
                      key={`${r.fileName}-${idx}`}
                      type="button"
                      onClick={() => selectResult(idx)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '999px',
                        border:
                          idx === activeIndex
                            ? '1px solid #38bdf8'
                            : '1px solid var(--border-color)',
                        background:
                          idx === activeIndex ? 'rgba(37, 99, 235, 0.2)' : 'var(--bg-main)',
                        color: idx === activeIndex ? '#38bdf8' : 'var(--text-main)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {r.fileName}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleDownloadAllCombined}
                    style={{
                      marginLeft: 'auto',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: '1px solid rgba(16, 185, 129, 0.4)',
                      background: 'rgba(16, 185, 129, 0.14)',
                      color: '#34d399',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {t('downloadAllBtn', { count: results.length })}
                  </button>
                </div>
              )}

              {/* Active file meta + stats */}
              {activeResult && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    fontSize: '0.8rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <FileText size={16} color="#38bdf8" />
                    <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                      {activeResult.fileName}
                    </span>
                    <span>
                      {t('metaSummary', {
                        pages: activeResult.pageCount,
                        size: formatBytes(activeResult.fileSize),
                        words: wordCount,
                        chars: editorText.length,
                      })}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setResults([]);
                      setEditorText('');
                      setActiveIndex(0);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '5px 10px',
                      borderRadius: '8px',
                      background: 'transparent',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-muted)',
                      fontSize: '0.76rem',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={13} />
                    <span>{t('clearBtn')}</span>
                  </button>
                </div>
              )}

              {/* Action bar */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    background: '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copied ? t('copiedBtn') : t('copyBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    background: '#10b981',
                    color: '#052e16',
                    border: 'none',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  <Download size={15} />
                  <span>{t('downloadTxtBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMd}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    color: 'var(--text-main)',
                    border: '1px solid var(--border-color)',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  <Download size={15} />
                  <span>{t('downloadMdBtn')}</span>
                </button>
              </div>

              {/* Editable output textarea */}
              <textarea
                value={editorText}
                onChange={(e) => setEditorText(e.target.value)}
                placeholder={t('editorPlaceholder')}
                spellCheck={false}
                style={{
                  width: '100%',
                  minHeight: '360px',
                  padding: '14px',
                  borderRadius: '12px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: '0.85rem',
                  lineHeight: 1.6,
                  resize: 'vertical',
                }}
              />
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
                { href: '/tools/pdf-to-word-converter', label: t('linkPdfToWord') },
                { href: '/tools/pdf-to-excel-converter', label: t('linkPdfToExcel') },
                { href: '/tools/pdf-to-powerpoint-converter', label: t('linkPdfToPptx') },
                { href: '/tools/compare-pdf-online', label: t('linkCompare') },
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
            toolSlug="pdf-to-text-extractor"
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
