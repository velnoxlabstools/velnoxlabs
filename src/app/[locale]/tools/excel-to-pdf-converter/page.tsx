'use client';

import React, { useState, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  PaperSizeOption,
  OrientationOption,
  FitModeOption,
  ParsedSpreadsheetFile,
  parseSpreadsheetFile,
  generatePdfFromSpreadsheet,
} from './excelToPdfEngine';
import {
  Upload,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  Maximize2,
  Loader2,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripSpreadsheetExt(name: string): string {
  return name.replace(/\.(xlsx|csv|tsv)$/i, '') || 'spreadsheet';
}

export default function ExcelToPdfConverterPage() {
  const locale = useLocale();
  const t = useTranslations('ToolUI.excelToPdfConverter');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [parsed, setParsed] = useState<ParsedSpreadsheetFile | null>(null);
  const [selectedSheetIndices, setSelectedSheetIndices] = useState<Set<number>>(new Set([0]));
  const [previewSheetIdx, setPreviewSheetIdx] = useState(0);

  const [paperSize, setPaperSize] = useState<PaperSizeOption>(locale === 'en' ? 'letter' : 'a4');
  const [orientation, setOrientation] = useState<OrientationOption>('landscape');
  const [fitMode, setFitMode] = useState<FitModeOption>('fit-columns');
  const [showGridlines, setShowGridlines] = useState(true);
  const [boldFirstRow, setBoldFirstRow] = useState(true);
  const [repeatHeaderRow, setRepeatHeaderRow] = useState(true);
  const [marginPt, setMarginPt] = useState(24);

  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const handleFilePick = async (file?: File | null) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.xlsx') && !lower.endsWith('.csv') && !lower.endsWith('.tsv')) {
      setErrorMsg(t('errInvalidFile'));
      return;
    }
    setErrorMsg(null);
    setDoneMsg(null);
    setIsLoading(true);
    try {
      const data = await parseSpreadsheetFile(file);
      if (data.sheets.length === 0) {
        setErrorMsg(t('errEmptySheet'));
        setParsed(null);
      } else {
        setParsed(data);
        setSelectedSheetIndices(new Set(data.sheets.map((_, i) => i)));
        setPreviewSheetIdx(0);
      }
    } catch {
      setErrorMsg(t('errInvalidFile'));
      setParsed(null);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSheet = (idx: number) => {
    setSelectedSheetIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        if (next.size <= 1) return prev;
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const handleConvertAndDownload = () => {
    if (!parsed) return;
    setIsExporting(true);
    setErrorMsg(null);
    setDoneMsg(null);
    try {
      const blob = generatePdfFromSpreadsheet(parsed, {
        paperSize,
        orientation,
        fitMode,
        showGridlines,
        boldFirstRow,
        repeatHeaderRow,
        selectedSheetIndices,
        marginPt,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stripSpreadsheetExt(parsed.fileName)}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDoneMsg(t('doneSummary', { size: formatBytes(blob.size) }));
    } catch {
      setErrorMsg(t('errExportFailed'));
    } finally {
      setIsExporting(false);
    }
  };

  const previewSheet = parsed?.sheets[previewSheetIdx] || parsed?.sheets[0] || null;
  const previewRows = previewSheet ? previewSheet.rows.slice(0, 35) : [];
  const colIndices = previewSheet
    ? Array.from({ length: Math.min(previewSheet.maxCols, 16) }, (_, i) => i)
    : [];

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '1120px',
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
            <Maximize2 size={14} />
            {t('fitOnePageBadge')}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.csv,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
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
              padding: parsed ? '14px 16px' : '34px 18px',
              borderRadius: '14px',
              border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
              background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
              textAlign: 'center',
              cursor: 'pointer',
              marginBottom: parsed ? '16px' : 0,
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
            ) : parsed ? (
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
                  <FileSpreadsheet size={20} color="#34d399" />
                  <div style={{ textAlign: 'left' }}>
                    <div
                      style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-main)' }}
                    >
                      {parsed.fileName}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t('fileMetaSummary', {
                        sheets: parsed.sheets.length,
                        size: formatBytes(parsed.fileSize),
                      })}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setParsed(null);
                    setDoneMsg(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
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

          {parsed && previewSheet && (
            <>
              {/* Options Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                {/* Fit Mode */}
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '12px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '8px',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{t('fitSectionTitle')}</div>
                  {(
                    [
                      { id: 'fit-columns', label: t('fitColumnsLabel'), desc: t('fitColumnsDesc') },
                      {
                        id: 'fit-one-page',
                        label: t('fitOnePageLabel'),
                        desc: t('fitOnePageDesc'),
                      },
                      { id: 'actual-scale', label: t('fitActualLabel'), desc: t('fitActualDesc') },
                    ] as const
                  ).map((fm) => {
                    const active = fitMode === fm.id;
                    return (
                      <button
                        key={fm.id}
                        type="button"
                        onClick={() => setFitMode(fm.id)}
                        style={{
                          textAlign: 'left',
                          padding: '8px 10px',
                          borderRadius: '9px',
                          cursor: 'pointer',
                          background: active ? 'rgba(37, 99, 235, 0.18)' : 'var(--bg-card)',
                          border: active ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            color: active ? '#38bdf8' : 'var(--text-main)',
                          }}
                        >
                          {fm.label}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {fm.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Page Setup */}
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '12px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '10px',
                    alignContent: 'start',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{t('pageSetupTitle')}</div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    {(['landscape', 'portrait'] as const).map((o) => (
                      <button
                        key={o}
                        type="button"
                        onClick={() => setOrientation(o)}
                        style={{
                          padding: '7px',
                          borderRadius: '8px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background:
                            orientation === o ? 'rgba(56, 189, 248, 0.16)' : 'var(--bg-card)',
                          border:
                            orientation === o
                              ? '1px solid #38bdf8'
                              : '1px solid var(--border-color)',
                          color: orientation === o ? '#38bdf8' : 'var(--text-main)',
                        }}
                      >
                        {o === 'landscape' ? t('orientLandscape') : t('orientPortrait')}
                      </button>
                    ))}
                  </div>

                  <div
                    style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}
                  >
                    {(['letter', 'a4', 'legal'] as const).map((ps) => (
                      <button
                        key={ps}
                        type="button"
                        onClick={() => setPaperSize(ps)}
                        style={{
                          padding: '6px 4px',
                          borderRadius: '8px',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background:
                            paperSize === ps ? 'rgba(56, 189, 248, 0.16)' : 'var(--bg-card)',
                          border:
                            paperSize === ps
                              ? '1px solid #38bdf8'
                              : '1px solid var(--border-color)',
                          color: paperSize === ps ? '#38bdf8' : 'var(--text-main)',
                        }}
                      >
                        {ps === 'letter' ? 'US Letter' : ps.toUpperCase()}
                      </button>
                    ))}
                  </div>

                  <div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 700, marginBottom: '3px' }}>
                      {t('marginLabel', { pt: marginPt })}
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={48}
                      value={marginPt}
                      onChange={(e) => setMarginPt(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#38bdf8' }}
                    />
                  </div>
                </div>

                {/* Styling & Export */}
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '12px',
                    background: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    display: 'grid',
                    gap: '9px',
                    alignContent: 'start',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>
                    {t('styleExportTitle')}
                  </div>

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
                      checked={showGridlines}
                      onChange={(e) => setShowGridlines(e.target.checked)}
                      style={{ accentColor: '#38bdf8' }}
                    />
                    <span>{t('showGridlinesLabel')}</span>
                  </label>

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
                      checked={boldFirstRow}
                      onChange={(e) => setBoldFirstRow(e.target.checked)}
                      style={{ accentColor: '#38bdf8' }}
                    />
                    <span>{t('boldHeaderLabel')}</span>
                  </label>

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
                      checked={repeatHeaderRow}
                      onChange={(e) => setRepeatHeaderRow(e.target.checked)}
                      style={{ accentColor: '#38bdf8' }}
                    />
                    <span>{t('repeatHeaderLabel')}</span>
                  </label>

                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={handleConvertAndDownload}
                    style={{
                      marginTop: '6px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '7px',
                      padding: '12px 14px',
                      borderRadius: '10px',
                      background: '#10b981',
                      color: '#052e16',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    {isExporting ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <Download size={17} />
                    )}
                    <span>{t('convertDownloadBtn')}</span>
                  </button>
                </div>
              </div>

              {/* Multi-Sheet Selector */}
              {parsed.sheets.length > 1 && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '12px',
                  }}
                >
                  <span
                    style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}
                  >
                    {t('sheetsLabel')}:
                  </span>
                  {parsed.sheets.map((sh, idx) => {
                    const checked = selectedSheetIndices.has(idx);
                    return (
                      <div
                        key={idx}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '5px 10px',
                            borderRadius: '8px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            background: checked ? 'rgba(56, 189, 248, 0.14)' : 'var(--bg-main)',
                            border:
                              previewSheetIdx === idx
                                ? '1px solid #38bdf8'
                                : '1px solid var(--border-color)',
                          }}
                          onClick={() => setPreviewSheetIdx(idx)}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSheet(idx)}
                            style={{ accentColor: '#38bdf8' }}
                          />
                          <span>{sh.name}</span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Live Preview Table */}
              <div
                style={{
                  borderRadius: '12px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    padding: '9px 12px',
                    borderBottom: '1px solid var(--border-color)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                >
                  {t('previewHeader', {
                    name: previewSheet.name,
                    shown: previewRows.length,
                    total: previewSheet.rows.length,
                  })}
                </div>
                <div style={{ overflowX: 'auto', maxHeight: '380px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.79rem' }}>
                    <tbody>
                      {previewRows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          style={{
                            background:
                              rIdx === 0 && boldFirstRow ? 'var(--bg-card)' : 'transparent',
                            fontWeight: rIdx === 0 && boldFirstRow ? 700 : 400,
                            borderBottom: showGridlines ? '1px solid var(--border-color)' : 'none',
                          }}
                        >
                          {colIndices.map((cIdx) => (
                            <td
                              key={cIdx}
                              style={{
                                padding: '6px 10px',
                                whiteSpace: 'nowrap',
                                borderRight: showGridlines
                                  ? '1px solid var(--border-color)'
                                  : 'none',
                              }}
                            >
                              {row[cIdx] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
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
                { href: '/tools/pdf-to-excel-converter', label: t('linkPdfToExcel') },
                { href: '/tools/word-to-pdf-converter', label: t('linkWordToPdf') },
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

        {/* SEO Content */}
        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="excel-to-pdf-converter"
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
