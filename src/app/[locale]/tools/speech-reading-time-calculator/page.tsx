'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  PACE_PRESETS,
  analyzeTextMetrics,
  buildScriptCheckpoints,
  calculateBookPlan,
  computeTargetWordBudget,
  estimateDurationSeconds,
  formatDurationReadable,
  getSampleSpeechText,
  isBuiltInSampleText,
  type SpeechPacePresetId,
} from './speechEngine';
import {
  BookOpen,
  Check,
  Clock,
  Copy,
  FileSpreadsheet,
  Mic,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

async function safeCopy(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
  }
  if (typeof document === 'undefined') return false;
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

function csvSafeCell(v: string): string {
  const s = String(v);
  const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${guarded.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: string[][], filename: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const content = '\uFEFF' + rows.map((r) => r.map(csvSafeCell).join(',')).join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const cardStyle: React.CSSProperties = {
  padding: '18px',
  borderRadius: '14px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 11px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.9rem',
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

const btnSecondary: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '8px 12px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.82rem',
  fontWeight: 600,
  cursor: 'pointer',
};

type ModeTab = 'text' | 'budget' | 'book';

export default function SpeechReadingTimeCalculatorPage() {
  const t = useTranslations('ToolUI.speechReadingTime');
  const locale = useLocale();

  const [tab, setTab] = useState<ModeTab>('text');
  const [text, setText] = useState<string>(() => getSampleSpeechText(locale));
  const [wpm, setWpm] = useState<number>(130);
  const [pauseBuffer, setPauseBuffer] = useState<boolean>(true);
  const [targetMinutes, setTargetMinutes] = useState<number>(5);
  const [bookPages, setBookPages] = useState<number>(300);
  const [wordsPerPage, setWordsPerPage] = useState<number>(275);
  const [bookWpm, setBookWpm] = useState<number>(238);
  const [dailyMin, setDailyMin] = useState<number>(30);
  const [finishDateStr, setFinishDateStr] = useState<string>('—');
  const [copied, setCopied] = useState<boolean>(false);

  const metrics = useMemo(() => analyzeTextMetrics(text), [text]);
  const bufferPct = pauseBuffer ? 8 : 0;

  const speakSec = useMemo(
    () => estimateDurationSeconds(metrics.words, wpm, bufferPct),
    [metrics.words, wpm, bufferPct]
  );
  const silentSec = useMemo(() => estimateDurationSeconds(metrics.words, 238, 0), [metrics.words]);
  const checkpoints = useMemo(
    () => buildScriptCheckpoints(text, wpm, bufferPct),
    [text, wpm, bufferPct]
  );
  const wordBudget = useMemo(
    () => computeTargetWordBudget(targetMinutes, bufferPct),
    [targetMinutes, bufferPct]
  );
  const bookPlan = useMemo(
    () => calculateBookPlan(bookPages, wordsPerPage, bookWpm, dailyMin),
    [bookPages, wordsPerPage, bookWpm, dailyMin]
  );

  useEffect(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + Math.max(0, bookPlan.daysToFinish - 1));
    setFinishDateStr(dt.toISOString().slice(0, 10));
  }, [bookPlan.daysToFinish]);

  useEffect(() => {
    setText((prev) => (isBuiltInSampleText(prev) ? getSampleSpeechText(locale) : prev));
  }, [locale]);

  const paceLabel = (id: SpeechPacePresetId) => {
    switch (id) {
      case 'slow':
        return t('paceSlow');
      case 'clear':
        return t('paceClear');
      case 'conversational':
        return t('paceConv');
      case 'fast':
        return t('paceFast');
      case 'silent':
        return t('paceSilent');
      default:
        return t('paceSpeed');
    }
  };

  const handleLoadExample = () => {
    setText(getSampleSpeechText(locale));
    setWpm(130);
    setPauseBuffer(true);
    setTargetMinutes(10);
    setBookPages(320);
    setDailyMin(30);
  };

  const handleReset = () => {
    setText('');
    setWpm(130);
    setPauseBuffer(false);
    setTargetMinutes(5);
    setBookPages(250);
    setWordsPerPage(275);
    setBookWpm(238);
    setDailyMin(30);
  };

  const handleCopyReport = async () => {
    const lines = [
      t('title'),
      `${t('wordsLabel')}: ${metrics.words}`,
      `${t('speakingTimeLabel')} (${wpm} WPM): ${formatDurationReadable(speakSec)}`,
      `${t('silentTimeLabel')} (238 WPM): ${formatDurationReadable(silentSec)}`,
      `${t('sentencesLabel')}: ${metrics.sentences} | ${t('paragraphsLabel')}: ${metrics.paragraphs}`,
    ];
    const ok = await safeCopy(lines.join('\n'));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportCsv = () => {
    const rows: string[][] = [
      ['Minute', 'Word Start', 'Word End', 'Preview'],
      ...checkpoints.map((c) => [
        String(c.minute),
        String(c.wordStart),
        String(c.wordEnd),
        c.preview,
      ]),
    ];
    downloadCsv(rows, 'speech-pacing-outline.csv');
  };

  return (
    <GlobalContainer>
      <style>{`
        .sr-wrap { max-width: 1060px; margin: 0 auto; padding: 20px 12px 48px; }
        .sr-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
        .sr-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; }
        .sr-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
        .sr-table th, .sr-table td { padding: 8px 10px; border-bottom: 1px solid var(--border-color); text-align: left; }
        @media (max-width: 780px) {
          .sr-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .sr-grid-2 { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="sr-wrap">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          <div>
            <h1
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: 'clamp(1.4rem, 2.5vw, 1.95rem)',
                fontWeight: 800,
                color: 'var(--text-main)',
                margin: '0 0 6px',
              }}
            >
              <Mic size={26} color="#10b981" aria-hidden="true" />
              {t('title')}
            </h1>
            <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--text-muted)' }}>
              {t('subtitle')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={handleLoadExample} style={btnSecondary}>
              <Sparkles size={14} color="#10b981" aria-hidden="true" />
              {t('loadExample')}
            </button>
            <button type="button" onClick={handleReset} style={btnSecondary}>
              <RotateCcw size={14} aria-hidden="true" />
              {t('reset')}
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
          {(
            [
              { id: 'text', label: t('tabText'), icon: Mic },
              { id: 'budget', label: t('tabBudget'), icon: Clock },
              { id: 'book', label: t('tabBook'), icon: BookOpen },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              style={{
                ...btnSecondary,
                backgroundColor: tab === id ? '#10b981' : 'var(--bg-card)',
                color: tab === id ? '#fff' : 'var(--text-main)',
                borderColor: tab === id ? '#10b981' : 'var(--border-color)',
              }}
            >
              <Icon size={15} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>

        {/* Tab 1: Script Analyzer */}
        {tab === 'text' && (
          <>
            <div style={{ ...cardStyle, marginBottom: '16px' }}>
              <label htmlFor="sr-textarea" style={labelStyle}>
                {t('inputLabel')}
              </label>
              <textarea
                id="sr-textarea"
                rows={8}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t('inputPlaceholder')}
                style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.55 }}
              />

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '8px',
                  marginTop: '12px',
                }}
              >
                {PACE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setWpm(p.wpm)}
                    style={{
                      ...btnSecondary,
                      padding: '5px 9px',
                      fontSize: '0.75rem',
                      borderColor: wpm === p.wpm ? '#10b981' : 'var(--border-color)',
                      backgroundColor: wpm === p.wpm ? 'rgba(16,185,129,0.12)' : 'var(--bg-page)',
                    }}
                  >
                    {paceLabel(p.id)} ({p.wpm})
                  </button>
                ))}
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  marginTop: '12px',
                }}
              >
                <div style={{ flex: '1 1 260px' }}>
                  <label htmlFor="sr-wpm" style={labelStyle}>
                    {t('wpmLabel')}:{' '}
                    <strong style={{ color: 'var(--text-main)' }}>{wpm} WPM</strong>
                  </label>
                  <input
                    id="sr-wpm"
                    type="range"
                    min={80}
                    max={450}
                    step={5}
                    value={wpm}
                    onChange={(e) => setWpm(Number(e.target.value))}
                    style={{ width: '100%', accentColor: '#10b981' }}
                  />
                </div>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.82rem',
                    color: 'var(--text-main)',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={pauseBuffer}
                    onChange={(e) => setPauseBuffer(e.target.checked)}
                    style={{ accentColor: '#10b981' }}
                  />
                  {t('pauseBufferLabel')}
                </label>
              </div>
            </div>

            <div className="sr-stats" style={{ marginBottom: '16px' }}>
              <div
                style={{
                  ...cardStyle,
                  textAlign: 'center',
                  borderColor: 'rgba(16,185,129,0.4)',
                  backgroundColor: 'rgba(16,185,129,0.08)',
                }}
              >
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {t('speakingTimeLabel')}
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#059669' }}>
                  {formatDurationReadable(speakSec)}
                </div>
              </div>
              <div style={{ ...cardStyle, textAlign: 'center' }}>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {t('silentTimeLabel')}
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  {formatDurationReadable(silentSec)}
                </div>
              </div>
              <div style={{ ...cardStyle, textAlign: 'center' }}>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {t('wordsLabel')}
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  {metrics.words}
                </div>
              </div>
              <div style={{ ...cardStyle, textAlign: 'center' }}>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  {t('charsLabel')}
                </div>
                <div style={{ fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  {metrics.characters}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  {metrics.sentences} {t('sentencesLabel')} · {metrics.paragraphs}{' '}
                  {t('paragraphsLabel')}
                </div>
              </div>
            </div>

            <div style={{ ...cardStyle, marginBottom: '16px' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                  marginBottom: '10px',
                }}
              >
                <h2
                  style={{
                    fontSize: '1rem',
                    fontWeight: 700,
                    margin: 0,
                    color: 'var(--text-main)',
                  }}
                >
                  {t('checkpointsTitle')}
                </h2>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={handleCopyReport} style={btnSecondary}>
                    {copied ? (
                      <Check size={14} color="#10b981" aria-hidden="true" />
                    ) : (
                      <Copy size={14} aria-hidden="true" />
                    )}
                    {copied ? t('copied') : t('copyReport')}
                  </button>
                  <button type="button" onClick={handleExportCsv} style={btnSecondary}>
                    <FileSpreadsheet size={14} color="#10b981" aria-hidden="true" />
                    {t('exportCsv')}
                  </button>
                </div>
              </div>
              {checkpoints.length === 0 ? (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                  {t('emptyCheckpoints')}
                </p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="sr-table">
                    <thead>
                      <tr>
                        <th>{t('minCol')}</th>
                        <th>{t('wordsLabel')}</th>
                        <th>{t('previewCol')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {checkpoints.map((cp) => (
                        <tr key={cp.minute}>
                          <td style={{ fontWeight: 700, color: '#059669', whiteSpace: 'nowrap' }}>
                            {cp.minute}:00
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            {cp.wordStart}–{cp.wordEnd}
                          </td>
                          <td style={{ color: 'var(--text-muted)' }}>{cp.preview}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {/* Tab 2: Target Time → Word Budget */}
        {tab === 'budget' && (
          <div style={{ ...cardStyle, marginBottom: '16px' }}>
            <h2
              style={{
                fontSize: '1rem',
                fontWeight: 700,
                margin: '0 0 12px',
                color: 'var(--text-main)',
              }}
            >
              {t('budgetTitle')}
            </h2>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '10px',
                marginBottom: '14px',
              }}
            >
              <div style={{ width: '160px' }}>
                <label htmlFor="sr-target-min" style={labelStyle}>
                  {t('targetMinutesLabel')}
                </label>
                <input
                  id="sr-target-min"
                  type="number"
                  min={0.5}
                  max={180}
                  step={0.5}
                  value={targetMinutes}
                  onChange={(e) => setTargetMinutes(Number(e.target.value) || 0)}
                  style={inputStyle}
                />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', paddingTop: '18px' }}>
                {[1, 3, 5, 10, 15, 20, 45].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTargetMinutes(m)}
                    style={{ ...btnSecondary, padding: '6px 10px', fontSize: '0.78rem' }}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
            <div className="sr-stats">
              {[
                { label: t('paceSlow'), words: wordBudget.slow, wpmVal: 110 },
                { label: t('paceClear'), words: wordBudget.clear, wpmVal: 130 },
                { label: t('paceConv'), words: wordBudget.conversational, wpmVal: 150 },
                { label: t('paceFast'), words: wordBudget.fast, wpmVal: 180 },
              ].map((b) => (
                <div
                  key={b.wpmVal}
                  style={{
                    padding: '14px',
                    borderRadius: '11px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {b.label} ({b.wpmVal})
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#059669' }}>
                    {b.words}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {t('wordsLabel')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Book Pages Plan */}
        {tab === 'book' && (
          <div className="sr-grid-2" style={{ marginBottom: '16px' }}>
            <div style={cardStyle}>
              <h2
                style={{
                  fontSize: '1rem',
                  fontWeight: 700,
                  margin: '0 0 12px',
                  color: 'var(--text-main)',
                }}
              >
                {t('bookInputsTitle')}
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label htmlFor="sr-pages" style={labelStyle}>
                    {t('pagesLabel')}
                  </label>
                  <input
                    id="sr-pages"
                    type="number"
                    min={1}
                    value={bookPages}
                    onChange={(e) => setBookPages(Number(e.target.value) || 0)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="sr-wpp" style={labelStyle}>
                    {t('wordsPerPageLabel')}
                  </label>
                  <input
                    id="sr-wpp"
                    type="number"
                    min={50}
                    value={wordsPerPage}
                    onChange={(e) => setWordsPerPage(Number(e.target.value) || 275)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="sr-bwpm" style={labelStyle}>
                    {t('readingWpmLabel')}
                  </label>
                  <input
                    id="sr-bwpm"
                    type="number"
                    min={60}
                    value={bookWpm}
                    onChange={(e) => setBookWpm(Number(e.target.value) || 238)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label htmlFor="sr-daily" style={labelStyle}>
                    {t('dailyMinLabel')}
                  </label>
                  <input
                    id="sr-daily"
                    type="number"
                    min={5}
                    value={dailyMin}
                    onChange={(e) => setDailyMin(Number(e.target.value) || 30)}
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>
            <div style={cardStyle}>
              <h2
                style={{
                  fontSize: '1rem',
                  fontWeight: 700,
                  margin: '0 0 12px',
                  color: 'var(--text-main)',
                }}
              >
                {t('bookResultsTitle')}
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'rgba(16,185,129,0.1)',
                    border: '1px solid rgba(16,185,129,0.35)',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {t('totalTimeLabel')}
                  </div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#059669' }}>
                    {formatDurationReadable(bookPlan.totalMinutes * 60)}
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {t('daysToFinishLabel')}
                  </div>
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {bookPlan.daysToFinish}
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {t('pagesPerHourLabel')}
                  </div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {bookPlan.pagesPerHour.toFixed(1)}
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-page)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {t('finishDateLabel')}
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    {finishDateStr}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <NextStepTools currentSlug="speech-reading-time-calculator" />
        <ToolSeoContent
          toolSlug="speech-reading-time-calculator"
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
            { q: t('faq5Q'), a: t('faq5A') },
            { q: t('faq6Q'), a: t('faq6A') },
            { q: t('faq7Q'), a: t('faq7A') },
            { q: t('faq8Q'), a: t('faq8A') },
          ]}
          includeBreadcrumb
        />
      </div>
    </GlobalContainer>
  );
}
