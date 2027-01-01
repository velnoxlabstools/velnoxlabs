'use client';

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import { siteConfig } from '@/config';
import {
  CURRENCIES,
  getDefaultCurrencyForLocale,
  TAX_LABELS,
  calculateQuoteTotals,
  formatMoney,
  buildQuoteCsv,
  isValidLogoDataUrl,
  swapQuotePrefix,
  makeSampleQuote,
  makeEmptyQuote,
  type QuoteDocument,
  type DocKind,
  type DiscountType,
  type DepositType,
} from './quoteEngine';
import {
  FileEdit,
  Eye,
  Printer,
  Download,
  Copy,
  Check,
  Plus,
  Trash2,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  Upload,
  X,
  FileCheck2,
} from 'lucide-react';

type ActiveTab = 'edit' | 'preview';
const TAB_IDS: ActiveTab[] = ['edit', 'preview'];
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

async function safeCopy(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.86rem',
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.75rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '4px',
};

const cardStyle: React.CSSProperties = {
  padding: '18px',
  borderRadius: '14px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

export default function QuotationEstimateGeneratorPage() {
  const t = useTranslations('ToolUI.quotationEstimate');
  const locale = useLocale();

  const idRef = useRef(300);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('edit');
  const [doc, setDoc] = useState<QuoteDocument>(() =>
    makeSampleQuote(getDefaultCurrencyForLocale(locale))
  );
  const prevLocaleRef = useRef(locale);
  useEffect(() => {
    if (prevLocaleRef.current !== locale) {
      prevLocaleRef.current = locale;
      setDoc((prev) => ({ ...prev, currency: getDefaultCurrencyForLocale(locale) }));
    }
  }, [locale]);

  const [logoDataUrl, setLogoDataUrl] = useState<string>('');
  const [logoError, setLogoError] = useState<string>('');
  const [bulkTaxRate, setBulkTaxRate] = useState('8');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const totals = useMemo(() => calculateQuoteTotals(doc), [doc]);

  const fmt = useCallback(
    (amount: number) => formatMoney(amount, doc.currency, locale),
    [doc.currency, locale]
  );

  const docKindBadge = useMemo(() => {
    const map: Record<DocKind, string> = {
      quotation: t('kindQuotation'),
      estimate: t('kindEstimate'),
      proposal: t('kindProposal'),
    };
    return map[doc.docKind];
  }, [doc.docKind, t]);

  const updateField = useCallback(
    <K extends keyof QuoteDocument>(key: K, value: QuoteDocument[K]) => {
      setDoc((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const handleDocKindChange = useCallback((kind: DocKind) => {
    setDoc((prev) => ({
      ...prev,
      docKind: kind,
      quoteNumber: swapQuotePrefix(prev.quoteNumber, kind),
    }));
  }, []);

  const updateParty = useCallback(
    (party: 'from' | 'client', key: keyof QuoteDocument['from'], value: string) => {
      setDoc((prev) => ({
        ...prev,
        [party]: { ...prev[party], [key]: value },
      }));
    },
    []
  );

  const updateItem = useCallback((id: string, patch: Partial<QuoteDocument['items'][number]>) => {
    setDoc((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }, []);

  const addItem = useCallback(() => {
    const id = nextId('qi');
    setDoc((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id,
          sku: '',
          description: '',
          qty: '1',
          unit: 'pcs',
          unitPrice: '0',
          taxRate: bulkTaxRate || '0',
        },
      ],
    }));
  }, [nextId, bulkTaxRate]);

  const removeItem = useCallback((id: string) => {
    setDoc((prev) => ({
      ...prev,
      items: prev.items.length <= 1 ? prev.items : prev.items.filter((i) => i.id !== id),
    }));
  }, []);

  const applyTaxToAll = useCallback(() => {
    const val = String(Math.max(0, Math.min(100, Number(bulkTaxRate) || 0)));
    setDoc((prev) => ({
      ...prev,
      shippingTaxRate: val,
      items: prev.items.map((i) => ({ ...i, taxRate: val })),
    }));
  }, [bulkTaxRate]);

  const handleLogoUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        setLogoError(t('logoTypeError'));
        return;
      }
      if (file.size > MAX_LOGO_BYTES) {
        setLogoError(t('logoSizeError'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const res = typeof reader.result === 'string' ? reader.result : '';
        if (isValidLogoDataUrl(res)) {
          setLogoDataUrl(res);
          setLogoError('');
        } else {
          setLogoError(t('logoTypeError'));
        }
      };
      reader.readAsDataURL(file);
    },
    [t]
  );

  const handleExportCsv = useCallback(() => {
    const csv = buildQuoteCsv(doc, totals, {
      docType: t('docTypeLabel'),
      docTypeValue: docKindBadge,
      quoteNumber: t('quoteNumberLabel'),
      issueDate: t('issueDateLabel'),
      validUntil: t('validUntilLabel'),
      projectTitle: t('projectTitleLabel'),
      from: t('fromHeading'),
      client: t('clientHeading'),
      currency: t('currencyLabel'),
      sku: t('colSku'),
      description: t('colDesc'),
      qty: t('colQty'),
      unit: t('colUnit'),
      unitPrice: t('colUnitPrice'),
      taxPct: `${doc.taxLabel} %`,
      lineSubtotal: t('colAmount'),
      lineTax: `${doc.taxLabel}`,
      subtotal: t('subtotalLabel'),
      discount: t('discountLabel'),
      tax: t('taxTotalLabel'),
      shipping: t('shippingLabel'),
      grandTotal: t('grandTotalLabel'),
      depositDue: t('depositDueLabel'),
      balanceDue: t('balanceDueLabel'),
    });
    const safeName = (doc.quoteNumber || 'quotation').replace(/[^A-Za-z0-9_-]/g, '_');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, [doc, totals, docKindBadge, t]);

  const handleCopySummary = useCallback(async () => {
    const lines = [
      `${docKindBadge}: ${doc.quoteNumber}`,
      ...(doc.projectTitle ? [`${t('projectTitleLabel')}: ${doc.projectTitle}`] : []),
      `${t('issueDateLabel')}: ${doc.issueDate}`,
      ...(doc.validUntil ? [`${t('validUntilLabel')}: ${doc.validUntil}`] : []),
      `${t('fromHeading')}: ${doc.from.name}`,
      `${t('clientHeading')}: ${doc.client.name}`,
      `${t('subtotalLabel')}: ${fmt(totals.subtotal)}`,
      ...(totals.discountAmount > 0
        ? [`${t('discountLabel')}: -${fmt(totals.discountAmount)}`]
        : []),
      `${doc.taxLabel}: ${fmt(totals.totalTax)}`,
      ...(totals.shippingCost > 0 ? [`${t('shippingLabel')}: ${fmt(totals.shippingCost)}`] : []),
      `${t('grandTotalLabel')}: ${fmt(totals.grandTotal)}`,
      ...(totals.depositAmount > 0
        ? [
            `${t('depositDueLabel')}: ${fmt(totals.depositAmount)}`,
            `${t('balanceDueLabel')}: ${fmt(totals.balanceDue)}`,
          ]
        : []),
    ];
    if (await safeCopy(lines.join('\n'))) {
      setCopiedKey('summary');
      window.setTimeout(() => setCopiedKey(null), 1800);
    }
  }, [doc, totals, docKindBadge, fmt, t]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const handleTabKeyDown = useCallback((e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % TAB_IDS.length
        : (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    const nextTab = TAB_IDS[nextIdx];
    setActiveTab(nextTab);
    document.getElementById(`qt-tab-${nextTab}`)?.focus();
  }, []);

  const baseOrigin = siteConfig.url.replace(/\/$/, '');
  const localePrefix = locale === 'en' ? '' : `/${locale}`;
  const breadcrumbJsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: siteConfig.name,
          item: `${baseOrigin}${localePrefix || '/'}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: t('breadcrumbTools'),
          item: `${baseOrigin}${localePrefix}/tools`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: t('title'),
          item: `${baseOrigin}${localePrefix}/tools/quotation-estimate-generator`,
        },
      ],
    }),
    [baseOrigin, localePrefix, t]
  );

  const faqs = useMemo(
    () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ q: t(`faq${i}Q`), a: t(`faq${i}A`) })),
    [t]
  );

  const renderQuoteDocument = () => (
    <article
      aria-label={t('previewAria')}
      style={{
        backgroundColor: '#ffffff',
        color: '#111827',
        border: '1px solid #d1d5db',
        borderRadius: '14px',
        padding: '32px',
        maxWidth: '900px',
        margin: '0 auto',
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
        fontSize: '13px',
        lineHeight: 1.5,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '20px',
          flexWrap: 'wrap',
          borderBottom: '2px solid #0f766e',
          paddingBottom: '16px',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
          {logoDataUrl && isValidLogoDataUrl(logoDataUrl) && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={logoDataUrl}
              alt={doc.from.name || 'Company Logo'}
              style={{ maxHeight: '64px', maxWidth: '140px', objectFit: 'contain' }}
            />
          )}
          <div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#111827' }}>
              {doc.from.name || t('fromHeading')}
            </div>
            {doc.from.address && (
              <div style={{ whiteSpace: 'pre-line', color: '#4b5563', fontSize: '12px' }}>
                {doc.from.address}
              </div>
            )}
            <div style={{ color: '#4b5563', fontSize: '12px', marginTop: '2px' }}>
              {[doc.from.email, doc.from.phone, doc.from.taxId].filter(Boolean).join(' · ')}
            </div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div
            style={{
              fontSize: '22px',
              fontWeight: 800,
              color: '#0f766e',
              letterSpacing: '0.04em',
            }}
          >
            {docKindBadge.toUpperCase()}
          </div>
          <div style={{ fontSize: '12px', color: '#374151', marginTop: '6px' }}>
            <div>
              <strong>{t('quoteNumberLabel')}:</strong> {doc.quoteNumber || '—'}
            </div>
            <div>
              <strong>{t('issueDateLabel')}:</strong> {doc.issueDate || '—'}
            </div>
            {doc.validUntil && (
              <div>
                <strong>{t('validUntilLabel')}:</strong> {doc.validUntil}
              </div>
            )}
            {doc.referenceNo && (
              <div>
                <strong>{t('refNoLabel')}:</strong> {doc.referenceNo}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Prepared For & Project Scope */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
          marginBottom: '20px',
        }}
      >
        <div style={{ padding: '10px 12px', backgroundColor: '#f0fdfa', borderRadius: '8px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: '#0f766e',
              marginBottom: '4px',
            }}
          >
            {t('clientHeading')}
          </div>
          <div style={{ fontWeight: 700 }}>{doc.client.name || '—'}</div>
          {doc.client.contact && <div style={{ fontSize: '12px' }}>{doc.client.contact}</div>}
          {doc.client.address && (
            <div style={{ whiteSpace: 'pre-line', fontSize: '12px', color: '#4b5563' }}>
              {doc.client.address}
            </div>
          )}
          <div style={{ fontSize: '12px', color: '#4b5563' }}>
            {[doc.client.email, doc.client.phone, doc.client.taxId].filter(Boolean).join(' · ')}
          </div>
        </div>

        <div style={{ padding: '10px 12px', backgroundColor: '#f8fafc', borderRadius: '8px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: '#0f766e',
              marginBottom: '4px',
            }}
          >
            {t('scopeHeading')}
          </div>
          {doc.projectTitle && (
            <div style={{ fontWeight: 700, marginBottom: '4px' }}>{doc.projectTitle}</div>
          )}
          {doc.scopeSummary && (
            <div style={{ fontSize: '12px', color: '#4b5563', whiteSpace: 'pre-line' }}>
              {doc.scopeSummary}
            </div>
          )}
          <div style={{ fontSize: '12px', marginTop: '6px', color: '#374151' }}>
            <strong>{t('currencyLabel')}:</strong> {doc.currency}
          </div>
        </div>
      </div>

      {/* Line Items Table */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
          <thead>
            <tr style={{ backgroundColor: '#0f766e', color: '#ffffff' }}>
              <th style={{ padding: '8px 9px', textAlign: 'left' }}>{t('colSku')}</th>
              <th style={{ padding: '8px 9px', textAlign: 'left' }}>{t('colDesc')}</th>
              <th style={{ padding: '8px 9px', textAlign: 'right' }}>{t('colQty')}</th>
              <th style={{ padding: '8px 9px', textAlign: 'left' }}>{t('colUnit')}</th>
              <th style={{ padding: '8px 9px', textAlign: 'right' }}>{t('colUnitPrice')}</th>
              <th style={{ padding: '8px 9px', textAlign: 'right' }}>{doc.taxLabel} %</th>
              <th style={{ padding: '8px 9px', textAlign: 'right' }}>{t('colAmount')}</th>
            </tr>
          </thead>
          <tbody>
            {doc.items.map((item, idx) => {
              const comp = totals.lines[idx];
              return (
                <tr key={item.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td style={{ padding: '8px 9px', fontFamily: 'ui-monospace, monospace' }}>
                    {item.sku || '—'}
                  </td>
                  <td style={{ padding: '8px 9px' }}>{item.description || '—'}</td>
                  <td style={{ padding: '8px 9px', textAlign: 'right' }}>{comp.qty}</td>
                  <td style={{ padding: '8px 9px', color: '#4b5563' }}>{item.unit || '—'}</td>
                  <td style={{ padding: '8px 9px', textAlign: 'right' }}>{fmt(comp.unitPrice)}</td>
                  <td style={{ padding: '8px 9px', textAlign: 'right' }}>{comp.taxRate}%</td>
                  <td style={{ padding: '8px 9px', textAlign: 'right', fontWeight: 600 }}>
                    {fmt(comp.lineSubtotal)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals & Terms */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '20px',
          marginTop: '20px',
          alignItems: 'start',
          breakInside: 'avoid',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {doc.terms && (
            <div>
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: '#0f766e',
                  marginBottom: '3px',
                }}
              >
                {t('termsHeading')}
              </div>
              <div style={{ fontSize: '12px', color: '#374151', whiteSpace: 'pre-line' }}>
                {doc.terms}
              </div>
            </div>
          )}
          {doc.notes && (
            <div>
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: '#0f766e',
                  marginBottom: '3px',
                }}
              >
                {t('notesHeading')}
              </div>
              <div style={{ fontSize: '12px', color: '#4b5563', whiteSpace: 'pre-line' }}>
                {doc.notes}
              </div>
            </div>
          )}
        </div>

        <div style={{ marginLeft: 'auto', width: '100%', maxWidth: '320px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
            <span style={{ color: '#4b5563' }}>{t('subtotalLabel')}</span>
            <span>{fmt(totals.subtotal)}</span>
          </div>
          {totals.discountAmount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
              <span style={{ color: '#4b5563' }}>{t('discountLabel')}</span>
              <span style={{ color: '#059669' }}>−{fmt(totals.discountAmount)}</span>
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
            <span style={{ color: '#4b5563' }}>
              {t('taxTotalLabel')} ({doc.taxLabel})
            </span>
            <span>{fmt(totals.totalTax)}</span>
          </div>
          {totals.shippingCost > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
              <span style={{ color: '#4b5563' }}>{t('shippingLabel')}</span>
              <span>{fmt(totals.shippingCost)}</span>
            </div>
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '10px 12px',
              marginTop: '6px',
              borderRadius: '8px',
              backgroundColor: '#0f766e',
              color: '#ffffff',
              fontSize: '15px',
              fontWeight: 800,
            }}
          >
            <span>{t('grandTotalLabel')}</span>
            <span>{fmt(totals.grandTotal)}</span>
          </div>
          {totals.depositAmount > 0 && (
            <div
              style={{
                marginTop: '8px',
                padding: '8px 10px',
                borderRadius: '8px',
                backgroundColor: '#f0fdfa',
                border: '1px solid #99f6e4',
                fontSize: '12.5px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                <span style={{ color: '#0f766e', fontWeight: 700 }}>{t('depositDueLabel')}</span>
                <strong style={{ color: '#0f766e' }}>{fmt(totals.depositAmount)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                <span style={{ color: '#374151' }}>{t('balanceDueLabel')}</span>
                <strong>{fmt(totals.balanceDue)}</strong>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Client Acceptance & Signature Block */}
      <div
        style={{
          marginTop: '32px',
          paddingTop: '14px',
          borderTop: '1px dashed #9ca3af',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '20px',
          fontSize: '12px',
          color: '#374151',
          breakInside: 'avoid',
        }}
      >
        <div>
          <div style={{ fontWeight: 700, color: '#0f766e', marginBottom: '4px' }}>
            {t('preparedByLabel')}
          </div>
          <div>{doc.preparedBy || '______________________'}</div>
          <div style={{ marginTop: '18px', borderTop: '1px solid #9ca3af', paddingTop: '4px' }}>
            {t('signatureDateLabel')}
          </div>
        </div>
        <div>
          <div style={{ fontWeight: 700, color: '#0f766e', marginBottom: '4px' }}>
            {t('clientAcceptanceLabel')}
          </div>
          <div>{doc.acceptedBy || doc.client.contact || '______________________'}</div>
          <div style={{ marginTop: '18px', borderTop: '1px solid #9ca3af', paddingTop: '4px' }}>
            {t('signatureDateLabel')}
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: '16px',
          fontSize: '11px',
          color: '#6b7280',
          textAlign: 'center',
        }}
      >
        {t('preSaleDisclaimer')}
      </div>
    </article>
  );

  return (
    <GlobalContainer maxWidth="2xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <style>{`
        .qt-print-only { display: none; }
        @media print {
          @page { margin: 14mm; }
          header, nav, footer, .qt-no-print { display: none !important; }
          .qt-print-only { display: block !important; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          className="qt-no-print"
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-6)',
            maxWidth: '52rem',
            marginLeft: 'auto',
            marginRight: 'auto',
          }}
        >
          <h1
            style={{
              margin: 0,
              fontSize: 'var(--font-size-3xl)',
              fontWeight: 'var(--font-weight-bold)',
              lineHeight: 'var(--line-height-tight)',
              letterSpacing: 'var(--letter-spacing-tight)',
              color: 'var(--text-main)',
            }}
          >
            {t('title')}
          </h1>
          <p
            style={{
              marginTop: 'var(--space-3)',
              marginBottom: 0,
              fontSize: 'var(--font-size-lg)',
              lineHeight: 'var(--line-height-relaxed)',
              color: 'var(--text-muted)',
            }}
          >
            {t('subtitle')}
          </p>
        </header>

        {/* Privacy Badge */}
        <div
          className="qt-no-print"
          style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 12px',
              borderRadius: '999px',
              fontSize: '0.78rem',
              fontWeight: 600,
              backgroundColor: 'rgba(16, 185, 129, 0.12)',
              border: '1px solid rgba(16, 185, 129, 0.35)',
              color: '#059669',
            }}
          >
            <ShieldCheck size={14} />
            {t('privacyBadge')}
          </span>
        </div>

        {/* Toolbar */}
        <div
          className="qt-no-print"
          style={{
            ...cardStyle,
            marginBottom: '16px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            padding: '12px 16px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
            <div>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                {t('grandTotalLabel')}:{' '}
              </span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0d9488' }}>
                {fmt(totals.grandTotal)}
              </span>
            </div>
            <select
              aria-label={t('docTypeLabel')}
              value={doc.docKind}
              onChange={(e) => handleDocKindChange(e.target.value as DocKind)}
              style={{ ...inputStyle, width: 'auto', padding: '6px 9px' }}
            >
              <option value="quotation">{t('kindQuotation')}</option>
              <option value="estimate">{t('kindEstimate')}</option>
              <option value="proposal">{t('kindProposal')}</option>
            </select>
            <select
              aria-label={t('currencyLabel')}
              value={doc.currency}
              onChange={(e) => updateField('currency', e.target.value)}
              style={{ ...inputStyle, width: 'auto', padding: '6px 9px' }}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              aria-label={t('taxLabelField')}
              value={doc.taxLabel}
              onChange={(e) => updateField('taxLabel', e.target.value)}
              style={{ ...inputStyle, width: 'auto', padding: '6px 9px' }}
            >
              {TAX_LABELS.map((tl) => (
                <option key={tl} value={tl}>
                  {tl}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              onClick={handlePrint}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 13px',
                borderRadius: '9px',
                border: 'none',
                backgroundColor: '#0f766e',
                color: '#ffffff',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Printer size={14} />
              {t('printPdfBtn')}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 12px',
                borderRadius: '9px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-main)',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Download size={14} />
              Excel CSV
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 12px',
                borderRadius: '9px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-main)',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {copiedKey === 'summary' ? <Check size={14} color="#059669" /> : <Copy size={14} />}
              {copiedKey === 'summary' ? t('copiedBtn') : t('copyBtn')}
            </button>
            <button
              type="button"
              onClick={() => setDoc(makeSampleQuote(getDefaultCurrencyForLocale(locale)))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 11px',
                borderRadius: '9px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-main)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Sparkles size={13} color="#0d9488" />
              {t('sampleBtn')}
            </button>
            <button
              type="button"
              onClick={() => {
                setDoc(makeEmptyQuote(getDefaultCurrencyForLocale(locale)));
                setLogoDataUrl('');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '8px 11px',
                borderRadius: '9px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-muted)',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={13} />
              {t('clearBtn')}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div
          className="qt-no-print"
          role="tablist"
          aria-label={t('tabsAria')}
          style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'edit', icon: FileEdit, label: t('tabEdit') },
              { id: 'preview', icon: Eye, label: t('tabPreview') },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`qt-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '9px 16px',
                  borderRadius: '10px',
                  border: selected ? '1px solid #0f766e' : '1px solid var(--border-color)',
                  backgroundColor: selected ? '#0f766e' : 'var(--bg-card)',
                  color: selected ? '#ffffff' : 'var(--text-main)',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: EDIT FORM */}
        {activeTab === 'edit' && (
          <div
            className="qt-no-print"
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            {/* Document Metadata + Project Scope + Logo */}
            <section style={cardStyle}>
              <h2
                style={{
                  margin: '0 0 12px 0',
                  fontSize: '1.05rem',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                }}
              >
                {t('docMetaHeading')}
              </h2>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
                  gap: '12px',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <label htmlFor="qt-num" style={labelStyle}>
                    {t('quoteNumberLabel')}
                  </label>
                  <input
                    id="qt-num"
                    type="text"
                    value={doc.quoteNumber}
                    onChange={(e) => updateField('quoteNumber', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="qt-date" style={labelStyle}>
                    {t('issueDateLabel')}
                  </label>
                  <input
                    id="qt-date"
                    type="date"
                    value={doc.issueDate}
                    onChange={(e) => updateField('issueDate', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="qt-valid" style={labelStyle}>
                    {t('validUntilLabel')}
                  </label>
                  <input
                    id="qt-valid"
                    type="date"
                    value={doc.validUntil}
                    onChange={(e) => updateField('validUntil', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="qt-ref" style={labelStyle}>
                    {t('refNoLabel')}
                  </label>
                  <input
                    id="qt-ref"
                    type="text"
                    value={doc.referenceNo}
                    onChange={(e) => updateField('referenceNo', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <span style={labelStyle}>{t('logoLabel')}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '7px 11px',
                        borderRadius: '9px',
                        border: '1px solid var(--border-color)',
                        backgroundColor: 'var(--bg-page)',
                        color: 'var(--text-main)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Upload size={13} />
                      {t('uploadLogoBtn')}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoUpload}
                        style={{ display: 'none' }}
                      />
                    </label>
                    {logoDataUrl && (
                      <button
                        type="button"
                        aria-label={t('removeLogoAria')}
                        onClick={() => setLogoDataUrl('')}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: '#dc2626',
                          cursor: 'pointer',
                        }}
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                  {logoError && (
                    <div style={{ fontSize: '0.72rem', color: '#dc2626', marginTop: '3px' }}>
                      {logoError}
                    </div>
                  )}
                </div>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '12px',
                }}
              >
                <div>
                  <label htmlFor="qt-project" style={labelStyle}>
                    {t('projectTitleLabel')}
                  </label>
                  <input
                    id="qt-project"
                    type="text"
                    value={doc.projectTitle}
                    onChange={(e) => updateField('projectTitle', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="qt-scope" style={labelStyle}>
                    {t('scopeSummaryLabel')}
                  </label>
                  <textarea
                    id="qt-scope"
                    rows={2}
                    value={doc.scopeSummary}
                    onChange={(e) => updateField('scopeSummary', e.target.value)}
                    style={{ ...inputStyle, resize: 'vertical' }}
                  />
                </div>
              </div>
            </section>

            {/* From & Client 2-col */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                gap: '16px',
              }}
            >
              <section style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 12px 0',
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('fromHeading')}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                  <div>
                    <label htmlFor="from-name" style={labelStyle}>
                      {t('companyNameLabel')}
                    </label>
                    <input
                      id="from-name"
                      type="text"
                      value={doc.from.name}
                      onChange={(e) => updateParty('from', 'name', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="from-contact" style={labelStyle}>
                      {t('contactLabel')}
                    </label>
                    <input
                      id="from-contact"
                      type="text"
                      value={doc.from.contact}
                      onChange={(e) => updateParty('from', 'contact', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="from-addr" style={labelStyle}>
                      {t('addressLabel')}
                    </label>
                    <textarea
                      id="from-addr"
                      rows={2}
                      value={doc.from.address}
                      onChange={(e) => updateParty('from', 'address', e.target.value)}
                      style={{ ...inputStyle, resize: 'vertical' }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label htmlFor="from-email" style={labelStyle}>
                        {t('emailLabel')}
                      </label>
                      <input
                        id="from-email"
                        type="email"
                        value={doc.from.email}
                        onChange={(e) => updateParty('from', 'email', e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label htmlFor="from-phone" style={labelStyle}>
                        {t('phoneLabel')}
                      </label>
                      <input
                        id="from-phone"
                        type="text"
                        value={doc.from.phone}
                        onChange={(e) => updateParty('from', 'phone', e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="from-taxid" style={labelStyle}>
                      {t('taxIdLabel')}
                    </label>
                    <input
                      id="from-taxid"
                      type="text"
                      value={doc.from.taxId}
                      onChange={(e) => updateParty('from', 'taxId', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </section>

              <section style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 12px 0',
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('clientHeading')}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                  <div>
                    <label htmlFor="client-name" style={labelStyle}>
                      {t('companyNameLabel')}
                    </label>
                    <input
                      id="client-name"
                      type="text"
                      value={doc.client.name}
                      onChange={(e) => updateParty('client', 'name', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="client-contact" style={labelStyle}>
                      {t('contactLabel')}
                    </label>
                    <input
                      id="client-contact"
                      type="text"
                      value={doc.client.contact}
                      onChange={(e) => updateParty('client', 'contact', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="client-addr" style={labelStyle}>
                      {t('addressLabel')}
                    </label>
                    <textarea
                      id="client-addr"
                      rows={2}
                      value={doc.client.address}
                      onChange={(e) => updateParty('client', 'address', e.target.value)}
                      style={{ ...inputStyle, resize: 'vertical' }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label htmlFor="client-email" style={labelStyle}>
                        {t('emailLabel')}
                      </label>
                      <input
                        id="client-email"
                        type="email"
                        value={doc.client.email}
                        onChange={(e) => updateParty('client', 'email', e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label htmlFor="client-phone" style={labelStyle}>
                        {t('phoneLabel')}
                      </label>
                      <input
                        id="client-phone"
                        type="text"
                        value={doc.client.phone}
                        onChange={(e) => updateParty('client', 'phone', e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="client-taxid" style={labelStyle}>
                      {t('taxIdLabel')}
                    </label>
                    <input
                      id="client-taxid"
                      type="text"
                      value={doc.client.taxId}
                      onChange={(e) => updateParty('client', 'taxId', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </section>
            </div>

            {/* Line Items */}
            <section style={cardStyle}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '12px',
                }}
              >
                <h2
                  style={{
                    margin: 0,
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('itemsHeading')}
                </h2>
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}
                >
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    aria-label={t('bulkTaxAria')}
                    value={bulkTaxRate}
                    onChange={(e) => setBulkTaxRate(e.target.value)}
                    style={{ ...inputStyle, width: '74px', padding: '6px 8px' }}
                  />
                  <button
                    type="button"
                    onClick={applyTaxToAll}
                    style={{
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-page)',
                      color: 'var(--text-main)',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {t('applyTaxAllBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={addItem}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '7px 12px',
                      borderRadius: '9px',
                      border: 'none',
                      backgroundColor: '#0f766e',
                      color: '#ffffff',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Plus size={14} />
                    {t('addItemBtn')}
                  </button>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <thead>
                    <tr
                      style={{ borderBottom: '1px solid var(--border-color)', textAlign: 'left' }}
                    >
                      <th
                        style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '100px' }}
                      >
                        {t('colSku')}
                      </th>
                      <th
                        style={{
                          padding: '7px 5px',
                          color: 'var(--text-muted)',
                          minWidth: '185px',
                        }}
                      >
                        {t('colDesc')}
                      </th>
                      <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '74px' }}>
                        {t('colQty')}
                      </th>
                      <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '86px' }}>
                        {t('colUnit')}
                      </th>
                      <th
                        style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '104px' }}
                      >
                        {t('colUnitPrice')}
                      </th>
                      <th style={{ padding: '7px 5px', color: 'var(--text-muted)', width: '76px' }}>
                        {doc.taxLabel} %
                      </th>
                      <th
                        style={{
                          padding: '7px 5px',
                          color: 'var(--text-muted)',
                          textAlign: 'right',
                        }}
                      >
                        {t('colAmount')}
                      </th>
                      <th style={{ padding: '7px 5px', width: '34px' }} />
                    </tr>
                  </thead>
                  <tbody>
                    {doc.items.map((item, idx) => {
                      const comp = totals.lines[idx];
                      return (
                        <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '8px 5px' }}>
                            <input
                              type="text"
                              aria-label={`${t('colSku')} ${idx + 1}`}
                              value={item.sku}
                              onChange={(e) => updateItem(item.id, { sku: e.target.value })}
                              style={inputStyle}
                            />
                          </td>
                          <td style={{ padding: '8px 5px' }}>
                            <input
                              type="text"
                              aria-label={`${t('colDesc')} ${idx + 1}`}
                              value={item.description}
                              onChange={(e) => updateItem(item.id, { description: e.target.value })}
                              style={inputStyle}
                            />
                          </td>
                          <td style={{ padding: '8px 5px' }}>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              aria-label={`${t('colQty')} ${idx + 1}`}
                              value={item.qty}
                              onChange={(e) => updateItem(item.id, { qty: e.target.value })}
                              style={inputStyle}
                            />
                          </td>
                          <td style={{ padding: '8px 5px' }}>
                            <input
                              type="text"
                              aria-label={`${t('colUnit')} ${idx + 1}`}
                              value={item.unit}
                              onChange={(e) => updateItem(item.id, { unit: e.target.value })}
                              style={inputStyle}
                            />
                          </td>
                          <td style={{ padding: '8px 5px' }}>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              aria-label={`${t('colUnitPrice')} ${idx + 1}`}
                              value={item.unitPrice}
                              onChange={(e) => updateItem(item.id, { unitPrice: e.target.value })}
                              style={inputStyle}
                            />
                          </td>
                          <td style={{ padding: '8px 5px' }}>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.5"
                              aria-label={`${doc.taxLabel} ${idx + 1}`}
                              value={item.taxRate}
                              onChange={(e) => updateItem(item.id, { taxRate: e.target.value })}
                              style={inputStyle}
                            />
                          </td>
                          <td
                            style={{
                              padding: '8px 5px',
                              textAlign: 'right',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              color: 'var(--text-main)',
                            }}
                          >
                            {fmt(comp.lineSubtotal)}
                          </td>
                          <td style={{ padding: '8px 5px' }}>
                            {doc.items.length > 1 && (
                              <button
                                type="button"
                                aria-label={`${t('removeItemAria')} ${idx + 1}`}
                                onClick={() => removeItem(item.id)}
                                style={{
                                  border: 'none',
                                  background: 'transparent',
                                  color: '#dc2626',
                                  cursor: 'pointer',
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Terms/Acceptance & Summary/Deposit */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                gap: '16px',
              }}
            >
              <section style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 12px 0',
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('termsHeading')}
                </h2>
                <textarea
                  rows={3}
                  aria-label={t('termsHeading')}
                  value={doc.terms}
                  onChange={(e) => updateField('terms', e.target.value)}
                  style={{ ...inputStyle, resize: 'vertical', marginBottom: '12px' }}
                />
                <label htmlFor="qt-notes" style={labelStyle}>
                  {t('notesHeading')}
                </label>
                <textarea
                  id="qt-notes"
                  rows={2}
                  value={doc.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  style={{ ...inputStyle, resize: 'vertical', marginBottom: '12px' }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label htmlFor="qt-prep" style={labelStyle}>
                      {t('preparedByLabel')}
                    </label>
                    <input
                      id="qt-prep"
                      type="text"
                      value={doc.preparedBy}
                      onChange={(e) => updateField('preparedBy', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="qt-acc" style={labelStyle}>
                      {t('clientAcceptanceLabel')}
                    </label>
                    <input
                      id="qt-acc"
                      type="text"
                      placeholder={doc.client.contact || ''}
                      value={doc.acceptedBy}
                      onChange={(e) => updateField('acceptedBy', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
              </section>

              <section style={cardStyle}>
                <h2
                  style={{
                    margin: '0 0 12px 0',
                    fontSize: '1.05rem',
                    fontWeight: 700,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('summaryHeading')}
                </h2>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '10px',
                    marginBottom: '12px',
                  }}
                >
                  <div>
                    <label htmlFor="qt-disc-type" style={labelStyle}>
                      {t('discountTypeLabel')}
                    </label>
                    <select
                      id="qt-disc-type"
                      value={doc.discountType}
                      onChange={(e) => updateField('discountType', e.target.value as DiscountType)}
                      style={inputStyle}
                    >
                      <option value="percent">%</option>
                      <option value="fixed">{doc.currency}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="qt-disc-val" style={labelStyle}>
                      {t('discountLabel')}
                    </label>
                    <input
                      id="qt-disc-val"
                      type="number"
                      min={0}
                      step="any"
                      value={doc.discountValue}
                      onChange={(e) => updateField('discountValue', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="qt-ship-cost" style={labelStyle}>
                      {t('shippingLabel')}
                    </label>
                    <input
                      id="qt-ship-cost"
                      type="number"
                      min={0}
                      step="any"
                      value={doc.shippingCost}
                      onChange={(e) => updateField('shippingCost', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="qt-ship-tax" style={labelStyle}>
                      {t('shippingTaxPctLabel')}
                    </label>
                    <input
                      id="qt-ship-tax"
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      disabled={!doc.taxOnShipping}
                      value={doc.shippingTaxRate}
                      onChange={(e) => updateField('shippingTaxRate', e.target.value)}
                      style={{ ...inputStyle, opacity: doc.taxOnShipping ? 1 : 0.5 }}
                    />
                  </div>
                  <div>
                    <label htmlFor="qt-dep-type" style={labelStyle}>
                      {t('depositTypeLabel')}
                    </label>
                    <select
                      id="qt-dep-type"
                      value={doc.depositType}
                      onChange={(e) => updateField('depositType', e.target.value as DepositType)}
                      style={inputStyle}
                    >
                      <option value="none">{t('depositNone')}</option>
                      <option value="percent">%</option>
                      <option value="fixed">{doc.currency}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="qt-dep-val" style={labelStyle}>
                      {t('depositValueLabel')}
                    </label>
                    <input
                      id="qt-dep-val"
                      type="number"
                      min={0}
                      step="any"
                      disabled={doc.depositType === 'none'}
                      value={doc.depositValue}
                      onChange={(e) => updateField('depositValue', e.target.value)}
                      style={{ ...inputStyle, opacity: doc.depositType === 'none' ? 0.5 : 1 }}
                    />
                  </div>
                </div>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '0.8rem',
                    color: 'var(--text-main)',
                    marginBottom: '14px',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={doc.taxOnShipping}
                    onChange={(e) => updateField('taxOnShipping', e.target.checked)}
                  />
                  {t('taxOnShippingLabel')}
                </label>

                <div
                  style={{
                    borderTop: '1px solid var(--border-color)',
                    paddingTop: '10px',
                    fontSize: '0.88rem',
                  }}
                >
                  <div
                    style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}
                  >
                    <span style={{ color: 'var(--text-muted)' }}>{t('subtotalLabel')}</span>
                    <strong>{fmt(totals.subtotal)}</strong>
                  </div>
                  {totals.discountAmount > 0 && (
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}
                    >
                      <span style={{ color: 'var(--text-muted)' }}>{t('discountLabel')}</span>
                      <strong style={{ color: '#059669' }}>−{fmt(totals.discountAmount)}</strong>
                    </div>
                  )}
                  <div
                    style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}
                  >
                    <span style={{ color: 'var(--text-muted)' }}>
                      {t('taxTotalLabel')} ({doc.taxLabel})
                    </span>
                    <strong>{fmt(totals.totalTax)}</strong>
                  </div>
                  {totals.shippingCost > 0 && (
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}
                    >
                      <span style={{ color: 'var(--text-muted)' }}>{t('shippingLabel')}</span>
                      <strong>{fmt(totals.shippingCost)}</strong>
                    </div>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      paddingTop: '8px',
                      marginTop: '6px',
                      borderTop: '1px solid var(--border-color)',
                      fontSize: '1.1rem',
                    }}
                  >
                    <strong>{t('grandTotalLabel')}</strong>
                    <strong style={{ color: '#0d9488' }}>{fmt(totals.grandTotal)}</strong>
                  </div>
                  {totals.depositAmount > 0 && (
                    <div
                      style={{
                        marginTop: '8px',
                        padding: '8px 10px',
                        borderRadius: '9px',
                        backgroundColor: 'rgba(13, 148, 136, 0.1)',
                        border: '1px solid rgba(13, 148, 136, 0.3)',
                        fontSize: '0.84rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: '#0f766e', fontWeight: 700 }}>
                          {t('depositDueLabel')}
                        </span>
                        <strong style={{ color: '#0f766e' }}>{fmt(totals.depositAmount)}</strong>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          marginTop: '3px',
                        }}
                      >
                        <span style={{ color: 'var(--text-muted)' }}>{t('balanceDueLabel')}</span>
                        <strong>{fmt(totals.balanceDue)}</strong>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: ON-SCREEN PREVIEW */}
        {activeTab === 'preview' && <div className="qt-no-print">{renderQuoteDocument()}</div>}

        {/* ALWAYS-AVAILABLE PRINT OUTPUT */}
        <div className="qt-print-only">{renderQuoteDocument()}</div>

        {/* Invoice Workflow Banner */}
        <div
          className="qt-no-print"
          style={{
            ...cardStyle,
            marginTop: '20px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            backgroundColor: 'rgba(13, 148, 136, 0.08)',
            borderColor: 'rgba(13, 148, 136, 0.3)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', maxWidth: '42rem' }}>
            <FileCheck2 size={20} color="#0f766e" style={{ flexShrink: 0 }} />
            <div style={{ fontSize: '0.86rem', color: 'var(--text-main)' }}>
              <strong>{t('invoiceBannerTitle')}</strong> — {t('invoiceBannerBody')}
            </div>
          </div>
          <Link
            prefetch={false}
            href="/tools/invoice-generator"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '9px',
              backgroundColor: '#0f766e',
              color: '#ffffff',
              textDecoration: 'none',
              fontSize: '0.82rem',
              fontWeight: 700,
              whiteSpace: 'nowrap',
            }}
          >
            {t('invoiceBannerCta')}
            <ArrowRight size={14} />
          </Link>
        </div>

        {/* Cross-links */}
        <div className="qt-no-print" style={{ ...cardStyle, marginTop: '16px' }}>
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
                { href: '/tools/invoice-generator', label: t('linkInvoiceGen') },
                { href: '/tools/purchase-order-generator', label: t('linkPoGen') },
                { href: '/tools/profit-margin-markup-calculator', label: t('linkMarginCalc') },
                { href: '/tools/break-even-point-calculator', label: t('linkBreakEvenCalc') },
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
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  textDecoration: 'none',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                }}
              >
                <span>{lnk.label}</span>
                <ArrowRight size={15} color="#0d9488" />
              </Link>
            ))}
          </div>
        </div>

        {/* SEO Content + 10 FAQs */}
        <div className="qt-no-print">
          <NextStepTools currentSlug="quotation-estimate-generator" />
          <ToolSeoContent
            toolSlug="quotation-estimate-generator"
            toolName={t('title')}
            description={t('subtitle')}
            customAbout={t('aboutText')}
            customFeatures={[t('feature1'), t('feature2'), t('feature3'), t('feature4')]}
            customSteps={[
              { title: t('step1Title'), body: t('step1Body') },
              { title: t('step2Title'), body: t('step2Body') },
              { title: t('step3Title'), body: t('step3Body') },
            ]}
            customFaqs={faqs}
          />
        </div>
      </div>
    </GlobalContainer>
  );
}
