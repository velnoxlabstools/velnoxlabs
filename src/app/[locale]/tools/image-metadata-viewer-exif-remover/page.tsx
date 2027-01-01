'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { ProcessedImageItem, inspectAndCleanImage, buildZipFromCleanedImages } from './exifEngine';
import {
  Upload,
  ShieldCheck,
  MapPin,
  Camera,
  Loader2,
  AlertCircle,
  Download,
  Archive,
  Trash2,
  ArrowRight,
  CheckCircle2,
  Copy,
  Check,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ImageMetadataViewerExifRemoverPage() {
  const t = useTranslations('ToolUI.imageMetadataViewerExifRemover');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createdUrlsRef = useRef<string[]>([]);

  const [keepIccProfile, setKeepIccProfile] = useState(true);
  const [fixOrientation, setFixOrientation] = useState(true);
  const [items, setItems] = useState<ProcessedImageItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ cur: number; tot: number } | null>(null);
  const [isZipping, setIsZipping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.length = 0;
    };
  }, []);

  const handleFiles = async (fileList?: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter(
      (f) =>
        /\.(jpe?g|png|webp)$/i.test(f.name) ||
        f.type === 'image/jpeg' ||
        f.type === 'image/png' ||
        f.type === 'image/webp'
    );
    if (files.length === 0) {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    setErrorMsg(null);
    setIsProcessing(true);
    const processed: ProcessedImageItem[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        setProgress({ cur: i + 1, tot: files.length });
        const item = await inspectAndCleanImage(files[i], {
          keepIccProfile,
          fixOrientation,
        });
        createdUrlsRef.current.push(item.previewUrl);
        processed.push(item);
      }
      setItems((prev) => [...processed, ...prev]);
      if (processed[0]) setSelectedId(processed[0].id);
    } catch {
      setErrorMsg(t('errProcessFailed'));
    } finally {
      setIsProcessing(false);
      setProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownloadOne = (item: ProcessedImageItem) => {
    const a = document.createElement('a');
    a.href = item.previewUrl;
    a.download = item.outputName;
    a.click();
  };

  const handleDownloadZip = async () => {
    if (items.length === 0) return;
    setIsZipping(true);
    try {
      const zipBlob = await buildZipFromCleanedImages(items);
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'exif-cleaned-photos.zip';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setIsZipping(false);
    }
  };

  const handleCopyJson = async (item: ProcessedImageItem) => {
    const payload = {
      fileName: item.fileName,
      format: item.originalMeta.format,
      dimensions: `${item.originalMeta.width}x${item.originalMeta.height}`,
      hadGps: item.originalMeta.hasGps,
      gps: item.originalMeta.gps,
      tags: item.originalMeta.tags,
      cleanedTagsRemaining: item.cleanedMeta.tags.length,
    };
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopiedId(item.id);
    setTimeout(() => setCopiedId((cur) => (cur === item.id ? null : cur)), 1800);
  };

  const handleClearAll = () => {
    items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    createdUrlsRef.current = [];
    setItems([]);
    setSelectedId(null);
  };

  const activeItem = items.find((it) => it.id === selectedId) ?? items[0] ?? null;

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
            <Camera size={14} />
            {t('losslessBadge')}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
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
          {/* Options */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '16px',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 14px',
              borderRadius: '12px',
              background: 'var(--bg-main)',
              border: '1px solid var(--border-color)',
              marginBottom: '14px',
            }}
          >
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={keepIccProfile}
                onChange={(e) => setKeepIccProfile(e.target.checked)}
                style={{ accentColor: '#38bdf8' }}
              />
              <span>{t('keepIccLabel')}</span>
            </label>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={fixOrientation}
                onChange={(e) => setFixOrientation(e.target.checked)}
                style={{ accentColor: '#38bdf8' }}
              />
              <span>{t('fixOrientationLabel')}</span>
            </label>
          </div>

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
              void handleFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            style={{
              padding: items.length > 0 ? '18px 16px' : '34px 18px',
              borderRadius: '14px',
              border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
              background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
              textAlign: 'center',
              cursor: 'pointer',
            }}
          >
            {isProcessing ? (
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
                    ? t('processingProgress', { cur: progress.cur, tot: progress.tot })
                    : t('processingStatus')}
                </span>
              </div>
            ) : (
              <div>
                <Upload size={32} color="#38bdf8" style={{ margin: '0 auto 8px' }} />
                <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '4px' }}>
                  {t('dropTitle')}
                </div>
                <div
                  style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '12px' }}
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

          {/* Results */}
          {items.length > 0 && (
            <div style={{ display: 'grid', gap: '16px', marginTop: '18px' }}>
              {/* Toolbar */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div
                  style={{
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    color: '#34d399',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <CheckCircle2 size={17} />
                  <span>{t('cleanedCount', { count: items.length })}</span>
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

              {/* Bulk file cards */}
              {items.length > 1 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {items.map((it) => {
                    const active = activeItem?.id === it.id;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setSelectedId(it.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 12px',
                          borderRadius: '999px',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          background: active ? 'rgba(37, 99, 235, 0.22)' : 'var(--bg-main)',
                          border: active ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                          color: active ? '#38bdf8' : 'var(--text-main)',
                        }}
                      >
                        {it.originalMeta.hasGps && <MapPin size={13} color="#f87171" />}
                        <span>{it.fileName}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Active Item Detailed Inspector & Download */}
              {activeItem && (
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
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                      gap: '14px',
                      alignItems: 'start',
                    }}
                  >
                    {/* Preview */}
                    <div
                      style={{
                        borderRadius: '10px',
                        overflow: 'hidden',
                        background: '#0f172a',
                        border: '1px solid var(--border-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minHeight: '180px',
                        maxHeight: '260px',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activeItem.previewUrl}
                        alt={activeItem.outputName}
                        style={{ maxWidth: '100%', maxHeight: '260px', objectFit: 'contain' }}
                      />
                    </div>

                    {/* Privacy Summary + Actions */}
                    <div style={{ display: 'grid', gap: '10px' }}>
                      <div>
                        <div
                          style={{ fontWeight: 700, fontSize: '0.96rem', wordBreak: 'break-word' }}
                        >
                          {activeItem.fileName}
                        </div>
                        <div
                          style={{
                            fontSize: '0.78rem',
                            color: 'var(--text-muted)',
                            marginTop: '2px',
                          }}
                        >
                          {activeItem.originalMeta.format.toUpperCase()}
                          {activeItem.originalMeta.width > 0
                            ? ` • ${activeItem.originalMeta.width}×${activeItem.originalMeta.height} px`
                            : ''}
                          {' • '}
                          {formatBytes(activeItem.originalSize)} →{' '}
                          {formatBytes(activeItem.cleanedSize)}
                        </div>
                      </div>

                      {/* Before / After Badges */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {activeItem.originalMeta.hasGps ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '5px 10px',
                              borderRadius: '999px',
                              background: 'rgba(239, 68, 68, 0.14)',
                              border: '1px solid rgba(239, 68, 68, 0.35)',
                              color: '#fca5a5',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                            }}
                          >
                            <MapPin size={13} />
                            {t('gpsFoundBadge')}
                          </span>
                        ) : (
                          <span
                            style={{
                              padding: '5px 10px',
                              borderRadius: '999px',
                              background: 'rgba(148, 163, 184, 0.14)',
                              color: 'var(--text-muted)',
                              fontSize: '0.76rem',
                              fontWeight: 600,
                            }}
                          >
                            {t('noGpsBadge')}
                          </span>
                        )}

                        <span
                          style={{
                            padding: '5px 10px',
                            borderRadius: '999px',
                            background: 'rgba(16, 185, 129, 0.14)',
                            border: '1px solid rgba(16, 185, 129, 0.35)',
                            color: '#34d399',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                          }}
                        >
                          {t('verifiedCleanBadge', {
                            removed: activeItem.removedCount,
                            left: activeItem.cleanedMeta.tags.length,
                          })}
                        </span>

                        <span
                          style={{
                            padding: '5px 10px',
                            borderRadius: '999px',
                            background: 'rgba(56, 189, 248, 0.12)',
                            color: '#38bdf8',
                            fontSize: '0.76rem',
                            fontWeight: 600,
                          }}
                        >
                          {activeItem.method === 'lossless'
                            ? t('methodLossless')
                            : t('methodCanvas')}
                        </span>
                      </div>

                      <div
                        style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}
                      >
                        <button
                          type="button"
                          onClick={() => handleDownloadOne(activeItem)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '7px',
                            padding: '10px 16px',
                            borderRadius: '10px',
                            background: '#10b981',
                            color: '#052e16',
                            border: 'none',
                            fontWeight: 800,
                            fontSize: '0.86rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Download size={16} />
                          <span>{t('downloadBtn')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyJson(activeItem)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '10px 14px',
                            borderRadius: '10px',
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-main)',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            cursor: 'pointer',
                          }}
                        >
                          {copiedId === activeItem.id ? <Check size={15} /> : <Copy size={15} />}
                          <span>
                            {copiedId === activeItem.id ? t('copiedJsonBtn') : t('copyJsonBtn')}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Metadata Tags Table */}
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <div
                      style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)' }}
                    >
                      {t('inspectorTitle', { count: activeItem.originalMeta.tags.length })}
                    </div>
                    {activeItem.originalMeta.tags.length > 0 ? (
                      <div
                        style={{
                          borderRadius: '10px',
                          border: '1px solid var(--border-color)',
                          overflow: 'hidden',
                        }}
                      >
                        {activeItem.originalMeta.tags.map((tag, idx) => (
                          <div
                            key={`${tag.key}-${idx}`}
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'minmax(130px, 210px) 1fr',
                              gap: '10px',
                              padding: '8px 12px',
                              fontSize: '0.8rem',
                              background:
                                tag.group === 'gps'
                                  ? 'rgba(239, 68, 68, 0.08)'
                                  : idx % 2 === 0
                                    ? 'var(--bg-card)'
                                    : 'transparent',
                              borderTop: idx === 0 ? 'none' : '1px solid var(--border-color)',
                            }}
                          >
                            <span
                              style={{
                                fontWeight: 700,
                                color: tag.group === 'gps' ? '#fca5a5' : 'var(--text-muted)',
                              }}
                            >
                              {tag.key}
                            </span>
                            <span style={{ wordBreak: 'break-word', color: 'var(--text-main)' }}>
                              {tag.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '10px',
                          background: 'rgba(16, 185, 129, 0.08)',
                          border: '1px solid rgba(16, 185, 129, 0.25)',
                          color: '#34d399',
                          fontSize: '0.82rem',
                        }}
                      >
                        {t('noMetadataFound')}
                      </div>
                    )}
                  </div>
                </div>
              )}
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
                { href: '/tools/remove-pdf-metadata', label: t('linkPdfMeta') },
                { href: '/tools/heic-to-jpg-png-converter', label: t('linkHeic') },
                { href: '/tools/webp-to-jpg-png-converter', label: t('linkWebp') },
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
            toolSlug="image-metadata-viewer-exif-remover"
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
