'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  MousePointerClick,
  Keyboard,
  Zap,
  Trophy,
  RotateCcw,
  Copy,
  Check,
  ArrowRight,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';

type CpsMode = 'left' | 'right' | 'spacebar' | 'double';
type TestState = 'idle' | 'running' | 'finished';

const DURATIONS = [1, 2, 5, 10, 30, 60] as const;
const STORAGE_KEY = 'velnoxlabs_cps_best_v1';

interface AnimalRank {
  key: string;
  emoji: string;
  color: string;
}

function getAnimalRank(cps: number): AnimalRank {
  if (cps >= 14) return { key: 'falcon', emoji: '🦅', color: '#a855f7' };
  if (cps >= 11) return { key: 'cheetah', emoji: '🐆', color: '#ec4899' };
  if (cps >= 8) return { key: 'wolf', emoji: '🐺', color: '#3b82f6' };
  if (cps >= 5) return { key: 'rabbit', emoji: '🐇', color: '#10b981' };
  if (cps >= 3) return { key: 'turtle', emoji: '🐢', color: '#f59e0b' };
  return { key: 'sloth', emoji: '🦥', color: '#94a3b8' };
}

export default function CpsTestOnlinePage() {
  const tUI = useTranslations('ToolUI.cpsTestOnline');
  const locale = useLocale();

  const [mode, setMode] = useState<CpsMode>('left');
  const [duration, setDuration] = useState<number>(5);
  const [testState, setTestState] = useState<TestState>('idle');

  const [clicks, setClicks] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(5);
  const [liveCps, setLiveCps] = useState<number>(0);
  const [bestCps, setBestCps] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  // Double-click glitch metrics
  const [glitchCount, setGlitchCount] = useState<number>(0);
  const [lastIntervalMs, setLastIntervalMs] = useState<number | null>(null);

  // Graph history (instantaneous CPS samples)
  const [graphPoints, setGraphPoints] = useState<number[]>([]);

  const startTimeRef = useRef<number>(0);
  const lastClickTimeRef = useRef<number>(0);
  const clickTimestampsRef = useRef<number[]>([]);
  const clicksRef = useRef<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setBestCps(Number(saved) || 0);
    } catch {
      // Ignore
    }
  }, []);

  const saveBest = useCallback((cps: number) => {
    setBestCps((prev) => {
      const next = Math.max(prev, cps);
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const resetTest = useCallback(
    (nextMode: CpsMode = mode, nextDur: number = duration) => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setMode(nextMode);
      setDuration(nextDur);
      setTestState('idle');
      setClicks(0);
      clicksRef.current = 0;
      setTimeLeft(nextDur);
      setLiveCps(0);
      setGlitchCount(0);
      setLastIntervalMs(null);
      setGraphPoints([]);
      clickTimestampsRef.current = [];
      lastClickTimeRef.current = 0;
    },
    [mode, duration]
  );

  // Draw live CPS graph
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Baseline
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h - 14);
    ctx.lineTo(w, h - 14);
    ctx.stroke();

    if (graphPoints.length < 2) return;
    const maxVal = Math.max(12, ...graphPoints);

    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    graphPoints.forEach((val, idx) => {
      const x = (idx / Math.max(1, graphPoints.length - 1)) * w;
      const y = h - 14 - (val / maxVal) * (h - 26);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }, [graphPoints]);

  const tick = useCallback(() => {
    const now = performance.now();
    const elapsedSec = (now - startTimeRef.current) / 1000;
    const remaining = Math.max(0, duration - elapsedSec);
    setTimeLeft(remaining);

    // Instantaneous CPS over last 1000ms
    const recent = clickTimestampsRef.current.filter((t) => now - t <= 1000);
    clickTimestampsRef.current = recent;
    const avgCps = elapsedSec > 0.1 ? clicksRef.current / elapsedSec : clicksRef.current;
    setLiveCps(Number(avgCps.toFixed(2)));
    setGraphPoints((prev) => [...prev.slice(-60), recent.length]);

    if (remaining <= 0) {
      setTestState('finished');
      const finalCps = Number((clicksRef.current / duration).toFixed(2));
      setLiveCps(finalCps);
      if (mode !== 'double') {
        saveBest(finalCps);
      }
      rafRef.current = null;
      return;
    }

    rafRef.current = requestAnimationFrame(tick);
  }, [duration, mode, saveBest]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const registerHit = useCallback(() => {
    if (testState === 'finished') return;

    const now = performance.now();
    if (testState === 'idle') {
      startTimeRef.current = now;
      setTestState('running');
      rafRef.current = requestAnimationFrame(tick);
    }

    if (lastClickTimeRef.current > 0) {
      const diff = Math.round(now - lastClickTimeRef.current);
      setLastIntervalMs(diff);
      if (diff < 80) {
        setGlitchCount((g) => g + 1);
      }
    }
    lastClickTimeRef.current = now;

    clicksRef.current += 1;
    setClicks(clicksRef.current);
    clickTimestampsRef.current.push(now);
  }, [testState, tick]);

  // Spacebar listener
  useEffect(() => {
    if (mode !== 'spacebar') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        registerHit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, registerHit]);

  const finalCps = useMemo(() => {
    if (testState === 'finished') return Number((clicks / duration).toFixed(2));
    return liveCps;
  }, [testState, clicks, duration, liveCps]);

  const animal = useMemo(() => getAnimalRank(finalCps), [finalCps]);

  const handleShare = async () => {
    const text = `⚡ VelnoxLabs CPS Test: ${finalCps} CPS (${clicks} clicks in ${duration}s) — ${animal.emoji} ${tUI(`rank_${animal.key}`)}\nhttps://www.velnoxlabs.com/tools/cps-test-online`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '940px',
          margin: '0 auto',
        }}
      >
        <SectionHeading title={tUI('title')} subtitle={tUI('subtitle')} />

        {/* Top Bar: Mode Tabs + Duration Selector */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '10px 14px',
            borderRadius: '14px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            marginBottom: '12px',
          }}
        >
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {(
              [
                { id: 'left', icon: MousePointerClick },
                { id: 'right', icon: MousePointerClick },
                { id: 'spacebar', icon: Keyboard },
                { id: 'double', icon: AlertTriangle },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => resetTest(m.id, duration)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 12px',
                    borderRadius: '10px',
                    border: mode === m.id ? '1px solid #3b82f6' : '1px solid #475569',
                    background: mode === m.id ? '#2563eb' : 'transparent',
                    color: mode === m.id ? '#ffffff' : 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={14} />
                  {tUI(`mode_${m.id}`)}
                </button>
              );
            })}
          </div>

          {/* Duration Pills */}
          <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
            {DURATIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => resetTest(mode, d)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '999px',
                  border: duration === d ? '1px solid #10b981' : '1px solid #475569',
                  background: duration === d ? '#059669' : 'transparent',
                  color: duration === d ? '#ffffff' : 'var(--text-main)',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {d}s
              </button>
            ))}
          </div>
        </div>

        {/* Live Stats Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '8px',
            marginBottom: '12px',
          }}
        >
          <div
            style={{
              padding: '10px',
              borderRadius: '12px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.72rem', opacity: 0.75 }}>{tUI('statTimer')}</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{timeLeft.toFixed(1)}s</div>
          </div>
          <div
            style={{
              padding: '10px',
              borderRadius: '12px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.72rem', opacity: 0.75 }}>{tUI('statClicks')}</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800 }}>{clicks}</div>
          </div>
          <div
            style={{
              padding: '10px',
              borderRadius: '12px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.72rem', opacity: 0.75 }}>{tUI('statCps')}</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#3b82f6' }}>{finalCps}</div>
          </div>
          <div
            style={{
              padding: '10px',
              borderRadius: '12px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.72rem', opacity: 0.75 }}>{tUI('statBest')}</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#f59e0b' }}>
              <Trophy size={14} style={{ display: 'inline', marginRight: '4px' }} />
              {bestCps}
            </div>
          </div>
        </div>

        {/* Main Interactive Arena + Live Graph */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '12px',
          }}
        >
          {/* Click / Tap Arena */}
          {testState === 'finished' ? (
            <div
              style={{
                borderRadius: '16px',
                background: 'var(--bg-card)',
                border: `2px solid ${animal.color}`,
                padding: '22px 16px',
                minHeight: '250px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                gap: '10px',
              }}
            >
              <div style={{ fontSize: '3rem', lineHeight: 1 }}>{animal.emoji}</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: animal.color }}>
                {tUI(`rank_${animal.key}`)}
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                {finalCps} CPS ({clicks} / {duration}s)
              </div>
              <p style={{ margin: 0, fontSize: '0.84rem', opacity: 0.8, maxWidth: '360px' }}>
                {mode === 'double'
                  ? `${tUI('doubleGlitchResult')}: ${glitchCount}`
                  : tUI(`rankDesc_${animal.key}`)}
              </p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => resetTest(mode, duration)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '9px 18px',
                    borderRadius: '10px',
                    border: 'none',
                    background: '#2563eb',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                  }}
                >
                  <RotateCcw size={15} />
                  {tUI('tryAgainBtn')}
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '9px 16px',
                    borderRadius: '10px',
                    border: '1px solid #475569',
                    background: 'transparent',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                  }}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {copied ? tUI('copied') : tUI('shareBtn')}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onPointerDown={(e) => {
                if (mode === 'right') {
                  if (e.button === 2) registerHit();
                  return;
                }
                if (mode === 'spacebar') return;
                if (e.button === 0 || e.pointerType === 'touch') {
                  registerHit();
                }
              }}
              onContextMenu={(e) => {
                if (mode === 'right') e.preventDefault();
              }}
              style={{
                borderRadius: '16px',
                background:
                  testState === 'running' ? 'rgba(59, 130, 246, 0.16)' : 'rgba(15, 23, 42, 0.35)',
                border: testState === 'running' ? '2px solid #3b82f6' : '2px dashed #475569',
                minHeight: '250px',
                padding: '24px 16px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                color: 'var(--text-main)',
                cursor: mode === 'spacebar' ? 'default' : 'pointer',
                touchAction: 'manipulation',
                userSelect: 'none',
                WebkitTapHighlightColor: 'transparent',
              }}
            >
              <Zap size={38} color={testState === 'running' ? '#3b82f6' : '#94a3b8'} />
              <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                {testState === 'idle' ? tUI(`arenaStart_${mode}`) : tUI('arenaKeepGoing')}
              </div>
              <div style={{ fontSize: '0.84rem', opacity: 0.78 }}>
                {mode === 'double' && lastIntervalMs !== null
                  ? `${tUI('lastIntervalLabel')}: ${lastIntervalMs} ms (${tUI('glitchesLabel')}: ${glitchCount})`
                  : tUI(`arenaHint_${mode}`)}
              </div>
            </button>
          )}

          {/* Right: Live CPS Graph + Animal Rank Scale */}
          <div
            style={{
              borderRadius: '16px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              padding: '14px 16px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '8px' }}>
                {tUI('graphTitle')}
              </div>
              <canvas
                ref={canvasRef}
                width={420}
                height={130}
                style={{
                  width: '100%',
                  height: '130px',
                  borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.45)',
                  border: '1px solid #475569',
                }}
              />
            </div>

            <div
              style={{
                fontSize: '0.78rem',
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '6px',
              }}
            >
              <span>🦥 &lt;3 CPS</span>
              <span>🐢 3–5 CPS</span>
              <span>🐇 5–8 CPS</span>
              <span>🐺 8–11 CPS</span>
              <span>🐆 11–14 CPS</span>
              <span>🦅 14+ CPS</span>
            </div>
          </div>
        </div>

        {/* Cross-link strip to Brain Games Online */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginTop: '12px',
            padding: '10px 14px',
            borderRadius: '12px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            fontSize: '0.85rem',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: 0.85 }}>
            <Sparkles size={15} color="#3b82f6" />
            {tUI('crossPromoText')}
          </span>
          <Link
            prefetch={false}
            href={`/${locale}/tools/brain-games-online`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              color: '#3b82f6',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            {tUI('crossPromoCta')}
            <ArrowRight size={14} />
          </Link>
        </div>

        <div style={{ marginTop: 'var(--space-10)' }}>
          <NextStepTools currentSlug="cps-test-online" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="cps-test-online"
            toolName={tUI('title')}
            description={tUI('subtitle')}
            customAbout={tUI('aboutText')}
            customFeatures={[tUI('feature1'), tUI('feature2'), tUI('feature3'), tUI('feature4')]}
            customSteps={[
              { title: tUI('step1Title'), body: tUI('step1Body') },
              { title: tUI('step2Title'), body: tUI('step2Body') },
              { title: tUI('step3Title'), body: tUI('step3Body') },
            ]}
            customFaqs={[
              { q: tUI('faq1Q'), a: tUI('faq1A') },
              { q: tUI('faq2Q'), a: tUI('faq2A') },
              { q: tUI('faq3Q'), a: tUI('faq3A') },
            ]}
          />
        </div>
      </div>
    </GlobalContainer>
  );
}
