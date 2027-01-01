'use client';

import React, { useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  LoadedPdfMetadata,
  PdfMetadataFields,
  readPdfMetadata,
  savePdfMetadata,
} from './pdfMetadataEngine';
import {
  Upload,
  FileText,
  ShieldCheck,
  Tag,
  Loader2,
  AlertCircle,
  Download,
  Trash2,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'metadata-edited';
}

export default function PdfMetadataEditorPage() {
  const t = useTranslations('ToolUI.pdfMetadataEditor');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loaded, setLoaded] = useState<LoadedPdfMetadata | null>(null);
  const [fields, setFields] = useState<PdfMetadataFields>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: '',
    creationDate: '',
    modificationDate: '',
  });

  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const handleFilePick = async (picked?: File | null) => {
    if (!picked) return;
    if (!picked.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg(t('errInvalidFile'));
      return;
    }

    setErrorMsg(null);
    setDoneMsg(null);
    setIsLoading(true);
    try {
      const meta = await readPdfMetadata(picked);
      setLoaded(meta);
      setFields(meta.fields);
    } catch {
      setErrorMsg(t('errReadFailed'));
      setLoaded(null);
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleClearAll = () => {
    setFields({
      title: '',
      author: '',
      subject: '',
      keywords: '',
      creator: '',
      producer: '',
      creationDate: '',
      modificationDate: '',
    });
    setDoneMsg(null);
  };

  const handleSave = async () => {
    if (!loaded) return;
    setErrorMsg(null);
    setDoneMsg(null);
    setIsSaving(true);
    try {
      const blob = await savePdfMetadata(loaded.rawBytes, fields);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stripPdfExt(loaded.fileName)}-metadata.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDoneMsg(t('doneSummary', { size: formatBytes(blob.size) }));
    } catch {
      setErrorMsg(t('errSaveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  const updateField = (key: keyof PdfMetadataFields, val: string) => {
    setFields((prev) => ({ ...prev, [key]: val }));
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 12px',
    borderRadius: '10px',
    background: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    color: 'var(--text-main)',
    fontSize: '0.86rem',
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
            <Tag size={14} />
            {t('losslessBadge')}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          style={{ display: 'none' }}
          onChange={(e) => void handleFilePick(e.target.files?.[0])}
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

        {doneMsg && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#34d399',
              fontSize: '0.86rem',
              fontWeight: 600,
              marginBottom: '14px',
            }}
          >
            <CheckCircle2 size={16} />
            <span>{doneMsg}</span>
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
              padding: loaded ? '14px 16px' : '34px 18px',
              borderRadius: '14px',
              border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
              background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
              textAlign: 'center',
              cursor: 'pointer',
              marginBottom: loaded ? '16px' : 0,
            }}
          >
            {isLoading ? (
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
                <span>{t('loadingStatus')}</span>
              </div>
            ) : loaded ? (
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
                      {loaded.fileName}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t('fileMetaSummary', {
                        pages: loaded.pageCount,
                        size: formatBytes(loaded.fileSize),
                      })}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLoaded(null);
                    setDoneMsg(null);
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
            ) : (
              <div>
                <Upload size={32} color="#38bdf8" style={{ margin: '0 auto 8px' }} />
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '1rem',
                    color: 'var(--text-main)',
                    marginBottom: '4px',
                  }}
                >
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
                  {t('chooseFileBtn')}
                </span>
              </div>
            )}
          </div>

          {loaded && (
            <div style={{ display: 'grid', gap: '14px' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '12px',
                  padding: '14px',
                  borderRadius: '12px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                }}
              >
                <label style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 600 }}>
                  <span>{t('fieldTitle')}</span>
                  <input
                    style={inputStyle}
                    value={fields.title}
                    onChange={(e) => updateField('title', e.target.value)}
                  />
                </label>

                <label style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 600 }}>
                  <span>{t('fieldAuthor')}</span>
                  <input
                    style={inputStyle}
                    value={fields.author}
                    onChange={(e) => updateField('author', e.target.value)}
                  />
                </label>

                <label style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 600 }}>
                  <span>{t('fieldSubject')}</span>
                  <input
                    style={inputStyle}
                    value={fields.subject}
                    onChange={(e) => updateField('subject', e.target.value)}
                  />
                </label>

                <label style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 600 }}>
                  <span>{t('fieldKeywords')}</span>
                  <input
                    style={inputStyle}
                    value={fields.keywords}
                    placeholder={t('keywordsPlaceholder')}
                    onChange={(e) => updateField('keywords', e.target.value)}
                  />
                </label>

                <label style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 600 }}>
                  <span>{t('fieldCreator')}</span>
                  <input
                    style={inputStyle}
                    value={fields.creator}
                    onChange={(e) => updateField('creator', e.target.value)}
                  />
                </label>

                <label style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 600 }}>
                  <span>{t('fieldProducer')}</span>
                  <input
                    style={inputStyle}
                    value={fields.producer}
                    onChange={(e) => updateField('producer', e.target.value)}
                  />
                </label>

                <label style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 600 }}>
                  <span>{t('fieldCreationDate')}</span>
                  <input
                    type="datetime-local"
                    style={inputStyle}
                    value={fields.creationDate}
                    onChange={(e) => updateField('creationDate', e.target.value)}
                  />
                </label>

                <label style={{ display: 'grid', gap: '5px', fontSize: '0.8rem', fontWeight: 600 }}>
                  <span>{t('fieldModDate')}</span>
                  <input
                    type="datetime-local"
                    style={inputStyle}
                    value={fields.modificationDate}
                    onChange={(e) => updateField('modificationDate', e.target.value)}
                  />
                </label>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '10px',
                  justifyContent: 'space-between',
                }}
              >
                <button
                  type="button"
                  onClick={handleClearAll}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    background: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    color: '#fca5a5',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  <Trash2 size={15} />
                  <span>{t('clearAllBtn')}</span>
                </button>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleSave()}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '11px 18px',
                    borderRadius: '10px',
                    background: '#10b981',
                    color: '#052e16',
                    border: 'none',
                    fontWeight: 800,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                  }}
                >
                  {isSaving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Download size={16} />
                  )}
                  <span>{t('saveBtn')}</span>
                </button>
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
                { href: '/tools/protect-pdf-with-password', label: t('linkProtect') },
                { href: '/tools/unlock-pdf-with-password', label: t('linkUnlock') },
                { href: '/tools/flatten-pdf-online', label: t('linkFlatten') },
                { href: '/tools/redact-pdf-online', label: t('linkRedact') },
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
            toolSlug="pdf-metadata-editor"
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
