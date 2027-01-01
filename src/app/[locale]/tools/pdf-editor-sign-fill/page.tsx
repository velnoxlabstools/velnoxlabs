'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  EditorToolMode,
  FontChoice,
  PdfOverlayItem,
  SavedSignatureAsset,
  LoadedPdfDocumentData,
  TextAnnotationItem,
  loadPdfForSigning,
  cropCanvasSignatureToPng,
  renderTypedSignatureToPng,
  removeSignaturePaperBackground,
  exportFilledAndSignedPdf,
} from './pdfFillSignEngine';
import {
  Upload,
  Download,
  ShieldCheck,
  PenTool,
  Type,
  Check,
  X,
  Circle,
  Calendar,
  Eraser,
  MousePointer2,
  Trash2,
  Undo2,
  RotateCcw,
  Loader2,
  AlertCircle,
  ArrowRight,
  Lock,
  Smartphone,
  Plus,
  ImagePlus,
  Copy,
} from 'lucide-react';

const INK_COLORS = [
  { id: 'black', hex: '#111827' },
  { id: 'blue', hex: '#1D4ED8' },
  { id: 'red', hex: '#DC2626' },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'document';
}

export default function PdfFillSignPage() {
  const locale = useLocale();
  const t = useTranslations('ToolUI.pdfEditorSignFill');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sigUploadRef = useRef<HTMLInputElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const pageContainerRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const [pdfData, setPdfData] = useState<LoadedPdfDocumentData | null>(null);
  const [acroValues, setAcroValues] = useState<Record<string, string | boolean>>({});
  const [showAcroPanel, setShowAcroPanel] = useState<boolean>(true);

  const [toolMode, setToolMode] = useState<EditorToolMode>('text');
  const [inkColor, setInkColor] = useState<string>('#111827');
  const [fontChoice, setFontChoice] = useState<FontChoice>('sans');
  const [defaultFontSize, setDefaultFontSize] = useState<number>(13);
  const [flattenPdf, setFlattenPdf] = useState<boolean>(true);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);

  const [overlays, setOverlays] = useState<PdfOverlayItem[]>([]);
  const [history, setHistory] = useState<PdfOverlayItem[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [savedSignatures, setSavedSignatures] = useState<SavedSignatureAsset[]>([]);
  const [activeSignatureId, setActiveSignatureId] = useState<string | null>(null);

  // Signature creator modal state
  const [isSigModalOpen, setIsSigModalOpen] = useState<boolean>(false);
  const [sigTab, setSigTab] = useState<'draw' | 'type' | 'upload'>('draw');
  const [sigDrawInk, setSigDrawInk] = useState<string>('#111827');
  const [sigStrokeWidth, setSigStrokeWidth] = useState<number>(3);
  const [sigTypedName, setSigTypedName] = useState<string>('');
  const [sigTypedStyle, setSigTypedStyle] = useState<number>(0);
  const [sigRemoveBg, setSigRemoveBg] = useState<boolean>(true);
  const [sigUploadPreview, setSigUploadPreview] = useState<{
    dataUrl: string;
    aspectRatio: number;
  } | null>(null);
  const [pendingSignPlacement, setPendingSignPlacement] = useState<{
    pageIndex: number;
    normX: number;
    normY: number;
  } | null>(null);

  const isDrawingRef = useRef<boolean>(false);
  const lastDrawPtRef = useRef<{ x: number; y: number } | null>(null);

  const [isDragOverFile, setIsDragOverFile] = useState<boolean>(false);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Drag/resize state
  const dragStateRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    pageIndex: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    aspectRatio?: number;
  } | null>(null);

  const pushHistory = useCallback((nextOverlays: PdfOverlayItem[]) => {
    setHistory((prev) => [...prev.slice(-24), nextOverlays]);
  }, []);

  const updateOverlays = useCallback(
    (updater: (prev: PdfOverlayItem[]) => PdfOverlayItem[], recordHistory = true) => {
      setOverlays((prev) => {
        if (recordHistory) pushHistory(prev);
        return updater(prev);
      });
    },
    [pushHistory]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setOverlays(previous);
      setSelectedId(null);
      return prev.slice(0, -1);
    });
  }, []);

  // Delete selected item on Delete/Backspace when not typing inside input/textarea
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        updateOverlays((prev) => prev.filter((item) => item.id !== selectedId));
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, handleUndo, updateOverlays]);

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    setErrorMsg(null);
    setIsLoadingPdf(true);
    setOverlays([]);
    setHistory([]);
    setSelectedId(null);

    try {
      const loaded = await loadPdfForSigning(file);
      const initialAcro: Record<string, string | boolean> = {};
      for (const f of loaded.acroFormFields) {
        initialAcro[f.name] = f.value;
      }
      setAcroValues(initialAcro);
      setPdfData(loaded);
      setActivePageIndex(0);
    } catch {
      setPdfData(null);
      setErrorMsg(t('errLoadFailed'));
    } finally {
      setIsLoadingPdf(false);
    }
  };

  const placeSignatureOnPage = useCallback(
    (sig: SavedSignatureAsset, pageIndex: number, normX: number, normY: number) => {
      const pageInfo = pdfData?.pages[pageIndex];
      const pageAspect = pageInfo
        ? pageInfo.visualWidthPt / Math.max(1, pageInfo.visualHeightPt)
        : 0.77;
      const normW = 0.24;
      const normH = Math.max(
        0.035,
        Math.min(0.28, (normW * pageAspect) / Math.max(0.3, sig.aspectRatio))
      );
      const clampedX = Math.max(0.02, Math.min(1 - normW - 0.02, normX - normW / 2));
      const clampedY = Math.max(0.02, Math.min(1 - normH - 0.02, normY - normH / 2));

      const id = makeId('sig');
      updateOverlays((prev) => [
        ...prev,
        {
          id,
          kind: 'signature',
          pageIndex,
          normX: clampedX,
          normY: clampedY,
          normW,
          normH,
          dataUrl: sig.dataUrl,
          aspectRatio: sig.aspectRatio,
        },
      ]);
      setSelectedId(id);
      setToolMode('select');
    },
    [pdfData, updateOverlays]
  );

  const handlePageClick = (e: React.MouseEvent<HTMLDivElement>, pageIndex: number) => {
    if (dragStateRef.current) return;
    if ((e.target as HTMLElement).closest('[data-overlay-item="true"]')) return;

    setActivePageIndex(pageIndex);

    if (toolMode === 'select') {
      setSelectedId(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = Math.max(
      0.02,
      Math.min(0.95, (e.clientX - rect.left) / Math.max(1, rect.width))
    );
    const clickY = Math.max(
      0.02,
      Math.min(0.95, (e.clientY - rect.top) / Math.max(1, rect.height))
    );

    if (toolMode === 'sign') {
      const chosen = savedSignatures.find((s) => s.id === activeSignatureId) || savedSignatures[0];
      if (!chosen) {
        setPendingSignPlacement({ pageIndex, normX: clickX, normY: clickY });
        setIsSigModalOpen(true);
        return;
      }
      placeSignatureOnPage(chosen, pageIndex, clickX, clickY);
      return;
    }

    if (toolMode === 'text' || toolMode === 'date') {
      const id = makeId(toolMode);
      const formattedDate =
        toolMode === 'date'
          ? new Intl.DateTimeFormat(locale, {
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
            }).format(new Date())
          : '';
      const normW = toolMode === 'date' ? 0.19 : 0.28;
      const normH = 0.042;
      updateOverlays((prev) => [
        ...prev,
        {
          id,
          kind: toolMode,
          pageIndex,
          normX: Math.min(1 - normW - 0.02, clickX),
          normY: Math.min(1 - normH - 0.02, Math.max(0.01, clickY - 0.016)),
          normW,
          normH,
          text: formattedDate,
          fontSizePt: defaultFontSize,
          fontChoice,
          bold: false,
          color: inkColor,
        },
      ]);
      setSelectedId(id);
      setToolMode('select');
      return;
    }

    if (toolMode === 'check' || toolMode === 'cross' || toolMode === 'dot') {
      const pageInfo = pdfData?.pages[pageIndex];
      const pageAspect = pageInfo
        ? pageInfo.visualWidthPt / Math.max(1, pageInfo.visualHeightPt)
        : 0.77;
      const normW = 0.036;
      const normH = normW * pageAspect;
      const id = makeId('mark');
      updateOverlays((prev) => [
        ...prev,
        {
          id,
          kind: 'mark',
          markType: toolMode,
          pageIndex,
          normX: Math.max(0.01, Math.min(1 - normW - 0.01, clickX - normW / 2)),
          normY: Math.max(0.01, Math.min(1 - normH - 0.01, clickY - normH / 2)),
          normW,
          normH,
          color: inkColor,
        },
      ]);
      setSelectedId(id);
      return;
    }

    if (toolMode === 'whiteout') {
      const normW = 0.22;
      const normH = 0.038;
      const id = makeId('wo');
      updateOverlays((prev) => [
        ...prev,
        {
          id,
          kind: 'whiteout',
          pageIndex,
          normX: Math.max(0.01, Math.min(1 - normW - 0.01, clickX - normW / 2)),
          normY: Math.max(0.01, Math.min(1 - normH - 0.01, clickY - normH / 2)),
          normW,
          normH,
        },
      ]);
      setSelectedId(id);
      setToolMode('select');
    }
  };

  // Smooth window-level pointer move/up for dragging and resizing items
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      const container = pageContainerRefs.current[ds.pageIndex];
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const dx = (e.clientX - ds.startClientX) / Math.max(1, rect.width);
      const dy = (e.clientY - ds.startClientY) / Math.max(1, rect.height);

      setOverlays((prev) =>
        prev.map((item) => {
          if (item.id !== ds.id) return item;
          if (ds.mode === 'move') {
            return {
              ...item,
              normX: Math.max(0, Math.min(1 - item.normW, ds.origX + dx)),
              normY: Math.max(0, Math.min(1 - item.normH, ds.origY + dy)),
            };
          }
          const nextW = Math.max(0.025, Math.min(1 - item.normX, ds.origW + dx));
          let nextH = Math.max(0.022, Math.min(1 - item.normY, ds.origH + dy));
          if (item.kind === 'signature' && ds.aspectRatio) {
            const pageRatio = rect.width / Math.max(1, rect.height);
            nextH = Math.max(
              0.025,
              Math.min(1 - item.normY, (nextW * pageRatio) / Math.max(0.3, ds.aspectRatio))
            );
          } else if (item.kind === 'mark') {
            const pageRatio = rect.width / Math.max(1, rect.height);
            nextH = Math.max(0.022, Math.min(1 - item.normY, nextW * pageRatio));
          }
          return { ...item, normW: nextW, normH: nextH };
        })
      );
    };

    const onPointerUp = () => {
      if (dragStateRef.current) {
        dragStateRef.current = null;
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  // Signature Draw Pad Pointer Events
  const getCanvasLocalPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height,
    };
  };

  const handleDrawPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasLocalPt(e);
    isDrawingRef.current = true;
    lastDrawPtRef.current = pt;

    const ctx = drawCanvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.fillStyle = sigDrawInk;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, sigStrokeWidth * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const handleDrawPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastDrawPtRef.current) return;
    e.preventDefault();
    const pt = getCanvasLocalPt(e);
    const ctx = drawCanvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.strokeStyle = sigDrawInk;
      ctx.lineWidth = sigStrokeWidth * 1.45;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(lastDrawPtRef.current.x, lastDrawPtRef.current.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
    lastDrawPtRef.current = pt;
  };

  const handleDrawPointerUp = () => {
    isDrawingRef.current = false;
    lastDrawPtRef.current = null;
  };

  const clearDrawCanvas = () => {
    const canvas = drawCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const handleSaveSignatureFromModal = () => {
    let result: { dataUrl: string; aspectRatio: number } | null = null;

    if (sigTab === 'draw' && drawCanvasRef.current) {
      result = cropCanvasSignatureToPng(drawCanvasRef.current);
    } else if (sigTab === 'type') {
      result = renderTypedSignatureToPng(sigTypedName, sigTypedStyle, sigDrawInk);
    } else if (sigTab === 'upload') {
      result = sigUploadPreview;
    }

    if (!result) return;

    const newSig: SavedSignatureAsset = {
      id: makeId('savedsig'),
      label: sigTypedName.trim() || `${t('signatureLabel')} ${savedSignatures.length + 1}`,
      dataUrl: result.dataUrl,
      aspectRatio: result.aspectRatio,
    };

    setSavedSignatures((prev) => [...prev, newSig]);
    setActiveSignatureId(newSig.id);
    setIsSigModalOpen(false);
    clearDrawCanvas();
    setSigUploadPreview(null);

    if (pendingSignPlacement) {
      placeSignatureOnPage(
        newSig,
        pendingSignPlacement.pageIndex,
        pendingSignPlacement.normX,
        pendingSignPlacement.normY
      );
      setPendingSignPlacement(null);
    } else if (pdfData) {
      placeSignatureOnPage(newSig, activePageIndex, 0.5, 0.72);
    }
  };

  const handleSigFileUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const processed = await removeSignaturePaperBackground(file, sigRemoveBg);
      setSigUploadPreview(processed);
    } catch {
      setErrorMsg(t('errInvalidSigImg'));
    }
  };

  const handleDuplicateItem = (item: PdfOverlayItem) => {
    const copyId = makeId(item.kind);
    const copyItem: PdfOverlayItem = {
      ...item,
      id: copyId,
      normX: Math.min(1 - item.normW, item.normX + 0.03),
      normY: Math.min(1 - item.normH, item.normY + 0.03),
    };
    updateOverlays((prev) => [...prev, copyItem]);
    setSelectedId(copyId);
  };

  const handleDownloadPdf = async () => {
    if (!pdfData) return;
    setIsExporting(true);
    setErrorMsg(null);

    try {
      const outBytes = await exportFilledAndSignedPdf(
        pdfData.pdfBytes,
        overlays,
        acroValues,
        flattenPdf
      );
      const buf = new ArrayBuffer(outBytes.byteLength);
      new Uint8Array(buf).set(outBytes);
      const blob = new Blob([buf], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stripPdfExt(pdfData.fileName)}-signed.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      setErrorMsg(t('errExportFailed'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetAll = () => {
    setPdfData(null);
    setOverlays([]);
    setHistory([]);
    setSelectedId(null);
    setAcroValues({});
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const selectedItem = overlays.find((o) => o.id === selectedId) || null;
  const typedPreviews =
    isSigModalOpen && typeof document !== 'undefined'
      ? [0, 1, 2, 3].map((idx) =>
          renderTypedSignatureToPng(sigTypedName || 'Alex Morgan', idx, sigDrawInk)
        )
      : [];

  const toolbarButtons: { mode: EditorToolMode; label: string; icon: React.ReactNode }[] = [
    { mode: 'select', label: t('toolSelect'), icon: <MousePointer2 size={15} /> },
    { mode: 'text', label: t('toolText'), icon: <Type size={15} /> },
    { mode: 'check', label: t('toolCheck'), icon: <Check size={15} /> },
    { mode: 'cross', label: t('toolCross'), icon: <X size={15} /> },
    { mode: 'dot', label: t('toolDot'), icon: <Circle size={13} /> },
    { mode: 'date', label: t('toolDate'), icon: <Calendar size={15} /> },
    { mode: 'whiteout', label: t('toolWhiteout'), icon: <Eraser size={15} /> },
    { mode: 'sign', label: t('toolSign'), icon: <PenTool size={15} /> },
  ];

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '1040px',
          margin: '0 auto',
        }}
      >
        <SectionHeading as="h1" title={t('title')} subtitle={t('subtitle')} />

        {/* Privacy + No Watermark + Mobile Badges */}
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

        {/* Hidden PDF File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          style={{ display: 'none' }}
          onChange={(e) => {
            void handleFilePick(e.target.files?.[0]);
          }}
        />

        {/* Error Message */}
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

        {/* Initial Dropzone when no PDF loaded */}
        {!pdfData && (
          <div
            style={{
              padding: '20px',
              borderRadius: '18px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOverFile(true);
              }}
              onDragLeave={() => setIsDragOverFile(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOverFile(false);
                void handleFilePick(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              style={{
                padding: '44px 20px',
                borderRadius: '14px',
                border: isDragOverFile ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
                background: isDragOverFile ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
                textAlign: 'center',
                cursor: 'pointer',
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
                  <Loader2 size={22} className="animate-spin" />
                  <span>{t('loadingPdfStatus')}</span>
                </div>
              ) : (
                <div>
                  <div
                    style={{
                      width: '52px',
                      height: '52px',
                      borderRadius: '14px',
                      background: 'rgba(37, 99, 235, 0.16)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '12px',
                    }}
                  >
                    <Upload size={24} color="#60a5fa" />
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '1.08rem', marginBottom: '6px' }}>
                    {t('dropzoneTitle')}
                  </div>
                  <div
                    style={{
                      fontSize: '0.86rem',
                      color: 'var(--text-muted)',
                      marginBottom: '16px',
                    }}
                  >
                    {t('dropzoneSubtitle')}
                  </div>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '10px 22px',
                      borderRadius: '10px',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                    }}
                  >
                    {t('chooseFileBtn')}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Active Interactive Editor */}
        {pdfData && (
          <div
            style={{
              borderRadius: '18px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              overflow: 'hidden',
            }}
          >
            {/* Editor Sticky Toolbar */}
            <div
              style={{
                padding: '12px 14px',
                borderBottom: '1px solid var(--border-color)',
                background: 'var(--bg-main)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              {/* Row 1: Primary Tools & Download */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {toolbarButtons.map((btn) => {
                    const active = toolMode === btn.mode;
                    return (
                      <button
                        key={btn.mode}
                        type="button"
                        onClick={() => {
                          if (btn.mode === 'sign' && savedSignatures.length === 0) {
                            setPendingSignPlacement({
                              pageIndex: activePageIndex,
                              normX: 0.5,
                              normY: 0.72,
                            });
                            setIsSigModalOpen(true);
                          } else {
                            setToolMode(btn.mode);
                          }
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '7px 11px',
                          borderRadius: '9px',
                          border: active ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                          background: active ? 'rgba(56, 189, 248, 0.16)' : 'var(--bg-card)',
                          color: active ? '#38bdf8' : 'var(--text-main)',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {btn.icon}
                        <span>{btn.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Action Controls */}
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}
                >
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={history.length === 0}
                    title={t('undoBtn')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '7px 10px',
                      borderRadius: '9px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: history.length === 0 ? 'var(--text-muted)' : 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: history.length === 0 ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <Undo2 size={14} />
                    <span>{t('undoBtn')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetAll}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '7px 10px',
                      borderRadius: '9px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={14} />
                    <span>{t('resetBtn')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void handleDownloadPdf();
                    }}
                    disabled={isExporting}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '8px 16px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#16a34a',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.86rem',
                      cursor: isExporting ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {isExporting ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>{t('exportingBtn')}</span>
                      </>
                    ) : (
                      <>
                        <Download size={15} />
                        <span>{t('downloadPdfBtn')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Row 2: Color, Font, Saved Signatures, Flatten Lock */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  paddingTop: '6px',
                  borderTop: '1px solid var(--border-color)',
                  fontSize: '0.8rem',
                }}
              >
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}
                >
                  {/* Ink Colors */}
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                      {t('inkLabel')}:
                    </span>
                    {INK_COLORS.map((c) => {
                      const isCur =
                        selectedItem && 'color' in selectedItem
                          ? selectedItem.color === c.hex
                          : inkColor === c.hex;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setInkColor(c.hex);
                            if (selectedItem && 'color' in selectedItem) {
                              updateOverlays((prev) =>
                                prev.map((o) =>
                                  o.id === selectedItem.id && 'color' in o
                                    ? { ...o, color: c.hex }
                                    : o
                                )
                              );
                            }
                          }}
                          style={{
                            width: '20px',
                            height: '20px',
                            borderRadius: '999px',
                            background: c.hex,
                            border: isCur ? '2px solid #38bdf8' : '2px solid #ffffff44',
                            cursor: 'pointer',
                          }}
                          aria-label={c.id}
                        />
                      );
                    })}
                  </div>

                  {/* Font Choice + Size */}
                  <select
                    value={
                      selectedItem && (selectedItem.kind === 'text' || selectedItem.kind === 'date')
                        ? selectedItem.fontChoice
                        : fontChoice
                    }
                    onChange={(e) => {
                      const val = e.target.value as FontChoice;
                      setFontChoice(val);
                      if (
                        selectedItem &&
                        (selectedItem.kind === 'text' || selectedItem.kind === 'date')
                      ) {
                        updateOverlays((prev) =>
                          prev.map((o) =>
                            o.id === selectedItem.id && (o.kind === 'text' || o.kind === 'date')
                              ? { ...o, fontChoice: val }
                              : o
                          )
                        );
                      }
                    }}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                    }}
                  >
                    <option value="sans">{t('fontSans')}</option>
                    <option value="serif">{t('fontSerif')}</option>
                    <option value="mono">{t('fontMono')}</option>
                  </select>

                  <select
                    value={
                      selectedItem && (selectedItem.kind === 'text' || selectedItem.kind === 'date')
                        ? selectedItem.fontSizePt
                        : defaultFontSize
                    }
                    onChange={(e) => {
                      const sz = Number(e.target.value);
                      setDefaultFontSize(sz);
                      if (
                        selectedItem &&
                        (selectedItem.kind === 'text' || selectedItem.kind === 'date')
                      ) {
                        updateOverlays((prev) =>
                          prev.map((o) =>
                            o.id === selectedItem.id && (o.kind === 'text' || o.kind === 'date')
                              ? { ...o, fontSizePt: sz }
                              : o
                          )
                        );
                      }
                    }}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                    }}
                  >
                    {[9, 10, 11, 12, 13, 14, 16, 18, 22, 26].map((sz) => (
                      <option key={sz} value={sz}>
                        {sz} pt
                      </option>
                    ))}
                  </select>

                  {/* Saved Signatures Bar */}
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    {savedSignatures.map((sig) => (
                      <button
                        key={sig.id}
                        type="button"
                        onClick={() => {
                          setActiveSignatureId(sig.id);
                          placeSignatureOnPage(sig, activePageIndex, 0.5, 0.72);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '3px 8px',
                          borderRadius: '7px',
                          border:
                            activeSignatureId === sig.id
                              ? '1px solid #38bdf8'
                              : '1px solid var(--border-color)',
                          background: '#ffffff',
                          color: '#0f172a',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                        title={t('stampSignatureHint')}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={sig.dataUrl}
                          alt={sig.label}
                          style={{ height: '16px', width: 'auto', display: 'block' }}
                        />
                        <span>+</span>
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => {
                        setPendingSignPlacement(null);
                        setIsSigModalOpen(true);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 9px',
                        borderRadius: '7px',
                        border: '1px dashed #38bdf8',
                        background: 'rgba(56, 189, 248, 0.1)',
                        color: '#38bdf8',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Plus size={13} />
                      <span>{t('newSignatureBtn')}</span>
                    </button>
                  </div>
                </div>

                {/* Flatten Toggle */}
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    cursor: 'pointer',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={flattenPdf}
                    onChange={(e) => setFlattenPdf(e.target.checked)}
                  />
                  <Lock size={13} color="#34d399" />
                  <span>{t('flattenLockLabel')}</span>
                </label>
              </div>

              {/* Selected Item Context Controls */}
              {selectedItem && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    background: 'rgba(56, 189, 248, 0.08)',
                    border: '1px solid rgba(56, 189, 248, 0.25)',
                    fontSize: '0.79rem',
                  }}
                >
                  <span style={{ color: '#7dd3fc', fontWeight: 600 }}>{t('selectedItemHint')}</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {(selectedItem.kind === 'text' || selectedItem.kind === 'date') && (
                      <button
                        type="button"
                        onClick={() => {
                          updateOverlays((prev) =>
                            prev.map((o) =>
                              o.id === selectedItem.id && (o.kind === 'text' || o.kind === 'date')
                                ? { ...o, bold: !o.bold }
                                : o
                            )
                          );
                        }}
                        style={{
                          padding: '3px 8px',
                          borderRadius: '6px',
                          border: selectedItem.bold
                            ? '1px solid #38bdf8'
                            : '1px solid var(--border-color)',
                          background: selectedItem.bold
                            ? 'rgba(56, 189, 248, 0.2)'
                            : 'var(--bg-card)',
                          color: 'var(--text-main)',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        B
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDuplicateItem(selectedItem)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-card)',
                        color: 'var(--text-main)',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Copy size={13} />
                      <span>{t('duplicateBtn')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        updateOverlays((prev) => prev.filter((o) => o.id !== selectedItem.id));
                        setSelectedId(null);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        border: '1px solid rgba(239, 68, 68, 0.4)',
                        background: 'rgba(239, 68, 68, 0.14)',
                        color: '#fca5a5',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={13} />
                      <span>{t('deleteBtn')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Interactive AcroForm Fields Section (If Detected in PDF) */}
            {pdfData.acroFormFields.length > 0 && (
              <div
                style={{
                  padding: '12px 16px',
                  borderBottom: '1px solid var(--border-color)',
                  background: 'rgba(16, 185, 129, 0.06)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: showAcroPanel ? '10px' : 0,
                  }}
                >
                  <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#34d399' }}>
                    {t('acroFormTitle')} ({pdfData.acroFormFields.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAcroPanel((v) => !v)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#38bdf8',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {showAcroPanel ? t('hideFieldsBtn') : t('showFieldsBtn')}
                  </button>
                </div>

                {showAcroPanel && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                      gap: '10px',
                      maxHeight: '240px',
                      overflowY: 'auto',
                      paddingRight: '4px',
                    }}
                  >
                    {pdfData.acroFormFields.map((f) => (
                      <div
                        key={f.name}
                        style={{
                          padding: '8px 10px',
                          borderRadius: '9px',
                          background: 'var(--bg-main)',
                          border: '1px solid var(--border-color)',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '0.73rem',
                            color: 'var(--text-muted)',
                            marginBottom: '4px',
                            wordBreak: 'break-word',
                          }}
                        >
                          {f.name}
                        </div>

                        {f.type === 'checkbox' ? (
                          <label
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              fontSize: '0.82rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(acroValues[f.name])}
                              onChange={(e) =>
                                setAcroValues((prev) => ({ ...prev, [f.name]: e.target.checked }))
                              }
                            />
                            <span>
                              {Boolean(acroValues[f.name])
                                ? t('checkedLabel')
                                : t('uncheckedLabel')}
                            </span>
                          </label>
                        ) : f.options && f.options.length > 0 ? (
                          <select
                            value={String(acroValues[f.name] ?? '')}
                            onChange={(e) =>
                              setAcroValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                            }
                            style={{
                              width: '100%',
                              padding: '5px 8px',
                              borderRadius: '6px',
                              border: '1px solid var(--border-color)',
                              background: 'var(--bg-card)',
                              color: 'var(--text-main)',
                              fontSize: '0.82rem',
                            }}
                          >
                            <option value="">--</option>
                            {f.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={String(acroValues[f.name] ?? '')}
                            onChange={(e) =>
                              setAcroValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                            }
                            style={{
                              width: '100%',
                              padding: '5px 8px',
                              borderRadius: '6px',
                              border: '1px solid var(--border-color)',
                              background: 'var(--bg-card)',
                              color: 'var(--text-main)',
                              fontSize: '0.82rem',
                            }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Quick Mode Prompt */}
            <div
              style={{
                padding: '8px 14px',
                background: 'rgba(37, 99, 235, 0.08)',
                borderBottom: '1px solid var(--border-color)',
                fontSize: '0.8rem',
                color: '#93c5fd',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <span>
                {toolMode === 'select'
                  ? t('hintSelectMode')
                  : toolMode === 'sign'
                    ? t('hintSignMode')
                    : t('hintClickToPlace')}
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                {pdfData.fileName} • {pdfData.pageCount} {t('pagesWord')}
              </span>
            </div>

            {/* PDF Pages Interactive Stack */}
            <div
              style={{
                padding: '18px',
                background: '#0f172a',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '20px',
                maxHeight: '78vh',
                overflowY: 'auto',
              }}
            >
              {pdfData.pages.map((pg) => {
                const pageOverlays = overlays.filter((o) => o.pageIndex === pg.pageIndex);
                return (
                  <div key={pg.pageIndex} style={{ width: '100%', maxWidth: '780px' }}>
                    <div
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: '#94a3b8',
                        marginBottom: '6px',
                      }}
                    >
                      {t('pageLabel')} {pg.pageNumber} / {pdfData.pageCount}
                    </div>

                    <div
                      ref={(el) => {
                        pageContainerRefs.current[pg.pageIndex] = el;
                      }}
                      onClick={(e) => handlePageClick(e, pg.pageIndex)}
                      style={{
                        position: 'relative',
                        width: '100%',
                        background: '#ffffff',
                        borderRadius: '4px',
                        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
                        cursor: toolMode === 'select' ? 'default' : 'crosshair',
                        userSelect: 'none',
                        overflow: 'hidden',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pg.previewDataUrl}
                        alt={`${t('pageLabel')} ${pg.pageNumber}`}
                        draggable={false}
                        style={{
                          width: '100%',
                          height: 'auto',
                          display: 'block',
                          pointerEvents: 'none',
                        }}
                      />

                      {/* Interactive Placed Overlays */}
                      {pageOverlays.map((item) => {
                        const isSelected = item.id === selectedId;
                        return (
                          <div
                            key={item.id}
                            data-overlay-item="true"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setSelectedId(item.id);
                              setActivePageIndex(pg.pageIndex);
                              if ((e.target as HTMLElement).dataset.resizeHandle === 'true') return;
                              if ((e.target as HTMLElement).tagName.toLowerCase() === 'textarea') {
                                return;
                              }
                              pushHistory(overlays);
                              dragStateRef.current = {
                                id: item.id,
                                mode: 'move',
                                pageIndex: pg.pageIndex,
                                startClientX: e.clientX,
                                startClientY: e.clientY,
                                origX: item.normX,
                                origY: item.normY,
                                origW: item.normW,
                                origH: item.normH,
                                aspectRatio:
                                  item.kind === 'signature' ? item.aspectRatio : undefined,
                              };
                            }}
                            style={{
                              position: 'absolute',
                              left: `${item.normX * 100}%`,
                              top: `${item.normY * 100}%`,
                              width: `${item.normW * 100}%`,
                              height: `${item.normH * 100}%`,
                              border: isSelected
                                ? '1.5px solid #2563eb'
                                : '1px dashed rgba(37, 99, 235, 0.35)',
                              background:
                                item.kind === 'whiteout'
                                  ? '#ffffff'
                                  : isSelected
                                    ? 'rgba(56, 189, 248, 0.08)'
                                    : 'transparent',
                              cursor: 'move',
                              touchAction: 'none',
                              boxSizing: 'border-box',
                            }}
                          >
                            {(item.kind === 'text' || item.kind === 'date') && (
                              <textarea
                                value={(item as TextAnnotationItem).text}
                                autoFocus={isSelected && item.kind === 'text' && !item.text}
                                placeholder={t('typeHerePlaceholder')}
                                onFocus={() => setSelectedId(item.id)}
                                onChange={(e) => {
                                  const nextTxt = e.target.value;
                                  setOverlays((prev) =>
                                    prev.map((o) =>
                                      o.id === item.id && (o.kind === 'text' || o.kind === 'date')
                                        ? { ...o, text: nextTxt }
                                        : o
                                    )
                                  );
                                }}
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  resize: 'none',
                                  border: 'none',
                                  outline: 'none',
                                  background: 'transparent',
                                  padding: '1px 3px',
                                  margin: 0,
                                  color: item.color,
                                  fontWeight: item.bold ? 700 : 400,
                                  fontFamily:
                                    item.fontChoice === 'serif'
                                      ? 'Georgia, "Times New Roman", serif'
                                      : item.fontChoice === 'mono'
                                        ? 'Consolas, monospace'
                                        : 'Helvetica, Arial, sans-serif',
                                  fontSize: `clamp(10px, ${(item.fontSizePt / 612) * 100}cqi, 32px)`,
                                  lineHeight: 1.2,
                                  overflow: 'hidden',
                                }}
                              />
                            )}

                            {item.kind === 'mark' && (
                              <div
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: item.color,
                                  fontWeight: 900,
                                  fontSize: '18px',
                                  lineHeight: 1,
                                  pointerEvents: 'none',
                                }}
                              >
                                {item.markType === 'check'
                                  ? '✓'
                                  : item.markType === 'cross'
                                    ? '✗'
                                    : '●'}
                              </div>
                            )}

                            {item.kind === 'signature' && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={item.dataUrl}
                                alt="Signature"
                                draggable={false}
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  objectFit: 'contain',
                                  display: 'block',
                                  pointerEvents: 'none',
                                }}
                              />
                            )}

                            {/* Corner Resize Handle */}
                            {isSelected && (
                              <div
                                data-resize-handle="true"
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  pushHistory(overlays);
                                  dragStateRef.current = {
                                    id: item.id,
                                    mode: 'resize',
                                    pageIndex: pg.pageIndex,
                                    startClientX: e.clientX,
                                    startClientY: e.clientY,
                                    origX: item.normX,
                                    origY: item.normY,
                                    origW: item.normW,
                                    origH: item.normH,
                                    aspectRatio:
                                      item.kind === 'signature' ? item.aspectRatio : undefined,
                                  };
                                }}
                                style={{
                                  position: 'absolute',
                                  right: '-6px',
                                  bottom: '-6px',
                                  width: '14px',
                                  height: '14px',
                                  borderRadius: '999px',
                                  background: '#2563eb',
                                  border: '2px solid #ffffff',
                                  cursor: 'nwse-resize',
                                  touchAction: 'none',
                                }}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Signature Creator Modal (Draw | Type | Upload) */}
        {isSigModalOpen && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 60,
              background: 'rgba(2, 6, 23, 0.78)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '540px',
                borderRadius: '18px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                padding: '18px',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '12px',
                }}
              >
                <h2 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 700 }}>
                  {t('sigModalTitle')}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setIsSigModalOpen(false);
                    setPendingSignPlacement(null);
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              {/* Modal Tabs */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                {(
                  [
                    { id: 'draw', label: t('sigTabDraw') },
                    { id: 'type', label: t('sigTabType') },
                    { id: 'upload', label: t('sigTabUpload') },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSigTab(tab.id)}
                    style={{
                      flex: 1,
                      padding: '8px',
                      borderRadius: '9px',
                      border:
                        sigTab === tab.id ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                      background: sigTab === tab.id ? 'rgba(56, 189, 248, 0.14)' : 'var(--bg-main)',
                      color: sigTab === tab.id ? '#38bdf8' : 'var(--text-main)',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Ink Color Selector inside Modal */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '10px',
                  fontSize: '0.82rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                    {t('inkLabel')}:
                  </span>
                  {INK_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSigDrawInk(c.hex)}
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '999px',
                        background: c.hex,
                        border: sigDrawInk === c.hex ? '2px solid #38bdf8' : '2px solid #ffffff44',
                        cursor: 'pointer',
                      }}
                      aria-label={c.id}
                    />
                  ))}
                </div>

                {sigTab === 'draw' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="range"
                      min={1}
                      max={6}
                      value={sigStrokeWidth}
                      onChange={(e) => setSigStrokeWidth(Number(e.target.value))}
                    />
                    <button
                      type="button"
                      onClick={clearDrawCanvas}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '7px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-main)',
                        color: 'var(--text-main)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {t('clearPadBtn')}
                    </button>
                  </div>
                )}
              </div>

              {/* Draw Pad */}
              {sigTab === 'draw' && (
                <div>
                  <canvas
                    ref={drawCanvasRef}
                    width={600}
                    height={200}
                    onPointerDown={handleDrawPointerDown}
                    onPointerMove={handleDrawPointerMove}
                    onPointerUp={handleDrawPointerUp}
                    onPointerCancel={handleDrawPointerUp}
                    style={{
                      width: '100%',
                      height: '170px',
                      borderRadius: '12px',
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      cursor: 'crosshair',
                      touchAction: 'none',
                      display: 'block',
                    }}
                  />
                  <div
                    style={{
                      marginTop: '6px',
                      fontSize: '0.77rem',
                      color: 'var(--text-muted)',
                      textAlign: 'center',
                    }}
                  >
                    {t('drawHint')}
                  </div>
                </div>
              )}

              {/* Type Tab */}
              {sigTab === 'type' && (
                <div>
                  <input
                    type="text"
                    value={sigTypedName}
                    onChange={(e) => setSigTypedName(e.target.value)}
                    placeholder={t('typeNamePlaceholder')}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-main)',
                      color: 'var(--text-main)',
                      fontSize: '0.94rem',
                      marginBottom: '10px',
                    }}
                  />
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '8px',
                    }}
                  >
                    {typedPreviews.map((pv, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSigTypedStyle(idx)}
                        style={{
                          padding: '10px',
                          borderRadius: '10px',
                          background: '#ffffff',
                          border: sigTypedStyle === idx ? '2px solid #2563eb' : '1px solid #cbd5e1',
                          height: '62px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        {pv && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={pv.dataUrl}
                            alt={`Style ${idx + 1}`}
                            style={{ maxHeight: '40px', maxWidth: '100%', objectFit: 'contain' }}
                          />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Upload Image Tab */}
              {sigTab === 'upload' && (
                <div>
                  <input
                    ref={sigUploadRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      void handleSigFileUpload(e.target.files?.[0]);
                    }}
                  />
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '0.82rem',
                      marginBottom: '10px',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={sigRemoveBg}
                      onChange={(e) => setSigRemoveBg(e.target.checked)}
                    />
                    <span>{t('removeBgLabel')}</span>
                  </label>
                  <div
                    onClick={() => sigUploadRef.current?.click()}
                    style={{
                      padding: '22px',
                      borderRadius: '12px',
                      border: '2px dashed var(--border-color)',
                      background: sigUploadPreview ? '#ffffff' : 'var(--bg-main)',
                      textAlign: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    {sigUploadPreview ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={sigUploadPreview.dataUrl}
                        alt="Uploaded signature"
                        style={{ maxHeight: '95px', maxWidth: '100%', margin: '0 auto' }}
                      />
                    ) : (
                      <div
                        style={{
                          display: 'inline-flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: '6px',
                          color: 'var(--text-muted)',
                          fontSize: '0.84rem',
                        }}
                      >
                        <ImagePlus size={22} color="#38bdf8" />
                        <span>{t('uploadSigBtn')}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Modal Save Button */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '8px',
                  marginTop: '14px',
                }}
              >
                <button
                  type="button"
                  onClick={handleSaveSignatureFromModal}
                  style={{
                    padding: '9px 20px',
                    borderRadius: '10px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('useSignatureBtn')}
                </button>
              </div>
            </div>
          </div>
        )}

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
          <NextStepTools currentSlug="pdf-editor-sign-fill" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="pdf-editor-sign-fill"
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
