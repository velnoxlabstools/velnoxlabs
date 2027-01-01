'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  Crosshair,
  Flag,
  RotateCcw,
  Share2,
  Trophy,
  Volume2,
  Zap,
} from 'lucide-react';

type ReflexMode = 'visual' | 'f1' | 'sound' | 'aim';
type ReflexPhase = 'idle' | 'waiting' | 'go' | 'result' | 'tooEarly' | 'summary';
type AimDifficulty = 'standard' | 'sniper' | 'giant';

interface AimTargetPos {
  xPct: number;
  yPct: number;
}

const TOTAL_ROUNDS = 5;
const AIM_TOTAL_TARGETS = 20;
const BEST_STORAGE_KEY = 'velnoxlabs_reaction_best_v1';

const AIM_SIZES: Record<AimDifficulty, number> = {
  standard: 52,
  sniper: 32,
  giant: 68,
};

function getRankTier(ms: number): {
  key: 'pro' | 'fast' | 'average' | 'casual';
  color: string;
} {
  if (ms < 180) return { key: 'pro', color: '#a78bfa' };
  if (ms < 220) return { key: 'fast', color: '#34d399' };
  if (ms < 280) return { key: 'average', color: '#60a5fa' };
  return { key: 'casual', color: '#fbbf24' };
}

function randomTargetPos(): AimTargetPos {
  return {
    xPct: Math.round(10 + Math.random() * 80),
    yPct: Math.round(14 + Math.random() * 72),
  };
}

function playBeepTone(audioCtxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new Ctx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
  } catch {
    // Ignore blocked audio context errors cleanly
  }
}

export default function ReactionTimeTestPage() {
  const t = useTranslations('ToolUI.reactionTimeTest');

  const [mode, setMode] = useState<ReflexMode>('visual');
  const [phase, setPhase] = useState<ReflexPhase>('idle');
  const [f1LitLights, setF1LitLights] = useState<number>(0);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [roundTimes, setRoundTimes] = useState<number[]>([]);
  const [bestVisualMs, setBestVisualMs] = useState<number | null>(null);

  // Aim Trainer state
  const [aimDiff, setAimDiff] = useState<AimDifficulty>('standard');
  const [aimRunning, setAimRunning] = useState(false);
  const [aimFinished, setAimFinished] = useState(false);
  const [aimHits, setAimHits] = useState(0);
  const [aimMisses, setAimMisses] = useState(0);
  const [aimTarget, setAimTarget] = useState<AimTargetPos>({ xPct: 50, yPct: 50 });
  const [aimTimes, setAimTimes] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);

  const timersRef = useRef<number[]>([]);
  const goStartTimeRef = useRef<number>(0);
  const aimSpawnTimeRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(BEST_STORAGE_KEY);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (Number.isFinite(parsed) && parsed > 50) setBestVisualMs(parsed);
      }
    } catch {
      // Ignore storage failures
    }
    return () => {
      clearAllTimers();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
      }
    };
  }, [clearAllTimers]);

  const updateBestMs = useCallback((ms: number) => {
    setBestVisualMs((prev) => {
      const next = prev === null ? ms : Math.min(prev, ms);
      try {
        localStorage.setItem(BEST_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  }, []);

  const startReflexRound = useCallback(
    (activeMode: ReflexMode = mode) => {
      clearAllTimers();
      setLastMs(null);
      setPhase('waiting');

      if (activeMode === 'f1') {
        setF1LitLights(0);
        // Light up 5 F1 red light pods every 650ms, then random 800-3200ms hold
        for (let i = 1; i <= 5; i++) {
          const tId = window.setTimeout(() => {
            setF1LitLights(i);
          }, i * 650);
          timersRef.current.push(tId);
        }
        const lightsOutDelay = 5 * 650 + 800 + Math.random() * 2400;
        const goId = window.setTimeout(() => {
          setF1LitLights(0);
          goStartTimeRef.current = performance.now();
          setPhase('go');
        }, lightsOutDelay);
        timersRef.current.push(goId);
        return;
      }

      const delay = 1400 + Math.random() * 3100;
      const goId = window.setTimeout(() => {
        if (activeMode === 'sound') {
          playBeepTone(audioCtxRef);
        }
        goStartTimeRef.current = performance.now();
        setPhase('go');
      }, delay);
      timersRef.current.push(goId);
    },
    [clearAllTimers, mode]
  );

  const handleArenaPress = useCallback(() => {
    if (mode === 'aim') return;

    if (mode === 'sound' && (phase === 'idle' || phase === 'result' || phase === 'tooEarly')) {
      // Prime Web Audio context inside direct user gesture
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (Ctx && (!audioCtxRef.current || audioCtxRef.current.state === 'closed')) {
          audioCtxRef.current = new Ctx();
        }
        if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
          void audioCtxRef.current.resume();
        }
      } catch {
        // Ignore
      }
    }

    if (phase === 'idle') {
      setRoundTimes([]);
      startReflexRound(mode);
      return;
    }

    if (phase === 'waiting') {
      clearAllTimers();
      setF1LitLights(0);
      setPhase('tooEarly');
      return;
    }

    if (phase === 'go') {
      const elapsed = Math.max(1, Math.round(performance.now() - goStartTimeRef.current));
      setLastMs(elapsed);
      updateBestMs(elapsed);
      setRoundTimes((prev) => {
        const updated = [...prev, elapsed];
        setPhase(updated.length >= TOTAL_ROUNDS ? 'summary' : 'result');
        return updated;
      });
      return;
    }

    if (phase === 'result' || phase === 'tooEarly') {
      startReflexRound(mode);
      return;
    }

    if (phase === 'summary') {
      setRoundTimes([]);
      startReflexRound(mode);
    }
  }, [clearAllTimers, mode, phase, startReflexRound, updateBestMs]);

  const handleModeSwitch = (nextMode: ReflexMode) => {
    clearAllTimers();
    setMode(nextMode);
    setPhase('idle');
    setF1LitLights(0);
    setLastMs(null);
    setRoundTimes([]);
    setAimRunning(false);
    setAimFinished(false);
    setAimHits(0);
    setAimMisses(0);
    setAimTimes([]);
  };

  // Spacebar support for visual, F1, and sound modes
  useEffect(() => {
    if (mode === 'aim') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
        e.preventDefault();
        handleArenaPress();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleArenaPress, mode]);

  // Aim Trainer handlers
  const startAimDrill = () => {
    setAimRunning(true);
    setAimFinished(false);
    setAimHits(0);
    setAimMisses(0);
    setAimTimes([]);
    setAimTarget(randomTargetPos());
    aimSpawnTimeRef.current = performance.now();
  };

  const handleTargetHit = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!aimRunning) return;
    const reaction = Math.max(1, Math.round(performance.now() - aimSpawnTimeRef.current));
    const nextTimes = [...aimTimes, reaction];
    const nextHits = aimHits + 1;
    setAimTimes(nextTimes);
    setAimHits(nextHits);

    if (nextHits >= AIM_TOTAL_TARGETS) {
      setAimRunning(false);
      setAimFinished(true);
    } else {
      setAimTarget(randomTargetPos());
      aimSpawnTimeRef.current = performance.now();
    }
  };

  const handleArenaMiss = () => {
    if (!aimRunning) return;
    setAimMisses((m) => m + 1);
  };

  const avgMs =
    roundTimes.length > 0
      ? Math.round(roundTimes.reduce((sum, v) => sum + v, 0) / roundTimes.length)
      : null;

  const aimAvgMs =
    aimTimes.length > 0
      ? Math.round(aimTimes.reduce((sum, v) => sum + v, 0) / aimTimes.length)
      : null;
  const aimBestMs = aimTimes.length > 0 ? Math.min(...aimTimes) : null;
  const aimAccuracy =
    aimHits + aimMisses > 0 ? Math.round((aimHits / (aimHits + aimMisses)) * 100) : 100;

  const activeMetric = mode === 'aim' ? aimAvgMs : (avgMs ?? lastMs);
  const activeRank = activeMetric !== null ? getRankTier(activeMetric) : null;

  const handleCopyChallenge = async () => {
    const scoreStr =
      mode === 'aim' && aimAvgMs !== null
        ? `${aimAvgMs} ms (${aimAccuracy}% ${t('accuracyLabel')})`
        : activeMetric !== null
          ? `${activeMetric} ms`
          : '0 ms';
    const text = t('shareMessage', {
      score: scoreStr,
      mode: t(`mode_${mode}`),
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  // Visual theme of reflex arena
  const getArenaColors = () => {
    if (phase === 'waiting') {
      return { bg: '#b91c1c', border: '#ef4444', text: '#ffffff' };
    }
    if (phase === 'go') {
      if (mode === 'sound') {
        return { bg: '#0284c7', border: '#38bdf8', text: '#ffffff' };
      }
      return { bg: '#15803d', border: '#22c55e', text: '#ffffff' };
    }
    if (phase === 'tooEarly') {
      return { bg: '#b45309', border: '#f59e0b', text: '#ffffff' };
    }
    return { bg: 'var(--bg-card)', border: 'var(--border-color)', text: 'var(--text-main)' };
  };

  const arenaColors = getArenaColors();

  const cardStyle: React.CSSProperties = {
    background: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: '18px',
    padding: '24px',
  };

  return (
    <GlobalContainer>
      <div style={{ paddingTop: '36px', paddingBottom: '64px' }}>
        <SectionHeading title={t('title')} subtitle={t('subtitle')} align="center" />

        {/* Mode Switcher */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '10px',
            marginTop: '24px',
            marginBottom: '20px',
          }}
        >
          {(
            [
              { id: 'visual', icon: Zap },
              { id: 'f1', icon: Flag },
              { id: 'sound', icon: Volume2 },
              { id: 'aim', icon: Crosshair },
            ] as const
          ).map(({ id, icon: Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleModeSwitch(id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 18px',
                  borderRadius: '12px',
                  border: active ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                  background: active ? '#2563eb' : 'var(--bg-card)',
                  color: active ? '#ffffff' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  cursor: 'pointer',
                }}
              >
                <Icon size={16} />
                {t(`mode_${id}`)}
              </button>
            );
          })}
        </div>

        {/* Live Stats Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '12px',
            marginBottom: '20px',
          }}
        >
          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {mode === 'aim' ? t('aimAvgLabel') : t('lastResultLabel')}
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#60a5fa' }}>
              {mode === 'aim'
                ? aimAvgMs !== null
                  ? `${aimAvgMs} ms`
                  : '—'
                : lastMs !== null
                  ? `${lastMs} ms`
                  : '—'}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {mode === 'aim' ? t('accuracyLabel') : t('sessionAvgLabel')}
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#34d399' }}>
              {mode === 'aim' ? `${aimAccuracy}%` : avgMs !== null ? `${avgMs} ms` : '—'}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('bestScoreLabel')}
            </div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fbbf24' }}>
              {mode === 'aim'
                ? aimBestMs !== null
                  ? `${aimBestMs} ms`
                  : '—'
                : bestVisualMs !== null
                  ? `${bestVisualMs} ms`
                  : '—'}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t('rankLabel')}</div>
            <div
              style={{
                fontSize: '1.15rem',
                fontWeight: 800,
                color: activeRank ? activeRank.color : 'var(--text-muted)',
                marginTop: '4px',
              }}
            >
              {activeRank ? t(`tier_${activeRank.key}`) : '—'}
            </div>
          </div>
        </div>

        {/* Interactive Arena */}
        {mode !== 'aim' ? (
          <div
            role="button"
            tabIndex={0}
            onPointerDown={handleArenaPress}
            style={{
              minHeight: '340px',
              borderRadius: '22px',
              background: arenaColors.bg,
              border: `2px solid ${arenaColors.border}`,
              color: arenaColors.text,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: '32px 20px',
              cursor: 'pointer',
              userSelect: 'none',
              touchAction: 'manipulation',
              transition: 'background-color 0.06s ease',
            }}
          >
            {/* F1 5-Light Pods */}
            {mode === 'f1' && (
              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  padding: '14px 20px',
                  borderRadius: '14px',
                  background: '#090d16',
                  border: '1px solid #334155',
                  marginBottom: '22px',
                }}
              >
                {[1, 2, 3, 4, 5].map((pod) => {
                  const lit = phase === 'waiting' && pod <= f1LitLights;
                  return (
                    <div
                      key={pod}
                      style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        background: lit ? '#ef4444' : '#1e293b',
                        boxShadow: lit ? '0 0 18px #ef4444' : 'none',
                        border: '2px solid #334155',
                      }}
                    />
                  );
                })}
              </div>
            )}

            {phase === 'idle' && (
              <>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '10px' }}>
                  {t(`idleTitle_${mode}`)}
                </div>
                <p
                  style={{
                    maxWidth: '520px',
                    color: 'var(--text-muted)',
                    marginBottom: '18px',
                    lineHeight: 1.5,
                  }}
                >
                  {t(`idleDesc_${mode}`)}
                </p>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#60a5fa' }}>
                  {t('clickOrSpaceHint')}
                </div>
              </>
            )}

            {phase === 'waiting' && (
              <>
                <div style={{ fontSize: '2.1rem', fontWeight: 800, marginBottom: '8px' }}>
                  {mode === 'sound'
                    ? t('waitSoundTitle')
                    : mode === 'f1'
                      ? t('waitF1Title')
                      : t('waitVisualTitle')}
                </div>
                <div style={{ fontSize: '0.95rem', opacity: 0.9 }}>
                  {mode === 'sound' ? t('waitSoundSub') : t('waitSub')}
                </div>
              </>
            )}

            {phase === 'go' && (
              <>
                <div style={{ fontSize: '2.6rem', fontWeight: 900, letterSpacing: '0.02em' }}>
                  {mode === 'sound' ? t('goSoundTitle') : t('goNowTitle')}
                </div>
                <div style={{ fontSize: '1rem', marginTop: '6px', opacity: 0.95 }}>
                  {t('clickOrSpaceHint')}
                </div>
              </>
            )}

            {phase === 'tooEarly' && (
              <>
                <div style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '8px' }}>
                  {t('tooEarlyTitle')}
                </div>
                <div style={{ fontSize: '0.95rem', opacity: 0.92 }}>{t('tapToRetry')}</div>
              </>
            )}

            {phase === 'result' && lastMs !== null && (
              <>
                <div
                  style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: '4px' }}
                >
                  {t('roundProgress', { current: roundTimes.length, total: TOTAL_ROUNDS })}
                </div>
                <div style={{ fontSize: '3.2rem', fontWeight: 900, color: '#34d399' }}>
                  {lastMs} ms
                </div>
                <div
                  style={{
                    fontSize: '0.95rem',
                    color: '#60a5fa',
                    fontWeight: 700,
                    marginTop: '8px',
                  }}
                >
                  {t('tapNextRound')}
                </div>
              </>
            )}

            {phase === 'summary' && avgMs !== null && (
              <>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    color: '#fbbf24',
                    fontWeight: 700,
                    marginBottom: '6px',
                  }}
                >
                  <Trophy size={18} />
                  <span>{t('sessionCompleteTitle')}</span>
                </div>
                <div style={{ fontSize: '3.1rem', fontWeight: 900, color: '#34d399' }}>
                  {avgMs} ms
                </div>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                  {roundTimes.map((ms, idx) => `#${idx + 1}: ${ms}ms`).join(' · ')}
                </div>
                <div
                  style={{
                    marginTop: '14px',
                    fontSize: '0.92rem',
                    color: '#60a5fa',
                    fontWeight: 700,
                  }}
                >
                  {t('tapPlayAgain')}
                </div>
              </>
            )}
          </div>
        ) : (
          /* Mode 4: Aim Trainer */
          <div style={cardStyle}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                marginBottom: '14px',
              }}
            >
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {(['standard', 'sniper', 'giant'] as AimDifficulty[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={aimRunning}
                    onClick={() => setAimDiff(d)}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '10px',
                      border: aimDiff === d ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                      background: aimDiff === d ? 'rgba(59, 130, 246, 0.15)' : 'var(--bg-main)',
                      color: 'var(--text-main)',
                      fontWeight: 600,
                      fontSize: '0.84rem',
                      cursor: aimRunning ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {t(`aimDiff_${d}`)}
                  </button>
                ))}
              </div>

              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)' }}>
                {t('targetsRemaining', {
                  left: Math.max(0, AIM_TOTAL_TARGETS - aimHits),
                  total: AIM_TOTAL_TARGETS,
                })}
              </div>
            </div>

            <div
              onPointerDown={handleArenaMiss}
              style={{
                position: 'relative',
                height: '380px',
                borderRadius: '16px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
                userSelect: 'none',
                touchAction: 'manipulation',
                cursor: aimRunning ? 'crosshair' : 'default',
              }}
            >
              {!aimRunning && !aimFinished && (
                <div
                  style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    padding: '20px',
                  }}
                >
                  <Crosshair size={42} color="#60a5fa" style={{ marginBottom: '12px' }} />
                  <div style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '8px' }}>
                    {t('aimReadyTitle')}
                  </div>
                  <p
                    style={{ maxWidth: '460px', color: 'var(--text-muted)', marginBottom: '16px' }}
                  >
                    {t('aimReadyDesc', { count: AIM_TOTAL_TARGETS })}
                  </p>
                  <button
                    type="button"
                    onClick={startAimDrill}
                    style={{
                      padding: '12px 24px',
                      borderRadius: '12px',
                      border: 'none',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '1rem',
                      cursor: 'pointer',
                    }}
                  >
                    {t('startAimBtn')}
                  </button>
                </div>
              )}

              {aimRunning && (
                <button
                  type="button"
                  aria-label="Target"
                  onPointerDown={handleTargetHit}
                  style={{
                    position: 'absolute',
                    left: `${aimTarget.xPct}%`,
                    top: `${aimTarget.yPct}%`,
                    transform: 'translate(-50%, -50%)',
                    width: `${AIM_SIZES[aimDiff]}px`,
                    height: `${AIM_SIZES[aimDiff]}px`,
                    borderRadius: '50%',
                    border: '3px solid #ffffff',
                    background: 'radial-gradient(circle, #ef4444 35%, #b91c1c 100%)',
                    boxShadow: '0 0 18px rgba(239, 68, 68, 0.55)',
                    cursor: 'crosshair',
                    padding: 0,
                  }}
                />
              )}

              {aimFinished && aimAvgMs !== null && (
                <div
                  style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    padding: '20px',
                  }}
                >
                  <Award size={40} color="#34d399" style={{ marginBottom: '10px' }} />
                  <div style={{ fontSize: '2.4rem', fontWeight: 900, color: '#34d399' }}>
                    {aimAvgMs} ms
                  </div>
                  <div
                    style={{ fontSize: '0.95rem', color: 'var(--text-muted)', marginTop: '6px' }}
                  >
                    {t('accuracyLabel')}: {aimAccuracy}% · {t('bestScoreLabel')}: {aimBestMs} ms
                  </div>
                  <button
                    type="button"
                    onClick={startAimDrill}
                    style={{
                      marginTop: '16px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 20px',
                      borderRadius: '10px',
                      border: 'none',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={16} />
                    {t('aimPlayAgainBtn')}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Challenge Share Bar & Cross Links */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginTop: '18px',
            padding: '16px 20px',
            borderRadius: '14px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleCopyChallenge}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 16px',
                borderRadius: '10px',
                border: '1px solid #3b82f6',
                background: 'rgba(59, 130, 246, 0.14)',
                color: copied ? '#34d399' : '#60a5fa',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              {copied ? (
                <Check size={15} />
              ) : activeMetric !== null ? (
                <Share2 size={15} />
              ) : (
                <Copy size={15} />
              )}
              {copied ? t('copied') : t('challengeCopyBtn')}
            </button>
          </div>

          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
            <Link
              prefetch={false}
              href="/tools/cps-test-online"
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
              {t('cpsCrossLink')} <ArrowRight size={14} />
            </Link>
            <Link
              prefetch={false}
              href="/tools/brain-games-online"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.86rem',
                fontWeight: 700,
                color: '#a78bfa',
                textDecoration: 'none',
              }}
            >
              {t('brainCrossLink')} <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* Reaction Time Benchmark Reference Table */}
        <div style={{ ...cardStyle, marginTop: '24px' }}>
          <h2
            style={{
              fontSize: '1.15rem',
              fontWeight: 700,
              color: 'var(--text-main)',
              margin: '0 0 14px 0',
            }}
          >
            {t('benchmarkTitle')}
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
                  <th style={{ padding: '12px' }}>{t('benchColTime')}</th>
                  <th style={{ padding: '12px' }}>{t('benchColTier')}</th>
                  <th style={{ padding: '12px' }}>{t('benchColNote')}</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#a78bfa' }}>
                    &lt; 180 ms
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('tier_pro')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('benchDesc_pro')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#34d399' }}>
                    180 – 219 ms
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('tier_fast')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('benchDesc_fast')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#60a5fa' }}>
                    220 – 279 ms
                  </td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('tier_average')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('benchDesc_average')}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '12px', fontWeight: 700, color: '#fbbf24' }}>280+ ms</td>
                  <td style={{ padding: '12px', fontWeight: 600 }}>{t('tier_casual')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>
                    {t('benchDesc_casual')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* SEO Content & PAA FAQs */}
        <div style={{ marginTop: '28px' }}>
          <NextStepTools currentSlug="reaction-time-test" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="reaction-time-test"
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
