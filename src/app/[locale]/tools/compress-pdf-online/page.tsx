'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { PDFDocument } from 'pdf-lib';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  FileDown,
  Upload,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Sliders,
  CheckCircle2,
} from 'lucide-react';

type CompressMode = 'exact' | 'preset';
type QualityPreset = 'low' | 'balanced' | 'strong';

const TARGET_PRESETS_KB = [100, 200, 500, 1024] as const;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export default function CompressPdfOnlinePage() {
  const tUI = useTranslations('ToolUI.compressPdfOnline');
  const locale = useLocale();

  const [file, setFile] = useState<File | null>(null);
  const [compressMode, setCompressMode] = useState<CompressMode>('exact');
  const [targetKb, setTargetKb] = useState<number>(200);
  const [qualityPreset, setQualityPreset] = useState<QualityPreset>('balanced');

  const [busy, setBusy] = useState(false);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setResultBytes(null);
    setErrorMsg('');
    setProgressPct(0);
    setPageCount(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const buildCompressedPdf = async (
    pdfDocProxy: {
      numPages: number;
      getPage: (n: number) => Promise<{
        getViewport: (opts: { scale: number }) => { width: number; height: number };
        render: (opts: {
          canvas: HTMLCanvasElement;
          canvasContext: CanvasRenderingContext2D;
          viewport: unknown;
        }) => {
          promise: Promise<void>;
        };
      }>;
    },
    scale: number,
    jpegQuality: number
  ): Promise<Uint8Array> => {
    const outDoc = await PDFDocument.create();
    const numPages = pdfDocProxy.numPages;

    for (let i = 1; i <= numPages; i++) {
      const page = await pdfDocProxy.getPage(i);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
      const imgBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
      const jpg = await outDoc.embedJpg(imgBytes);

      const pdfPage = outDoc.addPage([viewport.width / scale, viewport.height / scale]);
      pdfPage.drawImage(jpg, {
        x: 0,
        y: 0,
        width: viewport.width / scale,
        height: viewport.height / scale,
      });
    }

    return outDoc.save({ useObjectStreams: true });
  };

  const handleCompress = async () => {
    if (!file) return;
    setBusy(true);
    setErrorMsg('');
    setResultBytes(null);
    setProgressPct(15);

    try {
      const buf = await file.arrayBuffer();
      const pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
      const pdfDoc = await loadingTask.promise;
      setPageCount(pdfDoc.numPages);
      setProgressPct(35);

      const proxy = pdfDoc as unknown as Parameters<typeof buildCompressedPdf>[0];
      let finalBytes: Uint8Array;

      if (compressMode === 'preset') {
        const cfg =
          qualityPreset === 'low'
            ? { scale: 1.5, q: 0.85 }
            : qualityPreset === 'balanced'
              ? { scale: 1.25, q: 0.65 }
              : { scale: 1.0, q: 0.42 };
        finalBytes = await buildCompressedPdf(proxy, cfg.scale, cfg.q);
        setProgressPct(100);
      } else {
        const maxBytes = Math.max(20, targetKb) * 1024;
        const attempts = [
          { scale: 1.4, q: 0.82 },
          { scale: 1.25, q: 0.65 },
          { scale: 1.1, q: 0.5 },
          { scale: 0.95, q: 0.38 },
          { scale: 0.8, q: 0.28 },
          { scale: 0.65, q: 0.2 },
        ];

        finalBytes = await buildCompressedPdf(proxy, attempts[0].scale, attempts[0].q);
        for (let i = 1; i < attempts.length; i++) {
          if (finalBytes.length <= maxBytes) break;
          setProgressPct(35 + Math.round((i / attempts.length) * 60));
          finalBytes = await buildCompressedPdf(proxy, attempts[i].scale, attempts[i].q);
        }
        setProgressPct(100);
      }

      setResultBytes(finalBytes);
    } catch {
      setErrorMsg(tUI('errorMsg'));
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = () => {
    if (!resultBytes || !file) return;
    const ab = resultBytes.buffer.slice(
      resultBytes.byteOffset,
      resultBytes.byteOffset + resultBytes.byteLength
    ) as ArrayBuffer;
    const blob = new Blob([ab], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `compressed-${file.name}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const savedPct =
    file && resultBytes
      ? Math.max(0, Math.round(((file.size - resultBytes.length) / file.size) * 100))
      : 0;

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

        {/* Privacy Badge + Mode Selector */}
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
            <button
              type="button"
              onClick={() => setCompressMode('exact')}
              style={{
                padding: '9px 15px',
                borderRadius: '10px',
                border: compressMode === 'exact' ? '1px solid #3b82f6' : '1px solid #475569',
                background: compressMode === 'exact' ? '#2563eb' : 'var(--bg-card)',
                color: compressMode === 'exact' ? '#ffffff' : 'var(--text-main)',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              {tUI('modeExact')}
            </button>
            <button
              type="button"
              onClick={() => setCompressMode('preset')}
              style={{
                padding: '9px 15px',
                borderRadius: '10px',
                border: compressMode === 'preset' ? '1px solid #8b5cf6' : '1px solid #475569',
                background: compressMode === 'preset' ? '#7c3aed' : 'var(--bg-card)',
                color: compressMode === 'preset' ? '#ffffff' : 'var(--text-main)',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              {tUI('modePreset')}
            </button>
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

        {/* Main Workspace */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '12px',
          }}
        >
          {/* Left: Upload + Target Controls */}
          <div
            style={{
              borderRadius: '16px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '14px 16px',
                borderRadius: '12px',
                border: '2px dashed #3b82f6',
                background: 'rgba(59, 130, 246, 0.1)',
                color: 'var(--text-main)',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer',
              }}
            >
              <Upload size={18} />
              {file ? `${file.name} (${formatBytes(file.size)})` : tUI('selectPdfBtn')}
            </button>

            {compressMode === 'exact' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                  }}
                >
                  <Sliders size={14} color="#3b82f6" />
                  {tUI('targetKbLabel')}
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {TARGET_PRESETS_KB.map((kb) => (
                    <button
                      key={kb}
                      type="button"
                      onClick={() => setTargetKb(kb)}
                      style={{
                        padding: '7px 12px',
                        borderRadius: '999px',
                        border: targetKb === kb ? '1px solid #3b82f6' : '1px solid #475569',
                        background: targetKb === kb ? '#2563eb' : 'transparent',
                        color: targetKb === kb ? '#ffffff' : 'var(--text-main)',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {kb >= 1024 ? '1 MB' : `${kb} KB`}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="number"
                    min={20}
                    max={50000}
                    value={targetKb}
                    onChange={(e) => setTargetKb(Math.max(20, Number(e.target.value) || 200))}
                    style={{
                      width: '120px',
                      padding: '8px 10px',
                      borderRadius: '10px',
                      border: '1px solid #475569',
                      background: 'var(--bg-page)',
                      color: 'var(--text-main)',
                      fontWeight: 700,
                    }}
                  />
                  <span style={{ fontSize: '0.82rem', opacity: 0.75 }}>KB</span>
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '8px' }}>
                {(['low', 'balanced', 'strong'] as QualityPreset[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQualityPreset(q)}
                    style={{
                      padding: '9px 12px',
                      borderRadius: '10px',
                      border: qualityPreset === q ? '1px solid #8b5cf6' : '1px solid #475569',
                      background: qualityPreset === q ? 'rgba(139, 92, 246, 0.16)' : 'transparent',
                      color: 'var(--text-main)',
                      fontWeight: 600,
                      fontSize: '0.84rem',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    {tUI(`preset_${q}`)}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={!file || busy}
              onClick={handleCompress}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '7px',
                padding: '11px 18px',
                borderRadius: '10px',
                border: 'none',
                background: '#10b981',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: !file || busy ? 'not-allowed' : 'pointer',
                opacity: !file || busy ? 0.5 : 1,
              }}
            >
              <FileDown size={16} />
              {busy ? `${tUI('compressingBtn')} (${progressPct}%)` : tUI('compressBtn')}
            </button>

            {errorMsg && (
              <p style={{ margin: 0, fontSize: '0.82rem', color: '#ef4444', fontWeight: 600 }}>
                {errorMsg}
              </p>
            )}
          </div>

          {/* Right: Compression Result */}
          <div
            style={{
              borderRadius: '16px',
              background: 'var(--bg-card)',
              border: '1px solid #475569',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              textAlign: 'center',
              gap: '12px',
              minHeight: '260px',
            }}
          >
            {resultBytes && file ? (
              <>
                <CheckCircle2 size={36} color="#10b981" />
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#10b981' }}>
                  {tUI('doneTitle')} ({savedPct}% {tUI('savedLabel')})
                </div>
                <div style={{ fontSize: '0.88rem', display: 'grid', gap: '4px' }}>
                  <div>
                    {tUI('originalSizeLabel')}: <strong>{formatBytes(file.size)}</strong>
                  </div>
                  <div>
                    {tUI('compressedSizeLabel')}: <strong>{formatBytes(resultBytes.length)}</strong>
                  </div>
                  <div>
                    {tUI('pagesLabel')}: <strong>{pageCount}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDownload}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '10px 20px',
                    borderRadius: '10px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                  }}
                >
                  <FileDown size={16} />
                  {tUI('downloadBtn')}
                </button>
              </>
            ) : (
              <div style={{ opacity: 0.75, fontSize: '0.88rem', maxWidth: '300px' }}>
                {tUI('resultIdleHint')}
              </div>
            )}
          </div>
        </div>

        {/* Cross-link strip */}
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
            href={`/${locale}/tools/pdf-merge-split-organizer`}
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
          <NextStepTools currentSlug="compress-pdf-online" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="compress-pdf-online"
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
