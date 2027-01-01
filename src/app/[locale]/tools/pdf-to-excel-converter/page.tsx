'use client';

import React, { useState, useRef, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  TableExtractionMode,
  SheetLayoutMode,
  LoadedPdfTableData,
  parsePageRange,
  loadPdfForExcel,
  buildTableExtraction,
  generateXlsxBlob,
  generateCsvBlob,
  generateTsvText,
  tryParseNumericCell,
} from './pdfToExcelEngine';
import {
  Upload,
  Download,
  FileSpreadsheet,
  FileText,
  ShieldCheck,
  Landmark,
  Table2,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  ArrowRight,
  Lock,
} from 'lucide-react';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function stripPdfExt(name: string): string {
  return name.replace(/\.pdf$/i, '') || 'spreadsheet';
}

export default function PdfToExcelConverterPage() {
  const t = useTranslations('ToolUI.pdfToExcelConverter');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pdfData, setPdfData] = useState<LoadedPdfTableData | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<{ cur: number; tot: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedTsv, setCopiedTsv] = useState(false);

  const [mode, setMode] = useState<TableExtractionMode>('auto');
  const [sheetLayout, setSheetLayout] = useState<SheetLayoutMode>('combined');
  const [includePageCol, setIncludePageCol] = useState(false);
  const [pageRangeStr, setPageRangeStr] = useState('');

  const handleFilePick = async (file?: File | null) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg(t('errInvalidPdf'));
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    setProgress({ cur: 0, tot: 1 });

    try {
      const loaded = await loadPdfForExcel(file, (cur, tot) => setProgress({ cur, tot }));
      setPdfData(loaded);
      setPageRangeStr('');
    } catch {
      setErrorMsg(t('errInvalidPdf'));
      setPdfData(null);
    } finally {
      setIsLoading(false);
      setProgress(null);
    }
  };

  const selectedPages = useMemo(() => {
    if (!pdfData) return new Set<number>();
    return parsePageRange(pageRangeStr, pdfData.pageCount);
  }, [pdfData, pageRangeStr]);

  const extraction = useMemo(() => {
    if (!pdfData) return null;
    return buildTableExtraction(pdfData, mode, selectedPages, includePageCol);
  }, [pdfData, mode, selectedPages, includePageCol]);

  const handleDownloadXlsx = async () => {
    if (!pdfData || !extraction || extraction.totalRows === 0) return;
    setIsExporting(true);
    setErrorMsg(null);
    try {
      const blob = await generateXlsxBlob(extraction, sheetLayout);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${stripPdfExt(pdfData.fileName)}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setErrorMsg(t('errExportFailed'));
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!pdfData || !extraction || extraction.totalRows === 0) return;
    const blob = generateCsvBlob(extraction.combinedRows);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${stripPdfExt(pdfData.fileName)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleCopyTsv = async () => {
    if (!extraction || extraction.totalRows === 0) return;
    const tsv = generateTsvText(extraction.combinedRows);
    await navigator.clipboard.writeText(tsv);
    setCopiedTsv(true);
    setTimeout(() => setCopiedTsv(false), 1800);
  };

  const previewRows = extraction ? extraction.combinedRows.slice(0, 50) : [];
  const colIndices = extraction
    ? Array.from({ length: Math.min(extraction.maxCols, 18) }, (_, i) => i)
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

        {/* Privacy + Bank Statement Badges */}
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
            <Lock size={14} />
            {t('noEmailBadge')}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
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

        {/* Main Workspace Card */}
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
              padding: pdfData ? '14px 16px' : '34px 18px',
              borderRadius: '14px',
              border: isDragOver ? '2px dashed #38bdf8' : '2px dashed var(--border-color)',
              background: isDragOver ? 'rgba(56, 189, 248, 0.08)' : 'var(--bg-main)',
              textAlign: 'center',
              cursor: 'pointer',
              marginBottom: pdfData ? '16px' : 0,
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
                <span>
                  {progress
                    ? t('readingProgress', { cur: progress.cur, tot: progress.tot })
                    : t('loadingStatus')}
                </span>
              </div>
            ) : pdfData ? (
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
                      {pdfData.fileName}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t('fileMetaSummary', {
                        pages: pdfData.pageCount,
                        size: formatBytes(pdfData.fileSize),
                      })}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPdfData(null);
                    setPageRangeStr('');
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

          {pdfData && extraction && (
            <>
              {/* Controls Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '12px',
                  marginBottom: '16px',
                }}
              >
                {/* Extraction Mode */}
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
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-main)' }}>
                    {t('modeSectionTitle')}
                  </div>
                  <div style={{ display: 'grid', gap: '6px' }}>
                    {(
                      [
                        {
                          id: 'auto',
                          icon: <Table2 size={15} />,
                          label: t('modeAutoLabel'),
                          desc: t('modeAutoDesc'),
                        },
                        {
                          id: 'bank-statement',
                          icon: <Landmark size={15} />,
                          label: t('modeBankLabel'),
                          desc: t('modeBankDesc'),
                        },
                        {
                          id: 'raw-lines',
                          icon: <FileText size={15} />,
                          label: t('modeRawLabel'),
                          desc: t('modeRawDesc'),
                        },
                      ] as const
                    ).map((m) => {
                      const active = mode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMode(m.id)}
                          style={{
                            textAlign: 'left',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '9px',
                            padding: '8px 10px',
                            borderRadius: '9px',
                            cursor: 'pointer',
                            background: active ? 'rgba(37, 99, 235, 0.18)' : 'var(--bg-card)',
                            border: active ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                            color: 'var(--text-main)',
                          }}
                        >
                          <span style={{ color: active ? '#38bdf8' : 'var(--text-muted)' }}>
                            {m.icon}
                          </span>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: '0.8rem' }}>{m.label}</div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                              {m.desc}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sheet & Page Options */}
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
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-main)' }}>
                    {t('sheetSectionTitle')}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setSheetLayout('combined')}
                      style={{
                        padding: '8px 6px',
                        borderRadius: '8px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        background:
                          sheetLayout === 'combined'
                            ? 'rgba(56, 189, 248, 0.16)'
                            : 'var(--bg-card)',
                        border:
                          sheetLayout === 'combined'
                            ? '1px solid #38bdf8'
                            : '1px solid var(--border-color)',
                        color: sheetLayout === 'combined' ? '#38bdf8' : 'var(--text-main)',
                      }}
                    >
                      {t('sheetCombinedBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSheetLayout('per-page')}
                      style={{
                        padding: '8px 6px',
                        borderRadius: '8px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        background:
                          sheetLayout === 'per-page'
                            ? 'rgba(56, 189, 248, 0.16)'
                            : 'var(--bg-card)',
                        border:
                          sheetLayout === 'per-page'
                            ? '1px solid #38bdf8'
                            : '1px solid var(--border-color)',
                        color: sheetLayout === 'per-page' ? '#38bdf8' : 'var(--text-main)',
                      }}
                    >
                      {t('sheetPerPageBtn')}
                    </button>
                  </div>

                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        marginBottom: '4px',
                      }}
                    >
                      {t('pageRangeLabel')}
                    </label>
                    <input
                      type="text"
                      value={pageRangeStr}
                      onChange={(e) => setPageRangeStr(e.target.value)}
                      placeholder={t('pageRangePlaceholder')}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-main)',
                        fontSize: '0.82rem',
                      }}
                    />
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
                      checked={includePageCol}
                      onChange={(e) => setIncludePageCol(e.target.checked)}
                      style={{ accentColor: '#38bdf8' }}
                    />
                    <span>{t('includePageColLabel')}</span>
                  </label>
                </div>

                {/* Export Actions & Stats */}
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
                  <div style={{ fontWeight: 700, fontSize: '0.82rem', color: 'var(--text-main)' }}>
                    {t('exportSectionTitle')}
                  </div>

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {t('statsSummary', {
                      rows: extraction.totalRows,
                      cols: extraction.maxCols,
                      nums: extraction.numericCellsCount,
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={isExporting || extraction.totalRows === 0}
                    onClick={() => void handleDownloadXlsx()}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '7px',
                      padding: '11px 14px',
                      borderRadius: '10px',
                      background: '#10b981',
                      color: '#052e16',
                      fontWeight: 800,
                      fontSize: '0.88rem',
                      border: 'none',
                      cursor: extraction.totalRows === 0 ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {isExporting ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <FileSpreadsheet size={17} />
                    )}
                    <span>{t('downloadXlsxBtn')}</span>
                  </button>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    <button
                      type="button"
                      disabled={extraction.totalRows === 0}
                      onClick={handleDownloadCsv}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                        padding: '8px',
                        borderRadius: '9px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-main)',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: extraction.totalRows === 0 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <Download size={14} />
                      <span>{t('downloadCsvBtn')}</span>
                    </button>

                    <button
                      type="button"
                      disabled={extraction.totalRows === 0}
                      onClick={() => void handleCopyTsv()}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                        padding: '8px',
                        borderRadius: '9px',
                        background: 'var(--bg-card)',
                        border: '1px solid var(--border-color)',
                        color: copiedTsv ? '#34d399' : 'var(--text-main)',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: extraction.totalRows === 0 ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {copiedTsv ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedTsv ? t('copiedBtn') : t('copyTsvBtn')}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Spreadsheet Live Preview */}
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
                    color: 'var(--text-main)',
                  }}
                >
                  {t('previewHeader', {
                    shown: previewRows.length,
                    total: extraction.totalRows,
                  })}
                </div>

                {previewRows.length === 0 ? (
                  <div
                    style={{
                      padding: '24px',
                      textAlign: 'center',
                      color: 'var(--text-muted)',
                      fontSize: '0.85rem',
                    }}
                  >
                    {t('noRowsNotice')}
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto', maxHeight: '420px' }}>
                    <table
                      style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.79rem' }}
                    >
                      <tbody>
                        {previewRows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            style={{
                              background: rIdx === 0 ? 'var(--bg-card)' : 'transparent',
                              fontWeight: rIdx === 0 ? 700 : 400,
                              borderBottom: '1px solid var(--border-color)',
                            }}
                          >
                            <td
                              style={{
                                padding: '6px 8px',
                                color: 'var(--text-muted)',
                                fontFamily: 'monospace',
                                borderRight: '1px solid var(--border-color)',
                                width: '36px',
                              }}
                            >
                              {rIdx + 1}
                            </td>
                            {colIndices.map((cIdx) => {
                              const val = row[cIdx] ?? '';
                              const isNum = rIdx > 0 && tryParseNumericCell(val) !== null;
                              return (
                                <td
                                  key={cIdx}
                                  style={{
                                    padding: '6px 10px',
                                    textAlign: isNum ? 'right' : 'left',
                                    color: isNum ? '#34d399' : 'var(--text-main)',
                                    whiteSpace: 'nowrap',
                                    borderRight: '1px solid var(--border-color)',
                                  }}
                                >
                                  {val}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Related Tools */}
        <div
          style={{
            marginTop: '20px',
            padding: '16px',
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div
            style={{
              fontWeight: 700,
              fontSize: '0.9rem',
              marginBottom: '10px',
              color: 'var(--text-main)',
            }}
          >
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
                { href: '/tools/pdf-to-word-converter', label: t('linkPdfToWord') },
                { href: '/tools/redact-pdf-online', label: t('linkRedact') },
                { href: '/tools/compare-pdf-online', label: t('linkCompare') },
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
            toolSlug="pdf-to-excel-converter"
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
