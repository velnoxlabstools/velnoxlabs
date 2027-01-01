'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  PaperSizeOption,
  MarginPreset,
  FontPreset,
  PdfEngineMode,
  ParsedWordDocument,
  PagePreviewThumbnail,
  parseWordFile,
  generatePdfFromParsedWord,
  renderPdfPreviewThumbnails,
} from './wordToPdfEngine';
import {
  FileText,
  Upload,
  Download,
  ShieldCheck,
  Sparkles,
  RotateCcw,
  ArrowRight,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Smartphone,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripDocExtension(fileName: string): string {
  return fileName.replace(/\.(docx?|rtf|txt|md|html?)$/i, '') || 'document';
}

export default function WordToPdfConverterPage() {
  const locale = useLocale();
  const t = useTranslations('ToolUI.wordToPdfConverter');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedDoc, setParsedDoc] = useState<ParsedWordDocument | null>(null);

  // Default US Letter for en/USA, A4 globally
  const [paperSize, setPaperSize] = useState<PaperSizeOption>(locale === 'en' ? 'letter' : 'a4');
  const [marginPreset, setMarginPreset] = useState<MarginPreset>('normal');
  const [fontPreset, setFontPreset] = useState<FontPreset>('sans');
  const [engineMode, setEngineMode] = useState<PdfEngineMode>('auto');
  const [includePageNumbers, setIncludePageNumbers] = useState<boolean>(true);

  const [isDragOver, setIsDragOver] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [pdfByteSize, setPdfByteSize] = useState<number>(0);
  const [totalPdfPages, setTotalPdfPages] = useState<number>(0);
  const [usedEngine, setUsedEngine] = useState<'vector' | 'visual'>('vector');
  const [autoSwitchedUnicode, setAutoSwitchedUnicode] = useState<boolean>(false);
  const [previews, setPreviews] = useState<PagePreviewThumbnail[]>([]);

  const blobUrlRef = useRef<string | null>(null);
  const renderTicketRef = useRef(0);

  const clearBlobUrl = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setPdfBlobUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      clearBlobUrl();
    };
  }, [clearBlobUrl]);

  const buildPdfAndPreviews = useCallback(
    async (
      doc: ParsedWordDocument,
      opts: {
        paperSize: PaperSizeOption;
        marginPreset: MarginPreset;
        fontPreset: FontPreset;
        engineMode: PdfEngineMode;
        includePageNumbers: boolean;
      }
    ) => {
      const ticket = ++renderTicketRef.current;
      setIsWorking(true);
      setErrorMsg(null);

      try {
        const result = await generatePdfFromParsedWord(doc, opts);
        if (ticket !== renderTicketRef.current) return;

        const thumbs = await renderPdfPreviewThumbnails(result.pdfBytes, 20);
        if (ticket !== renderTicketRef.current) return;

        const buf = new ArrayBuffer(result.pdfBytes.byteLength);
        new Uint8Array(buf).set(result.pdfBytes);
        const blob = new Blob([buf], { type: 'application/pdf' });
        const nextUrl = URL.createObjectURL(blob);

        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = nextUrl;

        setPdfBlobUrl(nextUrl);
        setPdfByteSize(blob.size);
        setTotalPdfPages(result.pageCount);
        setUsedEngine(result.usedEngine);
        setAutoSwitchedUnicode(result.autoSwitchedForUnicode);
        setPreviews(thumbs);
      } catch {
        if (ticket !== renderTicketRef.current) return;
        setErrorMsg(t('errConvertFailed'));
      } finally {
        if (ticket === renderTicketRef.current) {
          setIsWorking(false);
        }
      }
    },
    [t]
  );

  // Live re-render whenever user changes page layout options after loading a file
  useEffect(() => {
    if (!parsedDoc) return;
    void buildPdfAndPreviews(parsedDoc, {
      paperSize,
      marginPreset,
      fontPreset,
      engineMode,
      includePageNumbers,
    });
  }, [
    parsedDoc,
    paperSize,
    marginPreset,
    fontPreset,
    engineMode,
    includePageNumbers,
    buildPdfAndPreviews,
  ]);

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    const validExt = /\.(docx?|rtf|txt|md|html?)$/i.test(file.name);
    if (!validExt) {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    setErrorMsg(null);
    setSelectedFile(file);
    setIsWorking(true);

    try {
      const parsed = await parseWordFile(file);
      if (parsed.blocks.length === 0) {
        setErrorMsg(t('errEmptyDoc'));
        setIsWorking(false);
        return;
      }
      setParsedDoc(parsed);
    } catch (err) {
      setParsedDoc(null);
      clearBlobUrl();
      setPreviews([]);
      setIsWorking(false);
      if (err instanceof Error && err.message === 'LEGACY_BINARY_DOC') {
        setErrorMsg(t('errLegacyDoc'));
      } else {
        setErrorMsg(t('errInvalidFile'));
      }
    }
  };

  const handleReset = () => {
    renderTicketRef.current += 1;
    clearBlobUrl();
    setSelectedFile(null);
    setParsedDoc(null);
    setPreviews([]);
    setPdfByteSize(0);
    setTotalPdfPages(0);
    setErrorMsg(null);
    setIsWorking(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const downloadFileName = selectedFile
    ? `${stripDocExtension(selectedFile.name)}.pdf`
    : 'document.pdf';

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '960px',
          margin: '0 auto',
        }}
      >
        <SectionHeading as="h1" title={t('title')} subtitle={t('subtitle')} />

        {/* Privacy + Mobile-Friendly Pills */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '16px',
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
            <Smartphone size={14} />
            {t('mobileReadyBadge')}
          </div>
        </div>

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
              padding: selectedFile ? '16px' : '30px 18px',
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
              accept=".docx,.doc,.rtf,.txt,.md,.html,.htm,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              style={{ display: 'none' }}
              onChange={(e) => {
                void handleFilePick(e.target.files?.[0]);
              }}
            />

            {selectedFile ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '10px',
                      background: 'rgba(37, 99, 235, 0.16)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <FileText size={21} color="#60a5fa" />
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.96rem', wordBreak: 'break-word' }}>
                      {selectedFile.name}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {formatBytes(selectedFile.size)}
                      {parsedDoc ? ` • ${parsedDoc.formatLabel}` : ''}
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
                    width: '48px',
                    height: '48px',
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
                  style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '14px' }}
                >
                  {t('dropzoneSubtitle')}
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

          {/* Layout & Engine Controls */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            {/* Paper Size */}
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
                {t('paperSizeLabel')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {(['letter', 'a4', 'legal'] as PaperSizeOption[]).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPaperSize(sz)}
                    style={{
                      textAlign: 'left',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      border:
                        paperSize === sz ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                      background: paperSize === sz ? 'rgba(56, 189, 248, 0.14)' : 'var(--bg-card)',
                      color: paperSize === sz ? '#38bdf8' : 'var(--text-main)',
                      fontSize: '0.83rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {sz === 'letter'
                      ? t('paperLetter')
                      : sz === 'a4'
                        ? t('paperA4')
                        : t('paperLegal')}
                  </button>
                ))}
              </div>
            </div>

            {/* Margins */}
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
                {t('marginLabel')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {(['normal', 'narrow', 'wide'] as MarginPreset[]).map((mp) => (
                  <button
                    key={mp}
                    type="button"
                    onClick={() => setMarginPreset(mp)}
                    style={{
                      textAlign: 'left',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      border:
                        marginPreset === mp ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                      background:
                        marginPreset === mp ? 'rgba(56, 189, 248, 0.14)' : 'var(--bg-card)',
                      color: marginPreset === mp ? '#38bdf8' : 'var(--text-main)',
                      fontSize: '0.83rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {mp === 'normal'
                      ? t('marginNormal')
                      : mp === 'narrow'
                        ? t('marginNarrow')
                        : t('marginWide')}
                  </button>
                ))}
              </div>
            </div>

            {/* Typography + Page Numbers */}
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
                    marginBottom: '8px',
                  }}
                >
                  {t('fontStyleLabel')}
                </div>
                <select
                  value={fontPreset}
                  onChange={(e) => setFontPreset(e.target.value as FontPreset)}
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
                  <option value="sans">{t('fontSans')}</option>
                  <option value="serif">{t('fontSerif')}</option>
                  <option value="mono">{t('fontMono')}</option>
                </select>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.83rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-card)',
                }}
              >
                <input
                  type="checkbox"
                  checked={includePageNumbers}
                  onChange={(e) => setIncludePageNumbers(e.target.checked)}
                />
                <span>{t('pageNumbersLabel')}</span>
              </label>
            </div>

            {/* PDF Output Mode + Action */}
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
                    marginBottom: '8px',
                  }}
                >
                  {t('engineLabel')}
                </div>
                <select
                  value={engineMode}
                  onChange={(e) => setEngineMode(e.target.value as PdfEngineMode)}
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
                  <option value="auto">{t('engineAuto')}</option>
                  <option value="vector">{t('engineVector')}</option>
                  <option value="visual">{t('engineVisual')}</option>
                </select>
              </div>

              {pdfBlobUrl ? (
                <a
                  href={pdfBlobUrl}
                  download={downloadFileName}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: '#16a34a',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '7px',
                  }}
                >
                  <Download size={16} />
                  {t('downloadPdfBtn')}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isWorking}
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: isWorking ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '7px',
                  }}
                >
                  {isWorking ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      {t('convertingBtn')}
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      {t('selectWordBtn')}
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#fca5a5',
                fontSize: '0.85rem',
                marginBottom: '14px',
              }}
            >
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Working Status */}
          {isWorking && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '12px',
                borderRadius: '12px',
                background: 'rgba(56, 189, 248, 0.1)',
                border: '1px solid rgba(56, 189, 248, 0.3)',
                color: '#7dd3fc',
                fontSize: '0.86rem',
                fontWeight: 600,
                marginBottom: '14px',
              }}
            >
              <Loader2 size={16} className="animate-spin" />
              <span>{t('buildingPdfStatus')}</span>
            </div>
          )}

          {/* Summary Stats + Action Bar */}
          {parsedDoc && pdfBlobUrl && !isWorking && (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: '10px',
                  marginBottom: '14px',
                }}
              >
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {t('statPages')}
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{totalPdfPages}</div>
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {t('statWords')}
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                    {parsedDoc.wordCount.toLocaleString()}
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {t('statPdfSize')}
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                    {formatBytes(pdfByteSize)}
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {t('statOutputType')}
                  </div>
                  <div
                    style={{
                      fontSize: '0.92rem',
                      fontWeight: 700,
                      color: usedEngine === 'vector' ? '#34d399' : '#38bdf8',
                    }}
                  >
                    {usedEngine === 'vector' ? t('statVectorLabel') : t('statVisualLabel')}
                  </div>
                </div>
              </div>

              {autoSwitchedUnicode && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    background: 'rgba(56, 189, 248, 0.1)',
                    border: '1px solid rgba(56, 189, 248, 0.28)',
                    color: '#7dd3fc',
                    fontSize: '0.82rem',
                    marginBottom: '14px',
                  }}
                >
                  <CheckCircle2 size={15} />
                  <span>{t('unicodeNotice')}</span>
                </div>
              )}

              {/* Primary Export Row */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '10px',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '16px',
                  padding: '12px',
                  borderRadius: '12px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  <strong style={{ color: 'var(--text-main)' }}>{downloadFileName}</strong> —{' '}
                  {t('readyHint')}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <a
                    href={pdfBlobUrl}
                    download={downloadFileName}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '10px 18px',
                      borderRadius: '10px',
                      background: '#16a34a',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      textDecoration: 'none',
                    }}
                  >
                    <Download size={16} />
                    {t('downloadPdfBtn')}
                  </a>

                  <button
                    type="button"
                    onClick={handleReset}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={15} />
                    {t('resetBtn')}
                  </button>
                </div>
              </div>

              {/* Pixel-Exact Rendered PDF Page Previews */}
              {previews.length > 0 && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '10px',
                    }}
                  >
                    <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>
                      {t('previewTitle')}
                    </h2>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t('previewHint')}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                      gap: '14px',
                    }}
                  >
                    {previews.map((pv) => (
                      <div
                        key={pv.pageNumber}
                        style={{
                          padding: '10px',
                          borderRadius: '12px',
                          background: 'var(--bg-main)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div
                          style={{
                            borderRadius: '6px',
                            overflow: 'hidden',
                            background: '#ffffff',
                            boxShadow: '0 4px 16px rgba(0,0,0,0.22)',
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={pv.dataUrl}
                            alt={`${t('pageBadge')} ${pv.pageNumber}`}
                            style={{ width: '100%', height: 'auto', display: 'block' }}
                          />
                        </div>
                        <div
                          style={{
                            marginTop: '7px',
                            textAlign: 'center',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: 'var(--text-muted)',
                          }}
                        >
                          {t('pageBadge')} {pv.pageNumber} / {totalPdfPages}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Cross-Links to Companion Private PDF Tools */}
        <div
          style={{
            marginTop: 'var(--space-6)',
            padding: '16px',
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div
            style={{
              fontSize: '0.86rem',
              fontWeight: 700,
              color: 'var(--text-muted)',
              marginBottom: '10px',
            }}
          >
            {t('morePdfToolsTitle')}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '10px',
            }}
          >
            <Link
              prefetch={false}
              href="/tools/pdf-to-word-converter"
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
              <span>{t('linkPdfToWord')}</span>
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
              href="/tools/image-to-pdf"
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
              <span>{t('linkImageToPdf')}</span>
              <ArrowRight size={15} color="#38bdf8" />
            </Link>
          </div>
        </div>

        {/* Human-Written SEO Content & FAQs */}
        <div style={{ marginTop: 'var(--space-10)' }}>
          <NextStepTools currentSlug="word-to-pdf-converter" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="word-to-pdf-converter"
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
