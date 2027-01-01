'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  OutputImageFormat,
  DpiPreset,
  TargetSizeKb,
  LoadedPdfImagesSource,
  ConvertedPageImage,
  parsePageRangeText,
  loadPdfForImageConversion,
  convertPdfPagesToImages,
  buildImagesZipArchive,
} from './pdfToImageEngine';
import {
  Upload,
  Download,
  FileText,
  ShieldCheck,
  Sparkles,
  RotateCcw,
  Loader2,
  AlertCircle,
  ArrowRight,
  Check,
  Archive,
  Smartphone,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'pdf-images';
}

export default function PdfToImagePage() {
  const t = useTranslations('ToolUI.pdfToImageOnline');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pdfSource, setPdfSource] = useState<LoadedPdfImagesSource | null>(null);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [rangeInput, setRangeInput] = useState<string>('');

  const [format, setFormat] = useState<OutputImageFormat>('jpeg');
  const [dpi, setDpi] = useState<DpiPreset>(150);
  const [qualityPct, setQualityPct] = useState<number>(92);
  const [targetMaxKb, setTargetMaxKb] = useState<TargetSizeKb>(0);
  const [transparentPngBg, setTransparentPngBg] = useState<boolean>(false);

  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isConverting, setIsConverting] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ cur: number; tot: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [convertedImages, setConvertedImages] = useState<ConvertedPageImage[]>([]);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const objectUrlsRef = useRef<string[]>([]);

  const revokeConvertedUrls = useCallback(() => {
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      revokeConvertedUrls();
    };
  }, [revokeConvertedUrls]);

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    revokeConvertedUrls();
    setConvertedImages([]);
    setErrorMsg(null);
    setSelectedFile(file);
    setIsLoadingPdf(true);

    try {
      const loaded = await loadPdfForImageConversion(file);
      setPdfSource(loaded);
      const all = Array.from({ length: loaded.pageCount }, (_, i) => i + 1);
      setSelectedPages(all);
      setRangeInput('');
    } catch {
      setPdfSource(null);
      setErrorMsg(t('errLoadFailed'));
    } finally {
      setIsLoadingPdf(false);
    }
  };

  const togglePage = (pageNum: number) => {
    setSelectedPages((prev) =>
      prev.includes(pageNum)
        ? prev.filter((p) => p !== pageNum)
        : [...prev, pageNum].sort((a, b) => a - b)
    );
  };

  const handleApplyRange = () => {
    if (!pdfSource) return;
    const parsed = parsePageRangeText(rangeInput, pdfSource.pageCount);
    setSelectedPages(parsed);
  };

  const handleConvert = async () => {
    if (!pdfSource || selectedPages.length === 0) return;
    revokeConvertedUrls();
    setConvertedImages([]);
    setErrorMsg(null);
    setIsConverting(true);
    setProgress({ cur: 0, tot: selectedPages.length });

    try {
      const out = await convertPdfPagesToImages(
        pdfSource.pdfBytes,
        pdfSource.fileName,
        selectedPages,
        {
          format,
          dpi,
          quality: qualityPct / 100,
          targetMaxKb,
          transparentPngBg,
          onProgress: (cur, tot) => setProgress({ cur, tot }),
        }
      );
      objectUrlsRef.current = out.map((o) => o.objectUrl);
      setConvertedImages(out);
    } catch {
      setErrorMsg(t('errConvertFailed'));
    } finally {
      setIsConverting(false);
      setProgress(null);
    }
  };

  const handleDownloadZip = async () => {
    if (convertedImages.length === 0) return;
    setIsZipping(true);
    try {
      const zipBlob = await buildImagesZipArchive(convertedImages);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stripPdfExt(pdfSource?.fileName || 'pdf')}-images.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } finally {
      setIsZipping(false);
    }
  };

  const handleReset = () => {
    revokeConvertedUrls();
    setSelectedFile(null);
    setPdfSource(null);
    setSelectedPages([]);
    setRangeInput('');
    setConvertedImages([]);
    setErrorMsg(null);
    setProgress(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const totalOutputBytes = convertedImages.reduce((acc, item) => acc + item.byteSize, 0);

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

        {/* Privacy & Quality Badges */}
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
            {t('noLimitBadge')}
          </div>
        </div>

        {/* Main Card */}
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
              accept="application/pdf,.pdf"
              style={{ display: 'none' }}
              onChange={(e) => {
                void handleFilePick(e.target.files?.[0]);
              }}
            />

            {isLoadingPdf ? (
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
                <span>{t('loadingPdfStatus')}</span>
              </div>
            ) : selectedFile ? (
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
                      {pdfSource ? ` • ${pdfSource.pageCount} ${t('pagesWord')}` : ''}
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

          {/* Format, DPI & Size Controls */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))',
              gap: '12px',
              marginBottom: '16px',
            }}
          >
            {/* Format Picker */}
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
                {t('formatLabel')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {(
                  [
                    { id: 'jpeg', label: t('fmtJpg') },
                    { id: 'png', label: t('fmtPng') },
                    { id: 'webp', label: t('fmtWebp') },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFormat(item.id)}
                    style={{
                      textAlign: 'left',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      border:
                        format === item.id ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                      background:
                        format === item.id ? 'rgba(56, 189, 248, 0.14)' : 'var(--bg-card)',
                      color: format === item.id ? '#38bdf8' : 'var(--text-main)',
                      fontSize: '0.83rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* DPI / Resolution Picker */}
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
                {t('dpiLabel')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {(
                  [
                    { val: 72, label: t('dpi72') },
                    { val: 150, label: t('dpi150') },
                    { val: 300, label: t('dpi300') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setDpi(opt.val)}
                    style={{
                      textAlign: 'left',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      border:
                        dpi === opt.val ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                      background: dpi === opt.val ? 'rgba(56, 189, 248, 0.14)' : 'var(--bg-card)',
                      color: dpi === opt.val ? '#38bdf8' : 'var(--text-main)',
                      fontSize: '0.83rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quality / Target KB / Transparent PNG + Convert CTA */}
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
              {format === 'png' ? (
                <div>
                  <div
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      marginBottom: '8px',
                    }}
                  >
                    {t('pngOptionsLabel')}
                  </div>
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '8px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      fontSize: '0.81rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={transparentPngBg}
                      onChange={(e) => setTransparentPngBg(e.target.checked)}
                    />
                    <span>{t('transparentPngLabel')}</span>
                  </label>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        marginBottom: '4px',
                      }}
                    >
                      <span>{t('qualityLabel')}</span>
                      <span>{qualityPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={98}
                      value={qualityPct}
                      onChange={(e) => setQualityPct(Number(e.target.value))}
                      style={{ width: '100%' }}
                    />
                  </div>

                  <div>
                    <div
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        marginBottom: '4px',
                      }}
                    >
                      {t('targetSizeLabel')}
                    </div>
                    <select
                      value={targetMaxKb}
                      onChange={(e) => setTargetMaxKb(Number(e.target.value) as TargetSizeKb)}
                      style={{
                        width: '100%',
                        padding: '6px 8px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-card)',
                        color: 'var(--text-main)',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                      }}
                    >
                      <option value={0}>{t('sizeNoLimit')}</option>
                      <option value={100}>{t('size100kb')}</option>
                      <option value={200}>{t('size200kb')}</option>
                      <option value={500}>{t('size500kb')}</option>
                    </select>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  void handleConvert();
                }}
                disabled={!pdfSource || selectedPages.length === 0 || isConverting}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: 'none',
                  background:
                    !pdfSource || selectedPages.length === 0 || isConverting
                      ? '#334155'
                      : '#2563eb',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor:
                    !pdfSource || selectedPages.length === 0 || isConverting
                      ? 'not-allowed'
                      : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                }}
              >
                {isConverting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>
                      {progress
                        ? t('convertingProgress', { cur: progress.cur, tot: progress.tot })
                        : t('convertingBtn')}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles size={16} />
                    <span>{t('convertBtn', { count: selectedPages.length })}</span>
                  </>
                )}
              </button>
            </div>
          </div>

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

          {/* Page Picker Grid */}
          {pdfSource && (
            <div
              style={{
                padding: '12px',
                borderRadius: '12px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                marginBottom: '16px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  marginBottom: '12px',
                }}
              >
                <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>
                  {t('selectPagesHeading', {
                    selected: selectedPages.length,
                    total: pdfSource.pageCount,
                  })}
                </div>

                <div
                  style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}
                >
                  <input
                    type="text"
                    value={rangeInput}
                    onChange={(e) => setRangeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleApplyRange();
                    }}
                    placeholder={t('rangePlaceholder')}
                    style={{
                      width: '130px',
                      padding: '5px 8px',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.78rem',
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleApplyRange}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: '#38bdf8',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {t('applyRangeBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPages(Array.from({ length: pdfSource.pageCount }, (_, i) => i + 1))
                    }
                    style={{
                      padding: '5px 10px',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t('selectAllBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPages([])}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t('clearAllBtn')}
                  </button>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))',
                  gap: '10px',
                  maxHeight: '300px',
                  overflowY: 'auto',
                  paddingRight: '4px',
                }}
              >
                {pdfSource.pages.map((pg) => {
                  const isChecked = selectedPages.includes(pg.pageNumber);
                  return (
                    <button
                      key={pg.pageNumber}
                      type="button"
                      onClick={() => togglePage(pg.pageNumber)}
                      style={{
                        position: 'relative',
                        padding: '6px',
                        borderRadius: '9px',
                        border: isChecked ? '2px solid #38bdf8' : '1px solid var(--border-color)',
                        background: isChecked ? 'rgba(56, 189, 248, 0.12)' : 'var(--bg-card)',
                        cursor: 'pointer',
                        textAlign: 'center',
                        opacity: isChecked ? 1 : 0.55,
                      }}
                    >
                      <div
                        style={{
                          position: 'relative',
                          borderRadius: '5px',
                          overflow: 'hidden',
                          background: '#ffffff',
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pg.thumbDataUrl}
                          alt={`${t('pageBadge')} ${pg.pageNumber}`}
                          style={{ width: '100%', height: 'auto', display: 'block' }}
                        />
                        {isChecked && (
                          <span
                            style={{
                              position: 'absolute',
                              top: '4px',
                              right: '4px',
                              width: '18px',
                              height: '18px',
                              borderRadius: '999px',
                              background: '#2563eb',
                              color: '#ffffff',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Check size={11} />
                          </span>
                        )}
                      </div>
                      <div
                        style={{
                          marginTop: '5px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: 'var(--text-main)',
                        }}
                      >
                        {t('pageBadge')} {pg.pageNumber}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Converted Image Results & ZIP Download */}
          {convertedImages.length > 0 && (
            <div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '12px',
                  borderRadius: '12px',
                  background: 'rgba(16, 185, 129, 0.1)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  marginBottom: '14px',
                }}
              >
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#6ee7b7' }}>
                  {t('readySummary', {
                    count: convertedImages.length,
                    size: formatBytes(totalOutputBytes),
                  })}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      void handleDownloadZip();
                    }}
                    disabled={isZipping}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '9px 18px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#16a34a',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.86rem',
                      cursor: isZipping ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {isZipping ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Archive size={16} />
                    )}
                    <span>{t('downloadZipBtn')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '9px 14px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontWeight: 600,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={15} />
                    <span>{t('resetBtn')}</span>
                  </button>
                </div>
              </div>

              {/* Converted Pages Gallery */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                  gap: '14px',
                }}
              >
                {convertedImages.map((img) => (
                  <div
                    key={img.pageNumber}
                    style={{
                      padding: '10px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '8px',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          borderRadius: '7px',
                          overflow: 'hidden',
                          backgroundColor: '#ffffff',
                          backgroundImage:
                            format === 'png' && transparentPngBg
                              ? 'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)'
                              : undefined,
                          backgroundSize: '16px 16px',
                          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.objectUrl}
                          alt={img.fileName}
                          style={{ width: '100%', height: 'auto', display: 'block' }}
                        />
                      </div>

                      <div
                        style={{
                          marginTop: '8px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.78rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <strong style={{ color: 'var(--text-main)' }}>
                          {t('pageBadge')} {img.pageNumber}
                        </strong>
                        <span>
                          {img.widthPx}×{img.heightPx} • {formatBytes(img.byteSize)}
                        </span>
                      </div>
                    </div>

                    <a
                      href={img.objectUrl}
                      download={img.fileName}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '8px 12px',
                        borderRadius: '9px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        color: '#38bdf8',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        textDecoration: 'none',
                      }}
                    >
                      <Download size={14} />
                      <span>{t('downloadSingleBtn')}</span>
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Companion PDF Tool Cross-Links */}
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
          </div>
        </div>

        {/* Human-Written SEO Content & FAQs */}
        <div style={{ marginTop: 'var(--space-10)' }}>
          <NextStepTools currentSlug="pdf-to-image-online" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="pdf-to-image-online"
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
