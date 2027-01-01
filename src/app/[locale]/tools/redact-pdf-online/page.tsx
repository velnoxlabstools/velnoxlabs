'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  RedactBoxStyle,
  RedactExportScope,
  SensitivePatternPreset,
  RedactionBoxItem,
  LoadedRedactDocument,
  loadPdfForRedaction,
  findSearchRedactionBoxes,
  findPresetRedactionBoxes,
  exportPermanentlyRedactedPdf,
} from './redactPdfEngine';
import {
  Upload,
  Download,
  ShieldCheck,
  Search,
  Square,
  MousePointer2,
  Trash2,
  Undo2,
  RotateCcw,
  Loader2,
  AlertCircle,
  ArrowRight,
  Lock,
  Eye,
  EyeOff,
  Layers,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'document';
}

export default function RedactPdfPage() {
  const t = useTranslations('ToolUI.redactPdfOnline');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const [pdfData, setPdfData] = useState<LoadedRedactDocument | null>(null);
  const [boxes, setBoxes] = useState<RedactionBoxItem[]>([]);
  const [history, setHistory] = useState<RedactionBoxItem[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [drawMode, setDrawMode] = useState<'draw' | 'select'>('draw');
  const [seeThroughPreview, setSeeThroughPreview] = useState<boolean>(true);

  const [boxColor, setBoxColor] = useState<RedactBoxStyle>('black');
  const [stampLabel, setStampLabel] = useState<string>('');
  const [exportScope, setExportScope] = useState<RedactExportScope>('marked-pages');
  const [stripMetadata, setStripMetadata] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [caseSensitive, setCaseSensitive] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isDragOverFile, setIsDragOverFile] = useState<boolean>(false);
  const [isLoadingPdf, setIsLoadingPdf] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<{ cur: number; tot: number } | null>(null);

  // Active rubberband draw rect while dragging to create a box
  const [draftRect, setDraftRect] = useState<{
    pageIndex: number;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);

  // Move / resize existing box state
  const dragBoxRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    pageIndex: number;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const pushHistory = useCallback((snapshot: RedactionBoxItem[]) => {
    setHistory((prev) => [...prev.slice(-24), snapshot]);
  }, []);

  const updateBoxes = useCallback(
    (updater: (prev: RedactionBoxItem[]) => RedactionBoxItem[], record = true) => {
      setBoxes((prev) => {
        if (record) pushHistory(prev);
        return updater(prev);
      });
    },
    [pushHistory]
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setBoxes(previous);
      setSelectedId(null);
      return prev.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        updateBoxes((prev) => prev.filter((b) => b.id !== selectedId));
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, handleUndo, updateBoxes]);

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    setErrorMsg(null);
    setStatusNotice(null);
    setIsLoadingPdf(true);
    setBoxes([]);
    setHistory([]);
    setSelectedId(null);

    try {
      const loaded = await loadPdfForRedaction(file);
      setPdfData(loaded);
    } catch {
      setPdfData(null);
      setErrorMsg(t('errLoadFailed'));
    } finally {
      setIsLoadingPdf(false);
    }
  };

  // Page Pointer Handlers (Draw rubberband or Drag/Resize existing box)
  const handlePagePointerDown = (e: React.PointerEvent<HTMLDivElement>, pageIndex: number) => {
    if ((e.target as HTMLElement).closest('[data-redact-box="true"]')) return;
    setSelectedId(null);

    if (drawMode !== 'draw') return;

    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    setDraftRect({ pageIndex, startX: nx, startY: ny, curX: nx, curY: ny });
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (draftRect) {
        const container = pageRefs.current[draftRect.pageIndex];
        if (!container) return;
        const rect = container.getBoundingClientRect();
        const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
        const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
        setDraftRect((prev) => (prev ? { ...prev, curX: nx, curY: ny } : null));
        return;
      }

      const db = dragBoxRef.current;
      if (!db) return;
      const container = pageRefs.current[db.pageIndex];
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const dx = (e.clientX - db.startClientX) / Math.max(1, rect.width);
      const dy = (e.clientY - db.startClientY) / Math.max(1, rect.height);

      setBoxes((prev) =>
        prev.map((b) => {
          if (b.id !== db.id) return b;
          if (db.mode === 'move') {
            return {
              ...b,
              normX: Math.max(0, Math.min(1 - b.normW, db.origX + dx)),
              normY: Math.max(0, Math.min(1 - b.normH, db.origY + dy)),
            };
          }
          return {
            ...b,
            normW: Math.max(0.015, Math.min(1 - b.normX, db.origW + dx)),
            normH: Math.max(0.012, Math.min(1 - b.normY, db.origH + dy)),
          };
        })
      );
    };

    const onPointerUp = () => {
      if (draftRect) {
        const minX = Math.min(draftRect.startX, draftRect.curX);
        const minY = Math.min(draftRect.startY, draftRect.curY);
        const w = Math.abs(draftRect.curX - draftRect.startX);
        const h = Math.abs(draftRect.curY - draftRect.startY);

        if (w >= 0.015 && h >= 0.01) {
          const newId = makeId('red');
          updateBoxes((prev) => [
            ...prev,
            {
              id: newId,
              pageIndex: draftRect.pageIndex,
              normX: minX,
              normY: minY,
              normW: w,
              normH: h,
              source: 'manual',
            },
          ]);
          setSelectedId(newId);
        }
        setDraftRect(null);
      }

      if (dragBoxRef.current) {
        dragBoxRef.current = null;
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [draftRect, updateBoxes]);

  const handleSearchBlackout = () => {
    if (!pdfData || !searchQuery.trim()) return;
    const found = findSearchRedactionBoxes(pdfData, searchQuery, caseSensitive);
    if (found.length === 0) {
      setStatusNotice(t('noticeNoMatch'));
      return;
    }
    updateBoxes((prev) => [...prev, ...found]);
    setStatusNotice(t('noticeAddedMatches', { count: found.length }));
  };

  const handlePresetBlackout = (preset: SensitivePatternPreset) => {
    if (!pdfData) return;
    const found = findPresetRedactionBoxes(pdfData, preset);
    if (found.length === 0) {
      setStatusNotice(t('noticeNoMatch'));
      return;
    }
    updateBoxes((prev) => [...prev, ...found]);
    setStatusNotice(t('noticeAddedMatches', { count: found.length }));
  };

  const handleRepeatSelectedAcrossAllPages = (item: RedactionBoxItem) => {
    if (!pdfData || pdfData.pageCount <= 1) return;
    const additions: RedactionBoxItem[] = [];
    for (let i = 0; i < pdfData.pageCount; i += 1) {
      if (i === item.pageIndex) continue;
      additions.push({
        id: makeId('red'),
        pageIndex: i,
        normX: item.normX,
        normY: item.normY,
        normW: item.normW,
        normH: item.normH,
        source: 'manual',
      });
    }
    if (additions.length > 0) {
      updateBoxes((prev) => [...prev, ...additions]);
      setStatusNotice(t('noticeRepeatedAllPages', { count: pdfData.pageCount }));
    }
  };

  const handleExportRedacted = async () => {
    if (!pdfData) return;
    setErrorMsg(null);
    setStatusNotice(null);
    setIsExporting(true);
    setExportProgress({ cur: 0, tot: pdfData.pageCount });

    try {
      const res = await exportPermanentlyRedactedPdf(pdfData, boxes, {
        boxColor,
        stampLabel,
        exportScope,
        stripMetadata,
        dpiScale: 2.2,
        onProgress: (cur, tot) => setExportProgress({ cur, tot }),
      });

      const buf = new ArrayBuffer(res.pdfBytes.byteLength);
      new Uint8Array(buf).set(res.pdfBytes);
      const blob = new Blob([buf], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stripPdfExt(pdfData.fileName)}-redacted.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      setStatusNotice(
        t('noticeExportDone', {
          boxes: res.boxesAppliedCount,
          pages: res.redactedPagesCount,
        })
      );
    } catch {
      setErrorMsg(t('errExportFailed'));
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const handleReset = () => {
    setPdfData(null);
    setBoxes([]);
    setHistory([]);
    setSelectedId(null);
    setStatusNotice(null);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const selectedBox = boxes.find((b) => b.id === selectedId) || null;
  const previewBg = (style: RedactBoxStyle) => {
    if (seeThroughPreview) {
      return style === 'white' ? 'rgba(255, 255, 255, 0.72)' : 'rgba(220, 38, 38, 0.42)';
    }
    return style === 'black' ? '#000000' : style === 'white' ? '#ffffff' : '#334155';
  };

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

        {/* Privacy & Unrecoverable Badges */}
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
              background: 'rgba(244, 63, 94, 0.12)',
              border: '1px solid rgba(244, 63, 94, 0.3)',
              color: '#fda4af',
              fontSize: '0.82rem',
              fontWeight: 600,
            }}
          >
            <Lock size={14} />
            {t('permanentBadge')}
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

        {statusNotice && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#6ee7b7',
              fontSize: '0.86rem',
              marginBottom: '14px',
            }}
          >
            <CheckCircle2 size={16} />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Initial Upload Dropzone */}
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
                border: isDragOverFile ? '2px dashed #f43f5e' : '2px dashed var(--border-color)',
                background: isDragOverFile ? 'rgba(244, 63, 94, 0.08)' : 'var(--bg-main)',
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
                      background: 'rgba(244, 63, 94, 0.14)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '12px',
                    }}
                  >
                    <Upload size={24} color="#fb7185" />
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

        {/* Active Redaction Workspace */}
        {pdfData && (
          <div
            style={{
              borderRadius: '18px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              overflow: 'hidden',
            }}
          >
            {/* Top Controls Panel */}
            <div
              style={{
                padding: '14px',
                borderBottom: '1px solid var(--border-color)',
                background: 'var(--bg-main)',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {/* Row 1: Manual Tools & Export Button */}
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
                  <button
                    type="button"
                    onClick={() => setDrawMode('draw')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '7px 12px',
                      borderRadius: '9px',
                      border:
                        drawMode === 'draw' ? '1px solid #f43f5e' : '1px solid var(--border-color)',
                      background:
                        drawMode === 'draw' ? 'rgba(244, 63, 94, 0.16)' : 'var(--bg-card)',
                      color: drawMode === 'draw' ? '#fda4af' : 'var(--text-main)',
                      fontSize: '0.83rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Square size={15} />
                    <span>{t('toolDrawBox')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDrawMode('select')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '7px 12px',
                      borderRadius: '9px',
                      border:
                        drawMode === 'select'
                          ? '1px solid #38bdf8'
                          : '1px solid var(--border-color)',
                      background:
                        drawMode === 'select' ? 'rgba(56, 189, 248, 0.16)' : 'var(--bg-card)',
                      color: drawMode === 'select' ? '#38bdf8' : 'var(--text-main)',
                      fontSize: '0.83rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <MousePointer2 size={15} />
                    <span>{t('toolSelectBox')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSeeThroughPreview((v) => !v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '7px 12px',
                      borderRadius: '9px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {seeThroughPreview ? <Eye size={15} /> : <EyeOff size={15} />}
                    <span>
                      {seeThroughPreview ? t('previewSolidBtn') : t('previewTranslucentBtn')}
                    </span>
                  </button>
                </div>

                {/* Action Buttons */}
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}
                >
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={history.length === 0}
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
                    onClick={() => {
                      updateBoxes(() => []);
                      setSelectedId(null);
                    }}
                    disabled={boxes.length === 0}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '7px 10px',
                      borderRadius: '9px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: boxes.length === 0 ? 'var(--text-muted)' : 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: boxes.length === 0 ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <Trash2 size={14} />
                    <span>{t('clearBoxesBtn')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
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
                      void handleExportRedacted();
                    }}
                    disabled={isExporting || (boxes.length === 0 && exportScope === 'marked-pages')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '8px 16px',
                      borderRadius: '10px',
                      border: 'none',
                      background:
                        isExporting || (boxes.length === 0 && exportScope === 'marked-pages')
                          ? '#334155'
                          : '#e11d48',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.86rem',
                      cursor:
                        isExporting || (boxes.length === 0 && exportScope === 'marked-pages')
                          ? 'not-allowed'
                          : 'pointer',
                    }}
                  >
                    {isExporting ? (
                      <>
                        <Loader2 size={15} className="animate-spin" />
                        <span>
                          {exportProgress
                            ? t('exportingProgress', {
                                cur: exportProgress.cur,
                                tot: exportProgress.tot,
                              })
                            : t('exportingBtn')}
                        </span>
                      </>
                    ) : (
                      <>
                        <Download size={15} />
                        <span>{t('applyDownloadBtn', { count: boxes.length })}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Row 2: Search & Smart Auto-Find Sensitive Data */}
              {pdfData.hasSelectableText && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '8px',
                    paddingTop: '10px',
                    borderTop: '1px solid var(--border-color)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flex: '1 1 260px',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <div style={{ position: 'relative', flex: 1 }}>
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSearchBlackout();
                        }}
                        placeholder={t('searchPlaceholder')}
                        style={{
                          width: '100%',
                          padding: '7px 10px 7px 32px',
                          borderRadius: '9px',
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-card)',
                          color: 'var(--text-main)',
                          fontSize: '0.83rem',
                        }}
                      />
                      <Search
                        size={14}
                        color="#94a3b8"
                        style={{
                          position: 'absolute',
                          left: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                        }}
                      />
                    </div>

                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.78rem',
                        color: 'var(--text-muted)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={caseSensitive}
                        onChange={(e) => setCaseSensitive(e.target.checked)}
                      />
                      <span>{t('caseSensitiveLabel')}</span>
                    </label>

                    <button
                      type="button"
                      onClick={handleSearchBlackout}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '9px',
                        border: 'none',
                        background: '#2563eb',
                        color: '#ffffff',
                        fontSize: '0.81rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {t('searchRedactBtn')}
                    </button>
                  </div>

                  {/* Quick Sensitive Data Preset Buttons */}
                  <div
                    style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        color: '#38bdf8',
                      }}
                    >
                      <Sparkles size={13} />
                      {t('autoDetectLabel')}:
                    </span>
                    {(
                      [
                        { key: 'ssn', label: t('presetSsn') },
                        { key: 'email', label: t('presetEmail') },
                        { key: 'phone', label: t('presetPhone') },
                        { key: 'card', label: t('presetCard') },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => handlePresetBlackout(p.key)}
                        style={{
                          padding: '5px 9px',
                          borderRadius: '7px',
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-card)',
                          color: 'var(--text-main)',
                          fontSize: '0.77rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Row 3: Redaction Options (Color, Label, Security Scope, Strip Metadata) */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  paddingTop: '8px',
                  borderTop: '1px solid var(--border-color)',
                  fontSize: '0.8rem',
                }}
              >
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                      {t('barColorLabel')}:
                    </span>
                    <select
                      value={boxColor}
                      onChange={(e) => setBoxColor(e.target.value as RedactBoxStyle)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '7px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-card)',
                        color: 'var(--text-main)',
                        fontSize: '0.79rem',
                        fontWeight: 600,
                      }}
                    >
                      <option value="black">{t('colorBlack')}</option>
                      <option value="white">{t('colorWhite')}</option>
                      <option value="gray">{t('colorGray')}</option>
                    </select>
                  </div>

                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                      {t('stampTextLabel')}:
                    </span>
                    <select
                      value={stampLabel}
                      onChange={(e) => setStampLabel(e.target.value)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '7px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-card)',
                        color: 'var(--text-main)',
                        fontSize: '0.79rem',
                        fontWeight: 600,
                      }}
                    >
                      <option value="">{t('stampNone')}</option>
                      <option value="REDACTED">REDACTED</option>
                      <option value="CONFIDENTIAL">CONFIDENTIAL</option>
                    </select>
                  </div>

                  <select
                    value={exportScope}
                    onChange={(e) => setExportScope(e.target.value as RedactExportScope)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '0.79rem',
                      fontWeight: 600,
                    }}
                  >
                    <option value="marked-pages">{t('scopeMarkedOnly')}</option>
                    <option value="all-pages">{t('scopeAllPages')}</option>
                  </select>
                </div>

                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={stripMetadata}
                    onChange={(e) => setStripMetadata(e.target.checked)}
                  />
                  <span>{t('stripMetaLabel')}</span>
                </label>
              </div>

              {/* Selected Box Quick Actions */}
              {selectedBox && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    background: 'rgba(244, 63, 94, 0.1)',
                    border: '1px solid rgba(244, 63, 94, 0.3)',
                    fontSize: '0.79rem',
                  }}
                >
                  <span style={{ color: '#fda4af', fontWeight: 600 }}>
                    {selectedBox.matchedLabel
                      ? `${t('selectedMatchedPrefix')}: "${selectedBox.matchedLabel}"`
                      : t('selectedManualHint')}
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {pdfData.pageCount > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRepeatSelectedAcrossAllPages(selectedBox)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '4px 9px',
                          borderRadius: '6px',
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-card)',
                          color: 'var(--text-main)',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        <Layers size={13} />
                        <span>{t('repeatAllPagesBtn')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        updateBoxes((prev) => prev.filter((b) => b.id !== selectedBox.id));
                        setSelectedId(null);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 9px',
                        borderRadius: '6px',
                        border: '1px solid rgba(239, 68, 68, 0.45)',
                        background: 'rgba(239, 68, 68, 0.15)',
                        color: '#fca5a5',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={13} />
                      <span>{t('removeBoxBtn')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Canvas Guide Strip */}
            <div
              style={{
                padding: '8px 14px',
                background: 'rgba(244, 63, 94, 0.08)',
                borderBottom: '1px solid var(--border-color)',
                fontSize: '0.8rem',
                color: '#fda4af',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <span>{drawMode === 'draw' ? t('hintDrawDrag') : t('hintSelectDrag')}</span>
              <span style={{ color: 'var(--text-muted)' }}>
                {pdfData.fileName} • {pdfData.pageCount} {t('pagesWord')} • {boxes.length}{' '}
                {t('boxesWord')}
              </span>
            </div>

            {/* Multi-Page PDF Stack */}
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
                const pageBoxes = boxes.filter((b) => b.pageIndex === pg.pageIndex);
                const pageDraft =
                  draftRect && draftRect.pageIndex === pg.pageIndex ? draftRect : null;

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
                        pageRefs.current[pg.pageIndex] = el;
                      }}
                      onPointerDown={(e) => handlePagePointerDown(e, pg.pageIndex)}
                      style={{
                        position: 'relative',
                        width: '100%',
                        background: '#ffffff',
                        borderRadius: '4px',
                        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
                        cursor: drawMode === 'draw' ? 'crosshair' : 'default',
                        touchAction: drawMode === 'draw' ? 'none' : 'auto',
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

                      {/* Active Rubberband Draw Preview */}
                      {pageDraft && (
                        <div
                          style={{
                            position: 'absolute',
                            left: `${Math.min(pageDraft.startX, pageDraft.curX) * 100}%`,
                            top: `${Math.min(pageDraft.startY, pageDraft.curY) * 100}%`,
                            width: `${Math.abs(pageDraft.curX - pageDraft.startX) * 100}%`,
                            height: `${Math.abs(pageDraft.curY - pageDraft.startY) * 100}%`,
                            border: '2px dashed #e11d48',
                            background: 'rgba(225, 29, 72, 0.3)',
                            pointerEvents: 'none',
                          }}
                        />
                      )}

                      {/* Existing Redaction Boxes */}
                      {pageBoxes.map((b) => {
                        const isSel = b.id === selectedId;
                        return (
                          <div
                            key={b.id}
                            data-redact-box="true"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setSelectedId(b.id);
                              if ((e.target as HTMLElement).dataset.resizeHandle === 'true') return;
                              pushHistory(boxes);
                              dragBoxRef.current = {
                                id: b.id,
                                mode: 'move',
                                pageIndex: pg.pageIndex,
                                startClientX: e.clientX,
                                startClientY: e.clientY,
                                origX: b.normX,
                                origY: b.normY,
                                origW: b.normW,
                                origH: b.normH,
                              };
                            }}
                            style={{
                              position: 'absolute',
                              left: `${b.normX * 100}%`,
                              top: `${b.normY * 100}%`,
                              width: `${b.normW * 100}%`,
                              height: `${b.normH * 100}%`,
                              background: previewBg(boxColor),
                              border: isSel
                                ? '2px solid #38bdf8'
                                : seeThroughPreview
                                  ? '1.5px solid #dc2626'
                                  : boxColor === 'white'
                                    ? '1px solid #94a3b8'
                                    : 'none',
                              cursor: 'move',
                              touchAction: 'none',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: boxColor === 'white' ? '#475569' : '#ffffff',
                              fontSize: '10px',
                              fontWeight: 800,
                              letterSpacing: '0.04em',
                              overflow: 'hidden',
                              boxSizing: 'border-box',
                            }}
                          >
                            {stampLabel ? stampLabel : null}

                            {isSel && (
                              <div
                                data-resize-handle="true"
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  pushHistory(boxes);
                                  dragBoxRef.current = {
                                    id: b.id,
                                    mode: 'resize',
                                    pageIndex: pg.pageIndex,
                                    startClientX: e.clientX,
                                    startClientY: e.clientY,
                                    origX: b.normX,
                                    origY: b.normY,
                                    origW: b.normW,
                                    origH: b.normH,
                                  };
                                }}
                                style={{
                                  position: 'absolute',
                                  right: '-6px',
                                  bottom: '-6px',
                                  width: '14px',
                                  height: '14px',
                                  borderRadius: '999px',
                                  background: '#38bdf8',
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
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="redact-pdf-online"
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
