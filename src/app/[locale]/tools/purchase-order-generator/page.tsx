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
  calculatePoTotals,
  formatMoney,
  buildPoCsv,
  isValidLogoDataUrl,
  makeSamplePo,
  makeEmptyPo,
  type PoDocument,
  type PaymentTerms,
  type DiscountType,
} from './poEngine';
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

export default function PurchaseOrderGeneratorPage() {
  const t = useTranslations('ToolUI.purchaseOrderGenerator');
  const locale = useLocale();

  const idRef = useRef(200);
  const nextId = useCallback((prefix: string) => {
    idRef.current += 1;
    return `${prefix}-${idRef.current}`;
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('edit');
  const [doc, setDoc] = useState<PoDocument>(() =>
    makeSamplePo(getDefaultCurrencyForLocale(locale))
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

  const totals = useMemo(() => calculatePoTotals(doc), [doc]);

  const fmt = useCallback(
    (amount: number) => formatMoney(amount, doc.currency, locale),
    [doc.currency, locale]
  );

  const paymentTermsLabel = useMemo(() => {
    const map: Record<PaymentTerms, string> = {
      due_on_receipt: t('termReceipt'),
      net_15: 'Net 15',
      net_30: 'Net 30',
      net_45: 'Net 45',
      net_60: 'Net 60',
      custom: doc.customTerms.trim() || t('termCustom'),
    };
    return map[doc.paymentTerms];
  }, [doc.paymentTerms, doc.customTerms, t]);

  const updateField = useCallback(<K extends keyof PoDocument>(key: K, value: PoDocument[K]) => {
    setDoc((prev) => ({ ...prev, [key]: value }));
  }, []);

  const updateParty = useCallback(
    (party: 'buyer' | 'vendor', key: keyof PoDocument['buyer'], value: string) => {
      setDoc((prev) => ({
        ...prev,
        [party]: { ...prev[party], [key]: value },
      }));
    },
    []
  );

  const updateShipTo = useCallback((key: keyof PoDocument['shipTo'], value: string) => {
    setDoc((prev) => ({
      ...prev,
      shipTo: { ...prev.shipTo, [key]: value },
    }));
  }, []);

  const updateItem = useCallback((id: string, patch: Partial<PoDocument['items'][number]>) => {
    setDoc((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }, []);

  const addItem = useCallback(() => {
    const id = nextId('li');
    setDoc((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id, sku: '', description: '', qty: '1', unitPrice: '0', taxRate: bulkTaxRate || '0' },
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
    const csv = buildPoCsv(doc, totals, {
      poNumber: t('poNumberLabel'),
      poDate: t('poDateLabel'),
      deliveryDate: t('deliveryDateLabel'),
      buyer: t('buyerHeading'),
      vendor: t('vendorHeading'),
      currency: t('currencyLabel'),
      sku: t('colSku'),
      description: t('colDesc'),
      qty: t('colQty'),
      unitPrice: t('colUnitPrice'),
      taxPct: `${doc.taxLabel} %`,
      lineTotal: t('colTotal'),
      subtotal: t('subtotalLabel'),
      discount: t('discountLabel'),
      tax: t('taxTotalLabel'),
      shipping: t('shippingLabel'),
      grandTotal: t('grandTotalLabel'),
    });
    const safeName = (doc.poNumber || 'purchase-order').replace(/[^A-Za-z0-9_-]/g, '_');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, [doc, totals, t]);

  const handleCopySummary = useCallback(async () => {
    const lines = [
      `${t('poBadge')}: ${doc.poNumber}`,
      `${t('poDateLabel')}: ${doc.poDate}`,
      `${t('vendorHeading')}: ${doc.vendor.name}`,
      `${t('buyerHeading')}: ${doc.buyer.name}`,
      `${t('paymentTermsLabel')}: ${paymentTermsLabel}`,
      `${t('subtotalLabel')}: ${fmt(totals.subtotal)}`,
      ...(totals.discountAmount > 0
        ? [`${t('discountLabel')}: -${fmt(totals.discountAmount)}`]
        : []),
      `${doc.taxLabel}: ${fmt(totals.totalTax)}`,
      ...(totals.shippingCost > 0 ? [`${t('shippingLabel')}: ${fmt(totals.shippingCost)}`] : []),
      `${t('grandTotalLabel')}: ${fmt(totals.grandTotal)}`,
    ];
    if (await safeCopy(lines.join('\n'))) {
      setCopiedKey('summary');
      window.setTimeout(() => setCopiedKey(null), 1800);
    }
  }, [doc, totals, paymentTermsLabel, fmt, t]);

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
    document.getElementById(`po-tab-${nextTab}`)?.focus();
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
          item: `${baseOrigin}${localePrefix}/tools/purchase-order-generator`,
        },
      ],
    }),
    [baseOrigin, localePrefix, t]
  );

  const faqs = useMemo(
    () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => ({ q: t(`faq${i}Q`), a: t(`faq${i}A`) })),
    [t]
  );

  const shipToResolved = doc.sameAsBuyer
    ? { name: doc.buyer.name, address: doc.buyer.address, phone: doc.buyer.phone }
    : doc.shipTo;

  const renderPoDocument = () => (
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
          borderBottom: '2px solid #1e3a8a',
          paddingBottom: '16px',
          marginBottom: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
          {logoDataUrl && isValidLogoDataUrl(logoDataUrl) && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={logoDataUrl}
              alt={doc.buyer.name || 'Company Logo'}
              style={{ maxHeight: '64px', maxWidth: '140px', objectFit: 'contain' }}
            />
          )}
          <div>
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#111827' }}>
              {doc.buyer.name || t('buyerHeading')}
            </div>
            {doc.buyer.address && (
              <div style={{ whiteSpace: 'pre-line', color: '#4b5563', fontSize: '12px' }}>
                {doc.buyer.address}
              </div>
            )}
            <div style={{ color: '#4b5563', fontSize: '12px', marginTop: '2px' }}>
              {[doc.buyer.email, doc.buyer.phone, doc.buyer.taxId].filter(Boolean).join(' · ')}
            </div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div
            style={{
              fontSize: '22px',
              fontWeight: 800,
              color: '#1e3a8a',
              letterSpacing: '0.04em',
            }}
          >
            {t('poBadge').toUpperCase()}
          </div>
          <div style={{ fontSize: '12px', color: '#374151', marginTop: '6px' }}>
            <div>
              <strong>{t('poNumberLabel')}:</strong> {doc.poNumber || '—'}
            </div>
            <div>
              <strong>{t('poDateLabel')}:</strong> {doc.poDate || '—'}
            </div>
            {doc.deliveryDate && (
              <div>
                <strong>{t('deliveryDateLabel')}:</strong> {doc.deliveryDate}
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

      {/* Vendor / Ship To / Order Meta */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px',
          marginBottom: '22px',
        }}
      >
        <div style={{ padding: '10px 12px', backgroundColor: '#f8fafc', borderRadius: '8px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: '#1e3a8a',
              marginBottom: '4px',
            }}
          >
            {t('vendorHeading')}
          </div>
          <div style={{ fontWeight: 700 }}>{doc.vendor.name || '—'}</div>
          {doc.vendor.contact && <div style={{ fontSize: '12px' }}>{doc.vendor.contact}</div>}
          {doc.vendor.address && (
            <div style={{ whiteSpace: 'pre-line', fontSize: '12px', color: '#4b5563' }}>
              {doc.vendor.address}
            </div>
          )}
          <div style={{ fontSize: '12px', color: '#4b5563' }}>
            {[doc.vendor.email, doc.vendor.phone].filter(Boolean).join(' · ')}
          </div>
        </div>

        <div style={{ padding: '10px 12px', backgroundColor: '#f8fafc', borderRadius: '8px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: '#1e3a8a',
              marginBottom: '4px',
            }}
          >
            {t('shipToHeading')}
          </div>
          <div style={{ fontWeight: 700 }}>{shipToResolved.name || '—'}</div>
          {shipToResolved.address && (
            <div style={{ whiteSpace: 'pre-line', fontSize: '12px', color: '#4b5563' }}>
              {shipToResolved.address}
            </div>
          )}
          {shipToResolved.phone && (
            <div style={{ fontSize: '12px', color: '#4b5563' }}>{shipToResolved.phone}</div>
          )}
        </div>

        <div style={{ padding: '10px 12px', backgroundColor: '#f8fafc', borderRadius: '8px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: '#1e3a8a',
              marginBottom: '4px',
            }}
          >
            {t('orderTermsHeading')}
          </div>
          <div style={{ fontSize: '12px' }}>
            <strong>{t('paymentTermsLabel')}:</strong> {paymentTermsLabel}
          </div>
          {doc.shippingMethod && (
            <div style={{ fontSize: '12px' }}>
              <strong>{t('shippingMethodLabel')}:</strong> {doc.shippingMethod}
            </div>
          )}
          <div style={{ fontSize: '12px' }}>
            <strong>{t('currencyLabel')}:</strong> {doc.currency}
          </div>
        </div>
      </div>

      {/* Line Items Table */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
          <thead>
            <tr style={{ backgroundColor: '#1e3a8a', color: '#ffffff' }}>
              <th style={{ padding: '8px 10px', textAlign: 'left' }}>{t('colSku')}</th>
              <th style={{ padding: '8px 10px', textAlign: 'left' }}>{t('colDesc')}</th>
              <th style={{ padding: '8px 10px', textAlign: 'right' }}>{t('colQty')}</th>
              <th style={{ padding: '8px 10px', textAlign: 'right' }}>{t('colUnitPrice')}</th>
              <th style={{ padding: '8px 10px', textAlign: 'right' }}>{doc.taxLabel} %</th>
              <th style={{ padding: '8px 10px', textAlign: 'right' }}>{t('colTotal')}</th>
            </tr>
          </thead>
          <tbody>
            {doc.items.map((item, idx) => {
              const comp = totals.lines[idx];
              return (
                <tr key={item.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                  <td style={{ padding: '8px 10px', fontFamily: 'ui-monospace, monospace' }}>
                    {item.sku || '—'}
                  </td>
                  <td style={{ padding: '8px 10px' }}>{item.description || '—'}</td>
                  <td style={{ padding: '8px 10px', textAlign: 'right' }}>{comp.qty}</td>
                  <td style={{ padding: '8px 10px', textAlign: 'right' }}>{fmt(comp.unitPrice)}</td>
                  <td style={{ padding: '8px 10px', textAlign: 'right' }}>{comp.taxRate}%</td>
                  <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 600 }}>
                    {fmt(comp.lineSubtotal)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals & Notes */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '20px',
          marginTop: '20px',
          alignItems: 'start',
        }}
      >
        <div>
          {doc.notes && (
            <>
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  color: '#1e3a8a',
                  marginBottom: '4px',
                }}
              >
                {t('notesHeading')}
              </div>
              <div style={{ fontSize: '12px', color: '#4b5563', whiteSpace: 'pre-line' }}>
                {doc.notes}
              </div>
            </>
          )}
        </div>

        <div style={{ marginLeft: 'auto', width: '100%', maxWidth: '300px' }}>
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
              backgroundColor: '#1e3a8a',
              color: '#ffffff',
              fontSize: '15px',
              fontWeight: 800,
            }}
          >
            <span>{t('grandTotalLabel')}</span>
            <span>{fmt(totals.grandTotal)}</span>
          </div>
        </div>
      </div>

      {/* Signature */}
      <div
        style={{
          marginTop: '36px',
          paddingTop: '14px',
          borderTop: '1px dashed #9ca3af',
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '16px',
          fontSize: '12px',
          color: '#374151',
        }}
      >
        <div>
          <strong>{t('authorizedByLabel')}:</strong> {doc.authorizedBy || '______________________'}
        </div>
        <div>
          <strong>{t('signatureLabel')}:</strong> ______________________
        </div>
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
        .po-print-only { display: none; }
        @media print {
          header, nav, footer, .po-no-print { display: none !important; }
          .po-print-only { display: block !important; }
          body { background: #ffffff !important; }
        }
      `}</style>

      <div style={{ paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        {/* HERO */}
        <header
          className="po-no-print"
          style={{
            textAlign: 'center',
            marginBottom: 'var(--space-6)',
            maxWidth: '50rem',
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
          className="po-no-print"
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

        {/* Sticky Toolbar */}
        <div
          className="po-no-print"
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
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#2563eb' }}>
                {fmt(totals.grandTotal)}
              </span>
            </div>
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
                backgroundColor: '#2563eb',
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
              onClick={() => setDoc(makeSamplePo(getDefaultCurrencyForLocale(locale)))}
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
              <Sparkles size={13} color="#2563eb" />
              {t('sampleBtn')}
            </button>
            <button
              type="button"
              onClick={() => {
                setDoc(makeEmptyPo(getDefaultCurrencyForLocale(locale)));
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
          className="po-no-print"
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
                id={`po-tab-${tab.id}`}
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
                  border: selected ? '1px solid #2563eb' : '1px solid var(--border-color)',
                  backgroundColor: selected ? '#2563eb' : 'var(--bg-card)',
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
            className="po-no-print"
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            {/* PO Metadata + Logo */}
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
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: '12px',
                }}
              >
                <div>
                  <label htmlFor="po-num" style={labelStyle}>
                    {t('poNumberLabel')}
                  </label>
                  <input
                    id="po-num"
                    type="text"
                    value={doc.poNumber}
                    onChange={(e) => updateField('poNumber', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="po-date" style={labelStyle}>
                    {t('poDateLabel')}
                  </label>
                  <input
                    id="po-date"
                    type="date"
                    value={doc.poDate}
                    onChange={(e) => updateField('poDate', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="po-delivery" style={labelStyle}>
                    {t('deliveryDateLabel')}
                  </label>
                  <input
                    id="po-delivery"
                    type="date"
                    value={doc.deliveryDate}
                    onChange={(e) => updateField('deliveryDate', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="po-ref" style={labelStyle}>
                    {t('refNoLabel')}
                  </label>
                  <input
                    id="po-ref"
                    type="text"
                    value={doc.referenceNo}
                    onChange={(e) => updateField('referenceNo', e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="po-terms" style={labelStyle}>
                    {t('paymentTermsLabel')}
                  </label>
                  <select
                    id="po-terms"
                    value={doc.paymentTerms}
                    onChange={(e) => updateField('paymentTerms', e.target.value as PaymentTerms)}
                    style={inputStyle}
                  >
                    <option value="due_on_receipt">{t('termReceipt')}</option>
                    <option value="net_15">Net 15</option>
                    <option value="net_30">Net 30</option>
                    <option value="net_45">Net 45</option>
                    <option value="net_60">Net 60</option>
                    <option value="custom">{t('termCustom')}</option>
                  </select>
                </div>
                {doc.paymentTerms === 'custom' && (
                  <div>
                    <label htmlFor="po-custom-terms" style={labelStyle}>
                      {t('customTermsLabel')}
                    </label>
                    <input
                      id="po-custom-terms"
                      type="text"
                      value={doc.customTerms}
                      onChange={(e) => updateField('customTerms', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                )}
                <div>
                  <label htmlFor="po-ship-method" style={labelStyle}>
                    {t('shippingMethodLabel')}
                  </label>
                  <input
                    id="po-ship-method"
                    type="text"
                    value={doc.shippingMethod}
                    onChange={(e) => updateField('shippingMethod', e.target.value)}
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
            </section>

            {/* Buyer & Vendor 2-col */}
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
                  {t('buyerHeading')}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                  <div>
                    <label htmlFor="buyer-name" style={labelStyle}>
                      {t('companyNameLabel')}
                    </label>
                    <input
                      id="buyer-name"
                      type="text"
                      value={doc.buyer.name}
                      onChange={(e) => updateParty('buyer', 'name', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="buyer-contact" style={labelStyle}>
                      {t('contactLabel')}
                    </label>
                    <input
                      id="buyer-contact"
                      type="text"
                      value={doc.buyer.contact}
                      onChange={(e) => updateParty('buyer', 'contact', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="buyer-addr" style={labelStyle}>
                      {t('addressLabel')}
                    </label>
                    <textarea
                      id="buyer-addr"
                      rows={2}
                      value={doc.buyer.address}
                      onChange={(e) => updateParty('buyer', 'address', e.target.value)}
                      style={{ ...inputStyle, resize: 'vertical' }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label htmlFor="buyer-email" style={labelStyle}>
                        {t('emailLabel')}
                      </label>
                      <input
                        id="buyer-email"
                        type="email"
                        value={doc.buyer.email}
                        onChange={(e) => updateParty('buyer', 'email', e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label htmlFor="buyer-phone" style={labelStyle}>
                        {t('phoneLabel')}
                      </label>
                      <input
                        id="buyer-phone"
                        type="text"
                        value={doc.buyer.phone}
                        onChange={(e) => updateParty('buyer', 'phone', e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="buyer-taxid" style={labelStyle}>
                      {t('taxIdLabel')}
                    </label>
                    <input
                      id="buyer-taxid"
                      type="text"
                      value={doc.buyer.taxId}
                      onChange={(e) => updateParty('buyer', 'taxId', e.target.value)}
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
                  {t('vendorHeading')}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                  <div>
                    <label htmlFor="vendor-name" style={labelStyle}>
                      {t('companyNameLabel')}
                    </label>
                    <input
                      id="vendor-name"
                      type="text"
                      value={doc.vendor.name}
                      onChange={(e) => updateParty('vendor', 'name', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="vendor-contact" style={labelStyle}>
                      {t('contactLabel')}
                    </label>
                    <input
                      id="vendor-contact"
                      type="text"
                      value={doc.vendor.contact}
                      onChange={(e) => updateParty('vendor', 'contact', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="vendor-addr" style={labelStyle}>
                      {t('addressLabel')}
                    </label>
                    <textarea
                      id="vendor-addr"
                      rows={2}
                      value={doc.vendor.address}
                      onChange={(e) => updateParty('vendor', 'address', e.target.value)}
                      style={{ ...inputStyle, resize: 'vertical' }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label htmlFor="vendor-email" style={labelStyle}>
                        {t('emailLabel')}
                      </label>
                      <input
                        id="vendor-email"
                        type="email"
                        value={doc.vendor.email}
                        onChange={(e) => updateParty('vendor', 'email', e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label htmlFor="vendor-phone" style={labelStyle}>
                        {t('phoneLabel')}
                      </label>
                      <input
                        id="vendor-phone"
                        type="text"
                        value={doc.vendor.phone}
                        onChange={(e) => updateParty('vendor', 'phone', e.target.value)}
                        style={inputStyle}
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
                      cursor: 'pointer',
                      marginTop: '4px',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={doc.sameAsBuyer}
                      onChange={(e) => updateField('sameAsBuyer', e.target.checked)}
                    />
                    {t('sameAsBuyerLabel')}
                  </label>
                  {!doc.sameAsBuyer && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        marginTop: '4px',
                      }}
                    >
                      <input
                        type="text"
                        placeholder={t('shipToHeading')}
                        value={doc.shipTo.name}
                        onChange={(e) => updateShipTo('name', e.target.value)}
                        style={inputStyle}
                      />
                      <textarea
                        rows={2}
                        placeholder={t('addressLabel')}
                        value={doc.shipTo.address}
                        onChange={(e) => updateShipTo('address', e.target.value)}
                        style={inputStyle}
                      />
                      <input
                        type="text"
                        placeholder={t('phoneLabel')}
                        value={doc.shipTo.phone}
                        onChange={(e) => updateShipTo('phone', e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  )}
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
                      backgroundColor: '#2563eb',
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
                        style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '115px' }}
                      >
                        {t('colSku')}
                      </th>
                      <th
                        style={{
                          padding: '7px 6px',
                          color: 'var(--text-muted)',
                          minWidth: '180px',
                        }}
                      >
                        {t('colDesc')}
                      </th>
                      <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '80px' }}>
                        {t('colQty')}
                      </th>
                      <th
                        style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '110px' }}
                      >
                        {t('colUnitPrice')}
                      </th>
                      <th style={{ padding: '7px 6px', color: 'var(--text-muted)', width: '82px' }}>
                        {doc.taxLabel} %
                      </th>
                      <th
                        style={{
                          padding: '7px 6px',
                          color: 'var(--text-muted)',
                          textAlign: 'right',
                        }}
                      >
                        {t('colTotal')}
                      </th>
                      <th style={{ padding: '7px 6px', width: '36px' }} />
                    </tr>
                  </thead>
                  <tbody>
                    {doc.items.map((item, idx) => {
                      const comp = totals.lines[idx];
                      return (
                        <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                          <td style={{ padding: '8px 6px' }}>
                            <input
                              type="text"
                              aria-label={`${t('colSku')} ${idx + 1}`}
                              value={item.sku}
                              onChange={(e) => updateItem(item.id, { sku: e.target.value })}
                              style={inputStyle}
                            />
                          </td>
                          <td style={{ padding: '8px 6px' }}>
                            <input
                              type="text"
                              aria-label={`${t('colDesc')} ${idx + 1}`}
                              value={item.description}
                              onChange={(e) => updateItem(item.id, { description: e.target.value })}
                              style={inputStyle}
                            />
                          </td>
                          <td style={{ padding: '8px 6px' }}>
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
                          <td style={{ padding: '8px 6px' }}>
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
                          <td style={{ padding: '8px 6px' }}>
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
                              padding: '8px 6px',
                              textAlign: 'right',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              color: 'var(--text-main)',
                            }}
                          >
                            {fmt(comp.lineSubtotal)}
                          </td>
                          <td style={{ padding: '8px 6px' }}>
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

            {/* Totals, Notes & Signoff */}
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
                  {t('notesHeading')}
                </h2>
                <textarea
                  rows={4}
                  value={doc.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  style={{ ...inputStyle, resize: 'vertical', marginBottom: '12px' }}
                />
                <label htmlFor="po-auth" style={labelStyle}>
                  {t('authorizedByLabel')}
                </label>
                <input
                  id="po-auth"
                  type="text"
                  value={doc.authorizedBy}
                  onChange={(e) => updateField('authorizedBy', e.target.value)}
                  style={inputStyle}
                />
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
                    <label htmlFor="po-disc-type" style={labelStyle}>
                      {t('discountTypeLabel')}
                    </label>
                    <select
                      id="po-disc-type"
                      value={doc.discountType}
                      onChange={(e) => updateField('discountType', e.target.value as DiscountType)}
                      style={inputStyle}
                    >
                      <option value="percent">%</option>
                      <option value="fixed">{doc.currency}</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="po-disc-val" style={labelStyle}>
                      {t('discountLabel')}
                    </label>
                    <input
                      id="po-disc-val"
                      type="number"
                      min={0}
                      step="any"
                      value={doc.discountValue}
                      onChange={(e) => updateField('discountValue', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="po-ship-cost" style={labelStyle}>
                      {t('shippingLabel')}
                    </label>
                    <input
                      id="po-ship-cost"
                      type="number"
                      min={0}
                      step="any"
                      value={doc.shippingCost}
                      onChange={(e) => updateField('shippingCost', e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label htmlFor="po-ship-tax" style={labelStyle}>
                      {t('shippingTaxPctLabel')}
                    </label>
                    <input
                      id="po-ship-tax"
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
                    <strong style={{ color: '#2563eb' }}>{fmt(totals.grandTotal)}</strong>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: ON-SCREEN PREVIEW */}
        {activeTab === 'preview' && <div className="po-no-print">{renderPoDocument()}</div>}

        {/* ALWAYS-AVAILABLE PRINT OUTPUT */}
        <div className="po-print-only">{renderPoDocument()}</div>

        {/* Cross-links */}
        <div className="po-no-print" style={{ ...cardStyle, marginTop: '24px' }}>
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
                { href: '/tools/barcode-generator', label: t('linkBarcodeGen') },
                { href: '/tools/percentage-calculator', label: t('linkPercentCalc') },
                { href: '/tools/compound-interest-calculator', label: t('linkCompoundCalc') },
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
                <ArrowRight size={15} color="#2563eb" />
              </Link>
            ))}
          </div>
        </div>

        {/* SEO Content + 10 FAQs */}
        <div className="po-no-print">
          <NextStepTools currentSlug="purchase-order-generator" />
          <ToolSeoContent
            toolSlug="purchase-order-generator"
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
