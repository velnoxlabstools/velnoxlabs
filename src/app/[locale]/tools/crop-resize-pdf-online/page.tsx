'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  TargetPaperSize,
  CropApplyScope,
  CropPresetKind,
  NormalizedCropBox,
  LoadedCropPdfData,
  CropResizeExportResult,
  getPresetCropBox,
  loadPdfForCropResize,
  exportCroppedAndResizedPdf,
} from './cropResizePdfEngine';
import {
  Upload,
  Download,
  FileText,
  ShieldCheck,
  Crop,
  RotateCw,
  RotateCcw,
  Loader2,
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Tag,
  Maximize2,
  CheckCircle2,
  Smartphone,
} from 'lucide-react';

type HandleKind = 'move' | 'nw' | 'ne' | 'sw' | 'se';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'document';
}

function ptToInches(pt: number): string {
  return (pt / 72).toFixed(2);
}

function ptToMm(pt: number): string {
  return Math.round((pt / 72) * 25.4).toString();
}

export default function CropResizePdfPage() {
  const locale = useLocale();
  const t = useTranslations('ToolUI.cropResizePdfOnline');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pdfData, setPdfData] = useState<LoadedCropPdfData | null>(null);
  const [currentPageIdx, setCurrentPageIdx] = useState<number>(0);

  const [cropBoxesByPage, setCropBoxesByPage] = useState<Record<number, NormalizedCropBox>>({});
  const [applyScope, setApplyScope] = useState<CropApplyScope>('all');

  const [targetPaperSize, setTargetPaperSize] = useState<TargetPaperSize>(
    locale === 'en' ? 'letter' : 'a4'
  );
  const [autoRotateToFit, setAutoRotateToFit] = useState<boolean>(true);
  const [manualRotateCw, setManualRotateCw] = useState<0 | 90 | 180 | 270>(0);
  const [paddingPt, setPaddingPt] = useState<number>(0);

  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ cur: number; tot: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [exportResult, setExportResult] = useState<CropResizeExportResult | null>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const exportUrlRef = useRef<string | null>(null);

  const dragCropRef = useRef<{
    handle: HandleKind;
    startClientX: number;
    startClientY: number;
    orig: NormalizedCropBox;
  } | null>(null);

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

  const setActiveCropBox = useCallback(
    (nextBox: NormalizedCropBox, scopeOverride?: CropApplyScope) => {
      if (!pdfData) return;
      const scope = scopeOverride ?? applyScope;
      setCropBoxesByPage((prev) => {
        const next = { ...prev };
        for (let i = 0; i < pdfData.pageCount; i += 1) {
          const matches =
            scope === 'all' ||
            (scope === 'current' && i === currentPageIdx) ||
            (scope === 'odd' && i % 2 === 0) ||
            (scope === 'even' && i % 2 === 1);
          if (matches) {
            next[i] = nextBox;
          }
        }
        return next;
      });
    },
    [pdfData, applyScope, currentPageIdx]
  );

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    revokeExportUrl();
    setExportResult(null);
    setErrorMsg(null);
    setSelectedFile(file);
    setIsLoadingPdf(true);

    try {
      const loaded = await loadPdfForCropResize(file);
      const initialCrops: Record<number, NormalizedCropBox> = {};
      for (let i = 0; i < loaded.pageCount; i += 1) {
        initialCrops[i] = { normX: 0, normY: 0, normW: 1, normH: 1 };
      }
      setPdfData(loaded);
      setCropBoxesByPage(initialCrops);
      setCurrentPageIdx(0);
    } catch {
      setPdfData(null);
      setErrorMsg(t('errLoadFailed'));
    } finally {
      setIsLoadingPdf(false);
    }
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragCropRef.current;
      const frame = frameRef.current;
      if (!ds || !frame) return;

      const rect = frame.getBoundingClientRect();
      const dx = (e.clientX - ds.startClientX) / Math.max(1, rect.width);
      const dy = (e.clientY - ds.startClientY) / Math.max(1, rect.height);
      const o = ds.orig;
      const minSize = 0.06;

      let nx = o.normX;
      let ny = o.normY;
      let nw = o.normW;
      let nh = o.normH;

      if (ds.handle === 'move') {
        nx = Math.max(0, Math.min(1 - o.normW, o.normX + dx));
        ny = Math.max(0, Math.min(1 - o.normH, o.normY + dy));
      } else {
        if (ds.handle.includes('w')) {
          const right = o.normX + o.normW;
          nx = Math.max(0, Math.min(right - minSize, o.normX + dx));
          nw = right - nx;
        }
        if (ds.handle.includes('e')) {
          nw = Math.max(minSize, Math.min(1 - o.normX, o.normW + dx));
        }
        if (ds.handle.includes('n')) {
          const bottom = o.normY + o.normH;
          ny = Math.max(0, Math.min(bottom - minSize, o.normY + dy));
          nh = bottom - ny;
        }
        if (ds.handle.includes('s')) {
          nh = Math.max(minSize, Math.min(1 - o.normY, o.normH + dy));
        }
      }

      setActiveCropBox({ normX: nx, normY: ny, normW: nw, normH: nh });
    };

    const onPointerUp = () => {
      dragCropRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [setActiveCropBox]);

  const applyQuickPreset = (kind: CropPresetKind) => {
    if (!pdfData) return;
    if (kind === 'auto-ink') {
      // Apply each page's own tight ink box when scope allows per-page optimization
      if (applyScope === 'all') {
        const next: Record<number, NormalizedCropBox> = {};
        pdfData.pages.forEach((p, i) => {
          next[i] = { ...p.autoInkCrop };
        });
        setCropBoxesByPage(next);
      } else {
        const curAuto = pdfData.pages[currentPageIdx]?.autoInkCrop || {
          normX: 0.04,
          normY: 0.04,
          normW: 0.92,
          normH: 0.92,
        };
        setActiveCropBox(curAuto);
      }
      return;
    }

    const curPage = pdfData.pages[currentPageIdx];
    const box = getPresetCropBox(
      kind,
      curPage?.autoInkCrop || { normX: 0.04, normY: 0.04, normW: 0.92, normH: 0.92 }
    );
    setActiveCropBox(box);
  };

  const handleOneClickShippingLabelMode = (preset: CropPresetKind) => {
    setTargetPaperSize('label4x6');
    setAutoRotateToFit(true);
    setPaddingPt(0);
    applyQuickPreset(preset);
  };

  const handleExport = async () => {
    if (!pdfData) return;
    revokeExportUrl();
    setExportResult(null);
    setErrorMsg(null);
    setIsProcessing(true);
    setProgress({ cur: 0, tot: pdfData.pageCount });

    try {
      const res = await exportCroppedAndResizedPdf(pdfData, {
        cropBoxesByPage,
        targetPaperSize,
        autoRotateToFit,
        manualRotateCw,
        paddingPt,
        fitMode: 'contain',
        onProgress: (cur, tot) => setProgress({ cur, tot }),
      });

      const buf = new ArrayBuffer(res.pdfBytes.byteLength);
      new Uint8Array(buf).set(res.pdfBytes);
      const blob = new Blob([buf], { type: 'application/pdf' });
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
    setCropBoxesByPage({});
    setExportResult(null);
    setErrorMsg(null);
    setProgress(null);
    setManualRotateCw(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const currentPage = pdfData?.pages[currentPageIdx] || null;
  const activeCrop = cropBoxesByPage[currentPageIdx] || {
    normX: 0,
    normY: 0,
    normW: 1,
    normH: 1,
  };

  const estCroppedW = currentPage ? currentPage.visualWidthPt * activeCrop.normW : 612;
  const estCroppedH = currentPage ? currentPage.visualHeightPt * activeCrop.normH : 792;

  const downloadFileName = selectedFile
    ? `${stripPdfExt(selectedFile.name)}-${targetPaperSize === 'label4x6' ? '4x6-label' : targetPaperSize === 'keep' ? 'cropped' : targetPaperSize}.pdf`
    : 'cropped.pdf';

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '1020px',
          margin: '0 auto',
        }}
      >
        <SectionHeading as="h1" title={t('title')} subtitle={t('subtitle')} />

        {/* Privacy + iPhone Shipping Label Badges */}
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
            {t('labelReadyBadge')}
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

        {/* Workspace */}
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
              padding: selectedFile ? '15px' : '34px 18px',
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
                      {pdfData
                        ? ` • ${pdfData.pageCount} ${t('pagesWord')} • ${ptToInches(pdfData.pages[0]?.visualWidthPt || 612)}×${ptToInches(pdfData.pages[0]?.visualHeightPt || 792)} in`
                        : ''}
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

          {/* Active Editor Workspace */}
          {pdfData && currentPage && (
            <>
              {/* Quick 1-Click Presets (Shipping Labels + Auto-Crop Margins) */}
              <div
                style={{
                  padding: '12px',
                  borderRadius: '12px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  marginBottom: '14px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.79rem',
                    fontWeight: 700,
                    color: '#38bdf8',
                    marginBottom: '8px',
                  }}
                >
                  <Tag size={14} />
                  <span>{t('quickPresetsTitle')}</span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                  <button
                    type="button"
                    onClick={() => handleOneClickShippingLabelMode('auto-ink')}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '8px',
                      border:
                        targetPaperSize === 'label4x6'
                          ? '1px solid #34d399'
                          : '1px solid var(--border-color)',
                      background:
                        targetPaperSize === 'label4x6'
                          ? 'rgba(16, 185, 129, 0.14)'
                          : 'var(--bg-card)',
                      color: targetPaperSize === 'label4x6' ? '#34d399' : 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {t('presetLabel4x6Auto')}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOneClickShippingLabelMode('top-half')}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t('presetTopHalf4x6')}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOneClickShippingLabelMode('left-half')}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t('presetLeftHalf4x6')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTargetPaperSize('keep');
                      setPaddingPt(6);
                      applyQuickPreset('auto-ink');
                    }}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t('presetAutoTrimMargins')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTargetPaperSize('letter');
                      setAutoRotateToFit(false);
                      applyQuickPreset('full');
                    }}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t('presetResizeLetter')}
                  </button>

                  <button
                    type="button"
                    onClick={() => applyQuickPreset('full')}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-muted)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t('presetFullReset')}
                  </button>
                </div>
              </div>

              {/* Main 2-Column Layout: Left Cropper Canvas | Right Settings */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                  gap: '16px',
                  alignItems: 'start',
                }}
              >
                {/* Left Column: Interactive Visual Crop Frame */}
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '14px',
                    background: '#0f172a',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  {/* Page Navigation Header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '10px',
                      fontSize: '0.8rem',
                      color: '#cbd5e1',
                    }}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Crop size={14} color="#38bdf8" />
                      <span style={{ fontWeight: 700 }}>{t('dragBoxHint')}</span>
                    </div>

                    {pdfData.pageCount > 1 && (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => setCurrentPageIdx((p) => Math.max(0, p - 1))}
                          disabled={currentPageIdx === 0}
                          style={{
                            padding: '3px 6px',
                            borderRadius: '6px',
                            border: '1px solid #334155',
                            background: '#1e293b',
                            color: '#ffffff',
                            cursor: currentPageIdx === 0 ? 'not-allowed' : 'pointer',
                          }}
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <span>
                          {currentPage.pageNumber}/{pdfData.pageCount}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentPageIdx((p) => Math.min(pdfData.pageCount - 1, p + 1))
                          }
                          disabled={currentPageIdx === pdfData.pageCount - 1}
                          style={{
                            padding: '3px 6px',
                            borderRadius: '6px',
                            border: '1px solid #334155',
                            background: '#1e293b',
                            color: '#ffffff',
                            cursor:
                              currentPageIdx === pdfData.pageCount - 1 ? 'not-allowed' : 'pointer',
                          }}
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Interactive Crop Image Frame */}
                  <div
                    ref={frameRef}
                    style={{
                      position: 'relative',
                      width: '100%',
                      background: '#ffffff',
                      borderRadius: '4px',
                      overflow: 'hidden',
                      userSelect: 'none',
                      touchAction: 'none',
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={currentPage.previewDataUrl}
                      alt={`${t('pageBadge')} ${currentPage.pageNumber}`}
                      draggable={false}
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block',
                        pointerEvents: 'none',
                      }}
                    />

                    {/* Darkened masks outside crop frame */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: `${activeCrop.normY * 100}%`,
                        background: 'rgba(15, 23, 42, 0.56)',
                        pointerEvents: 'none',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: `${(activeCrop.normY + activeCrop.normH) * 100}%`,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'rgba(15, 23, 42, 0.56)',
                        pointerEvents: 'none',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: `${activeCrop.normY * 100}%`,
                        height: `${activeCrop.normH * 100}%`,
                        left: 0,
                        width: `${activeCrop.normX * 100}%`,
                        background: 'rgba(15, 23, 42, 0.56)',
                        pointerEvents: 'none',
                      }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        top: `${activeCrop.normY * 100}%`,
                        height: `${activeCrop.normH * 100}%`,
                        left: `${(activeCrop.normX + activeCrop.normW) * 100}%`,
                        right: 0,
                        background: 'rgba(15, 23, 42, 0.56)',
                        pointerEvents: 'none',
                      }}
                    />

                    {/* Draggable Crop Box & Corner Handles */}
                    <div
                      onPointerDown={(e) => {
                        if ((e.target as HTMLElement).dataset.cropHandle) return;
                        e.stopPropagation();
                        dragCropRef.current = {
                          handle: 'move',
                          startClientX: e.clientX,
                          startClientY: e.clientY,
                          orig: { ...activeCrop },
                        };
                      }}
                      style={{
                        position: 'absolute',
                        left: `${activeCrop.normX * 100}%`,
                        top: `${activeCrop.normY * 100}%`,
                        width: `${activeCrop.normW * 100}%`,
                        height: `${activeCrop.normH * 100}%`,
                        border: '2px solid #38bdf8',
                        boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.6)',
                        cursor: 'move',
                        touchAction: 'none',
                        boxSizing: 'border-box',
                      }}
                    >
                      {(
                        [
                          { h: 'nw', pos: { top: '-7px', left: '-7px', cursor: 'nwse-resize' } },
                          { h: 'ne', pos: { top: '-7px', right: '-7px', cursor: 'nesw-resize' } },
                          { h: 'sw', pos: { bottom: '-7px', left: '-7px', cursor: 'nesw-resize' } },
                          {
                            h: 'se',
                            pos: { bottom: '-7px', right: '-7px', cursor: 'nwse-resize' },
                          },
                        ] as const
                      ).map((corner) => (
                        <div
                          key={corner.h}
                          data-crop-handle={corner.h}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            dragCropRef.current = {
                              handle: corner.h,
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              orig: { ...activeCrop },
                            };
                          }}
                          style={{
                            position: 'absolute',
                            width: '15px',
                            height: '15px',
                            borderRadius: '999px',
                            background: '#38bdf8',
                            border: '2px solid #ffffff',
                            touchAction: 'none',
                            ...corner.pos,
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Cropped Selection Readout */}
                  <div
                    style={{
                      marginTop: '8px',
                      fontSize: '0.78rem',
                      color: '#94a3b8',
                      textAlign: 'center',
                    }}
                  >
                    {t('selectionSizeLabel')}: {ptToInches(estCroppedW)}×{ptToInches(estCroppedH)}{' '}
                    in ({ptToMm(estCroppedW)}×{ptToMm(estCroppedH)} mm)
                  </div>
                </div>

                {/* Right Column: Target Size, Rotation, Padding, Apply Scope, Action */}
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  {/* Output Paper Size */}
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
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        marginBottom: '8px',
                      }}
                    >
                      <Maximize2 size={14} color="#38bdf8" />
                      <span>{t('paperSizeLabel')}</span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {(
                        [
                          { id: 'label4x6', label: t('sizeLabel4x6') },
                          { id: 'letter', label: t('sizeLetter') },
                          { id: 'a4', label: t('sizeA4') },
                          { id: 'legal', label: t('sizeLegal') },
                          { id: 'keep', label: t('sizeKeepCropped') },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setTargetPaperSize(opt.id);
                            if (opt.id === 'label4x6') {
                              setPaddingPt(0);
                              setAutoRotateToFit(true);
                            }
                          }}
                          style={{
                            textAlign: 'left',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            border:
                              targetPaperSize === opt.id
                                ? '1px solid #38bdf8'
                                : '1px solid var(--border-color)',
                            background:
                              targetPaperSize === opt.id
                                ? 'rgba(56, 189, 248, 0.14)'
                                : 'var(--bg-card)',
                            color: targetPaperSize === opt.id ? '#38bdf8' : 'var(--text-main)',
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

                  {/* Scope, Rotation & Padding */}
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: '0.77rem',
                          fontWeight: 700,
                          color: 'var(--text-muted)',
                          marginBottom: '5px',
                        }}
                      >
                        {t('applyScopeLabel')}
                      </div>
                      <select
                        value={applyScope}
                        onChange={(e) => setApplyScope(e.target.value as CropApplyScope)}
                        style={{
                          width: '100%',
                          padding: '7px 9px',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-card)',
                          color: 'var(--text-main)',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                        }}
                      >
                        <option value="all">{t('scopeAll')}</option>
                        <option value="current">{t('scopeCurrent')}</option>
                        <option value="odd">{t('scopeOdd')}</option>
                        <option value="even">{t('scopeEven')}</option>
                      </select>
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '8px',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            color: 'var(--text-muted)',
                            marginBottom: '4px',
                          }}
                        >
                          {t('marginPaddingLabel')}
                        </div>
                        <select
                          value={paddingPt}
                          onChange={(e) => setPaddingPt(Number(e.target.value))}
                          style={{
                            width: '100%',
                            padding: '7px 8px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-card)',
                            color: 'var(--text-main)',
                            fontSize: '0.81rem',
                            fontWeight: 600,
                          }}
                        >
                          <option value={0}>{t('padNone')}</option>
                          <option value={14}>{t('padSmall')}</option>
                          <option value={36}>{t('padNormal')}</option>
                        </select>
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
                          {t('rotateLabel')}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setManualRotateCw((r) => ((r + 90) % 360) as 0 | 90 | 180 | 270)
                          }
                          style={{
                            width: '100%',
                            padding: '7px 8px',
                            borderRadius: '8px',
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-card)',
                            color: 'var(--text-main)',
                            fontSize: '0.81rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '5px',
                          }}
                        >
                          <RotateCw size={13} />
                          <span>{manualRotateCw}°</span>
                        </button>
                      </div>
                    </div>

                    {targetPaperSize !== 'keep' && (
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '7px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={autoRotateToFit}
                          onChange={(e) => setAutoRotateToFit(e.target.checked)}
                        />
                        <span>{t('autoRotateLabel')}</span>
                      </label>
                    )}
                  </div>

                  {/* Primary Convert Button */}
                  <button
                    type="button"
                    onClick={() => {
                      void handleExport();
                    }}
                    disabled={isProcessing}
                    style={{
                      width: '100%',
                      padding: '12px 16px',
                      borderRadius: '11px',
                      border: 'none',
                      background: isProcessing ? '#334155' : '#2563eb',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.92rem',
                      cursor: isProcessing ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>
                          {progress
                            ? t('processingProgress', { cur: progress.cur, tot: progress.tot })
                            : t('processingBtn')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={16} />
                        <span>{t('exportActionBtn')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Result Panel & Live Output Previews */}
              {exportResult && exportUrl && (
                <div
                  style={{
                    marginTop: '18px',
                    padding: '14px',
                    borderRadius: '14px',
                    background: 'rgba(16, 185, 129, 0.08)',
                    border: '1px solid rgba(16, 185, 129, 0.32)',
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
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        color: '#6ee7b7',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                      }}
                    >
                      <CheckCircle2 size={18} />
                      <span>
                        {t('resultReadySummary', {
                          pages: exportResult.pageCount,
                          widthIn: ptToInches(exportResult.firstPageWidthPt),
                          heightIn: ptToInches(exportResult.firstPageHeightPt),
                          size: formatBytes(exportResult.pdfBytes.byteLength),
                        })}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <a
                        href={exportUrl}
                        download={downloadFileName}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '7px',
                          padding: '9px 18px',
                          borderRadius: '10px',
                          background: '#16a34a',
                          color: '#ffffff',
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          textDecoration: 'none',
                        }}
                      >
                        <Download size={16} />
                        <span>{t('downloadPdfBtn')}</span>
                      </a>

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
                          fontSize: '0.85rem',
                          cursor: 'pointer',
                        }}
                      >
                        <RotateCcw size={15} />
                        <span>{t('resetBtn')}</span>
                      </button>
                    </div>
                  </div>

                  {/* Final Rendered Output Sheet Thumbnails */}
                  {exportResult.previewThumbDataUrls.length > 0 && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
                        gap: '12px',
                      }}
                    >
                      {exportResult.previewThumbDataUrls.map((url, idx) => (
                        <div
                          key={idx}
                          style={{
                            padding: '8px',
                            borderRadius: '10px',
                            background: 'var(--bg-main)',
                            border: '1px solid var(--border-color)',
                          }}
                        >
                          <div
                            style={{
                              borderRadius: '5px',
                              overflow: 'hidden',
                              background: '#ffffff',
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt={`${t('pageBadge')} ${idx + 1}`}
                              style={{ width: '100%', height: 'auto', display: 'block' }}
                            />
                          </div>
                          <div
                            style={{
                              marginTop: '5px',
                              textAlign: 'center',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              color: 'var(--text-muted)',
                            }}
                          >
                            {t('pageBadge')} {idx + 1}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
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
              href="/tools/pdf-to-image-online"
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
              <span>{t('linkPdfToImage')}</span>
              <ArrowRight size={15} color="#38bdf8" />
            </Link>

            <Link
              prefetch={false}
              href="/tools/pdf-editor-sign-fill"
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
              <span>{t('linkFillSign')}</span>
              <ArrowRight size={15} color="#38bdf8" />
            </Link>
          </div>
        </div>

        {/* Human-Written SEO Content & FAQs */}
        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="crop-resize-pdf-online"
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
