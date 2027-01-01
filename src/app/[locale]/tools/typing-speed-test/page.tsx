'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  ArrowRight,
  Award,
  Check,
  Clock,
  Code2,
  FileText,
  Globe,
  Keyboard,
  RotateCcw,
  Share2,
  Zap,
} from 'lucide-react';
import {
  buildParagraphText,
  buildWordSequence,
  CODE_SNIPPETS,
  TYPING_BANKS,
  type TypingMode,
} from './typingData';

const DURATIONS = [30, 60, 120, 180, 300] as const;
const BEST_WPM_KEY = 'velnoxlabs_typing_best_wpm_v1';

function getInitialText(locale: string, mode: TypingMode, useEnglish: boolean): string {
  if (mode === 'code') return CODE_SNIPPETS[0];
  const bank = useEnglish ? TYPING_BANKS.en : (TYPING_BANKS[locale] ?? TYPING_BANKS.en);
  if (mode === 'paragraph') return bank.paragraphs[0];
  return [...bank.words, ...bank.words].slice(0, 65).join(' ');
}

function getWpmRankKey(wpm: number): 'beginner' | 'casual' | 'fast' | 'pro' | 'master' {
  if (wpm < 30) return 'beginner';
  if (wpm < 50) return 'casual';
  if (wpm < 75) return 'fast';
  if (wpm < 100) return 'pro';
  return 'master';
}

export default function TypingSpeedTestPage() {
  const t = useTranslations('ToolUI.typingSpeedTest');
  const locale = useLocale();

  const [durationSec, setDurationSec] = useState<number>(60);
  const [mode, setMode] = useState<TypingMode>('words');
  const [useEnglish, setUseEnglish] = useState<boolean>(locale === 'en');

  const [targetText, setTargetText] = useState<string>(() =>
    getInitialText(locale, 'words', locale === 'en')
  );
  const [typed, setTyped] = useState<string>('');
  const [running, setRunning] = useState<boolean>(false);
  const [finished, setFinished] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [bestWpm, setBestWpm] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(BEST_WPM_KEY);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (Number.isFinite(parsed) && parsed > 0) setBestWpm(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const stats = useMemo(() => {
    let correctChars = 0;
    const len = typed.length;
    for (let i = 0; i < len; i++) {
      if (typed[i] === targetText[i]) correctChars++;
    }
    const mistakes = Math.max(0, len - correctChars);
    const accuracy = len > 0 ? Math.round((correctChars / len) * 100) : 100;

    const elapsedSec = running
      ? Math.max(1, durationSec - timeLeft)
      : finished
        ? Math.max(1, durationSec - timeLeft)
        : 0;

    const wpm = elapsedSec > 0 ? Math.round(correctChars / 5 / (elapsedSec / 60)) : 0;
    const rawWpm = elapsedSec > 0 ? Math.round(len / 5 / (elapsedSec / 60)) : 0;
    const cpm = elapsedSec > 0 ? Math.round((correctChars / elapsedSec) * 60) : 0;

    return { correctChars, mistakes, accuracy, wpm, rawWpm, cpm };
  }, [typed, targetText, running, finished, durationSec, timeLeft]);

  const finishTest = useCallback(
    (finalTyped: string, secUsed: number) => {
      setRunning(false);
      setFinished(true);
      let correct = 0;
      for (let i = 0; i < finalTyped.length; i++) {
        if (finalTyped[i] === targetText[i]) correct++;
      }
      const wpm = secUsed > 0 ? Math.round(correct / 5 / (secUsed / 60)) : 0;
      if (wpm > 0) {
        setBestWpm((prev) => {
          const next = Math.max(prev, wpm);
          try {
            localStorage.setItem(BEST_WPM_KEY, String(next));
          } catch {
            // Ignore
          }
          return next;
        });
      }
    },
    [targetText]
  );

  // Countdown tick
  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      const elapsed = Math.floor((performance.now() - startedAtRef.current) / 1000);
      const nextLeft = Math.max(0, durationSec - elapsed);
      setTimeLeft(nextLeft);
      if (nextLeft <= 0) {
        window.clearInterval(interval);
        finishTest(typed, durationSec);
      }
    }, 200);
    return () => window.clearInterval(interval);
  }, [running, durationSec, finishTest, typed]);

  const startFreshTest = useCallback(
    (nextMode: TypingMode = mode, nextDur: number = durationSec, nextEng: boolean = useEnglish) => {
      setRunning(false);
      setFinished(false);
      setTyped('');
      setTimeLeft(nextDur);
      setMode(nextMode);
      setDurationSec(nextDur);
      setUseEnglish(nextEng);

      if (nextMode === 'words') {
        setTargetText(buildWordSequence(locale, nextEng, 75));
      } else if (nextMode === 'paragraph') {
        setTargetText(buildParagraphText(locale, nextEng));
      } else {
        setTargetText(CODE_SNIPPETS[Math.floor(Math.random() * CODE_SNIPPETS.length)]);
      }

      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
    },
    [durationSec, locale, mode, useEnglish]
  );

  const handleTypingChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (finished) return;
    const nextVal = e.target.value;

    if (!running && nextVal.length > 0) {
      startedAtRef.current = performance.now();
      setRunning(true);
    }

    setTyped(nextVal);

    // Auto-append more words if approaching end in 'words' mode while timer is active
    if (mode === 'words' && nextVal.length > targetText.length - 40) {
      setTargetText((prev) => `${prev} ${buildWordSequence(locale, useEnglish, 40)}`);
    } else if (mode !== 'words' && nextVal.length >= targetText.length) {
      const elapsed = Math.max(1, Math.round((performance.now() - startedAtRef.current) / 1000));
      finishTest(nextVal, Math.min(durationSec, elapsed));
    }
  };

  const handleCopyResult = async () => {
    const shareText = t('shareMessage', {
      wpm: stats.wpm,
      acc: stats.accuracy,
    });
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const rankKey = getWpmRankKey(stats.wpm);

  const cardStyle: React.CSSProperties = {
    background: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '18px',
    padding: '24px',
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  // Visible slice window around cursor so long word streams stay centered & fast
  const sliceStart = Math.max(0, typed.length > 140 ? typed.length - 55 : 0);
  const visibleSlice = targetText.slice(sliceStart, sliceStart + 220);

  return (
    <GlobalContainer>
      <div style={{ paddingTop: '36px', paddingBottom: '64px' }}>
        <SectionHeading title={t('title')} subtitle={t('subtitle')} align="center" />

        {/* Controls Strip */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginTop: '24px',
            marginBottom: '18px',
          }}
        >
          {/* Mode Tabs */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {(
              [
                { id: 'words', icon: Zap },
                { id: 'paragraph', icon: FileText },
                { id: 'code', icon: Code2 },
              ] as const
            ).map(({ id, icon: Icon }) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => startFreshTest(id, durationSec, useEnglish)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '9px 14px',
                    borderRadius: '10px',
                    border: active ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                    background: active ? '#2563eb' : 'var(--bg-card)',
                    color: active ? '#ffffff' : 'var(--text-main)',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={15} />
                  {t(`mode_${id}`)}
                </button>
              );
            })}

            {locale !== 'en' && mode !== 'code' && (
              <button
                type="button"
                onClick={() => startFreshTest(mode, durationSec, !useEnglish)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-card)',
                  color: '#34d399',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                <Globe size={15} />
                {useEnglish ? t('langSwitchEnglish') : t('langSwitchNative')}
              </button>
            )}
          </div>

          {/* Duration Pills */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            {DURATIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => startFreshTest(mode, sec, useEnglish)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '10px',
                  border:
                    durationSec === sec ? '1px solid #10b981' : '1px solid var(--border-color)',
                  background: durationSec === sec ? 'rgba(16, 185, 129, 0.16)' : 'var(--bg-card)',
                  color: durationSec === sec ? '#34d399' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                {sec < 60 ? `${sec}s` : `${sec / 60}m`}
              </button>
            ))}

            <button
              type="button"
              onClick={() => startFreshTest(mode, durationSec, useEnglish)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-card)',
                color: 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={14} />
              {t('restartBtn')}
            </button>
          </div>
        </div>

        {/* Live Telemetry Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statWpmLabel')}
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 900, color: '#60a5fa' }}>
              {stats.wpm}
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statAccuracyLabel')}
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 900, color: '#34d399' }}>
              {stats.accuracy}%
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statTimeLabel')}
            </div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '1.65rem',
                fontWeight: 900,
                color: timeLeft <= 10 && running ? '#f87171' : '#fbbf24',
              }}
            >
              <Clock size={18} />
              {formatTimer(timeLeft)}
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statBestLabel')}
            </div>
            <div style={{ fontSize: '1.65rem', fontWeight: 900, color: '#a78bfa' }}>
              {bestWpm > 0 ? `${bestWpm} WPM` : '—'}
            </div>
          </div>
        </div>

        {/* Main Typing Arena */}
        {!finished ? (
          <div
            onClick={() => inputRef.current?.focus()}
            style={{
              ...cardStyle,
              position: 'relative',
              cursor: 'text',
              minHeight: '230px',
            }}
          >
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              {running ? t('typingActiveHint') : t('clickToTypeHint')}
            </div>

            <div
              style={{
                fontFamily: mode === 'code' ? 'monospace' : 'inherit',
                fontSize: '1.32rem',
                lineHeight: 1.75,
                letterSpacing: '0.015em',
                wordBreak: 'break-word',
                userSelect: 'none',
                marginBottom: '16px',
              }}
            >
              {visibleSlice.split('').map((ch, idx) => {
                const absIdx = sliceStart + idx;
                let color = 'var(--text-muted)';
                let bg = 'transparent';
                if (absIdx < typed.length) {
                  if (typed[absIdx] === ch) {
                    color = '#34d399';
                  } else {
                    color = '#f87171';
                    bg = 'rgba(248, 113, 113, 0.22)';
                  }
                } else if (absIdx === typed.length) {
                  color = 'var(--text-main)';
                  bg = 'rgba(59, 130, 246, 0.28)';
                }
                return (
                  <span
                    key={absIdx}
                    style={{
                      color,
                      backgroundColor: bg,
                      borderRadius: '3px',
                      borderBottom: absIdx === typed.length ? '2px solid #60a5fa' : 'none',
                    }}
                  >
                    {ch}
                  </span>
                );
              })}
            </div>

            {/* Mobile + Desktop + IME Friendly Controlled Input Box */}
            <textarea
              ref={inputRef}
              value={typed}
              onChange={handleTypingChange}
              placeholder={t('inputPlaceholder')}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              rows={2}
              style={{
                width: '100%',
                padding: '12px 14px',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-main)',
                color: 'var(--text-main)',
                fontSize: '1rem',
                outline: 'none',
                resize: 'none',
              }}
            />
          </div>
        ) : (
          /* Result Summary Card */
          <div style={{ ...cardStyle, textAlign: 'center', padding: '32px 24px' }}>
            <Award size={44} color="#34d399" style={{ margin: '0 auto 10px auto' }} />
            <div style={{ fontSize: '0.95rem', color: 'var(--text-muted)' }}>
              {t('testCompleteTitle')}
            </div>
            <div style={{ fontSize: '3.2rem', fontWeight: 900, color: '#60a5fa', margin: '4px 0' }}>
              {stats.wpm} WPM
            </div>
            <div
              style={{
                fontSize: '1.1rem',
                fontWeight: 700,
                color: '#34d399',
                marginBottom: '14px',
              }}
            >
              {t(`rank_${rankKey}`)}
            </div>

            <div
              style={{
                display: 'inline-flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '18px',
                padding: '12px 20px',
                borderRadius: '12px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                marginBottom: '20px',
                fontSize: '0.92rem',
              }}
            >
              <span>
                <strong>{t('statAccuracyLabel')}:</strong> {stats.accuracy}%
              </span>
              <span>
                <strong>CPM:</strong> {stats.cpm}
              </span>
              <span>
                <strong>{t('rawWpmLabel')}:</strong> {stats.rawWpm}
              </span>
              <span>
                <strong>{t('mistakesLabel')}:</strong> {stats.mistakes}
              </span>
            </div>

            <div
              style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}
            >
              <button
                type="button"
                onClick={() => startFreshTest(mode, durationSec, useEnglish)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '11px 22px',
                  borderRadius: '12px',
                  border: 'none',
                  background: '#2563eb',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={16} />
                {t('tryAgainBtn')}
              </button>

              <button
                type="button"
                onClick={handleCopyResult}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '11px 20px',
                  borderRadius: '12px',
                  border: '1px solid #3b82f6',
                  background: 'rgba(59, 130, 246, 0.12)',
                  color: copied ? '#34d399' : '#60a5fa',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {copied ? <Check size={16} /> : <Share2 size={16} />}
                {copied ? t('copied') : t('shareResultBtn')}
              </button>
            </div>
          </div>
        )}

        {/* Cross Links */}
        <div
          style={{
            marginTop: '20px',
            padding: '16px 20px',
            borderRadius: '14px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.88rem',
              fontWeight: 600,
            }}
          >
            <Keyboard size={17} color="#60a5fa" />
            <span>{t('crossLinkPrompt')}</span>
          </div>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <Link
              prefetch={false}
              href="/tools/keyboard-tester-online"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.86rem',
                fontWeight: 700,
                color: '#60a5fa',
                textDecoration: 'none',
              }}
            >
              {t('linkKeyboard')} <ArrowRight size={14} />
            </Link>
            <Link
              prefetch={false}
              href="/tools/reaction-time-test"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.86rem',
                fontWeight: 700,
                color: '#34d399',
                textDecoration: 'none',
              }}
            >
              {t('linkReaction')} <ArrowRight size={14} />
            </Link>
            <Link
              prefetch={false}
              href="/tools/cps-test-online"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.86rem',
                fontWeight: 700,
                color: '#fbbf24',
                textDecoration: 'none',
              }}
            >
              {t('linkCps')} <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* WPM Benchmark Table */}
        <div style={{ ...cardStyle, marginTop: '24px' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0 0 14px 0' }}>
            {t('wpmTableTitle')}
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                textAlign: 'left',
                fontSize: '0.92rem',
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <th style={{ padding: '12px' }}>{t('colWpm')}</th>
                  <th style={{ padding: '12px' }}>{t('colLevel')}</th>
                  <th style={{ padding: '12px' }}>{t('colUsage')}</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#94a3b8' }}>
                    &lt; 30 WPM
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('rank_beginner')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('desc_beginner')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#60a5fa' }}>
                    30 – 49 WPM
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('rank_casual')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('desc_casual')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#34d399' }}>
                    50 – 74 WPM
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('rank_fast')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{t('desc_fast')}</td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#a78bfa' }}>
                    75 – 99 WPM
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('rank_pro')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{t('desc_pro')}</td>
                </tr>
                <tr>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#fbbf24' }}>100+ WPM</td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('rank_master')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('desc_master')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* SEO Content & FAQs */}
        <div style={{ marginTop: '28px' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="typing-speed-test"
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
