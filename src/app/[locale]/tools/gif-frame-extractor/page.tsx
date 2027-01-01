'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  DecodedGifInfo,
  DecodedGifFrame,
  ExportFormat,
  SpriteLayout,
  decodeGifFile,
  exportFrameBlob,
  buildZipFromFrames,
  buildSpriteSheetBlob,
  buildReducedGifBlob,
} from './gifEngine';
import {
  Upload,
  ShieldCheck,
  Zap,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Download,
  Archive,
  Grid,
  Sparkles,
  Loader2,
  AlertCircle,
  Check,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerDownload(url: string, filename: string): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}

export default function GifFrameExtractorPage() {
  const t = useTranslations('ToolUI.gifFrameExtractor');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createdUrlsRef = useRef<string[]>([]);

  const [fileName, setFileName] = useState('');
  const [gifInfo, setGifInfo] = useState<DecodedGifInfo | null>(null);
  const [selectedSet, setSelectedSet] = useState<Set<number>>(new Set());
  const [activeIndex, setActiveIndex] = useState(0);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);

  const [format, setFormat] = useState<ExportFormat>('png');
  const [quality, setQuality] = useState(92);
  const [preserveSpeed, setPreserveSpeed] = useState(true);
  const [spriteLayout, setSpriteLayout] = useState<SpriteLayout>('grid');

  const [rangeFrom, setRangeFrom] = useState('1');
  const [rangeTo, setRangeTo] = useState('1');

  const [isDragOver, setIsDragOver] = useState(false);
  const [isDecoding, setIsDecoding] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ cur: number; tot: number } | null>(null);
  const [isReducing, setIsReducing] = useState(false);
  const [reduceProgress, setReduceProgress] = useState<{ cur: number; tot: number } | null>(null);
  const [isBuildingSprite, setIsBuildingSprite] = useState(false);
  const [reducedResult, setReducedResult] = useState<{
    url: string;
    size: number;
    frameCount: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const revokeAllUrls = () => {
    createdUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    createdUrlsRef.current = [];
  };

  useEffect(() => {
    return () => {
      revokeAllUrls();
    };
  }, []);

  // Animated playback loop respecting real per-frame delays
  useEffect(() => {
    if (!gifInfo || !isPlaying || gifInfo.frames.length <= 1) return;
    const current = gifInfo.frames[activeIndex];
    const delay = Math.max(20, (current?.effectiveDelayMs || 100) / speed);

    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % gifInfo.frames.length);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [gifInfo, isPlaying, activeIndex, speed]);

  const selectedFrames = useMemo(() => {
    if (!gifInfo) return [];
    return gifInfo.frames.filter((f) => selectedSet.has(f.index));
  }, [gifInfo, selectedSet]);

  const baseName = useMemo(() => {
    return fileName.replace(/\.gif$/i, '').replace(/[^\w\-]+/g, '_') || 'animation';
  }, [fileName]);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    if (!/\.gif$/i.test(file.name) && file.type !== 'image/gif') {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    setErrorMsg(null);
    setIsDecoding(true);
    setReducedResult(null);

    try {
      const decoded = await decodeGifFile(file);
      revokeAllUrls();
      decoded.frames.forEach((f) => createdUrlsRef.current.push(f.previewUrl));

      setFileName(file.name);
      setGifInfo(decoded);
      setSelectedSet(new Set(decoded.frames.map((f) => f.index)));
      setActiveIndex(0);
      setIsPlaying(decoded.frames.length > 1);
      setRangeFrom('1');
      setRangeTo(String(decoded.frameCount));
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'INVALID_DIMENSIONS') setErrorMsg(t('errTooLarge'));
      else if (code === 'INVALID_GIF' || code === 'NO_FRAMES') setErrorMsg(t('errInvalidFile'));
      else setErrorMsg(t('errDecodeFailed'));
    } finally {
      setIsDecoding(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleReset = () => {
    revokeAllUrls();
    setGifInfo(null);
    setFileName('');
    setSelectedSet(new Set());
    setActiveIndex(0);
    setReducedResult(null);
    setErrorMsg(null);
  };

  const toggleFrameSelect = (index: number) => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const selectEveryNth = (step: number) => {
    if (!gifInfo) return;
    const next = new Set<number>();
    for (let i = 0; i < gifInfo.frames.length; i += step) {
      next.add(i);
    }
    setSelectedSet(next);
  };

  const selectAll = () => {
    if (!gifInfo) return;
    setSelectedSet(new Set(gifInfo.frames.map((f) => f.index)));
  };

  const clearSelection = () => {
    setSelectedSet(new Set());
  };

  const applyRangeSelection = () => {
    if (!gifInfo) return;
    const from = Math.max(1, Math.min(gifInfo.frameCount, parseInt(rangeFrom, 10) || 1));
    const to = Math.max(from, Math.min(gifInfo.frameCount, parseInt(rangeTo, 10) || from));
    setRangeFrom(String(from));
    setRangeTo(String(to));
    const next = new Set<number>();
    for (let i = from - 1; i <= to - 1; i++) next.add(i);
    setSelectedSet(next);
  };

  const handleDownloadSingle = async (frame: DecodedGifFrame) => {
    const ext = format === 'jpeg' ? 'jpg' : format;
    const pad = Math.max(3, String(gifInfo?.frameCount || 1).length);
    const num = String(frame.index + 1).padStart(pad, '0');
    const name = `${baseName}_frame_${num}.${ext}`;

    if (format === 'png') {
      triggerDownload(frame.previewUrl, name);
      return;
    }

    const blob = await exportFrameBlob(frame, format, quality);
    const url = URL.createObjectURL(blob);
    triggerDownload(url, name);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleDownloadZip = async () => {
    if (selectedFrames.length === 0) return;
    setIsZipping(true);
    setErrorMsg(null);
    try {
      const zipBlob = await buildZipFromFrames(
        selectedFrames,
        baseName,
        format,
        quality,
        (c, tot) => setZipProgress({ cur: c, tot })
      );
      const url = URL.createObjectURL(zipBlob);
      triggerDownload(url, `${baseName}_frames.zip`);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      setErrorMsg(t('errExportFailed'));
    } finally {
      setIsZipping(false);
      setZipProgress(null);
    }
  };

  const handleReduceGif = async () => {
    if (!gifInfo || selectedFrames.length === 0) return;
    setIsReducing(true);
    setErrorMsg(null);
    try {
      const blob = await buildReducedGifBlob(gifInfo, selectedSet, preserveSpeed, (c, tot) =>
        setReduceProgress({ cur: c, tot })
      );
      const url = URL.createObjectURL(blob);
      createdUrlsRef.current.push(url);
      setReducedResult({ url, size: blob.size, frameCount: selectedFrames.length });
    } catch {
      setErrorMsg(t('errExportFailed'));
    } finally {
      setIsReducing(false);
      setReduceProgress(null);
    }
  };

  const handleExportSprite = async () => {
    if (selectedFrames.length === 0) return;
    setIsBuildingSprite(true);
    setErrorMsg(null);
    try {
      const blob = await buildSpriteSheetBlob(selectedFrames, spriteLayout);
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `${baseName}_spritesheet.png`);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      setErrorMsg(code === 'SPRITE_TOO_LARGE' ? t('errSpriteTooLarge') : t('errExportFailed'));
    } finally {
      setIsBuildingSprite(false);
    }
  };

  const activeFrame = gifInfo?.frames[activeIndex] || null;
  const savedPercent =
    reducedResult && gifInfo && gifInfo.originalByteSize > 0
      ? Math.round(
          ((gifInfo.originalByteSize - reducedResult.size) / gifInfo.originalByteSize) * 100
        )
      : 0;

  return (
    <GlobalContainer>
      <div style={{ paddingTop: 'var(--space-6)', paddingBottom: 'var(--space-12)' }}>
        <SectionHeading title={t('title')} description={t('subtitle')} align="center" />

        {/* Privacy & No-Install Badges */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '10px',
            marginTop: '14px',
            marginBottom: '22px',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '999px',
              fontSize: '0.8rem',
              fontWeight: 600,
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#34d399',
            }}
          >
            <ShieldCheck size={15} />
            {t('privacyBadge')}
          </span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '999px',
              fontSize: '0.8rem',
              fontWeight: 600,
              background: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              color: '#38bdf8',
            }}
          >
            <Zap size={15} />
            {t('noInstallBadge')}
          </span>
        </div>

        {/* Main Card */}
        <div
          style={{
            padding: '20px',
            borderRadius: '18px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            display: 'grid',
            gap: '18px',
          }}
        >
          {/* Dropzone (shown when no GIF loaded) */}
          {!gifInfo && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                void handleFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              style={{
                padding: '44px 20px',
                borderRadius: '14px',
                border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
                background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
                textAlign: 'center',
                cursor: 'pointer',
                display: 'grid',
                justifyItems: 'center',
                gap: '10px',
                transition: 'border-color 0.2s, background 0.2s',
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/gif,.gif"
                hidden
                onChange={(e) => void handleFile(e.target.files?.[0])}
              />
              {isDecoding ? (
                <>
                  <Loader2 size={36} color="#38bdf8" className="animate-spin" />
                  <div style={{ fontWeight: 700, fontSize: '1rem' }}>{t('decodingStatus')}</div>
                </>
              ) : (
                <>
                  <Upload size={36} color="#38bdf8" />
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{t('dropTitle')}</div>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    {t('dropSubtitle')}
                  </div>
                  <button
                    type="button"
                    style={{
                      marginTop: '6px',
                      padding: '10px 20px',
                      borderRadius: '10px',
                      background: '#2563eb',
                      color: '#fff',
                      border: 'none',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                    }}
                  >
                    {t('chooseFileBtn')}
                  </button>
                </>
              )}
            </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 14px',
                borderRadius: '10px',
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                color: '#fca5a5',
                fontSize: '0.85rem',
              }}
            >
              <AlertCircle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Loaded GIF Workspace */}
          {gifInfo && (
            <div style={{ display: 'grid', gap: '18px' }}>
              {/* Truncation warning if > 500 frames */}
              {gifInfo.truncated && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: 'rgba(245, 158, 11, 0.12)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    color: '#fcd34d',
                    fontSize: '0.82rem',
                  }}
                >
                  {t('truncatedWarning')}
                </div>
              )}

              {/* Stats Header */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '0.82rem' }}
                >
                  <span>
                    <strong style={{ color: 'var(--text-main)' }}>{fileName}</strong>
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {gifInfo.width} × {gifInfo.height} px
                  </span>
                  <span style={{ color: '#38bdf8', fontWeight: 700 }}>
                    {t('framesBadge', { count: gifInfo.frameCount })}
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {(gifInfo.totalDurationMs / 1000).toFixed(2)}s
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>{gifInfo.averageFps} FPS</span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    {gifInfo.loopCount === 0
                      ? t('loopInfinite')
                      : gifInfo.loopCount === null
                        ? t('loopOnce')
                        : t('loopTimes', { count: gifInfo.loopCount })}
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    GIF{gifInfo.version} • {formatBytes(gifInfo.originalByteSize)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleReset}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 12px',
                    borderRadius: '9px',
                    background: 'transparent',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={14} />
                  {t('loadAnotherBtn')}
                </button>
              </div>

              {/* Player + Controls Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                  gap: '16px',
                  alignItems: 'start',
                }}
              >
                {/* Live Frame Player */}
                <div
                  style={{
                    padding: '14px',
                    borderRadius: '14px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '12px',
                  }}
                >
                  <div
                    style={{
                      minHeight: '220px',
                      maxHeight: '340px',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      border: '1px solid var(--border-color)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundImage:
                        'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                      backgroundSize: '18px 18px',
                      backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
                      backgroundColor: '#0f172a',
                    }}
                  >
                    {activeFrame && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={activeFrame.previewUrl}
                        alt={`Frame ${activeFrame.index + 1}`}
                        style={{ maxWidth: '100%', maxHeight: '320px', objectFit: 'contain' }}
                      />
                    )}
                  </div>

                  {/* Scrubber */}
                  <input
                    type="range"
                    min={0}
                    max={Math.max(0, gifInfo.frameCount - 1)}
                    value={activeIndex}
                    onChange={(e) => {
                      setIsPlaying(false);
                      setActiveIndex(Number(e.target.value));
                    }}
                    style={{ width: '100%', accentColor: '#38bdf8' }}
                  />

                  {/* Playback Controls */}
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        aria-label={t('prevFrameLabel')}
                        onClick={() => {
                          setIsPlaying(false);
                          setActiveIndex(
                            (prev) => (prev - 1 + gifInfo.frameCount) % gifInfo.frameCount
                          );
                        }}
                        style={{
                          padding: '7px 9px',
                          borderRadius: '8px',
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                          cursor: 'pointer',
                        }}
                      >
                        <SkipBack size={15} />
                      </button>
                      <button
                        type="button"
                        aria-label={isPlaying ? t('pauseLabel') : t('playLabel')}
                        onClick={() => setIsPlaying((p) => !p)}
                        style={{
                          padding: '7px 12px',
                          borderRadius: '8px',
                          background: '#2563eb',
                          border: 'none',
                          color: '#fff',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                        }}
                      >
                        {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                        <span>{isPlaying ? t('pauseLabel') : t('playLabel')}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={t('nextFrameLabel')}
                        onClick={() => {
                          setIsPlaying(false);
                          setActiveIndex((prev) => (prev + 1) % gifInfo.frameCount);
                        }}
                        style={{
                          padding: '7px 9px',
                          borderRadius: '8px',
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                          cursor: 'pointer',
                        }}
                      >
                        <SkipForward size={15} />
                      </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <select
                        value={speed}
                        onChange={(e) => setSpeed(Number(e.target.value))}
                        style={{
                          padding: '5px 8px',
                          borderRadius: '8px',
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                          fontSize: '0.78rem',
                        }}
                      >
                        <option value={0.5}>0.5×</option>
                        <option value={1}>1×</option>
                        <option value={1.5}>1.5×</option>
                        <option value={2}>2×</option>
                      </select>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        #{activeIndex + 1}/{gifInfo.frameCount} • {activeFrame?.effectiveDelayMs}ms
                      </span>
                    </div>
                  </div>

                  {activeFrame && (
                    <button
                      type="button"
                      onClick={() => void handleDownloadSingle(activeFrame)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '9px 14px',
                        borderRadius: '10px',
                        background: 'var(--bg-card)',
                        border: '1px solid #38bdf8',
                        color: '#38bdf8',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                      }}
                    >
                      <Download size={15} />
                      <span>
                        {t('downloadCurrentBtn', {
                          num: activeFrame.index + 1,
                          format: format === 'jpeg' ? 'JPG' : format.toUpperCase(),
                        })}
                      </span>
                    </button>
                  )}
                </div>

                {/* Export, Splitter & Reducer Controls */}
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
                  {/* Format Picker */}
                  <div style={{ display: 'grid', gap: '6px' }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>{t('formatLabel')}</div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {(['png', 'jpeg', 'webp'] as ExportFormat[]).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setFormat(fmt)}
                          style={{
                            padding: '7px 14px',
                            borderRadius: '9px',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            cursor: 'pointer',
                            background:
                              format === fmt ? 'rgba(56, 189, 248, 0.2)' : 'var(--bg-card)',
                            border:
                              format === fmt
                                ? '1px solid #38bdf8'
                                : '1px solid var(--border-color)',
                            color: format === fmt ? '#38bdf8' : 'var(--text-main)',
                          }}
                        >
                          {fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    {format !== 'png' && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '10px',
                          marginTop: '4px',
                        }}
                      >
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {t('qualityLabel')}: {quality}%
                        </span>
                        <input
                          type="range"
                          min={50}
                          max={100}
                          value={quality}
                          onChange={(e) => setQuality(Number(e.target.value))}
                          style={{ flex: 1, accentColor: '#38bdf8' }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Splitter / Frame Selection Presets */}
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                      {t('selectionLabel', {
                        selected: selectedFrames.length,
                        total: gifInfo.frameCount,
                      })}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={selectAll}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '8px',
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {t('selectAllBtn')}
                      </button>
                      {[2, 3, 4].map((step) => (
                        <button
                          key={step}
                          type="button"
                          onClick={() => selectEveryNth(step)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: '8px',
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-main)',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                          }}
                        >
                          {t('everyNthBtn', { n: step })}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={clearSelection}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '8px',
                          background: 'transparent',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-muted)',
                          fontSize: '0.76rem',
                          cursor: 'pointer',
                        }}
                      >
                        {t('clearSelectionBtn')}
                      </button>
                    </div>

                    {/* Custom Range */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {t('rangeLabel')}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={gifInfo.frameCount}
                        value={rangeFrom}
                        onChange={(e) => setRangeFrom(e.target.value)}
                        style={{
                          width: '62px',
                          padding: '4px 6px',
                          borderRadius: '7px',
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                          fontSize: '0.78rem',
                        }}
                      />
                      <span style={{ color: 'var(--text-muted)' }}>–</span>
                      <input
                        type="number"
                        min={1}
                        max={gifInfo.frameCount}
                        value={rangeTo}
                        onChange={(e) => setRangeTo(e.target.value)}
                        style={{
                          width: '62px',
                          padding: '4px 6px',
                          borderRadius: '7px',
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                          fontSize: '0.78rem',
                        }}
                      />
                      <button
                        type="button"
                        onClick={applyRangeSelection}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '7px',
                          background: 'rgba(56, 189, 248, 0.16)',
                          border: '1px solid rgba(56, 189, 248, 0.4)',
                          color: '#38bdf8',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {t('applyRangeBtn')}
                      </button>
                    </div>
                  </div>

                  {/* Primary Action: Download ZIP */}
                  <button
                    type="button"
                    disabled={selectedFrames.length === 0 || isZipping}
                    onClick={() => void handleDownloadZip()}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      padding: '11px 16px',
                      borderRadius: '11px',
                      background: selectedFrames.length === 0 ? '#334155' : '#10b981',
                      color: selectedFrames.length === 0 ? '#94a3b8' : '#052e16',
                      border: 'none',
                      fontWeight: 800,
                      fontSize: '0.88rem',
                      cursor: selectedFrames.length === 0 ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {isZipping ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Archive size={16} />
                    )}
                    <span>
                      {isZipping && zipProgress
                        ? `${zipProgress.cur}/${zipProgress.tot}`
                        : t('downloadZipBtn', { count: selectedFrames.length })}
                    </span>
                  </button>

                  {/* GIF Frame Reducer */}
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      display: 'grid',
                      gap: '8px',
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontSize: '0.79rem',
                        color: 'var(--text-main)',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={preserveSpeed}
                        onChange={(e) => setPreserveSpeed(e.target.checked)}
                        style={{ accentColor: '#38bdf8' }}
                      />
                      <span>{t('preserveSpeedLabel')}</span>
                    </label>

                    <button
                      type="button"
                      disabled={selectedFrames.length === 0 || isReducing}
                      onClick={() => void handleReduceGif()}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '7px',
                        padding: '9px 14px',
                        borderRadius: '9px',
                        background: selectedFrames.length === 0 ? '#334155' : '#2563eb',
                        color: '#fff',
                        border: 'none',
                        fontWeight: 700,
                        fontSize: '0.83rem',
                        cursor: selectedFrames.length === 0 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {isReducing ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Sparkles size={15} />
                      )}
                      <span>
                        {isReducing && reduceProgress
                          ? `${reduceProgress.cur}/${reduceProgress.tot}`
                          : t('reduceGifBtn', { count: selectedFrames.length })}
                      </span>
                    </button>

                    {reducedResult && (
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          background: 'rgba(16, 185, 129, 0.1)',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                          fontSize: '0.78rem',
                        }}
                      >
                        <span style={{ color: '#34d399', fontWeight: 700 }}>
                          {reducedResult.frameCount} frames • {formatBytes(reducedResult.size)}
                          {savedPercent > 0 ? ` (−${savedPercent}%)` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            triggerDownload(reducedResult.url, `${baseName}_reduced.gif`)
                          }
                          style={{
                            padding: '5px 10px',
                            borderRadius: '7px',
                            background: '#10b981',
                            color: '#052e16',
                            border: 'none',
                            fontWeight: 800,
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          {t('downloadReducedBtn')}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Sprite Sheet Export */}
                  <div
                    style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}
                  >
                    <select
                      value={spriteLayout}
                      onChange={(e) => setSpriteLayout(e.target.value as SpriteLayout)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: '9px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-main)',
                        fontSize: '0.8rem',
                      }}
                    >
                      <option value="grid">{t('spriteGridLabel')}</option>
                      <option value="horizontal">{t('spriteHorizontalLabel')}</option>
                    </select>
                    <button
                      type="button"
                      disabled={selectedFrames.length === 0 || isBuildingSprite}
                      onClick={() => void handleExportSprite()}
                      style={{
                        flex: 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '8px 12px',
                        borderRadius: '9px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-main)',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        cursor: selectedFrames.length === 0 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {isBuildingSprite ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Grid size={15} />
                      )}
                      <span>{t('downloadSpriteBtn')}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Frames Thumbnail Grid */}
              <div style={{ display: 'grid', gap: '10px' }}>
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                  {t('framesGridTitle', { count: gifInfo.frameCount })}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(126px, 1fr))',
                    gap: '10px',
                    maxHeight: '540px',
                    overflowY: 'auto',
                    paddingRight: '4px',
                  }}
                >
                  {gifInfo.frames.map((frame) => {
                    const isSelected = selectedSet.has(frame.index);
                    const isCurrent = frame.index === activeIndex;
                    return (
                      <div
                        key={frame.index}
                        style={{
                          borderRadius: '11px',
                          background: 'var(--bg-main)',
                          border: isCurrent
                            ? '2px solid #38bdf8'
                            : isSelected
                              ? '1px solid rgba(16, 185, 129, 0.5)'
                              : '1px solid var(--border-color)',
                          opacity: isSelected ? 1 : 0.5,
                          overflow: 'hidden',
                          display: 'grid',
                        }}
                      >
                        <div
                          onClick={() => {
                            setIsPlaying(false);
                            setActiveIndex(frame.index);
                          }}
                          style={{
                            position: 'relative',
                            height: '96px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundImage:
                              'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                            backgroundSize: '12px 12px',
                            backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                            backgroundColor: '#0f172a',
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={frame.previewUrl}
                            alt={`Frame ${frame.index + 1}`}
                            loading="lazy"
                            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                          />
                          <button
                            type="button"
                            aria-label={`Select frame ${frame.index + 1}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFrameSelect(frame.index);
                            }}
                            style={{
                              position: 'absolute',
                              top: '6px',
                              left: '6px',
                              width: '20px',
                              height: '20px',
                              borderRadius: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: isSelected ? '#10b981' : 'rgba(15, 23, 42, 0.8)',
                              border: isSelected ? 'none' : '1px solid #64748b',
                              color: '#052e16',
                              cursor: 'pointer',
                            }}
                          >
                            {isSelected && <Check size={13} strokeWidth={3} />}
                          </button>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '6px 8px',
                            fontSize: '0.73rem',
                          }}
                        >
                          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>
                            #{frame.index + 1} • {frame.effectiveDelayMs}ms
                          </span>
                          <button
                            type="button"
                            aria-label={`Download frame ${frame.index + 1}`}
                            onClick={() => void handleDownloadSingle(frame)}
                            style={{
                              padding: '3px',
                              borderRadius: '5px',
                              background: 'transparent',
                              border: 'none',
                              color: '#38bdf8',
                              cursor: 'pointer',
                            }}
                          >
                            <Download size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Cross-Links */}
        <div
          style={{
            marginTop: '20px',
            padding: '16px',
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '10px' }}>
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
                { href: '/tools/webp-to-jpg-png-converter', label: t('linkWebp') },
                { href: '/tools/svg-to-png-jpg-converter', label: t('linkSvg') },
                { href: '/tools/image-metadata-viewer-exif-remover', label: t('linkExif') },
                { href: '/tools/image-compressor', label: t('linkCompressor') },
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

        {/* SEO Content */}
        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="gif-frame-extractor"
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
