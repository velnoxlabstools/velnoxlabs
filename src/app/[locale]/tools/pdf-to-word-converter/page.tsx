'use client';

import React, { useState, useRef, useMemo } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  DocxExportMode,
  OcrMode,
  OcrLanguageCode,
  ExtractedPage,
  ExtractionProgress,
  TextParagraph,
  extractPdfPages,
  buildEditableDocxBlob,
  buildPlainTextExport,
} from './pdfToDocxEngine';
import {
  FileText,
  Upload,
  Download,
  Copy,
  Check,
  ShieldCheck,
  ScanText,
  Sparkles,
  RotateCcw,
  ArrowRight,
  AlertCircle,
  Loader2,
} from 'lucide-react';

const LOCALE_TO_OCR_LANG: Record<string, OcrLanguageCode> = {
  en: 'eng',
  de: 'deu',
  es: 'spa',
  fr: 'fra',
  it: 'ita',
  pt: 'por',
  ru: 'rus',
  ja: 'jpn',
  ko: 'kor',
  zh: 'chi_sim',
};

const OCR_LANGUAGE_OPTIONS: { code: OcrLanguageCode; label: string }[] = [
  { code: 'eng', label: 'English' },
  { code: 'deu', label: 'Deutsch' },
  { code: 'spa', label: 'Español' },
  { code: 'fra', label: 'Français' },
  { code: 'ita', label: 'Italiano' },
  { code: 'por', label: 'Português' },
  { code: 'rus', label: 'Русский' },
  { code: 'jpn', label: '日本語' },
  { code: 'kor', label: '한국어' },
  { code: 'chi_sim', label: '简体中文' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function paragraphsToEditableText(paragraphs: TextParagraph[]): string {
  return paragraphs.map((p) => p.text).join('\n\n');
}

function editableTextToParagraphs(text: string, original: TextParagraph[]): TextParagraph[] {
  const chunks = text
    .split(/\n{2,}/)
    .map((c) => c.trim())
    .filter(Boolean);
  return chunks.map((chunk, idx) => {
    const orig = original[idx];
    if (orig && orig.text.trim() === chunk) {
      return orig;
    }
    const isBullet = /^(?:[•●◦▪▫–—\-*]\s+|\d+[.)]\s+)/.test(chunk);
    return {
      kind: isBullet ? 'bullet' : orig?.kind === 'h1' || orig?.kind === 'h2' ? orig.kind : 'body',
      text: chunk,
    };
  });
}

export default function PdfToWordConverterPage() {
  const t = useTranslations('ToolUI.pdfToWordConverter');
  const locale = useLocale();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [exportMode, setExportMode] = useState<DocxExportMode>('editable');
  const [ocrMode, setOcrMode] = useState<OcrMode>('auto');
  const [ocrLang, setOcrLang] = useState<OcrLanguageCode>(LOCALE_TO_OCR_LANG[locale] ?? 'eng');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<ExtractionProgress | null>(null);
  const [pages, setPages] = useState<ExtractedPage[]>([]);
  const [pageDrafts, setPageDrafts] = useState<Record<number, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [copiedAll, setCopiedAll] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFilePick = (file: File | undefined | null) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg(t('errInvalidFile'));
      return;
    }
    setErrorMsg(null);
    setSelectedFile(file);
    setPages([]);
    setPageDrafts({});
    setProgress(null);
    setCopiedAll(false);
  };

  const handleConvert = async () => {
    if (!selectedFile || isProcessing) return;
    setErrorMsg(null);
    setIsProcessing(true);
    setPages([]);
    setPageDrafts({});

    try {
      const buffer = await selectedFile.arrayBuffer();
      const extracted = await extractPdfPages(buffer, {
        ocrMode,
        ocrLang,
        capturePagePreviews: exportMode === 'hybrid',
        onProgress: (info) => setProgress(info),
      });

      const initialDrafts: Record<number, string> = {};
      for (const pg of extracted) {
        initialDrafts[pg.pageNumber] = paragraphsToEditableText(pg.paragraphs);
      }

      setPages(extracted);
      setPageDrafts(initialDrafts);
      setProgress({
        currentPage: extracted.length,
        totalPages: extracted.length,
        stage: 'done',
        percent: 100,
      });
    } catch {
      setErrorMsg(t('errExtractFailed'));
      setProgress(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const mergedPages = useMemo<ExtractedPage[]>(() => {
    return pages.map((pg) => {
      const editedText = pageDrafts[pg.pageNumber];
      if (editedText === undefined) return pg;
      const nextParas = editableTextToParagraphs(editedText, pg.paragraphs);
      const trimmed = editedText.trim();
      return {
        ...pg,
        paragraphs: nextParas,
        charCount: trimmed.length,
        wordCount: trimmed ? trimmed.split(/\s+/).length : 0,
      };
    });
  }, [pages, pageDrafts]);

  const totalWords = useMemo(
    () => mergedPages.reduce((sum, pg) => sum + pg.wordCount, 0),
    [mergedPages]
  );

  const ocrPagesCount = useMemo(() => mergedPages.filter((pg) => pg.usedOcr).length, [mergedPages]);

  const baseFileName = useMemo(() => {
    if (!selectedFile) return 'converted-document';
    return selectedFile.name.replace(/\.pdf$/i, '') || 'converted-document';
  }, [selectedFile]);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadOutput = async () => {
    if (mergedPages.length === 0 || isDownloading) return;
    setIsDownloading(true);
    try {
      if (exportMode === 'text') {
        const txt = buildPlainTextExport(mergedPages);
        const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
        triggerDownload(blob, `${baseFileName}.txt`);
      } else {
        const blob = await buildEditableDocxBlob(mergedPages, exportMode);
        triggerDownload(blob, `${baseFileName}.docx`);
      }
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyAll = async () => {
    if (mergedPages.length === 0) return;
    const text = buildPlainTextExport(mergedPages);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPages([]);
    setPageDrafts({});
    setProgress(null);
    setErrorMsg(null);
    setCopiedAll(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '940px',
          margin: '0 auto',
        }}
      >
        <SectionHeading title={t('title')} subtitle={t('subtitle')} />

        {/* Privacy Pill */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '14px' }}>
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
        </div>

        {/* Upload + Options Workspace */}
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
              handleFilePick(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            style={{
              padding: selectedFile ? '16px' : '28px 18px',
              borderRadius: '14px',
              border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
              background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
              textAlign: 'center',
              cursor: 'pointer',
              marginBottom: '16px',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              style={{ display: 'none' }}
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />

            {selectedFile ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '10px',
                      background: 'rgba(56, 189, 248, 0.14)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <FileText size={20} color="#38bdf8" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{selectedFile.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {formatBytes(selectedFile.size)}
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    padding: '6px 12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-card)',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                  }}
                >
                  {t('changeFileBtn')}
                </span>
              </div>
            ) : (
              <div>
                <div
                  style={{
                    width: '46px',
                    height: '46px',
                    borderRadius: '12px',
                    background: 'rgba(56, 189, 248, 0.14)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '10px',
                  }}
                >
                  <Upload size={22} color="#38bdf8" />
                </div>
                <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '4px' }}>
                  {t('dropzoneTitle')}
                </div>
                <div
                  style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '12px' }}
                >
                  {t('dropzoneSubtitle')}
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

          {/* Options Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            {/* Output Mode */}
            <div
              style={{
                padding: '12px',
                borderRadius: '12px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  marginBottom: '8px',
                }}
              >
                {t('exportModeLabel')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {(['editable', 'hybrid', 'text'] as DocxExportMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setExportMode(m)}
                    style={{
                      textAlign: 'left',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      border:
                        exportMode === m ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                      background: exportMode === m ? 'rgba(56, 189, 248, 0.14)' : 'var(--bg-card)',
                      color: exportMode === m ? '#38bdf8' : 'var(--text-main)',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {m === 'editable'
                      ? t('modeEditable')
                      : m === 'hybrid'
                        ? t('modeHybrid')
                        : t('modeText')}
                  </button>
                ))}
              </div>
            </div>

            {/* OCR Behavior */}
            <div
              style={{
                padding: '12px',
                borderRadius: '12px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  marginBottom: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <ScanText size={14} />
                {t('ocrModeLabel')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {(['auto', 'force', 'off'] as OcrMode[]).map((om) => (
                  <button
                    key={om}
                    type="button"
                    onClick={() => setOcrMode(om)}
                    style={{
                      textAlign: 'left',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      border:
                        ocrMode === om ? '1px solid #10b981' : '1px solid var(--border-color)',
                      background: ocrMode === om ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-card)',
                      color: ocrMode === om ? '#34d399' : 'var(--text-main)',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {om === 'auto' ? t('ocrAuto') : om === 'force' ? t('ocrForce') : t('ocrOff')}
                  </button>
                ))}
              </div>
            </div>

            {/* OCR Language + Convert Button */}
            <div
              style={{
                padding: '12px',
                borderRadius: '12px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '10px',
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    marginBottom: '6px',
                  }}
                >
                  {t('ocrLangLabel')}
                </div>
                <select
                  value={ocrLang}
                  onChange={(e) => setOcrLang(e.target.value as OcrLanguageCode)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-card)',
                    color: 'var(--text-main)',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                  }}
                >
                  {OCR_LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleConvert}
                disabled={!selectedFile || isProcessing}
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '11px 14px',
                  borderRadius: '10px',
                  border: 'none',
                  background:
                    !selectedFile || isProcessing
                      ? 'rgba(148, 163, 184, 0.25)'
                      : 'linear-gradient(90deg, #06b6d4, #2563eb)',
                  color: !selectedFile || isProcessing ? 'var(--text-muted)' : '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  cursor: !selectedFile || isProcessing ? 'not-allowed' : 'pointer',
                }}
              >
                {isProcessing ? <Loader2 size={16} /> : <Sparkles size={16} />}
                {isProcessing ? t('convertingBtn') : t('convertBtn')}
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          {isProcessing && progress && (
            <div style={{ marginBottom: '12px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.8rem',
                  color: 'var(--text-muted)',
                  marginBottom: '5px',
                }}
              >
                <span>
                  {progress.stage === 'ocr'
                    ? t('progressOcr', { page: progress.currentPage, total: progress.totalPages })
                    : progress.stage === 'building'
                      ? t('progressBuilding')
                      : t('progressReading', {
                          page: progress.currentPage,
                          total: progress.totalPages,
                        })}
                </span>
                <span>{progress.percent}%</span>
              </div>
              <div
                style={{
                  height: '7px',
                  borderRadius: '999px',
                  background: 'var(--bg-main)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${progress.percent}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #06b6d4, #2563eb)',
                    transition: 'width 180ms ease',
                  }}
                />
              </div>
            </div>
          )}

          {/* Error Box */}
          {errorMsg && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'rgba(239, 68, 68, 0.14)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#f87171',
                fontSize: '0.86rem',
                fontWeight: 600,
              }}
            >
              <AlertCircle size={16} />
              {errorMsg}
            </div>
          )}

          {/* Extracted Results + Editable Document Preview */}
          {mergedPages.length > 0 && (
            <div style={{ marginTop: '14px' }}>
              {/* Stats Strip */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: '10px',
                  marginBottom: '14px',
                }}
              >
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '12px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('statPages')}
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#38bdf8' }}>
                    {mergedPages.length}
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '12px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('statWords')}
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#34d399' }}>
                    {totalWords.toLocaleString()}
                  </div>
                </div>
                <div
                  style={{
                    padding: '10px',
                    borderRadius: '12px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('statOcrPages')}
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fbbf24' }}>
                    {ocrPagesCount > 0 ? ocrPagesCount : t('statModeValueNative')}
                  </div>
                </div>
              </div>

              {/* Action Download Bar */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '16px',
                }}
              >
                <button
                  type="button"
                  onClick={handleDownloadOutput}
                  disabled={isDownloading}
                  style={{
                    flex: '1 1 220px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '7px',
                    padding: '11px 18px',
                    borderRadius: '11px',
                    border: 'none',
                    background: 'linear-gradient(90deg, #10b981, #059669)',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.92rem',
                    cursor: 'pointer',
                  }}
                >
                  <Download size={16} />
                  {exportMode === 'text' ? t('downloadTxtBtn') : t('downloadDocxBtn')}
                </button>

                <button
                  type="button"
                  onClick={handleCopyAll}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '11px 16px',
                    borderRadius: '11px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                  }}
                >
                  {copiedAll ? <Check size={15} color="#34d399" /> : <Copy size={15} />}
                  {copiedAll ? t('copiedBtn') : t('copyTextBtn')}
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '11px 14px',
                    borderRadius: '11px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-muted)',
                    fontWeight: 600,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={15} />
                  {t('resetBtn')}
                </button>
              </div>

              {/* Editable Page-by-Page Text Editor */}
              <div style={{ marginBottom: '8px' }}>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: '2px' }}>
                  {t('previewTitle')}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {t('previewHint')}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {mergedPages.map((pg) => (
                  <div
                    key={pg.pageNumber}
                    style={{
                      padding: '12px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '8px',
                        fontSize: '0.8rem',
                      }}
                    >
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontWeight: 700 }}>
                          {t('pageBadge')} {pg.pageNumber}
                        </span>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: pg.usedOcr
                              ? 'rgba(251, 191, 36, 0.16)'
                              : 'rgba(56, 189, 248, 0.14)',
                            color: pg.usedOcr ? '#fbbf24' : '#38bdf8',
                            fontWeight: 600,
                            fontSize: '0.74rem',
                          }}
                        >
                          {pg.usedOcr ? t('ocrBadge') : t('nativeBadge')}
                        </span>
                      </div>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {pg.wordCount} {t('wordsSuffix')}
                      </span>
                    </div>

                    <textarea
                      value={pageDrafts[pg.pageNumber] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPageDrafts((prev) => ({ ...prev, [pg.pageNumber]: val }));
                      }}
                      rows={6}
                      style={{
                        width: '100%',
                        padding: '10px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-card)',
                        color: 'var(--text-main)',
                        fontSize: '0.86rem',
                        lineHeight: 1.55,
                        resize: 'vertical',
                        fontFamily: 'inherit',
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Cross-links to sibling PDF tools */}
        <div
          style={{
            marginTop: '16px',
            padding: '14px 16px',
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div
            style={{
              fontSize: '0.88rem',
              fontWeight: 700,
              marginBottom: '10px',
              color: 'var(--text-main)',
            }}
          >
            {t('morePdfToolsTitle')}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '10px',
            }}
          >
            <Link
              prefetch={false}
              href="/tools/pdf-merge-split-organizer"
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
                fontSize: '0.85rem',
                fontWeight: 600,
              }}
            >
              <span>{t('linkMergeSplit')}</span>
              <ArrowRight size={15} color="#38bdf8" />
            </Link>

            <Link
              prefetch={false}
              href="/tools/compress-pdf-online"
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
                fontSize: '0.85rem',
                fontWeight: 600,
              }}
            >
              <span>{t('linkCompress')}</span>
              <ArrowRight size={15} color="#38bdf8" />
            </Link>

            <Link
              prefetch={false}
              href="/tools/pdf-scan-cleaner"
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
                fontSize: '0.85rem',
                fontWeight: 600,
              }}
            >
              <span>{t('linkScanCleaner')}</span>
              <ArrowRight size={15} color="#38bdf8" />
            </Link>
          </div>
        </div>

        {/* Human-Written SEO Content & FAQs */}
        <div style={{ marginTop: 'var(--space-10)' }}>
          <NextStepTools currentSlug="pdf-to-word-converter" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="pdf-to-word-converter"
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
