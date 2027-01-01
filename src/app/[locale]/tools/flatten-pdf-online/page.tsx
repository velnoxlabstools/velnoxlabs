'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  FlattenMode,
  ColorConversionMode,
  BlankSensitivityPreset,
  LoadedFlattenPdfData,
  FlattenExportResult,
  isPageConsideredBlank,
  applyColorFilterToCanvas,
  loadPdfForFlatten,
  exportFlattenedPdf,
} from './flattenPdfEngine';
import {
  Upload,
  Download,
  FileText,
  ShieldCheck,
  Layers,
  Contrast,
  Droplets,
  Trash2,
  Loader2,
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Sparkles,
  FileCheck2,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'document';
}

export default function FlattenPdfOnlinePage() {
  const t = useTranslations('ToolUI.flattenPdfOnline');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pdfData, setPdfData] = useState<LoadedFlattenPdfData | null>(null);
  const [currentPageIdx, setCurrentPageIdx] = useState<number>(0);

  const [flattenMode, setFlattenMode] = useState<FlattenMode>('full-raster');
  const [colorMode, setColorMode] = useState<ColorConversionMode>('original');
  const [inkSaveStrength, setInkSaveStrength] = useState<number>(35);
  const [bwThreshold, setBwThreshold] = useState<number>(178);
  const [dpi, setDpi] = useState<150 | 200 | 240>(200);
  const [jpegQuality, setJpegQuality] = useState<number>(0.88);
  const [stripMetadata, setStripMetadata] = useState<boolean>(true);

  const [blankPreset, setBlankPreset] = useState<BlankSensitivityPreset>('balanced');
  const [removePageIndices, setRemovePageIndices] = useState<Set<number>>(new Set());

  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ cur: number; tot: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [exportResult, setExportResult] = useState<FlattenExportResult | null>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const exportUrlRef = useRef<string | null>(null);

  const revokeExportUrl = useCallback(() => {
    if (exportUrlRef.current) {
      URL.revokeObjectURL(exportUrlRef.current);
      exportUrlRef.current = null;
    }
    setExportUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      revokeExportUrl();
    };
  }, [revokeExportUrl]);

  const recomputeAutoBlanks = useCallback(
    (data: LoadedFlattenPdfData | null, preset: BlankSensitivityPreset): Set<number> => {
      const next = new Set<number>();
      if (!data || preset === 'off') return next;
      const candidateRemovals: number[] = [];
      for (const pg of data.pages) {
        if (isPageConsideredBlank(pg, preset)) {
          candidateRemovals.push(pg.pageIndex);
        }
      }
      // Keep at least 1 page if a PDF is entirely blank so export stays valid
      if (candidateRemovals.length < data.pageCount) {
        candidateRemovals.forEach((idx) => next.add(idx));
      } else if (candidateRemovals.length > 1) {
        candidateRemovals.slice(1).forEach((idx) => next.add(idx));
      }
      return next;
    },
    []
  );

  const handleBlankPresetChange = (nextPreset: BlankSensitivityPreset) => {
    setBlankPreset(nextPreset);
    setRemovePageIndices(recomputeAutoBlanks(pdfData, nextPreset));
  };

  const toggleRemovePage = (pageIndex: number) => {
    if (!pdfData) return;
    setRemovePageIndices((prev) => {
      const next = new Set(prev);
      if (next.has(pageIndex)) {
        next.delete(pageIndex);
      } else {
        if (next.size + 1 >= pdfData.pageCount) return prev;
        next.add(pageIndex);
      }
      return next;
    });
  };

  const handleFilePick = async (file?: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg(t('errInvalidPdf'));
      return;
    }
    revokeExportUrl();
    setExportResult(null);
    setErrorMsg(null);
    setSelectedFile(file);
    setIsLoadingPdf(true);

    try {
      const loaded = await loadPdfForFlatten(file);
      setPdfData(loaded);
      setCurrentPageIdx(0);
      setRemovePageIndices(recomputeAutoBlanks(loaded, blankPreset));
    } catch {
      setErrorMsg(t('errInvalidPdf'));
      setSelectedFile(null);
      setPdfData(null);
      setRemovePageIndices(new Set());
    } finally {
      setIsLoadingPdf(false);
    }
  };

  const currentPage = pdfData?.pages[currentPageIdx] || null;

  // Render instant interactive preview canvas with active Color / Grayscale / Ink-Saver filter
  useEffect(() => {
    if (!currentPage || !previewCanvasRef.current) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled || !previewCanvasRef.current) return;
      const cvs = previewCanvasRef.current;
      cvs.width = img.naturalWidth || 400;
      cvs.height = img.naturalHeight || 520;
      const ctx = cvs.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, cvs.width, cvs.height);
      ctx.drawImage(img, 0, 0, cvs.width, cvs.height);
      applyColorFilterToCanvas(cvs, colorMode, inkSaveStrength, bwThreshold);
    };
    img.src = currentPage.previewDataUrl;
    return () => {
      cancelled = true;
    };
  }, [currentPage, colorMode, inkSaveStrength, bwThreshold]);

  const applyWorkflowPreset = (preset: 'court' | 'vector-forms' | 'ink-saver' | 'bw-clean') => {
    revokeExportUrl();
    setExportResult(null);
    if (preset === 'court') {
      setFlattenMode('full-raster');
      setColorMode('original');
      setDpi(200);
      setJpegQuality(0.88);
      setStripMetadata(true);
      handleBlankPresetChange('balanced');
    } else if (preset === 'vector-forms') {
      setFlattenMode('vector-forms');
      setColorMode('original');
      setStripMetadata(true);
      handleBlankPresetChange('strict');
    } else if (preset === 'ink-saver') {
      setFlattenMode('full-raster');
      setColorMode('ink-saver');
      setInkSaveStrength(35);
      setDpi(150);
      setJpegQuality(0.82);
      handleBlankPresetChange('balanced');
    } else {
      setFlattenMode('full-raster');
      setColorMode('high-contrast-bw');
      setBwThreshold(178);
      setDpi(200);
      setJpegQuality(0.85);
      handleBlankPresetChange('balanced');
    }
  };

  const handleExport = async () => {
    if (!pdfData) return;
    revokeExportUrl();
    setExportResult(null);
    setErrorMsg(null);
    setIsProcessing(true);
    const totalToProcess = Math.max(1, pdfData.pageCount - removePageIndices.size);
    setProgress({ cur: 0, tot: totalToProcess });

    try {
      const res = await exportFlattenedPdf(pdfData, {
        flattenMode,
        colorMode,
        inkSaveStrength,
        bwThreshold,
        dpi,
        jpegQuality,
        removePageIndices,
        stripMetadata,
        onProgress: (cur, tot) => setProgress({ cur, tot }),
      });
      const blob = new Blob([res.pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      exportUrlRef.current = url;
      setExportUrl(url);
      setExportResult(res);
    } catch {
      setErrorMsg(t('errExportFailed'));
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const handleReset = () => {
    revokeExportUrl();
    setSelectedFile(null);
    setPdfData(null);
    setExportResult(null);
    setErrorMsg(null);
    setProgress(null);
    setRemovePageIndices(new Set());
    setCurrentPageIdx(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const keptCount = pdfData ? Math.max(1, pdfData.pageCount - removePageIndices.size) : 0;
  const isCurrentFlaggedRemove = currentPage ? removePageIndices.has(currentPage.pageIndex) : false;
  const needsRasterize = flattenMode === 'full-raster' || colorMode !== 'original';

  const downloadFileName = selectedFile
    ? `${stripPdfExt(selectedFile.name)}-${colorMode === 'ink-saver' ? 'ink-saver' : colorMode === 'grayscale' ? 'grayscale' : colorMode === 'high-contrast-bw' ? 'bw' : 'flattened'}.pdf`
    : 'flattened.pdf';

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

        {/* Trust + Court/Ink Badges */}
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
            {t('featureBadge')}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          style={{ display: 'none' }}
          onChange={(e) => {
            void handleFilePick(e.target.files?.[0]);
          }}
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
              padding: selectedFile ? '14px 16px' : '34px 18px',
              borderRadius: '14px',
              border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
              background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
              textAlign: 'center',
              cursor: 'pointer',
              marginBottom: pdfData ? '16px' : 0,
            }}
          >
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
            ) : selectedFile && pdfData ? (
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
                    <div
                      style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-main)' }}
                    >
                      {selectedFile.name}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t('fileSelectedSummary', {
                        pages: pdfData.pageCount,
                        size: formatBytes(selectedFile.size),
                      })}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleReset();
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

          {pdfData && currentPage && (
            <>
              {/* Detected AcroForm Notification */}
              {pdfData.hasFormFields && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    background: 'rgba(56, 189, 248, 0.1)',
                    border: '1px solid rgba(56, 189, 248, 0.28)',
                    color: '#38bdf8',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    marginBottom: '12px',
                  }}
                >
                  <FileCheck2 size={16} />
                  <span>{t('formFieldsDetected', { count: pdfData.formFieldCount })}</span>
                </div>
              )}

              {/* 1-Click Presets */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  marginBottom: '16px',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#38bdf8',
                    marginRight: '4px',
                  }}
                >
                  <Sparkles size={14} />
                  {t('quickPresetsTitle')}:
                </span>
                {(
                  [
                    { id: 'court', label: t('presetCourtFlatten') },
                    { id: 'vector-forms', label: t('presetVectorForms') },
                    { id: 'ink-saver', label: t('presetInkSaver') },
                    { id: 'bw-clean', label: t('presetBwPrint') },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyWorkflowPreset(p.id)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '8px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Controls + Live Preview Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
                  gap: '18px',
                  alignItems: 'start',
                }}
              >
                {/* Left Column: Controls */}
                <div style={{ display: 'grid', gap: '14px' }}>
                  {/* 1. Color & Ink-Saver Filter */}
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: '14px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontWeight: 800,
                        fontSize: '0.88rem',
                      }}
                    >
                      <Droplets size={16} color="#38bdf8" />
                      <span>{t('colorSectionTitle')}</span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      {(
                        [
                          { id: 'original', title: t('colorOrigTitle'), desc: t('colorOrigDesc') },
                          { id: 'grayscale', title: t('colorGrayTitle'), desc: t('colorGrayDesc') },
                          { id: 'ink-saver', title: t('colorInkTitle'), desc: t('colorInkDesc') },
                          {
                            id: 'high-contrast-bw',
                            title: t('colorBwTitle'),
                            desc: t('colorBwDesc'),
                          },
                        ] as Array<{ id: ColorConversionMode; title: string; desc: string }>
                      ).map((opt) => {
                        const active = colorMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setColorMode(opt.id)}
                            style={{
                              textAlign: 'left',
                              padding: '9px 10px',
                              borderRadius: '10px',
                              cursor: 'pointer',
                              background: active ? 'rgba(37, 99, 235, 0.18)' : 'var(--bg-card)',
                              border: active
                                ? '1px solid #38bdf8'
                                : '1px solid var(--border-color)',
                              color: 'var(--text-main)',
                            }}
                          >
                            <div
                              style={{
                                fontWeight: 700,
                                fontSize: '0.8rem',
                                color: active ? '#38bdf8' : 'var(--text-main)',
                              }}
                            >
                              {opt.title}
                            </div>
                            <div
                              style={{
                                fontSize: '0.7rem',
                                color: 'var(--text-muted)',
                                marginTop: '2px',
                              }}
                            >
                              {opt.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {colorMode === 'ink-saver' && (
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            marginBottom: '4px',
                          }}
                        >
                          <span>{t('inkSaveStrengthLabel', { pct: inkSaveStrength })}</span>
                        </div>
                        <input
                          type="range"
                          min={15}
                          max={55}
                          value={inkSaveStrength}
                          onChange={(e) => setInkSaveStrength(Number(e.target.value))}
                          style={{ width: '100%', accentColor: '#38bdf8' }}
                        />
                      </div>
                    )}

                    {colorMode === 'high-contrast-bw' && (
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            marginBottom: '4px',
                          }}
                        >
                          <span>{t('bwThresholdLabel', { val: bwThreshold })}</span>
                        </div>
                        <input
                          type="range"
                          min={125}
                          max={225}
                          value={bwThreshold}
                          onChange={(e) => setBwThreshold(Number(e.target.value))}
                          style={{ width: '100%', accentColor: '#38bdf8' }}
                        />
                      </div>
                    )}
                  </div>

                  {/* 2. Flatten Behavior & Resolution */}
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: '14px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontWeight: 800,
                        fontSize: '0.88rem',
                      }}
                    >
                      <Layers size={16} color="#38bdf8" />
                      <span>{t('flattenSectionTitle')}</span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setFlattenMode('full-raster');
                        }}
                        style={{
                          textAlign: 'left',
                          padding: '9px 10px',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          background: needsRasterize ? 'rgba(37, 99, 235, 0.18)' : 'var(--bg-card)',
                          border: needsRasterize
                            ? '1px solid #38bdf8'
                            : '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            color: needsRasterize ? '#38bdf8' : 'var(--text-main)',
                          }}
                        >
                          {t('flattenFullTitle')}
                        </div>
                        <div
                          style={{
                            fontSize: '0.7rem',
                            color: 'var(--text-muted)',
                            marginTop: '2px',
                          }}
                        >
                          {t('flattenFullDesc')}
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={colorMode !== 'original'}
                        onClick={() => setFlattenMode('vector-forms')}
                        style={{
                          textAlign: 'left',
                          padding: '9px 10px',
                          borderRadius: '10px',
                          cursor: colorMode !== 'original' ? 'not-allowed' : 'pointer',
                          opacity: colorMode !== 'original' ? 0.55 : 1,
                          background: !needsRasterize
                            ? 'rgba(37, 99, 235, 0.18)'
                            : 'var(--bg-card)',
                          border: !needsRasterize
                            ? '1px solid #38bdf8'
                            : '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            color: !needsRasterize ? '#38bdf8' : 'var(--text-main)',
                          }}
                        >
                          {t('flattenVectorTitle')}
                        </div>
                        <div
                          style={{
                            fontSize: '0.7rem',
                            color: 'var(--text-muted)',
                            marginTop: '2px',
                          }}
                        >
                          {t('flattenVectorDesc')}
                        </div>
                      </button>
                    </div>

                    {needsRasterize && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <div>
                          <label
                            style={{
                              display: 'block',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              marginBottom: '4px',
                            }}
                          >
                            {t('dpiLabel')}
                          </label>
                          <div style={{ display: 'flex', gap: '5px' }}>
                            {([150, 200, 240] as const).map((val) => (
                              <button
                                key={val}
                                type="button"
                                onClick={() => setDpi(val)}
                                style={{
                                  flex: 1,
                                  padding: '6px 4px',
                                  borderRadius: '7px',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  background:
                                    dpi === val ? 'rgba(56, 189, 248, 0.18)' : 'var(--bg-card)',
                                  border:
                                    dpi === val
                                      ? '1px solid #38bdf8'
                                      : '1px solid var(--border-color)',
                                  color: dpi === val ? '#38bdf8' : 'var(--text-main)',
                                }}
                              >
                                {val}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label
                            style={{
                              display: 'block',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              marginBottom: '4px',
                            }}
                          >
                            {t('qualityLabel', { pct: Math.round(jpegQuality * 100) })}
                          </label>
                          <input
                            type="range"
                            min={72}
                            max={95}
                            value={Math.round(jpegQuality * 100)}
                            onChange={(e) => setJpegQuality(Number(e.target.value) / 100)}
                            style={{ width: '100%', marginTop: '6px', accentColor: '#38bdf8' }}
                          />
                        </div>
                      </div>
                    )}

                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        paddingTop: '4px',
                      }}
                    >
                      <span>{t('stripMetadataLabel')}</span>
                      <input
                        type="checkbox"
                        checked={stripMetadata}
                        onChange={(e) => setStripMetadata(e.target.checked)}
                        style={{ width: '16px', height: '16px', accentColor: '#38bdf8' }}
                      />
                    </label>
                  </div>

                  {/* 3. Auto Blank Page Detector */}
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: '14px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontWeight: 800,
                          fontSize: '0.88rem',
                        }}
                      >
                        <Trash2 size={16} color="#f59e0b" />
                        <span>{t('blankSectionTitle')}</span>
                      </div>
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background:
                            removePageIndices.size > 0
                              ? 'rgba(245, 158, 11, 0.16)'
                              : 'rgba(16, 185, 129, 0.14)',
                          color: removePageIndices.size > 0 ? '#fbbf24' : '#34d399',
                        }}
                      >
                        {t('blankFlaggedBadge', {
                          rm: removePageIndices.size,
                          keep: keptCount,
                        })}
                      </span>
                    </div>

                    <div
                      style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}
                    >
                      {(
                        [
                          { id: 'off', label: t('blankOff') },
                          { id: 'strict', label: t('blankStrict') },
                          { id: 'balanced', label: t('blankBalanced') },
                          { id: 'aggressive', label: t('blankAggressive') },
                        ] as Array<{ id: BlankSensitivityPreset; label: string }>
                      ).map((bp) => {
                        const active = blankPreset === bp.id;
                        return (
                          <button
                            key={bp.id}
                            type="button"
                            onClick={() => handleBlankPresetChange(bp.id)}
                            style={{
                              padding: '7px 4px',
                              borderRadius: '8px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              background: active ? 'rgba(245, 158, 11, 0.16)' : 'var(--bg-card)',
                              border: active
                                ? '1px solid #f59e0b'
                                : '1px solid var(--border-color)',
                              color: active ? '#fbbf24' : 'var(--text-main)',
                            }}
                          >
                            {bp.label}
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {t('blankHelpText')}
                    </div>
                  </div>
                </div>

                {/* Right Column: Live Filtered Canvas Preview + Export */}
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontWeight: 700,
                        fontSize: '0.88rem',
                      }}
                    >
                      <Contrast size={16} color="#38bdf8" />
                      <span>{t('previewHeader')}</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        disabled={currentPageIdx <= 0}
                        onClick={() => setCurrentPageIdx((i) => Math.max(0, i - 1))}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          padding: '5px 9px',
                          borderRadius: '8px',
                          background: 'var(--bg-main)',
                          border: '1px solid var(--border-color)',
                          color: currentPageIdx <= 0 ? 'var(--text-muted)' : 'var(--text-main)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: currentPageIdx <= 0 ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <ChevronLeft size={14} />
                        {t('prevPageBtn')}
                      </button>

                      <span style={{ fontSize: '0.8rem', fontWeight: 700, padding: '0 4px' }}>
                        {t('pageIndicator', {
                          cur: currentPage.pageNumber,
                          tot: pdfData.pageCount,
                        })}
                      </span>

                      <button
                        type="button"
                        disabled={currentPageIdx >= pdfData.pageCount - 1}
                        onClick={() =>
                          setCurrentPageIdx((i) => Math.min(pdfData.pageCount - 1, i + 1))
                        }
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          padding: '5px 9px',
                          borderRadius: '8px',
                          background: 'var(--bg-main)',
                          border: '1px solid var(--border-color)',
                          color:
                            currentPageIdx >= pdfData.pageCount - 1
                              ? 'var(--text-muted)'
                              : 'var(--text-main)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor:
                            currentPageIdx >= pdfData.pageCount - 1 ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {t('nextPageBtn')}
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Ink density & manual toggle bar for inspected page */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '8px',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      fontSize: '0.78rem',
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                      {t('inkCoverageInfo', { pct: currentPage.inkPercent.toFixed(2) })}
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleRemovePage(currentPage.pageIndex)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '7px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        background: isCurrentFlaggedRemove
                          ? 'rgba(239, 68, 68, 0.18)'
                          : 'rgba(16, 185, 129, 0.15)',
                        border: isCurrentFlaggedRemove
                          ? '1px solid rgba(239, 68, 68, 0.5)'
                          : '1px solid rgba(16, 185, 129, 0.45)',
                        color: isCurrentFlaggedRemove ? '#fca5a5' : '#34d399',
                      }}
                    >
                      {isCurrentFlaggedRemove ? t('statusMarkedDelete') : t('statusKeepingPage')}
                    </button>
                  </div>

                  {/* Canvas Live Filter Preview */}
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '14px',
                      background: '#0b1220',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      justifyContent: 'center',
                      position: 'relative',
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        maxWidth: '480px',
                        borderRadius: '4px',
                        overflow: 'hidden',
                        boxShadow: '0 10px 26px rgba(0,0,0,0.45)',
                        background: '#ffffff',
                        opacity: isCurrentFlaggedRemove ? 0.42 : 1,
                      }}
                    >
                      <canvas
                        ref={previewCanvasRef}
                        style={{ width: '100%', height: 'auto', display: 'block' }}
                      />
                    </div>
                  </div>

                  {/* Action Export Button */}
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void handleExport()}
                    style={{
                      width: '100%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      padding: '13px 18px',
                      borderRadius: '12px',
                      background: isProcessing ? 'rgba(56, 189, 248, 0.28)' : '#2563eb',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '0.96rem',
                      border: 'none',
                      cursor: isProcessing ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {isProcessing && progress ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        <span>
                          {t('processingProgress', { cur: progress.cur, tot: progress.tot })}
                        </span>
                      </>
                    ) : (
                      <>
                        <Layers size={18} />
                        <span>{t('applyExportBtn')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* All-Pages Interactive Blank Page Grid */}
              <div
                style={{
                  marginTop: '18px',
                  paddingTop: '14px',
                  borderTop: '1px solid var(--border-color)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                    marginBottom: '10px',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-main)' }}>
                    {t('pageGridTitle', { total: pdfData.pageCount })}
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setBlankPreset('off');
                        setRemovePageIndices(new Set());
                      }}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '8px',
                        background: 'var(--bg-main)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-main)',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {t('keepAllBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const targetPreset = blankPreset === 'off' ? 'balanced' : blankPreset;
                        setBlankPreset(targetPreset);
                        setRemovePageIndices(recomputeAutoBlanks(pdfData, targetPreset));
                      }}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '8px',
                        background: 'rgba(245, 158, 11, 0.14)',
                        border: '1px solid rgba(245, 158, 11, 0.4)',
                        color: '#fbbf24',
                        fontSize: '0.76rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {t('reDetectBlanksBtn')}
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))',
                    gap: '10px',
                  }}
                >
                  {pdfData.pages.map((pg) => {
                    const flagged = removePageIndices.has(pg.pageIndex);
                    const isFocused = currentPageIdx === pg.pageIndex;
                    return (
                      <div
                        key={pg.pageIndex}
                        style={{
                          borderRadius: '10px',
                          padding: '6px',
                          background: flagged ? 'rgba(239, 68, 68, 0.1)' : 'var(--bg-main)',
                          border: isFocused
                            ? '2px solid #38bdf8'
                            : flagged
                              ? '1px solid rgba(239, 68, 68, 0.45)'
                              : '1px solid var(--border-color)',
                          display: 'grid',
                          gap: '5px',
                        }}
                      >
                        <div
                          onClick={() => setCurrentPageIdx(pg.pageIndex)}
                          style={{
                            cursor: 'pointer',
                            borderRadius: '6px',
                            overflow: 'hidden',
                            background: '#ffffff',
                            opacity: flagged ? 0.38 : 1,
                            position: 'relative',
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={pg.previewDataUrl}
                            alt={`Page ${pg.pageNumber}`}
                            style={{ width: '100%', display: 'block' }}
                          />
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            fontSize: '0.7rem',
                          }}
                        >
                          <span style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                            #{pg.pageNumber}
                          </span>
                          <span
                            style={{ color: pg.inkPercent < 0.4 ? '#fbbf24' : 'var(--text-muted)' }}
                          >
                            {pg.inkPercent.toFixed(1)}%
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleRemovePage(pg.pageIndex)}
                          style={{
                            width: '100%',
                            padding: '4px 6px',
                            borderRadius: '6px',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            background: flagged ? 'rgba(239, 68, 68, 0.2)' : 'var(--bg-card)',
                            border: flagged
                              ? '1px solid rgba(239, 68, 68, 0.45)'
                              : '1px solid var(--border-color)',
                            color: flagged ? '#fca5a5' : 'var(--text-main)',
                          }}
                        >
                          {flagged ? t('gridChipDelete') : t('gridChipKeep')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Verified Result Banner */}
        {exportResult && exportUrl && (
          <div
            style={{
              marginTop: '18px',
              padding: '18px',
              borderRadius: '18px',
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              display: 'grid',
              gap: '14px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontWeight: 800,
                    fontSize: '1.02rem',
                    color: '#34d399',
                    marginBottom: '4px',
                  }}
                >
                  <CheckCircle2 size={19} />
                  <span>{t('resultReadyTitle')}</span>
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-main)' }}>
                  {t('resultReadySummary', {
                    outPages: exportResult.outputPageCount,
                    removed: exportResult.removedPagesCount,
                    origSize: formatBytes(exportResult.originalBytesLength),
                    outSize: formatBytes(exportResult.pdfBytes.byteLength),
                  })}
                </div>
              </div>

              <a
                href={exportUrl}
                download={downloadFileName}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '12px 20px',
                  borderRadius: '11px',
                  background: '#10b981',
                  color: '#052e16',
                  fontWeight: 800,
                  fontSize: '0.92rem',
                  textDecoration: 'none',
                }}
              >
                <Download size={18} />
                <span>{t('downloadBtn')}</span>
              </a>
            </div>

            {exportResult.previewThumbDataUrls.length > 0 && (
              <div>
                <div
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    marginBottom: '8px',
                  }}
                >
                  {t('outputThumbsTitle')}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
                    gap: '10px',
                  }}
                >
                  {exportResult.previewThumbDataUrls.map((src, idx) => (
                    <div
                      key={idx}
                      style={{
                        borderRadius: '8px',
                        overflow: 'hidden',
                        background: '#ffffff',
                        border: '1px solid var(--border-color)',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Output page ${idx + 1}`}
                        style={{ width: '100%', display: 'block' }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Related Tools Cross-Links */}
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
                { href: '/tools/pdf-scan-cleaner', label: t('linkScanCleaner') },
                { href: '/tools/pdf-editor-sign-fill', label: t('linkFillSign') },
                { href: '/tools/pdf-watermark-page-numbers', label: t('linkWatermarkBates') },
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

        {/* Human-Written SEO Content & FAQs */}
        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="flatten-pdf-online"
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
