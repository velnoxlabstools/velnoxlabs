'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { PDFDocument } from 'pdf-lib';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  Sparkles,
  Upload,
  Download,
  ShieldCheck,
  Sun,
  Moon,
  Contrast,
  ArrowRight,
  Sliders,
} from 'lucide-react';

type CleanMode = 'clean' | 'dark' | 'bw';

function processCanvasPixels(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: CleanMode,
  strength: number
) {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const threshold = Math.round(235 - (strength / 100) * 85); // 235 down to 150

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    if (mode === 'clean') {
      if (lum >= threshold) {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
      } else {
        const boost = Math.max(0.4, 1 - (strength / 100) * 0.45);
        d[i] = Math.min(255, Math.round(r * boost));
        d[i + 1] = Math.min(255, Math.round(g * boost));
        d[i + 2] = Math.min(255, Math.round(b * boost));
      }
    } else if (mode === 'dark') {
      // Invert colors for eye-friendly night reading
      const invR = 255 - r;
      const invG = 255 - g;
      const invB = 255 - b;
      const factor = strength / 100;
      d[i] = Math.round(r * (1 - factor) + invR * factor);
      d[i + 1] = Math.round(g * (1 - factor) + invG * factor);
      d[i + 2] = Math.round(b * (1 - factor) + invB * factor);
    } else {
      // High-contrast Black & White
      const val = lum >= threshold ? 255 : 0;
      d[i] = val;
      d[i + 1] = val;
      d[i + 2] = val;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

export default function PdfScanCleanerPage() {
  const tUI = useTranslations('ToolUI.pdfScanCleaner');
  const locale = useLocale();

  const [file, setFile] = useState<File | null>(null);
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);

  const [cleanMode, setCleanMode] = useState<CleanMode>('clean');
  const [strength, setStrength] = useState<number>(65);
  const [busy, setBusy] = useState<boolean>(false);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const renderPreview = useCallback(async () => {
    if (!pdfBuffer || !previewCanvasRef.current) return;
    try {
      const pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(pdfBuffer.slice(0)) }).promise;
      setPageCount(doc.numPages);
      const page = await doc.getPage(1);
      const viewport = page.getViewport({ scale: 1.0 });

      const canvas = previewCanvasRef.current;
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      processCanvasPixels(ctx, canvas.width, canvas.height, cleanMode, strength);
    } catch {
      setErrorMsg(tUI('errorMsg'));
    }
  }, [pdfBuffer, cleanMode, strength, tUI]);

  useEffect(() => {
    renderPreview();
  }, [renderPreview]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const buf = await selected.arrayBuffer();
      setPdfBuffer(buf);
    } catch {
      setErrorMsg(tUI('errorMsg'));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCleanAndDownload = async () => {
    if (!pdfBuffer || !file) return;
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    setProgressPct(5);

    try {
      const pdfjsLib = await import('pdfjs-dist');
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

      const srcDoc = await pdfjsLib.getDocument({ data: new Uint8Array(pdfBuffer.slice(0)) })
        .promise;
      const outDoc = await PDFDocument.create();
      const total = srcDoc.numPages;

      for (let i = 1; i <= total; i++) {
        const page = await srcDoc.getPage(i);
        const scale = 1.5;
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        processCanvasPixels(ctx, canvas.width, canvas.height, cleanMode, strength);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const imgBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
        const jpg = await outDoc.embedJpg(imgBytes);

        const outPage = outDoc.addPage([viewport.width / scale, viewport.height / scale]);
        outPage.drawImage(jpg, {
          x: 0,
          y: 0,
          width: viewport.width / scale,
          height: viewport.height / scale,
        });

        setProgressPct(Math.round((i / total) * 100));
      }

      const bytes = await outDoc.save({ useObjectStreams: true });
      const ab = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      ) as ArrayBuffer;
      const blob = new Blob([ab], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cleaned-${file.name}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setStatusMsg(tUI('doneMsg'));
    } catch {
      setErrorMsg(tUI('errorMsg'));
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
                { id: 'clean', icon: Sun },
                { id: 'dark', icon: Moon },
                { id: 'bw', icon: Contrast },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCleanMode(m.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '9px 14px',
                    borderRadius: '10px',
                    border: cleanMode === m.id ? '1px solid #3b82f6' : '1px solid #475569',
                    background: cleanMode === m.id ? '#2563eb' : 'var(--bg-card)',
                    color: cleanMode === m.id ? '#ffffff' : 'var(--text-main)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={15} />
                  {tUI(`mode_${m.id}`)}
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

        {/* Main 1-Screen Workspace */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '12px',
          }}
        >
          {/* Left: Upload & Controls */}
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
              {file ? `${file.name} (${pageCount} ${tUI('pagesUnit')})` : tUI('selectPdfBtn')}
            </button>

            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.82rem',
                  marginBottom: '6px',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontWeight: 600,
                  }}
                >
                  <Sliders size={14} color="#8b5cf6" />
                  {tUI('strengthLabel')}
                </span>
                <strong>{strength}%</strong>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={strength}
                onChange={(e) => setStrength(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>

            <button
              type="button"
              disabled={!pdfBuffer || busy}
              onClick={handleCleanAndDownload}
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
                cursor: !pdfBuffer || busy ? 'not-allowed' : 'pointer',
                opacity: !pdfBuffer || busy ? 0.5 : 1,
              }}
            >
              <Download size={16} />
              {busy ? `${tUI('cleaningBtn')} (${progressPct}%)` : tUI('cleanDownloadBtn')}
            </button>

            {statusMsg && (
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#10b981', fontWeight: 600 }}>
                {statusMsg}
              </p>
            )}
            {errorMsg && (
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#ef4444', fontWeight: 600 }}>
                {errorMsg}
              </p>
            )}
          </div>

          {/* Right: Live Page 1 Preview */}
          <div
            style={{
              borderRadius: '16px',
              background: 'var(--bg-card)',
              border: '1px solid #475569',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '280px',
              gap: '8px',
            }}
          >
            <div style={{ fontSize: '0.82rem', fontWeight: 700, alignSelf: 'flex-start' }}>
              {tUI('previewTitle')}
            </div>
            {pdfBuffer ? (
              <canvas
                ref={previewCanvasRef}
                style={{
                  maxWidth: '100%',
                  maxHeight: '340px',
                  borderRadius: '10px',
                  border: '1px solid #475569',
                }}
              />
            ) : (
              <div
                style={{
                  opacity: 0.75,
                  fontSize: '0.86rem',
                  textAlign: 'center',
                  maxWidth: '280px',
                }}
              >
                {tUI('previewIdleHint')}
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
            href={`/${locale}/tools/compress-pdf-online`}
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
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="pdf-scan-cleaner"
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
