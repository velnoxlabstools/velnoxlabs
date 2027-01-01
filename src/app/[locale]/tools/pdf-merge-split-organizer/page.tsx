'use client';

import React, { useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { PDFDocument, degrees } from 'pdf-lib';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  FilePlus2,
  Scissors,
  Layers,
  ArrowUp,
  ArrowDown,
  Trash2,
  RotateCw,
  Download,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Columns2,
} from 'lucide-react';

type PdfMode = 'merge' | 'split' | 'organize';

interface MergeItem {
  id: string;
  file: File;
  kind: 'pdf' | 'image';
  pages: number;
}

interface PageItem {
  originalIndex: number;
  rotation: number;
  deleted: boolean;
}

function parsePageRanges(input: string, maxPages: number): number[] {
  const result: number[] = [];
  const parts = input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-');
      const a = Math.max(1, parseInt(aStr, 10) || 1);
      const b = Math.min(maxPages, parseInt(bStr, 10) || maxPages);
      for (let i = a; i <= b; i++) {
        if (!result.includes(i - 1)) result.push(i - 1);
      }
    } else {
      const n = parseInt(part, 10);
      if (n >= 1 && n <= maxPages && !result.includes(n - 1)) {
        result.push(n - 1);
      }
    }
  }
  return result;
}

function downloadBlob(bytes: Uint8Array, filename: string) {
  const ab = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([ab], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function PdfMergeSplitOrganizerPage() {
  const tUI = useTranslations('ToolUI.pdfMergeSplitOrganizer');
  const locale = useLocale();

  const [mode, setMode] = useState<PdfMode>('merge');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  // Merge state (supports PDFs + JPG/PNG images)
  const [mergeItems, setMergeItems] = useState<MergeItem[]>([]);
  const mergeInputRef = useRef<HTMLInputElement | null>(null);

  // Split & Organize shared single PDF state
  const [sourcePdfFile, setSourcePdfFile] = useState<File | null>(null);
  const [sourceBytes, setSourceBytes] = useState<ArrayBuffer | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [rangeInput, setRangeInput] = useState<string>('1-2');
  const [splitMethod, setSplitMethod] = useState<'range' | 'half' | 'twoInOne'>('range');

  // Organize pages
  const [pagesList, setPagesList] = useState<PageItem[]>([]);
  const singleInputRef = useRef<HTMLInputElement | null>(null);

  const handleAddMergeFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const added: MergeItem[] = [];
    for (const file of files) {
      const isImg = file.type.startsWith('image/');
      let pageCount = 1;
      if (!isImg) {
        try {
          const buf = await file.arrayBuffer();
          const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
          pageCount = doc.getPageCount();
        } catch {
          pageCount = 1;
        }
      }
      added.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        kind: isImg ? 'image' : 'pdf',
        pages: pageCount,
      });
    }
    setMergeItems((prev) => [...prev, ...added]);
    setStatusMsg('');
    if (mergeInputRef.current) mergeInputRef.current.value = '';
  };

  const moveMergeItem = (idx: number, dir: -1 | 1) => {
    setMergeItems((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleRunMerge = async () => {
    if (mergeItems.length === 0) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const outDoc = await PDFDocument.create();
      for (const item of mergeItems) {
        const buf = await item.file.arrayBuffer();
        if (item.kind === 'pdf') {
          const src = await PDFDocument.load(buf, { ignoreEncryption: true });
          const copied = await outDoc.copyPages(src, src.getPageIndices());
          copied.forEach((p) => outDoc.addPage(p));
        } else {
          const isPng = item.file.type === 'image/png';
          const embedded = isPng ? await outDoc.embedPng(buf) : await outDoc.embedJpg(buf);
          const page = outDoc.addPage([embedded.width, embedded.height]);
          page.drawImage(embedded, {
            x: 0,
            y: 0,
            width: embedded.width,
            height: embedded.height,
          });
        }
      }
      const bytes = await outDoc.save();
      downloadBlob(bytes, 'merged-velnoxlabs.pdf');
      setStatusMsg(tUI('doneMsg'));
    } catch {
      setStatusMsg(tUI('errorMsg'));
    } finally {
      setBusy(false);
    }
  };

  const handleLoadSinglePdf = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const buf = await file.arrayBuffer();
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        const count = doc.getPageCount();
        setSourcePdfFile(file);
        setSourceBytes(buf);
        setTotalPages(count);
        setRangeInput(count > 1 ? `1-${Math.min(2, count)}` : '1');
        setPagesList(
          Array.from({ length: count }, (_, i) => ({
            originalIndex: i,
            rotation: 0,
            deleted: false,
          }))
        );
        setStatusMsg('');
      } catch {
        setStatusMsg(tUI('errorMsg'));
      }
      if (singleInputRef.current) singleInputRef.current.value = '';
    },
    [tUI]
  );

  const handleRunSplit = async () => {
    if (!sourceBytes) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const src = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
      const outDoc = await PDFDocument.create();

      if (splitMethod === 'range') {
        const indices = parsePageRanges(rangeInput, totalPages);
        const safeIndices = indices.length > 0 ? indices : [0];
        const copied = await outDoc.copyPages(src, safeIndices);
        copied.forEach((p) => outDoc.addPage(p));
        const bytes = await outDoc.save();
        downloadBlob(bytes, 'split-pages-velnoxlabs.pdf');
      } else if (splitMethod === 'half') {
        // Split each page vertically into left half & right half
        const srcPages = src.getPages();
        for (const sp of srcPages) {
          const { width, height } = sp.getSize();
          const halfW = width / 2;

          const leftEmb = await outDoc.embedPage(sp, {
            left: 0,
            bottom: 0,
            right: halfW,
            top: height,
          });
          const pLeft = outDoc.addPage([halfW, height]);
          pLeft.drawPage(leftEmb, { x: 0, y: 0 });

          const rightEmb = await outDoc.embedPage(sp, {
            left: halfW,
            bottom: 0,
            right: width,
            top: height,
          });
          const pRight = outDoc.addPage([halfW, height]);
          pRight.drawPage(rightEmb, { x: 0, y: 0 });
        }
        const bytes = await outDoc.save();
        downloadBlob(bytes, 'split-in-half-velnoxlabs.pdf');
      } else {
        // Merge 2 pages side-by-side into 1 landscape sheet
        const srcPages = src.getPages();
        for (let i = 0; i < srcPages.length; i += 2) {
          const p1 = srcPages[i];
          const p2 = srcPages[i + 1];
          const s1 = p1.getSize();
          const s2 = p2 ? p2.getSize() : s1;
          const outH = Math.max(s1.height, s2.height);
          const outW = s1.width + s2.width;
          const sheet = outDoc.addPage([outW, outH]);

          const emb1 = await outDoc.embedPage(p1);
          sheet.drawPage(emb1, { x: 0, y: 0 });
          if (p2) {
            const emb2 = await outDoc.embedPage(p2);
            sheet.drawPage(emb2, { x: s1.width, y: 0 });
          }
        }
        const bytes = await outDoc.save();
        downloadBlob(bytes, '2-in-1-merged-velnoxlabs.pdf');
      }

      setStatusMsg(tUI('doneMsg'));
    } catch {
      setStatusMsg(tUI('errorMsg'));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveOrganized = async () => {
    if (!sourceBytes) return;
    const active = pagesList.filter((p) => !p.deleted);
    if (active.length === 0) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const src = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
      const outDoc = await PDFDocument.create();
      for (const item of active) {
        const [copied] = await outDoc.copyPages(src, [item.originalIndex]);
        if (item.rotation !== 0) {
          const curr = copied.getRotation().angle;
          copied.setRotation(degrees((curr + item.rotation) % 360));
        }
        outDoc.addPage(copied);
      }
      const bytes = await outDoc.save();
      downloadBlob(bytes, 'organized-velnoxlabs.pdf');
      setStatusMsg(tUI('doneMsg'));
    } catch {
      setStatusMsg(tUI('errorMsg'));
    } finally {
      setBusy(false);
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
        <SectionHeading title={tUI('title')} subtitle={tUI('subtitle')} />

        {/* Privacy Badge + Mode Tabs */}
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
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {(
              [
                { id: 'merge', icon: FilePlus2 },
                { id: 'split', icon: Scissors },
                { id: 'organize', icon: Layers },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMode(m.id);
                    setStatusMsg('');
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '9px 15px',
                    borderRadius: '10px',
                    border: mode === m.id ? '1px solid #3b82f6' : '1px solid #475569',
                    background: mode === m.id ? '#2563eb' : 'var(--bg-card)',
                    color: mode === m.id ? '#ffffff' : 'var(--text-main)',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={15} />
                  {tUI(`tab_${m.id}`)}
                </button>
              );
            })}
          </div>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '6px 12px',
              borderRadius: '999px',
              background: 'rgba(16, 185, 129, 0.14)',
              color: '#10b981',
              fontSize: '0.78rem',
              fontWeight: 700,
            }}
          >
            <ShieldCheck size={14} />
            {tUI('privacyBadge')}
          </span>
        </div>

        {/* Workspace Card */}
        <div
          style={{
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            padding: '18px 16px',
          }}
        >
          {mode === 'merge' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                ref={mergeInputRef}
                type="file"
                multiple
                accept="application/pdf,image/jpeg,image/png"
                onChange={handleAddMergeFiles}
                style={{ display: 'none' }}
              />
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => mergeInputRef.current?.click()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '10px 18px',
                    borderRadius: '10px',
                    border: '1px solid #3b82f6',
                    background: 'rgba(59, 130, 246, 0.16)',
                    color: 'var(--text-main)',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                  }}
                >
                  <FilePlus2 size={16} />
                  {tUI('addFilesBtn')}
                </button>

                <button
                  type="button"
                  disabled={mergeItems.length === 0 || busy}
                  onClick={handleRunMerge}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '10px 18px',
                    borderRadius: '10px',
                    border: 'none',
                    background: '#10b981',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: mergeItems.length === 0 || busy ? 'not-allowed' : 'pointer',
                    opacity: mergeItems.length === 0 || busy ? 0.5 : 1,
                  }}
                >
                  <Download size={16} />
                  {busy ? tUI('processingBtn') : tUI('mergeDownloadBtn')}
                </button>
              </div>

              {mergeItems.length === 0 ? (
                <div
                  style={{
                    padding: '32px 16px',
                    borderRadius: '12px',
                    border: '2px dashed #475569',
                    textAlign: 'center',
                    opacity: 0.8,
                    fontSize: '0.88rem',
                  }}
                >
                  {tUI('mergeEmptyHint')}
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '8px' }}>
                  {mergeItems.map((item, idx) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: 'rgba(15, 23, 42, 0.35)',
                        border: '1px solid #475569',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{ fontWeight: 700, fontSize: '0.88rem', wordBreak: 'break-word' }}
                        >
                          {idx + 1}. {item.file.name}
                        </div>
                        <div style={{ fontSize: '0.75rem', opacity: 0.72 }}>
                          {item.kind === 'image' ? 'JPG/PNG' : 'PDF'} • {item.pages}{' '}
                          {tUI('pagesUnit')}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '5px', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => moveMergeItem(idx, -1)}
                          style={{
                            padding: '6px',
                            borderRadius: '8px',
                            border: '1px solid #475569',
                            background: 'transparent',
                            color: 'var(--text-main)',
                            cursor: 'pointer',
                          }}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMergeItem(idx, 1)}
                          style={{
                            padding: '6px',
                            borderRadius: '8px',
                            border: '1px solid #475569',
                            background: 'transparent',
                            color: 'var(--text-main)',
                            cursor: 'pointer',
                          }}
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMergeItems((p) => p.filter((x) => x.id !== item.id))}
                          style={{
                            padding: '6px',
                            borderRadius: '8px',
                            border: '1px solid #ef4444',
                            background: 'transparent',
                            color: '#ef4444',
                            cursor: 'pointer',
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Split or Organize Mode */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                ref={singleInputRef}
                type="file"
                accept="application/pdf"
                onChange={handleLoadSinglePdf}
                style={{ display: 'none' }}
              />
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => singleInputRef.current?.click()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '10px 18px',
                    borderRadius: '10px',
                    border: '1px solid #3b82f6',
                    background: 'rgba(59, 130, 246, 0.16)',
                    color: 'var(--text-main)',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                  }}
                >
                  <FilePlus2 size={16} />
                  {tUI('selectPdfBtn')}
                </button>

                {sourcePdfFile && (
                  <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                    {sourcePdfFile.name} ({totalPages} {tUI('pagesUnit')})
                  </span>
                )}
              </div>

              {!sourceBytes ? (
                <div
                  style={{
                    padding: '32px 16px',
                    borderRadius: '12px',
                    border: '2px dashed #475569',
                    textAlign: 'center',
                    opacity: 0.8,
                    fontSize: '0.88rem',
                  }}
                >
                  {tUI('singleEmptyHint')}
                </div>
              ) : mode === 'split' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {(
                      [
                        { id: 'range', icon: Scissors },
                        { id: 'half', icon: Columns2 },
                        { id: 'twoInOne', icon: Layers },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSplitMethod(opt.id)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 13px',
                            borderRadius: '10px',
                            border:
                              splitMethod === opt.id ? '1px solid #8b5cf6' : '1px solid #475569',
                            background: splitMethod === opt.id ? '#7c3aed' : 'transparent',
                            color: splitMethod === opt.id ? '#ffffff' : 'var(--text-main)',
                            fontWeight: 600,
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Icon size={14} />
                          {tUI(`splitOpt_${opt.id}`)}
                        </button>
                      );
                    })}
                  </div>

                  {splitMethod === 'range' && (
                    <div>
                      <label
                        style={{
                          display: 'block',
                          fontSize: '0.78rem',
                          opacity: 0.8,
                          marginBottom: '4px',
                        }}
                      >
                        {tUI('rangeInputLabel')}
                      </label>
                      <input
                        type="text"
                        value={rangeInput}
                        onChange={(e) => setRangeInput(e.target.value)}
                        placeholder="1-3, 5"
                        style={{
                          width: '100%',
                          maxWidth: '320px',
                          padding: '9px 12px',
                          borderRadius: '10px',
                          border: '1px solid #475569',
                          background: 'var(--bg-page)',
                          color: 'var(--text-main)',
                          fontWeight: 600,
                        }}
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRunSplit}
                    style={{
                      alignSelf: 'flex-start',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '10px 18px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#10b981',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: busy ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <Download size={16} />
                    {busy ? tUI('processingBtn') : tUI('splitDownloadBtn')}
                  </button>
                </div>
              ) : (
                /* Organize Pages Grid */
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                      gap: '8px',
                    }}
                  >
                    {pagesList.map((p, idx) => (
                      <div
                        key={p.originalIndex}
                        style={{
                          padding: '10px',
                          borderRadius: '10px',
                          background: 'rgba(15, 23, 42, 0.35)',
                          border: p.deleted ? '1px dashed #ef4444' : '1px solid #475569',
                          opacity: p.deleted ? 0.45 : 1,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                          alignItems: 'center',
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                          {tUI('pageLabel')} {p.originalIndex + 1}
                        </div>
                        <div style={{ fontSize: '0.74rem', opacity: 0.75 }}>{p.rotation}°</div>
                        <div style={{ display: 'flex', gap: '5px' }}>
                          <button
                            type="button"
                            onClick={() =>
                              setPagesList((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, rotation: (item.rotation + 90) % 360 }
                                    : item
                                )
                              )
                            }
                            title={tUI('rotateBtn')}
                            style={{
                              padding: '5px',
                              borderRadius: '7px',
                              border: '1px solid #475569',
                              background: 'transparent',
                              color: 'var(--text-main)',
                              cursor: 'pointer',
                            }}
                          >
                            <RotateCw size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPagesList((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, deleted: !item.deleted } : item
                                )
                              )
                            }
                            title={tUI('deleteBtn')}
                            style={{
                              padding: '5px',
                              borderRadius: '7px',
                              border: '1px solid #ef4444',
                              background: 'transparent',
                              color: '#ef4444',
                              cursor: 'pointer',
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveOrganized}
                    style={{
                      alignSelf: 'flex-start',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '10px 18px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#10b981',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: busy ? 'not-allowed' : 'pointer',
                    }}
                  >
                    <Download size={16} />
                    {busy ? tUI('processingBtn') : tUI('saveOrganizedBtn')}
                  </button>
                </div>
              )}
            </div>
          )}

          {statusMsg && (
            <p
              style={{
                marginTop: '10px',
                marginBottom: 0,
                fontSize: '0.84rem',
                fontWeight: 600,
                color: '#10b981',
              }}
            >
              {statusMsg}
            </p>
          )}
        </div>

        {/* Cross-link strip to Image to PDF */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginTop: '12px',
            padding: '10px 14px',
            borderRadius: '12px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            fontSize: '0.85rem',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: 0.85 }}>
            <Sparkles size={15} color="#3b82f6" />
            {tUI('crossPromoText')}
          </span>
          <Link
            prefetch={false}
            href={`/${locale}/tools/image-to-pdf`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              color: '#3b82f6',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            {tUI('crossPromoCta')}
            <ArrowRight size={14} />
          </Link>
        </div>

        <div style={{ marginTop: 'var(--space-10)' }}>
          <NextStepTools currentSlug="pdf-merge-split-organizer" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="pdf-merge-split-organizer"
            toolName={tUI('title')}
            description={tUI('subtitle')}
            customAbout={tUI('aboutText')}
            customFeatures={[tUI('feature1'), tUI('feature2'), tUI('feature3'), tUI('feature4')]}
            customSteps={[
              { title: tUI('step1Title'), body: tUI('step1Body') },
              { title: tUI('step2Title'), body: tUI('step2Body') },
              { title: tUI('step3Title'), body: tUI('step3Body') },
            ]}
            customFaqs={[
              { q: tUI('faq1Q'), a: tUI('faq1A') },
              { q: tUI('faq2Q'), a: tUI('faq2A') },
              { q: tUI('faq3Q'), a: tUI('faq3A') },
            ]}
          />
        </div>
      </div>
    </GlobalContainer>
  );
}
