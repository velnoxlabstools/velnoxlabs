'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  SvgOutputFormat,
  ConvertedSvgItem,
  MAX_EXPORT_DIM,
  parseSvgSource,
  renderSvgToRaster,
  buildZipFromSvgItems,
} from './svgEngine';
import {
  Upload,
  Code2,
  ShieldCheck,
  Sparkles,
  Loader2,
  AlertCircle,
  Download,
  Archive,
  Trash2,
  ArrowRight,
  Lock,
  Unlock,
} from 'lucide-react';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2563eb"/>
      <stop offset="100%" stop-color="#06b6d4"/>
    </linearGradient>
  </defs>
  <rect x="16" y="16" width="208" height="208" rx="48" fill="url(#bg)"/>
  <circle cx="120" cy="108" r="42" fill="#ffffff" fill-opacity="0.95"/>
  <path d="M72 178c10-26 28-38 48-38s38 12 48 38" fill="none" stroke="#ffffff" stroke-width="14" stroke-linecap="round"/>
</svg>`;

const SCALE_PRESETS = [1, 2, 4, 8] as const;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function SvgToPngJpgConverterPage() {
  const t = useTranslations('ToolUI.svgToPngJpgConverter');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createdUrlsRef = useRef<string[]>([]);

  const [inputMode, setInputMode] = useState<'file' | 'code'>('file');
  const [svgCode, setSvgCode] = useState('');
  const [codeFileName, setCodeFileName] = useState('vector-icon.svg');

  const [format, setFormat] = useState<SvgOutputFormat>('image/png');
  const [scale, setScale] = useState<number>(2);
  const [useCustomSize, setUseCustomSize] = useState(false);
  const [customWidth, setCustomWidth] = useState<string>('1024');
  const [customHeight, setCustomHeight] = useState<string>('1024');
  const [lockAspect, setLockAspect] = useState(true);
  const [lastAspect, setLastAspect] = useState<number>(1);
  const [quality, setQuality] = useState(0.92);
  const [transparentBg, setTransparentBg] = useState(true);
  const [bgColor, setBgColor] = useState('#ffffff');

  const [items, setItems] = useState<ConvertedSvgItem[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState<{ cur: number; tot: number } | null>(null);
  const [isZipping, setIsZipping] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.length = 0;
    };
  }, []);

  const getRenderOptions = () => {
    const parsedW = Number.parseInt(customWidth, 10);
    const parsedH = Number.parseInt(customHeight, 10);
    return {
      format,
      scale,
      customWidth: useCustomSize && Number.isFinite(parsedW) && parsedW > 0 ? parsedW : undefined,
      customHeight: useCustomSize && Number.isFinite(parsedH) && parsedH > 0 ? parsedH : undefined,
      quality,
      transparentBg,
      bgColor,
    };
  };

  const handleWidthChange = (raw: string) => {
    setCustomWidth(raw);
    if (lockAspect) {
      const w = Number.parseInt(raw, 10);
      if (Number.isFinite(w) && w > 0 && lastAspect > 0) {
        setCustomHeight(String(Math.max(1, Math.min(MAX_EXPORT_DIM, Math.round(w / lastAspect)))));
      }
    }
  };

  const handleHeightChange = (raw: string) => {
    setCustomHeight(raw);
    if (lockAspect) {
      const h = Number.parseInt(raw, 10);
      if (Number.isFinite(h) && h > 0 && lastAspect > 0) {
        setCustomWidth(String(Math.max(1, Math.min(MAX_EXPORT_DIM, Math.round(h * lastAspect)))));
      }
    }
  };

  const handleFiles = async (fileList?: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter(
      (f) => /\.svg$/i.test(f.name) || f.type === 'image/svg+xml'
    );
    if (files.length === 0) {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    setErrorMsg(null);
    setIsConverting(true);
    const converted: ConvertedSvgItem[] = [];

    try {
      const opts = getRenderOptions();
      for (let i = 0; i < files.length; i++) {
        setProgress({ cur: i + 1, tot: files.length });
        const markup = await files[i].text();
        const parsed = parseSvgSource(markup, files[i].name);
        if (i === 0) {
          setLastAspect(parsed.baseWidth / parsed.baseHeight);
        }
        const out = await renderSvgToRaster(parsed, opts);
        createdUrlsRef.current.push(out.previewUrl);
        converted.push(out);
      }
      setItems((prev) => [...converted, ...prev]);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'INVALID_SVG' || code === 'EMPTY_SVG') {
        setErrorMsg(t('errInvalidSvg'));
      } else {
        setErrorMsg(t('errConvertFailed'));
      }
    } finally {
      setIsConverting(false);
      setProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConvertCode = async () => {
    if (!svgCode.trim()) {
      setErrorMsg(t('errEmptyCode'));
      return;
    }

    setErrorMsg(null);
    setIsConverting(true);
    try {
      const cleanName = codeFileName.trim() || 'vector-icon.svg';
      const normalizedName = /\.svg$/i.test(cleanName) ? cleanName : `${cleanName}.svg`;
      const parsed = parseSvgSource(svgCode, normalizedName);
      setLastAspect(parsed.baseWidth / parsed.baseHeight);
      const out = await renderSvgToRaster(parsed, getRenderOptions());
      createdUrlsRef.current.push(out.previewUrl);
      setItems((prev) => [out, ...prev]);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'INVALID_SVG' || code === 'EMPTY_SVG') {
        setErrorMsg(t('errInvalidSvg'));
      } else {
        setErrorMsg(t('errConvertFailed'));
      }
    } finally {
      setIsConverting(false);
    }
  };

  const handleLoadSample = () => {
    setSvgCode(SAMPLE_SVG);
    setCodeFileName('velnox-sample.svg');
    setLastAspect(1);
    setErrorMsg(null);
  };

  const handleDownloadOne = (item: ConvertedSvgItem) => {
    const a = document.createElement('a');
    a.href = item.previewUrl;
    a.download = item.outputName;
    a.click();
  };

  const handleDownloadZip = async () => {
    if (items.length === 0) return;
    setIsZipping(true);
    try {
      const zipBlob = await buildZipFromSvgItems(items);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'converted-svg-images.zip';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setIsZipping(false);
    }
  };

  const handleClearAll = () => {
    items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    createdUrlsRef.current = [];
    setItems([]);
  };

  const handleRemoveOne = (id: string) => {
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        createdUrlsRef.current = createdUrlsRef.current.filter((u) => u !== target.previewUrl);
      }
      return prev.filter((it) => it.id !== id);
    });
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

        {/* Badges */}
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
            <Sparkles size={14} />
            {t('highResBadge')}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".svg,image/svg+xml"
          style={{ display: 'none' }}
          onChange={(e) => void handleFiles(e.target.files)}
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
          {/* Mode Tabs */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
            <button
              type="button"
              onClick={() => {
                setInputMode('file');
                setErrorMsg(null);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 16px',
                borderRadius: '10px',
                cursor: 'pointer',
                fontSize: '0.84rem',
                fontWeight: 700,
                background: inputMode === 'file' ? '#2563eb' : 'var(--bg-main)',
                border:
                  inputMode === 'file' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                color: inputMode === 'file' ? '#ffffff' : 'var(--text-main)',
              }}
            >
              <Upload size={15} />
              <span>{t('tabUpload')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('code');
                setErrorMsg(null);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 16px',
                borderRadius: '10px',
                cursor: 'pointer',
                fontSize: '0.84rem',
                fontWeight: 700,
                background: inputMode === 'code' ? '#2563eb' : 'var(--bg-main)',
                border:
                  inputMode === 'code' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                color: inputMode === 'code' ? '#ffffff' : 'var(--text-main)',
              }}
            >
              <Code2 size={15} />
              <span>{t('tabCode')}</span>
            </button>
          </div>

          {/* Export Settings Panel */}
          <div
            style={{
              display: 'grid',
              gap: '12px',
              padding: '12px 14px',
              borderRadius: '12px',
              background: 'var(--bg-main)',
              border: '1px solid var(--border-color)',
              marginBottom: '14px',
            }}
          >
            {/* Row 1: Format + Scale */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '14px',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>{t('formatLabel')}:</span>
                {(
                  [
                    { id: 'image/png', label: 'PNG' },
                    { id: 'image/jpeg', label: 'JPG' },
                    { id: 'image/webp', label: 'WebP' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      background: format === opt.id ? 'rgba(37, 99, 235, 0.25)' : 'var(--bg-card)',
                      border:
                        format === opt.id ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                      color: format === opt.id ? '#38bdf8' : 'var(--text-main)',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>{t('scaleLabel')}:</span>
                {SCALE_PRESETS.map((preset) => {
                  const active = !useCustomSize && scale === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setUseCustomSize(false);
                        setScale(preset);
                      }}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        background: active ? 'rgba(37, 99, 235, 0.25)' : 'var(--bg-card)',
                        border: active ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                        color: active ? '#38bdf8' : 'var(--text-main)',
                      }}
                    >
                      {preset}×
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setUseCustomSize((v) => !v)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    background: useCustomSize ? 'rgba(37, 99, 235, 0.25)' : 'var(--bg-card)',
                    border: useCustomSize ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                    color: useCustomSize ? '#38bdf8' : 'var(--text-main)',
                  }}
                >
                  {t('customSizeBtn')}
                </button>
              </div>
            </div>

            {/* Row 2: Custom W x H (optional) */}
            {useCustomSize && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  <span>{t('widthLabel')}</span>
                  <input
                    type="number"
                    min={1}
                    max={MAX_EXPORT_DIM}
                    value={customWidth}
                    onChange={(e) => handleWidthChange(e.target.value)}
                    style={{
                      width: '86px',
                      padding: '5px 8px',
                      borderRadius: '8px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                      fontSize: '0.82rem',
                    }}
                  />
                </label>
                <button
                  type="button"
                  aria-label="Lock aspect ratio"
                  onClick={() => setLockAspect((v) => !v)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 9px',
                    borderRadius: '8px',
                    background: lockAspect ? 'rgba(56, 189, 248, 0.16)' : 'var(--bg-card)',
                    border: lockAspect ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                    color: lockAspect ? '#38bdf8' : 'var(--text-muted)',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                  }}
                >
                  {lockAspect ? <Lock size={13} /> : <Unlock size={13} />}
                  <span>{t('aspectLockLabel')}</span>
                </button>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  <span>{t('heightLabel')}</span>
                  <input
                    type="number"
                    min={1}
                    max={MAX_EXPORT_DIM}
                    value={customHeight}
                    onChange={(e) => handleHeightChange(e.target.value)}
                    style={{
                      width: '86px',
                      padding: '5px 8px',
                      borderRadius: '8px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                      fontSize: '0.82rem',
                    }}
                  />
                </label>
              </div>
            )}

            {/* Row 3: Background + Quality */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '14px',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
                {format !== 'image/jpeg' && (
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={transparentBg}
                      onChange={(e) => setTransparentBg(e.target.checked)}
                      style={{ accentColor: '#38bdf8' }}
                    />
                    <span>{t('transparentBgLabel')}</span>
                  </label>
                )}

                {(format === 'image/jpeg' || !transparentBg) && (
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '7px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                    }}
                  >
                    <span>{t('bgColorLabel')}:</span>
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      style={{
                        width: '28px',
                        height: '24px',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                      }}
                    />
                    <span
                      style={{
                        fontFamily: 'ui-monospace, monospace',
                        fontSize: '0.76rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {bgColor.toUpperCase()}
                    </span>
                  </label>
                )}
              </div>

              {format !== 'image/png' && (
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  <span>
                    {t('qualityLabel')}: {Math.round(quality * 100)}%
                  </span>
                  <input
                    type="range"
                    min={0.5}
                    max={1}
                    step={0.02}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    style={{ accentColor: '#38bdf8' }}
                  />
                </label>
              )}
            </div>
          </div>

          {/* Input Area: File Upload OR Raw SVG Code */}
          {inputMode === 'file' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                void handleFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              style={{
                padding: items.length > 0 ? '20px 16px' : '34px 18px',
                borderRadius: '14px',
                border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
                background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
                textAlign: 'center',
                cursor: 'pointer',
              }}
            >
              {isConverting ? (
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
                  <span>
                    {progress
                      ? t('convertingProgress', { cur: progress.cur, tot: progress.tot })
                      : t('convertingStatus')}
                  </span>
                </div>
              ) : (
                <div>
                  <Upload size={32} color="#38bdf8" style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '4px' }}>
                    {t('dropTitle')}
                  </div>
                  <div
                    style={{
                      fontSize: '0.82rem',
                      color: 'var(--text-muted)',
                      marginBottom: '12px',
                    }}
                  >
                    {t('dropSubtitle')}
                  </div>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '8px 16px',
                      borderRadius: '10px',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.86rem',
                    }}
                  >
                    {t('chooseFilesBtn')}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                  }}
                >
                  <span>{t('fileNameLabel')}:</span>
                  <input
                    value={codeFileName}
                    onChange={(e) => setCodeFileName(e.target.value)}
                    style={{
                      width: '190px',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                      fontSize: '0.82rem',
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '8px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    color: '#38bdf8',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {t('loadSampleBtn')}
                </button>
              </div>
              <textarea
                value={svgCode}
                onChange={(e) => setSvgCode(e.target.value)}
                placeholder={`${t('codePlaceholder')}\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">...</svg>`}
                spellCheck={false}
                style={{
                  width: '100%',
                  minHeight: '190px',
                  padding: '12px',
                  borderRadius: '12px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: '0.8rem',
                  lineHeight: 1.5,
                  resize: 'vertical',
                }}
              />
              <button
                type="button"
                disabled={isConverting}
                onClick={() => void handleConvertCode()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '11px 18px',
                  borderRadius: '10px',
                  background: '#10b981',
                  color: '#052e16',
                  border: 'none',
                  fontWeight: 800,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                }}
              >
                {isConverting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Sparkles size={16} />
                )}
                <span>{t('convertCodeBtn')}</span>
              </button>
            </div>
          )}

          {/* Converted Items */}
          {items.length > 0 && (
            <div style={{ display: 'grid', gap: '12px', marginTop: '18px' }}>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#34d399' }}>
                  {t('convertedCount', { count: items.length })}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {items.length > 1 && (
                    <button
                      type="button"
                      disabled={isZipping}
                      onClick={() => void handleDownloadZip()}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 14px',
                        borderRadius: '10px',
                        background: '#10b981',
                        color: '#052e16',
                        border: 'none',
                        fontWeight: 800,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                      }}
                    >
                      {isZipping ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Archive size={15} />
                      )}
                      <span>{t('downloadZipBtn')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClearAll}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '8px 12px',
                      borderRadius: '10px',
                      background: 'transparent',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-muted)',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={14} />
                    <span>{t('clearBtn')}</span>
                  </button>
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                  gap: '12px',
                }}
              >
                {items.map((item) => (
                  <div
                    key={item.id}
                    style={{
                      padding: '10px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                      display: 'grid',
                      gap: '8px',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: '140px',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundImage:
                          'linear-gradient(45deg, #1e293b 25%, transparent 25%), linear-gradient(-45deg, #1e293b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e293b 75%), linear-gradient(-45deg, transparent 75%, #1e293b 75%)',
                        backgroundSize: '16px 16px',
                        backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                        backgroundColor: '#0f172a',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.previewUrl}
                        alt={item.outputName}
                        style={{
                          maxWidth: '100%',
                          maxHeight: '100%',
                          objectFit: 'contain',
                        }}
                      />
                    </div>
                    <div
                      style={{
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.outputName}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {item.width}×{item.height} px • {formatBytes(item.originalSize)} →{' '}
                      {formatBytes(item.outputSize)}
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => handleDownloadOne(item)}
                        style={{
                          flex: 1,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          padding: '7px 10px',
                          borderRadius: '8px',
                          background: '#2563eb',
                          color: '#ffffff',
                          border: 'none',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        <Download size={14} />
                        <span>{t('downloadBtn')}</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Remove item"
                        onClick={() => handleRemoveOne(item.id)}
                        style={{
                          padding: '7px 9px',
                          borderRadius: '8px',
                          background: 'transparent',
                          border: '1px solid var(--border-color)',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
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
                { href: '/tools/heic-to-jpg-png-converter', label: t('linkHeic') },
                { href: '/tools/webp-to-jpg-png-converter', label: t('linkWebp') },
                { href: '/tools/image-compressor', label: t('linkCompressor') },
                { href: '/tools/image-resizer', label: t('linkResizer') },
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
            toolSlug="svg-to-png-jpg-converter"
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
