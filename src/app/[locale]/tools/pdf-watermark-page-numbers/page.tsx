'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  FontFamilyChoice,
  MarginPosition,
  StampPosition,
  PageScopeMode,
  WatermarkConfig,
  PageNumbersConfig,
  BatesStampConfig,
  LoadedStampPdfData,
  StampedPdfExportResult,
  doesPageMatchScope,
  computePageNumberMap,
  computeBatesStampMap,
  formatSingleBatesLabel,
  prepareWatermarkLogoImage,
  loadPdfForStamping,
  exportStampedPdf,
} from './pdfWatermarkBatesEngine';
import {
  Upload,
  Download,
  FileText,
  ShieldCheck,
  Scale,
  Stamp,
  Hash,
  FileBadge2,
  Image as ImageIcon,
  Loader2,
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Grid3X3,
  Square,
  Sparkles,
} from 'lucide-react';

type ActiveStudioTab = 'watermark' | 'pageNumbers' | 'bates';

const COLOR_SWATCHES = ['#dc2626', '#0f172a', '#2563eb', '#475569', '#059669', '#7c3aed'];
const WATERMARK_CHIPS = ['CONFIDENTIAL', 'DRAFT', 'COPY', 'FINAL', 'SAMPLE', 'DO NOT COPY'];
const BATES_PRESETS = [
  { label: 'CASE-000001', prefix: 'CASE-', digits: 6 },
  { label: 'EXH-0001', prefix: 'EXH-', digits: 4 },
  { label: 'PROD-000001', prefix: 'PROD-', digits: 6 },
  { label: 'CONF-00001', prefix: 'CONF-', digits: 5 },
];

const MARGIN_POSITIONS: MarginPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'document';
}

function getPreviewCssFont(choice: FontFamilyChoice): string {
  if (choice === 'serif') return '"Georgia", "Times New Roman", serif';
  if (choice === 'mono') return '"Consolas", "Courier New", monospace';
  return '"Segoe UI", Arial, sans-serif';
}

function getPositionCssCoords(
  pos: StampPosition,
  marginPx: number
): {
  leftPct: number;
  topPct: number;
  leftPxOffset: number;
  topPxOffset: number;
  isMargin: boolean;
} {
  if (pos === 'center') {
    return { leftPct: 50, topPct: 50, leftPxOffset: 0, topPxOffset: 0, isMargin: false };
  }
  const left = pos.endsWith('-left');
  const right = pos.endsWith('-right');
  const top = pos.startsWith('top-');
  return {
    leftPct: left ? 0 : right ? 100 : 50,
    topPct: top ? 0 : 100,
    leftPxOffset: left ? marginPx : right ? -marginPx : 0,
    topPxOffset: top ? marginPx : -marginPx,
    isMargin: true,
  };
}

export default function PdfWatermarkPageNumbersPage() {
  const t = useTranslations('ToolUI.pdfWatermarkPageNumbers');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pdfData, setPdfData] = useState<LoadedStampPdfData | null>(null);
  const [currentPageIdx, setCurrentPageIdx] = useState<number>(0);
  const [previewWidthPx, setPreviewWidthPx] = useState<number>(520);

  const [activeTab, setActiveTab] = useState<ActiveStudioTab>('watermark');

  const [watermark, setWatermark] = useState<WatermarkConfig>({
    enabled: true,
    kind: 'text',
    text: 'CONFIDENTIAL',
    imageDataUrl: null,
    imageAspect: 2,
    layoutMode: 'single',
    position: 'center',
    angleDeg: -45,
    fontChoice: 'sans',
    bold: true,
    fontSizePt: 54,
    imageWidthPercent: 36,
    color: '#dc2626',
    opacity: 0.22,
    scope: 'all',
    customRange: '',
  });

  const [pageNumbers, setPageNumbers] = useState<PageNumbersConfig>({
    enabled: true,
    formatPreset: 'page-x-of-y',
    customTemplate: 'Page {n} of {total}',
    localizedPageWord: t('pnLocalizedPageWord'),
    localizedOfWord: t('pnLocalizedOfWord'),
    position: 'bottom-center',
    mirrorEvenPages: false,
    startNumber: 1,
    skipFirstPage: false,
    scope: 'all',
    customRange: '',
    marginPt: 24,
    fontChoice: 'sans',
    bold: false,
    fontSizePt: 10,
    color: '#334155',
    opacity: 0.95,
  });

  const [bates, setBates] = useState<BatesStampConfig>({
    enabled: false,
    prefix: 'CASE-',
    digits: 6,
    startNumber: 1,
    suffix: '',
    position: 'bottom-right',
    mirrorEvenPages: false,
    scope: 'all',
    customRange: '',
    marginPt: 24,
    fontChoice: 'mono',
    bold: true,
    fontSizePt: 10,
    color: '#0f172a',
    whiteBacking: true,
    opacity: 1,
  });

  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ cur: number; tot: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [exportResult, setExportResult] = useState<StampedPdfExportResult | null>(null);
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

  useEffect(() => {
    setPageNumbers((prev) => ({
      ...prev,
      localizedPageWord: t('pnLocalizedPageWord'),
      localizedOfWord: t('pnLocalizedOfWord'),
    }));
  }, [t]);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;
    const updateSize = () => {
      if (el.clientWidth > 0) setPreviewWidthPx(el.clientWidth);
    };
    updateSize();
    const obs = new ResizeObserver(updateSize);
    obs.observe(el);
    return () => obs.disconnect();
  }, [pdfData, currentPageIdx]);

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
      const loaded = await loadPdfForStamping(file);
      setPdfData(loaded);
      setCurrentPageIdx(0);
    } catch {
      setErrorMsg(t('errInvalidPdf'));
      setSelectedFile(null);
      setPdfData(null);
    } finally {
      setIsLoadingPdf(false);
    }
  };

  const handleLogoUpload = async (file?: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const prepared = await prepareWatermarkLogoImage(file);
      setWatermark((prev) => ({
        ...prev,
        enabled: true,
        kind: 'image',
        imageDataUrl: prepared.dataUrl,
        imageAspect: prepared.aspectRatio,
      }));
    } catch {
      setErrorMsg(t('errInvalidImage'));
    }
  };

  const applyWorkflowPreset = (
    preset: 'confidential' | 'legal-bates' | 'report' | 'exhibit-both'
  ) => {
    revokeExportUrl();
    setExportResult(null);
    if (preset === 'confidential') {
      setWatermark((p) => ({
        ...p,
        enabled: true,
        kind: 'text',
        text: 'CONFIDENTIAL',
        layoutMode: 'single',
        position: 'center',
        angleDeg: -45,
        color: '#dc2626',
        opacity: 0.22,
        fontSizePt: 56,
        scope: 'all',
      }));
      setPageNumbers((p) => ({
        ...p,
        enabled: true,
        position: 'bottom-center',
        skipFirstPage: false,
      }));
      setBates((p) => ({ ...p, enabled: false }));
      setActiveTab('watermark');
    } else if (preset === 'legal-bates') {
      setWatermark((p) => ({ ...p, enabled: false }));
      setPageNumbers((p) => ({ ...p, enabled: false }));
      setBates((p) => ({
        ...p,
        enabled: true,
        prefix: 'CASE-',
        digits: 6,
        startNumber: 1,
        position: 'bottom-right',
        whiteBacking: true,
        fontChoice: 'mono',
        bold: true,
        color: '#0f172a',
      }));
      setActiveTab('bates');
    } else if (preset === 'report') {
      setWatermark((p) => ({
        ...p,
        enabled: true,
        kind: 'text',
        text: 'DRAFT',
        layoutMode: 'single',
        position: 'center',
        angleDeg: -45,
        color: '#475569',
        opacity: 0.14,
        fontSizePt: 60,
        scope: 'skip-first',
      }));
      setPageNumbers((p) => ({
        ...p,
        enabled: true,
        formatPreset: 'page-x-of-y',
        position: 'bottom-center',
        skipFirstPage: true,
        startNumber: 1,
      }));
      setBates((p) => ({ ...p, enabled: false }));
      setActiveTab('pageNumbers');
    } else {
      setWatermark((p) => ({
        ...p,
        enabled: true,
        kind: 'text',
        text: 'CONFIDENTIAL',
        layoutMode: 'single',
        position: 'center',
        angleDeg: -45,
        color: '#dc2626',
        opacity: 0.18,
      }));
      setPageNumbers((p) => ({ ...p, enabled: true, position: 'top-right', skipFirstPage: false }));
      setBates((p) => ({
        ...p,
        enabled: true,
        prefix: 'EXH-',
        digits: 4,
        startNumber: 1,
        position: 'bottom-right',
        whiteBacking: true,
      }));
      setActiveTab('bates');
    }
  };

  const handleExport = async () => {
    if (!pdfData) return;
    const nothingToDo = !watermark.enabled && !pageNumbers.enabled && !bates.enabled;
    if (nothingToDo) return;

    revokeExportUrl();
    setExportResult(null);
    setErrorMsg(null);
    setIsProcessing(true);
    setProgress({ cur: 0, tot: pdfData.pageCount });

    try {
      const res = await exportStampedPdf(pdfData, {
        watermark,
        pageNumbers,
        bates,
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
    setCurrentPageIdx(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const totalPages = pdfData?.pageCount ?? 0;
  const currentPage = pdfData?.pages[currentPageIdx] || null;
  const currentPageNum = currentPage?.pageNumber ?? 1;

  const pageNumberMap = useMemo(
    () => computePageNumberMap(pageNumbers, Math.max(1, totalPages)),
    [pageNumbers, totalPages]
  );

  const batesMap = useMemo(
    () => computeBatesStampMap(bates, Math.max(1, totalPages)),
    [bates, totalPages]
  );

  const sampleBatesFirst = formatSingleBatesLabel(bates, bates.startNumber);
  const sampleBatesLast = formatSingleBatesLabel(
    bates,
    bates.startNumber + Math.max(0, (batesMap.size || 5) - 1)
  );

  const pxScale = currentPage ? previewWidthPx / Math.max(1, currentPage.visualWidthPt) : 1;

  const wmMatchesCur =
    watermark.enabled &&
    totalPages > 0 &&
    doesPageMatchScope(currentPageNum, watermark.scope, watermark.customRange, totalPages);

  const curPageNumberStamp = pageNumberMap.get(currentPageNum) || null;
  const curBatesStamp = batesMap.get(currentPageNum) || null;

  const hasAnyActiveLayer =
    (watermark.enabled &&
      ((watermark.kind === 'text' && watermark.text.trim().length > 0) ||
        (watermark.kind === 'image' && Boolean(watermark.imageDataUrl)))) ||
    pageNumbers.enabled ||
    bates.enabled;

  const downloadFileName = selectedFile
    ? `${stripPdfExt(selectedFile.name)}-${bates.enabled ? 'bates-stamped' : watermark.enabled ? 'watermarked' : 'numbered'}.pdf`
    : 'stamped-document.pdf';

  const getPositionLabel = (pos: StampPosition): string => {
    switch (pos) {
      case 'top-left':
        return t('posTopLeft');
      case 'top-center':
        return t('posTopCenter');
      case 'top-right':
        return t('posTopRight');
      case 'bottom-left':
        return t('posBottomLeft');
      case 'bottom-center':
        return t('posBottomCenter');
      case 'bottom-right':
        return t('posBottomRight');
      default:
        return t('posCenter');
    }
  };

  const renderScopeSelector = (
    scope: PageScopeMode,
    customRange: string,
    onChangeScope: (s: PageScopeMode) => void,
    onChangeRange: (r: string) => void
  ) => (
    <div style={{ display: 'grid', gap: '8px' }}>
      <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-main)' }}>
        {t('scopeLabel')}
      </label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {(
          [
            { id: 'all', label: t('scopeAll') },
            { id: 'skip-first', label: t('scopeSkipFirst') },
            { id: 'odd', label: t('scopeOdd') },
            { id: 'even', label: t('scopeEven') },
            { id: 'custom', label: t('scopeCustom') },
          ] as Array<{ id: PageScopeMode; label: string }>
        ).map((item) => {
          const active = scope === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeScope(item.id)}
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                fontSize: '0.78rem',
                fontWeight: 600,
                cursor: 'pointer',
                background: active ? 'rgba(56, 189, 248, 0.16)' : 'var(--bg-main)',
                border: active ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                color: active ? '#38bdf8' : 'var(--text-main)',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {scope === 'custom' && (
        <input
          type="text"
          value={customRange}
          onChange={(e) => onChangeRange(e.target.value)}
          placeholder={t('scopeCustomPlaceholder')}
          style={{
            padding: '8px 10px',
            borderRadius: '9px',
            background: 'var(--bg-main)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-main)',
            fontSize: '0.83rem',
          }}
        />
      )}
    </div>
  );

  const renderFontAndColorControls = (
    fontChoice: FontFamilyChoice,
    bold: boolean,
    color: string,
    onChangeFont: (f: FontFamilyChoice) => void,
    onToggleBold: () => void,
    onChangeColor: (c: string) => void
  ) => (
    <div style={{ display: 'grid', gap: '10px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
        <span
          style={{
            fontSize: '0.78rem',
            fontWeight: 700,
            color: 'var(--text-muted)',
            marginRight: '4px',
          }}
        >
          {t('sharedFontLabel')}:
        </span>
        {(
          [
            { id: 'sans', label: t('fontSans') },
            { id: 'serif', label: t('fontSerif') },
            { id: 'mono', label: t('fontMono') },
          ] as Array<{ id: FontFamilyChoice; label: string }>
        ).map((f) => {
          const active = fontChoice === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => onChangeFont(f.id)}
              style={{
                padding: '5px 9px',
                borderRadius: '8px',
                fontSize: '0.76rem',
                fontWeight: 600,
                cursor: 'pointer',
                background: active ? 'rgba(56, 189, 248, 0.16)' : 'var(--bg-main)',
                border: active ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                color: active ? '#38bdf8' : 'var(--text-main)',
              }}
            >
              {f.label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onToggleBold}
          style={{
            padding: '5px 10px',
            borderRadius: '8px',
            fontSize: '0.78rem',
            fontWeight: 800,
            cursor: 'pointer',
            background: bold ? 'rgba(56, 189, 248, 0.2)' : 'var(--bg-main)',
            border: bold ? '1px solid #38bdf8' : '1px solid var(--border-color)',
            color: bold ? '#38bdf8' : 'var(--text-main)',
          }}
        >
          {t('boldBtn')}
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>
          {t('colorLabel')}:
        </span>
        {COLOR_SWATCHES.map((sw) => {
          const active = color.toLowerCase() === sw.toLowerCase();
          return (
            <button
              key={sw}
              type="button"
              aria-label={sw}
              onClick={() => onChangeColor(sw)}
              style={{
                width: '22px',
                height: '22px',
                borderRadius: '999px',
                background: sw,
                border: active ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.25)',
                boxShadow: active ? '0 0 0 2px #38bdf8' : 'none',
                cursor: 'pointer',
              }}
            />
          );
        })}
        <input
          type="color"
          value={color}
          onChange={(e) => onChangeColor(e.target.value)}
          style={{
            width: '28px',
            height: '24px',
            padding: 0,
            border: '1px solid var(--border-color)',
            borderRadius: '6px',
            background: 'transparent',
            cursor: 'pointer',
          }}
        />
      </div>
    </div>
  );

  const renderLiveMarginBadge = (
    text: string,
    pos: MarginPosition,
    marginPt: number,
    fontChoice: FontFamilyChoice,
    bold: boolean,
    fontSizePt: number,
    color: string,
    opacity: number,
    whiteBacking: boolean
  ) => {
    const marginPx = marginPt * pxScale;
    const coords = getPositionCssCoords(pos, marginPx);
    const tx = pos.endsWith('-left') ? '0%' : pos.endsWith('-right') ? '-100%' : '-50%';
    const ty = pos.startsWith('top-') ? '0%' : '-100%';

    return (
      <div
        style={{
          position: 'absolute',
          left: `calc(${coords.leftPct}% + ${coords.leftPxOffset}px)`,
          top: `calc(${coords.topPct}% + ${coords.topPxOffset}px)`,
          transform: `translate(${tx}, ${ty})`,
          fontFamily: getPreviewCssFont(fontChoice),
          fontWeight: bold ? 700 : 400,
          fontSize: `${Math.max(5, fontSizePt * pxScale)}px`,
          lineHeight: 1.15,
          color,
          opacity,
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
          background: whiteBacking ? '#ffffff' : 'transparent',
          border: whiteBacking ? '1px solid rgba(148, 163, 184, 0.7)' : 'none',
          padding: whiteBacking
            ? `${Math.max(1, 2.5 * pxScale)}px ${Math.max(2, 4.5 * pxScale)}px`
            : 0,
          borderRadius: whiteBacking ? '2px' : 0,
          boxShadow: whiteBacking ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
          zIndex: 6,
        }}
      >
        {text}
      </div>
    );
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

        {/* Trust + Legal Ready Badges */}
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
            <Scale size={14} />
            {t('legalReadyBadge')}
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
        <input
          ref={logoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          style={{ display: 'none' }}
          onChange={(e) => {
            void handleLogoUpload(e.target.files?.[0]);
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
                <div style={{ display: 'flex', gap: '8px' }}>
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
              {/* 1-Click Workflow Presets */}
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
                    { id: 'confidential', label: t('presetConfidential') },
                    { id: 'legal-bates', label: t('presetLegalBates') },
                    { id: 'report', label: t('presetReport') },
                    { id: 'exhibit-both', label: t('presetExhibitBoth') },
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

              {/* Main Studio Split */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
                  gap: '18px',
                  alignItems: 'start',
                }}
              >
                {/* Left Column: 3-Layer Control Studio */}
                <div style={{ display: 'grid', gap: '14px' }}>
                  {/* 3 Layer Switcher Tabs */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: '6px',
                      padding: '6px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    {(
                      [
                        {
                          id: 'watermark',
                          label: t('tabWatermark'),
                          icon: <Stamp size={15} />,
                          enabled: watermark.enabled,
                        },
                        {
                          id: 'pageNumbers',
                          label: t('tabPageNumbers'),
                          icon: <Hash size={15} />,
                          enabled: pageNumbers.enabled,
                        },
                        {
                          id: 'bates',
                          label: t('tabBates'),
                          icon: <FileBadge2 size={15} />,
                          enabled: bates.enabled,
                        },
                      ] as const
                    ).map((tab) => {
                      const active = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '9px 6px',
                            borderRadius: '9px',
                            cursor: 'pointer',
                            background: active ? 'rgba(37, 99, 235, 0.2)' : 'transparent',
                            border: active ? '1px solid #38bdf8' : '1px solid transparent',
                            color: active ? '#ffffff' : 'var(--text-main)',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '5px',
                              fontWeight: 700,
                              fontSize: '0.82rem',
                            }}
                          >
                            {tab.icon}
                            <span>{tab.label}</span>
                          </div>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '1px 7px',
                              borderRadius: '999px',
                              background: tab.enabled
                                ? 'rgba(16, 185, 129, 0.18)'
                                : 'rgba(148, 163, 184, 0.15)',
                              color: tab.enabled ? '#34d399' : 'var(--text-muted)',
                            }}
                          >
                            {tab.enabled ? t('statusOn') : t('statusOff')}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Tab Config Panel */}
                  <div
                    style={{
                      padding: '14px',
                      borderRadius: '14px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      display: 'grid',
                      gap: '14px',
                    }}
                  >
                    {activeTab === 'watermark' && (
                      <>
                        {/* Enable Switch */}
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 10px',
                            borderRadius: '10px',
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            cursor: 'pointer',
                            fontWeight: 700,
                            fontSize: '0.86rem',
                          }}
                        >
                          <span>{t('wmEnableLabel')}</span>
                          <input
                            type="checkbox"
                            checked={watermark.enabled}
                            onChange={(e) =>
                              setWatermark((p) => ({ ...p, enabled: e.target.checked }))
                            }
                            style={{ width: '17px', height: '17px', accentColor: '#10b981' }}
                          />
                        </label>

                        {/* Text vs Image Source */}
                        <div
                          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}
                        >
                          <button
                            type="button"
                            onClick={() => setWatermark((p) => ({ ...p, kind: 'text' }))}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              padding: '8px',
                              borderRadius: '9px',
                              fontWeight: 700,
                              fontSize: '0.82rem',
                              cursor: 'pointer',
                              background:
                                watermark.kind === 'text'
                                  ? 'rgba(56, 189, 248, 0.16)'
                                  : 'var(--bg-card)',
                              border:
                                watermark.kind === 'text'
                                  ? '1px solid #38bdf8'
                                  : '1px solid var(--border-color)',
                              color: watermark.kind === 'text' ? '#38bdf8' : 'var(--text-main)',
                            }}
                          >
                            <Stamp size={15} />
                            {t('wmSourceText')}
                          </button>

                          <button
                            type="button"
                            onClick={() => setWatermark((p) => ({ ...p, kind: 'image' }))}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              padding: '8px',
                              borderRadius: '9px',
                              fontWeight: 700,
                              fontSize: '0.82rem',
                              cursor: 'pointer',
                              background:
                                watermark.kind === 'image'
                                  ? 'rgba(56, 189, 248, 0.16)'
                                  : 'var(--bg-card)',
                              border:
                                watermark.kind === 'image'
                                  ? '1px solid #38bdf8'
                                  : '1px solid var(--border-color)',
                              color: watermark.kind === 'image' ? '#38bdf8' : 'var(--text-main)',
                            }}
                          >
                            <ImageIcon size={15} />
                            {t('wmSourceImage')}
                          </button>
                        </div>

                        {watermark.kind === 'text' ? (
                          <div style={{ display: 'grid', gap: '8px' }}>
                            <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                              {t('wmTextLabel')}
                            </label>
                            <textarea
                              rows={2}
                              value={watermark.text}
                              onChange={(e) =>
                                setWatermark((p) => ({ ...p, text: e.target.value }))
                              }
                              placeholder={t('wmTextPlaceholder')}
                              style={{
                                width: '100%',
                                padding: '8px 10px',
                                borderRadius: '9px',
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-color)',
                                color: 'var(--text-main)',
                                fontSize: '0.9rem',
                                resize: 'vertical',
                              }}
                            />
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {WATERMARK_CHIPS.map((chip) => (
                                <button
                                  key={chip}
                                  type="button"
                                  onClick={() =>
                                    setWatermark((p) => ({ ...p, enabled: true, text: chip }))
                                  }
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: '7px',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    background:
                                      watermark.text === chip
                                        ? 'rgba(56, 189, 248, 0.18)'
                                        : 'var(--bg-card)',
                                    border:
                                      watermark.text === chip
                                        ? '1px solid #38bdf8'
                                        : '1px solid var(--border-color)',
                                    color:
                                      watermark.text === chip ? '#38bdf8' : 'var(--text-muted)',
                                    cursor: 'pointer',
                                  }}
                                >
                                  {chip}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: 'grid', gap: '8px' }}>
                            <button
                              type="button"
                              onClick={() => logoInputRef.current?.click()}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '7px',
                                padding: '9px 12px',
                                borderRadius: '9px',
                                background: '#2563eb',
                                color: '#ffffff',
                                fontWeight: 700,
                                fontSize: '0.84rem',
                                border: 'none',
                                cursor: 'pointer',
                              }}
                            >
                              <Upload size={15} />
                              {watermark.imageDataUrl ? t('wmLogoLoaded') : t('wmUploadLogoBtn')}
                            </button>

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
                                <span>
                                  {t('wmLogoWidthLabel', { pct: watermark.imageWidthPercent })}
                                </span>
                              </div>
                              <input
                                type="range"
                                min={10}
                                max={80}
                                value={watermark.imageWidthPercent}
                                onChange={(e) =>
                                  setWatermark((p) => ({
                                    ...p,
                                    imageWidthPercent: Number(e.target.value),
                                  }))
                                }
                                style={{ width: '100%', accentColor: '#38bdf8' }}
                              />
                            </div>
                          </div>
                        )}

                        {/* Layout Mode: Single vs Tiled 3x3 */}
                        <div
                          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}
                        >
                          <button
                            type="button"
                            onClick={() => setWatermark((p) => ({ ...p, layoutMode: 'single' }))}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              padding: '7px',
                              borderRadius: '9px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              background:
                                watermark.layoutMode === 'single'
                                  ? 'rgba(56, 189, 248, 0.16)'
                                  : 'var(--bg-card)',
                              border:
                                watermark.layoutMode === 'single'
                                  ? '1px solid #38bdf8'
                                  : '1px solid var(--border-color)',
                              color:
                                watermark.layoutMode === 'single' ? '#38bdf8' : 'var(--text-main)',
                            }}
                          >
                            <Square size={14} />
                            {t('wmLayoutSingle')}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setWatermark((p) => ({ ...p, layoutMode: 'diagonal-grid' }))
                            }
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              padding: '7px',
                              borderRadius: '9px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              background:
                                watermark.layoutMode === 'diagonal-grid'
                                  ? 'rgba(56, 189, 248, 0.16)'
                                  : 'var(--bg-card)',
                              border:
                                watermark.layoutMode === 'diagonal-grid'
                                  ? '1px solid #38bdf8'
                                  : '1px solid var(--border-color)',
                              color:
                                watermark.layoutMode === 'diagonal-grid'
                                  ? '#38bdf8'
                                  : 'var(--text-main)',
                            }}
                          >
                            <Grid3X3 size={14} />
                            {t('wmLayoutTiled')}
                          </button>
                        </div>

                        {watermark.layoutMode === 'single' && (
                          <div style={{ display: 'grid', gap: '6px' }}>
                            <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                              {t('wmPositionLabel')}
                            </span>
                            <div
                              style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(3, 1fr)',
                                gap: '5px',
                              }}
                            >
                              {(
                                [
                                  'top-left',
                                  'top-center',
                                  'top-right',
                                  'center',
                                  'bottom-left',
                                  'bottom-center',
                                  'bottom-right',
                                ] as StampPosition[]
                              ).map((pos) => {
                                const active = watermark.position === pos;
                                return (
                                  <button
                                    key={pos}
                                    type="button"
                                    onClick={() => setWatermark((p) => ({ ...p, position: pos }))}
                                    style={{
                                      padding: '6px 4px',
                                      borderRadius: '7px',
                                      fontSize: '0.72rem',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                      gridColumn: pos === 'center' ? '1 / -1' : undefined,
                                      background: active
                                        ? 'rgba(56, 189, 248, 0.16)'
                                        : 'var(--bg-card)',
                                      border: active
                                        ? '1px solid #38bdf8'
                                        : '1px solid var(--border-color)',
                                      color: active ? '#38bdf8' : 'var(--text-main)',
                                    }}
                                  >
                                    {getPositionLabel(pos)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Angle + Opacity + Size */}
                        <div style={{ display: 'grid', gap: '10px' }}>
                          <div>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                marginBottom: '4px',
                              }}
                            >
                              <span>{t('wmAngleLabel', { deg: watermark.angleDeg })}</span>
                              <div style={{ display: 'flex', gap: '4px' }}>
                                {[-45, 0, 45].map((a) => (
                                  <button
                                    key={a}
                                    type="button"
                                    onClick={() => setWatermark((p) => ({ ...p, angleDeg: a }))}
                                    style={{
                                      padding: '2px 7px',
                                      borderRadius: '6px',
                                      fontSize: '0.7rem',
                                      fontWeight: 700,
                                      background:
                                        watermark.angleDeg === a
                                          ? 'rgba(56, 189, 248, 0.2)'
                                          : 'var(--bg-card)',
                                      border: '1px solid var(--border-color)',
                                      color:
                                        watermark.angleDeg === a ? '#38bdf8' : 'var(--text-muted)',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    {a}°
                                  </button>
                                ))}
                              </div>
                            </div>
                            <input
                              type="range"
                              min={-90}
                              max={90}
                              value={watermark.angleDeg}
                              onChange={(e) =>
                                setWatermark((p) => ({ ...p, angleDeg: Number(e.target.value) }))
                              }
                              style={{ width: '100%', accentColor: '#38bdf8' }}
                            />
                          </div>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: watermark.kind === 'text' ? '1fr 1fr' : '1fr',
                              gap: '10px',
                            }}
                          >
                            <div>
                              <div
                                style={{
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  marginBottom: '4px',
                                }}
                              >
                                {t('wmOpacityLabel', { pct: Math.round(watermark.opacity * 100) })}
                              </div>
                              <input
                                type="range"
                                min={5}
                                max={100}
                                value={Math.round(watermark.opacity * 100)}
                                onChange={(e) =>
                                  setWatermark((p) => ({
                                    ...p,
                                    opacity: Number(e.target.value) / 100,
                                  }))
                                }
                                style={{ width: '100%', accentColor: '#38bdf8' }}
                              />
                            </div>

                            {watermark.kind === 'text' && (
                              <div>
                                <div
                                  style={{
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    marginBottom: '4px',
                                  }}
                                >
                                  {t('wmSizeLabel', { pt: watermark.fontSizePt })}
                                </div>
                                <input
                                  type="range"
                                  min={12}
                                  max={96}
                                  value={watermark.fontSizePt}
                                  onChange={(e) =>
                                    setWatermark((p) => ({
                                      ...p,
                                      fontSizePt: Number(e.target.value),
                                    }))
                                  }
                                  style={{ width: '100%', accentColor: '#38bdf8' }}
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        {watermark.kind === 'text' &&
                          renderFontAndColorControls(
                            watermark.fontChoice,
                            watermark.bold,
                            watermark.color,
                            (fontChoice) => setWatermark((p) => ({ ...p, fontChoice })),
                            () => setWatermark((p) => ({ ...p, bold: !p.bold })),
                            (color) => setWatermark((p) => ({ ...p, color }))
                          )}

                        {renderScopeSelector(
                          watermark.scope,
                          watermark.customRange,
                          (scope) => setWatermark((p) => ({ ...p, scope })),
                          (customRange) => setWatermark((p) => ({ ...p, customRange }))
                        )}
                      </>
                    )}

                    {activeTab === 'pageNumbers' && (
                      <>
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 10px',
                            borderRadius: '10px',
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            cursor: 'pointer',
                            fontWeight: 700,
                            fontSize: '0.86rem',
                          }}
                        >
                          <span>{t('pnEnableLabel')}</span>
                          <input
                            type="checkbox"
                            checked={pageNumbers.enabled}
                            onChange={(e) =>
                              setPageNumbers((p) => ({ ...p, enabled: e.target.checked }))
                            }
                            style={{ width: '17px', height: '17px', accentColor: '#10b981' }}
                          />
                        </label>

                        {/* Format Presets */}
                        <div style={{ display: 'grid', gap: '6px' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                            {t('pnFormatLabel')}
                          </span>
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(2, 1fr)',
                              gap: '6px',
                            }}
                          >
                            {(
                              [
                                { id: 'page-x-of-y', label: t('pnPresetPageOf') },
                                { id: 'x-slash-y', label: t('pnPresetSlash') },
                                { id: 'x-only', label: t('pnPresetNumberOnly') },
                                { id: 'page-x', label: t('pnPresetPageX') },
                                { id: 'dash-x', label: t('pnPresetDashX') },
                                { id: 'custom', label: t('pnPresetCustom') },
                              ] as const
                            ).map((fmt) => {
                              const active = pageNumbers.formatPreset === fmt.id;
                              return (
                                <button
                                  key={fmt.id}
                                  type="button"
                                  onClick={() =>
                                    setPageNumbers((p) => ({ ...p, formatPreset: fmt.id }))
                                  }
                                  style={{
                                    padding: '7px 8px',
                                    borderRadius: '8px',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    background: active
                                      ? 'rgba(56, 189, 248, 0.16)'
                                      : 'var(--bg-card)',
                                    border: active
                                      ? '1px solid #38bdf8'
                                      : '1px solid var(--border-color)',
                                    color: active ? '#38bdf8' : 'var(--text-main)',
                                  }}
                                >
                                  {fmt.label}
                                </button>
                              );
                            })}
                          </div>
                          {pageNumbers.formatPreset === 'custom' && (
                            <div style={{ display: 'grid', gap: '4px', marginTop: '4px' }}>
                              <label style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                {t('pnCustomTemplateLabel')}
                              </label>
                              <input
                                type="text"
                                value={pageNumbers.customTemplate}
                                onChange={(e) =>
                                  setPageNumbers((p) => ({ ...p, customTemplate: e.target.value }))
                                }
                                placeholder={t('pnCustomTemplateHint')}
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: '9px',
                                  background: 'var(--bg-card)',
                                  border: '1px solid var(--border-color)',
                                  color: 'var(--text-main)',
                                  fontSize: '0.84rem',
                                }}
                              />
                            </div>
                          )}
                        </div>

                        {/* 6-slot Margin Position */}
                        <div style={{ display: 'grid', gap: '6px' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                            {t('positionLabel')}
                          </span>
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(3, 1fr)',
                              gap: '5px',
                            }}
                          >
                            {MARGIN_POSITIONS.map((pos) => {
                              const active = pageNumbers.position === pos;
                              return (
                                <button
                                  key={pos}
                                  type="button"
                                  onClick={() => setPageNumbers((p) => ({ ...p, position: pos }))}
                                  style={{
                                    padding: '7px 4px',
                                    borderRadius: '7px',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    background: active
                                      ? 'rgba(56, 189, 248, 0.16)'
                                      : 'var(--bg-card)',
                                    border: active
                                      ? '1px solid #38bdf8'
                                      : '1px solid var(--border-color)',
                                    color: active ? '#38bdf8' : 'var(--text-main)',
                                  }}
                                >
                                  {getPositionLabel(pos)}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Skip First Page + Mirror + Start Number */}
                        <div style={{ display: 'grid', gap: '8px' }}>
                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              fontSize: '0.82rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            <span>{t('pnSkipFirstLabel')}</span>
                            <input
                              type="checkbox"
                              checked={pageNumbers.skipFirstPage}
                              onChange={(e) =>
                                setPageNumbers((p) => ({ ...p, skipFirstPage: e.target.checked }))
                              }
                              style={{ width: '16px', height: '16px', accentColor: '#38bdf8' }}
                            />
                          </label>

                          <label
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              fontSize: '0.82rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            <span>{t('pnMirrorLabel')}</span>
                            <input
                              type="checkbox"
                              checked={pageNumbers.mirrorEvenPages}
                              onChange={(e) =>
                                setPageNumbers((p) => ({ ...p, mirrorEvenPages: e.target.checked }))
                              }
                              style={{ width: '16px', height: '16px', accentColor: '#38bdf8' }}
                            />
                          </label>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '1fr 1fr 1fr',
                              gap: '8px',
                            }}
                          >
                            <div>
                              <label
                                style={{
                                  display: 'block',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  marginBottom: '3px',
                                }}
                              >
                                {t('pnStartNumLabel')}
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={999999}
                                value={pageNumbers.startNumber}
                                onChange={(e) =>
                                  setPageNumbers((p) => ({
                                    ...p,
                                    startNumber: Math.max(0, Number(e.target.value) || 0),
                                  }))
                                }
                                style={{
                                  width: '100%',
                                  padding: '6px 8px',
                                  borderRadius: '8px',
                                  background: 'var(--bg-card)',
                                  border: '1px solid var(--border-color)',
                                  color: 'var(--text-main)',
                                  fontSize: '0.82rem',
                                }}
                              />
                            </div>

                            <div>
                              <label
                                style={{
                                  display: 'block',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  marginBottom: '3px',
                                }}
                              >
                                {t('wmSizeLabel', { pt: pageNumbers.fontSizePt })}
                              </label>
                              <input
                                type="range"
                                min={8}
                                max={22}
                                value={pageNumbers.fontSizePt}
                                onChange={(e) =>
                                  setPageNumbers((p) => ({
                                    ...p,
                                    fontSizePt: Number(e.target.value),
                                  }))
                                }
                                style={{ width: '100%', marginTop: '6px', accentColor: '#38bdf8' }}
                              />
                            </div>

                            <div>
                              <label
                                style={{
                                  display: 'block',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  marginBottom: '3px',
                                }}
                              >
                                {t('pnMarginLabel', { pt: pageNumbers.marginPt })}
                              </label>
                              <input
                                type="range"
                                min={10}
                                max={60}
                                value={pageNumbers.marginPt}
                                onChange={(e) =>
                                  setPageNumbers((p) => ({
                                    ...p,
                                    marginPt: Number(e.target.value),
                                  }))
                                }
                                style={{ width: '100%', marginTop: '6px', accentColor: '#38bdf8' }}
                              />
                            </div>
                          </div>
                        </div>

                        {renderFontAndColorControls(
                          pageNumbers.fontChoice,
                          pageNumbers.bold,
                          pageNumbers.color,
                          (fontChoice) => setPageNumbers((p) => ({ ...p, fontChoice })),
                          () => setPageNumbers((p) => ({ ...p, bold: !p.bold })),
                          (color) => setPageNumbers((p) => ({ ...p, color }))
                        )}

                        {renderScopeSelector(
                          pageNumbers.scope,
                          pageNumbers.customRange,
                          (scope) => setPageNumbers((p) => ({ ...p, scope })),
                          (customRange) => setPageNumbers((p) => ({ ...p, customRange }))
                        )}
                      </>
                    )}

                    {activeTab === 'bates' && (
                      <>
                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 10px',
                            borderRadius: '10px',
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            cursor: 'pointer',
                            fontWeight: 700,
                            fontSize: '0.86rem',
                          }}
                        >
                          <span>{t('batesEnableLabel')}</span>
                          <input
                            type="checkbox"
                            checked={bates.enabled}
                            onChange={(e) => setBates((p) => ({ ...p, enabled: e.target.checked }))}
                            style={{ width: '17px', height: '17px', accentColor: '#10b981' }}
                          />
                        </label>

                        {/* Live Format Pill */}
                        <div
                          style={{
                            padding: '8px 12px',
                            borderRadius: '9px',
                            background: 'rgba(56, 189, 248, 0.1)',
                            border: '1px solid rgba(56, 189, 248, 0.3)',
                            fontFamily: 'monospace',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            color: '#38bdf8',
                          }}
                        >
                          {t('batesPreviewRange', {
                            first: sampleBatesFirst,
                            last: sampleBatesLast,
                          })}
                        </div>

                        {/* Quick Legal Presets */}
                        <div style={{ display: 'grid', gap: '5px' }}>
                          <span
                            style={{
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              color: 'var(--text-muted)',
                            }}
                          >
                            {t('batesPresetsLabel')}
                          </span>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            {BATES_PRESETS.map((bp) => (
                              <button
                                key={bp.label}
                                type="button"
                                onClick={() =>
                                  setBates((p) => ({
                                    ...p,
                                    enabled: true,
                                    prefix: bp.prefix,
                                    digits: bp.digits,
                                  }))
                                }
                                style={{
                                  padding: '4px 8px',
                                  borderRadius: '7px',
                                  fontFamily: 'monospace',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  background:
                                    bates.prefix === bp.prefix
                                      ? 'rgba(56, 189, 248, 0.16)'
                                      : 'var(--bg-card)',
                                  border:
                                    bates.prefix === bp.prefix
                                      ? '1px solid #38bdf8'
                                      : '1px solid var(--border-color)',
                                  color:
                                    bates.prefix === bp.prefix ? '#38bdf8' : 'var(--text-main)',
                                  cursor: 'pointer',
                                }}
                              >
                                {bp.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Bates Inputs */}
                        <div
                          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}
                        >
                          <div>
                            <label
                              style={{
                                display: 'block',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                marginBottom: '3px',
                              }}
                            >
                              {t('batesPrefixLabel')}
                            </label>
                            <input
                              type="text"
                              value={bates.prefix}
                              onChange={(e) => setBates((p) => ({ ...p, prefix: e.target.value }))}
                              style={{
                                width: '100%',
                                padding: '7px 9px',
                                borderRadius: '8px',
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-color)',
                                color: 'var(--text-main)',
                                fontSize: '0.84rem',
                                fontFamily: 'monospace',
                              }}
                            />
                          </div>

                          <div>
                            <label
                              style={{
                                display: 'block',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                marginBottom: '3px',
                              }}
                            >
                              {t('batesSuffixLabel')}
                            </label>
                            <input
                              type="text"
                              value={bates.suffix}
                              onChange={(e) => setBates((p) => ({ ...p, suffix: e.target.value }))}
                              style={{
                                width: '100%',
                                padding: '7px 9px',
                                borderRadius: '8px',
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-color)',
                                color: 'var(--text-main)',
                                fontSize: '0.84rem',
                                fontFamily: 'monospace',
                              }}
                            />
                          </div>

                          <div>
                            <label
                              style={{
                                display: 'block',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                marginBottom: '3px',
                              }}
                            >
                              {t('batesStartNumLabel')}
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={99999999}
                              value={bates.startNumber}
                              onChange={(e) =>
                                setBates((p) => ({
                                  ...p,
                                  startNumber: Math.max(0, Number(e.target.value) || 0),
                                }))
                              }
                              style={{
                                width: '100%',
                                padding: '7px 9px',
                                borderRadius: '8px',
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-color)',
                                color: 'var(--text-main)',
                                fontSize: '0.84rem',
                              }}
                            />
                          </div>

                          <div>
                            <label
                              style={{
                                display: 'block',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                marginBottom: '3px',
                              }}
                            >
                              {t('batesDigitsLabel')}
                            </label>
                            <select
                              value={bates.digits}
                              onChange={(e) =>
                                setBates((p) => ({ ...p, digits: Number(e.target.value) }))
                              }
                              style={{
                                width: '100%',
                                padding: '7px 9px',
                                borderRadius: '8px',
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-color)',
                                color: 'var(--text-main)',
                                fontSize: '0.84rem',
                              }}
                            >
                              {[4, 5, 6, 7, 8].map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {/* Position 6-slot */}
                        <div style={{ display: 'grid', gap: '6px' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                            {t('positionLabel')}
                          </span>
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(3, 1fr)',
                              gap: '5px',
                            }}
                          >
                            {MARGIN_POSITIONS.map((pos) => {
                              const active = bates.position === pos;
                              return (
                                <button
                                  key={pos}
                                  type="button"
                                  onClick={() => setBates((p) => ({ ...p, position: pos }))}
                                  style={{
                                    padding: '7px 4px',
                                    borderRadius: '7px',
                                    fontSize: '0.72rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    background: active
                                      ? 'rgba(56, 189, 248, 0.16)'
                                      : 'var(--bg-card)',
                                    border: active
                                      ? '1px solid #38bdf8'
                                      : '1px solid var(--border-color)',
                                    color: active ? '#38bdf8' : 'var(--text-main)',
                                  }}
                                >
                                  {getPositionLabel(pos)}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          <span>{t('batesWhiteBackingLabel')}</span>
                          <input
                            type="checkbox"
                            checked={bates.whiteBacking}
                            onChange={(e) =>
                              setBates((p) => ({ ...p, whiteBacking: e.target.checked }))
                            }
                            style={{ width: '16px', height: '16px', accentColor: '#38bdf8' }}
                          />
                        </label>

                        <label
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          <span>{t('pnMirrorLabel')}</span>
                          <input
                            type="checkbox"
                            checked={bates.mirrorEvenPages}
                            onChange={(e) =>
                              setBates((p) => ({ ...p, mirrorEvenPages: e.target.checked }))
                            }
                            style={{ width: '16px', height: '16px', accentColor: '#38bdf8' }}
                          />
                        </label>

                        <div
                          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}
                        >
                          <div>
                            <div
                              style={{ fontSize: '0.75rem', fontWeight: 700, marginBottom: '3px' }}
                            >
                              {t('wmSizeLabel', { pt: bates.fontSizePt })}
                            </div>
                            <input
                              type="range"
                              min={8}
                              max={20}
                              value={bates.fontSizePt}
                              onChange={(e) =>
                                setBates((p) => ({ ...p, fontSizePt: Number(e.target.value) }))
                              }
                              style={{ width: '100%', accentColor: '#38bdf8' }}
                            />
                          </div>
                          <div>
                            <div
                              style={{ fontSize: '0.75rem', fontWeight: 700, marginBottom: '3px' }}
                            >
                              {t('pnMarginLabel', { pt: bates.marginPt })}
                            </div>
                            <input
                              type="range"
                              min={10}
                              max={60}
                              value={bates.marginPt}
                              onChange={(e) =>
                                setBates((p) => ({ ...p, marginPt: Number(e.target.value) }))
                              }
                              style={{ width: '100%', accentColor: '#38bdf8' }}
                            />
                          </div>
                        </div>

                        {renderFontAndColorControls(
                          bates.fontChoice,
                          bates.bold,
                          bates.color,
                          (fontChoice) => setBates((p) => ({ ...p, fontChoice })),
                          () => setBates((p) => ({ ...p, bold: !p.bold })),
                          (color) => setBates((p) => ({ ...p, color }))
                        )}

                        {renderScopeSelector(
                          bates.scope,
                          bates.customRange,
                          (scope) => setBates((p) => ({ ...p, scope })),
                          (customRange) => setBates((p) => ({ ...p, customRange }))
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Right Column: Live WYSIWYG Preview Stage + Apply Button */}
                <div style={{ display: 'grid', gap: '12px' }}>
                  {/* Header + Page Switcher */}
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
                      style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-main)' }}
                    >
                      {t('previewHeader')}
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
                        {t('pageIndicator', { cur: currentPageNum, tot: totalPages })}
                      </span>

                      <button
                        type="button"
                        disabled={currentPageIdx >= totalPages - 1}
                        onClick={() => setCurrentPageIdx((i) => Math.min(totalPages - 1, i + 1))}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          padding: '5px 9px',
                          borderRadius: '8px',
                          background: 'var(--bg-main)',
                          border: '1px solid var(--border-color)',
                          color:
                            currentPageIdx >= totalPages - 1
                              ? 'var(--text-muted)'
                              : 'var(--text-main)',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: currentPageIdx >= totalPages - 1 ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {t('nextPageBtn')}
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Active Layers Notice on Current Viewed Page */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '6px',
                      alignItems: 'center',
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      color:
                        wmMatchesCur || curPageNumberStamp || curBatesStamp ? '#34d399' : '#fbbf24',
                    }}
                  >
                    <span>
                      {wmMatchesCur || curPageNumberStamp || curBatesStamp
                        ? t('previewActiveNotice')
                        : t('previewSkippedNotice')}
                    </span>
                    {curPageNumberStamp && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: 'rgba(56, 189, 248, 0.14)',
                          color: '#38bdf8',
                        }}
                      >
                        {curPageNumberStamp.text}
                      </span>
                    )}
                    {curBatesStamp && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: 'rgba(16, 185, 129, 0.14)',
                          color: '#34d399',
                          fontFamily: 'monospace',
                        }}
                      >
                        {curBatesStamp.text}
                      </span>
                    )}
                  </div>

                  {/* Live Canvas Frame */}
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '14px',
                      background: '#0b1220',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      ref={previewContainerRef}
                      style={{
                        position: 'relative',
                        width: '100%',
                        maxWidth: '520px',
                        aspectRatio: `${currentPage.visualWidthPt} / ${currentPage.visualHeightPt}`,
                        overflow: 'hidden',
                        borderRadius: '4px',
                        boxShadow: '0 10px 26px rgba(0,0,0,0.45)',
                        background: '#ffffff',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={currentPage.previewDataUrl}
                        alt={`Page ${currentPageNum}`}
                        style={{
                          width: '100%',
                          height: '100%',
                          display: 'block',
                          objectFit: 'contain',
                          userSelect: 'none',
                        }}
                      />

                      {/* Watermark Live Overlay */}
                      {wmMatchesCur &&
                        (watermark.layoutMode === 'diagonal-grid'
                          ? [0.2, 0.5, 0.8].flatMap((ny) =>
                              [0.2, 0.5, 0.8].map((nx) => ({ nx, ny, scale: 0.62 }))
                            )
                          : [
                              {
                                nx: watermark.position.endsWith('-left')
                                  ? 0.18
                                  : watermark.position.endsWith('-right')
                                    ? 0.82
                                    : 0.5,
                                ny: watermark.position.startsWith('top-')
                                  ? 0.12
                                  : watermark.position.startsWith('bottom-')
                                    ? 0.88
                                    : 0.5,
                                scale: 1,
                              },
                            ]
                        ).map((pt, idx) =>
                          watermark.kind === 'text' && watermark.text.trim() ? (
                            <div
                              key={idx}
                              style={{
                                position: 'absolute',
                                left: `${pt.nx * 100}%`,
                                top: `${pt.ny * 100}%`,
                                transform: `translate(-50%, -50%) rotate(${watermark.angleDeg}deg)`,
                                fontFamily: getPreviewCssFont(watermark.fontChoice),
                                fontWeight: watermark.bold ? 700 : 400,
                                fontSize: `${Math.max(6, watermark.fontSizePt * pt.scale * pxScale)}px`,
                                color: watermark.color,
                                opacity: watermark.opacity,
                                whiteSpace: 'pre-wrap',
                                textAlign: 'center',
                                lineHeight: 1.15,
                                pointerEvents: 'none',
                                userSelect: 'none',
                                zIndex: 4,
                              }}
                            >
                              {watermark.text}
                            </div>
                          ) : watermark.kind === 'image' && watermark.imageDataUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              key={idx}
                              src={watermark.imageDataUrl}
                              alt="Watermark Logo"
                              style={{
                                position: 'absolute',
                                left: `${pt.nx * 100}%`,
                                top: `${pt.ny * 100}%`,
                                width: `${watermark.imageWidthPercent * pt.scale}%`,
                                height: 'auto',
                                transform: `translate(-50%, -50%) rotate(${watermark.angleDeg}deg)`,
                                opacity: watermark.opacity,
                                pointerEvents: 'none',
                                userSelect: 'none',
                                zIndex: 4,
                              }}
                            />
                          ) : null
                        )}

                      {/* Page Numbers Live Overlay */}
                      {curPageNumberStamp &&
                        renderLiveMarginBadge(
                          curPageNumberStamp.text,
                          curPageNumberStamp.pos,
                          pageNumbers.marginPt,
                          pageNumbers.fontChoice,
                          pageNumbers.bold,
                          pageNumbers.fontSizePt,
                          pageNumbers.color,
                          pageNumbers.opacity,
                          false
                        )}

                      {/* Bates Stamp Live Overlay */}
                      {curBatesStamp &&
                        renderLiveMarginBadge(
                          curBatesStamp.text,
                          curBatesStamp.pos,
                          bates.marginPt,
                          bates.fontChoice,
                          bates.bold,
                          bates.fontSizePt,
                          bates.color,
                          bates.opacity,
                          bates.whiteBacking
                        )}
                    </div>
                  </div>

                  {/* Export Action Button */}
                  <button
                    type="button"
                    disabled={isProcessing || !hasAnyActiveLayer}
                    onClick={() => void handleExport()}
                    style={{
                      width: '100%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      padding: '13px 18px',
                      borderRadius: '12px',
                      background:
                        isProcessing || !hasAnyActiveLayer ? 'rgba(56, 189, 248, 0.25)' : '#2563eb',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '0.96rem',
                      border: 'none',
                      cursor: isProcessing || !hasAnyActiveLayer ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {isProcessing && progress ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        <span>
                          {t('processingProgress', { cur: progress.cur, tot: progress.tot })}
                        </span>
                      </>
                    ) : !hasAnyActiveLayer ? (
                      <span>{t('enableOneLayerHint')}</span>
                    ) : (
                      <>
                        <Stamp size={18} />
                        <span>{t('applyExportBtn')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Exported Verified Result Section */}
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
                    pages: exportResult.pageCount,
                    wmCount: exportResult.watermarkedPagesCount,
                    pnCount: exportResult.numberedPagesCount,
                    batesCount: exportResult.batesPagesCount,
                    size: formatBytes(exportResult.pdfBytes.byteLength),
                  })}
                </div>
                {exportResult.firstBatesLabel && exportResult.lastBatesLabel && (
                  <div
                    style={{
                      marginTop: '4px',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      fontFamily: 'monospace',
                      color: '#38bdf8',
                    }}
                  >
                    {t('resultBatesRange', {
                      first: exportResult.firstBatesLabel,
                      last: exportResult.lastBatesLabel,
                    })}
                  </div>
                )}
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
                        alt={`Stamped page ${idx + 1}`}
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
                { href: '/tools/pdf-editor-sign-fill', label: t('linkFillSign') },
                { href: '/tools/redact-pdf-online', label: t('linkRedact') },
                { href: '/tools/crop-resize-pdf-online', label: t('linkCropResize') },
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
          <NextStepTools currentSlug="pdf-watermark-page-numbers" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="pdf-watermark-page-numbers"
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
