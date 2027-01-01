'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Gauge,
  Keyboard,
  Layers,
  Mouse,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';

type ToolTab = 'keyboard' | 'ghosting' | 'polling';

interface KeyDef {
  code: string;
  label: string;
  w?: number;
}

const KEY_ROWS: KeyDef[][] = [
  [
    { code: 'Escape', label: 'Esc', w: 1.2 },
    { code: 'F1', label: 'F1' },
    { code: 'F2', label: 'F2' },
    { code: 'F3', label: 'F3' },
    { code: 'F4', label: 'F4' },
    { code: 'F5', label: 'F5' },
    { code: 'F6', label: 'F6' },
    { code: 'F7', label: 'F7' },
    { code: 'F8', label: 'F8' },
    { code: 'F9', label: 'F9' },
    { code: 'F10', label: 'F10' },
    { code: 'F11', label: 'F11' },
    { code: 'F12', label: 'F12' },
    { code: 'Delete', label: 'Del', w: 1.2 },
  ],
  [
    { code: 'Backquote', label: '`' },
    { code: 'Digit1', label: '1' },
    { code: 'Digit2', label: '2' },
    { code: 'Digit3', label: '3' },
    { code: 'Digit4', label: '4' },
    { code: 'Digit5', label: '5' },
    { code: 'Digit6', label: '6' },
    { code: 'Digit7', label: '7' },
    { code: 'Digit8', label: '8' },
    { code: 'Digit9', label: '9' },
    { code: 'Digit0', label: '0' },
    { code: 'Minus', label: '-' },
    { code: 'Equal', label: '=' },
    { code: 'Backspace', label: 'Back', w: 2 },
  ],
  [
    { code: 'Tab', label: 'Tab', w: 1.5 },
    { code: 'KeyQ', label: 'Q' },
    { code: 'KeyW', label: 'W' },
    { code: 'KeyE', label: 'E' },
    { code: 'KeyR', label: 'R' },
    { code: 'KeyT', label: 'T' },
    { code: 'KeyY', label: 'Y' },
    { code: 'KeyU', label: 'U' },
    { code: 'KeyI', label: 'I' },
    { code: 'KeyO', label: 'O' },
    { code: 'KeyP', label: 'P' },
    { code: 'BracketLeft', label: '[' },
    { code: 'BracketRight', label: ']' },
    { code: 'Backslash', label: '\\', w: 1.5 },
  ],
  [
    { code: 'CapsLock', label: 'Caps', w: 1.75 },
    { code: 'KeyA', label: 'A' },
    { code: 'KeyS', label: 'S' },
    { code: 'KeyD', label: 'D' },
    { code: 'KeyF', label: 'F' },
    { code: 'KeyG', label: 'G' },
    { code: 'KeyH', label: 'H' },
    { code: 'KeyJ', label: 'J' },
    { code: 'KeyK', label: 'K' },
    { code: 'KeyL', label: 'L' },
    { code: 'Semicolon', label: ';' },
    { code: 'Quote', label: "'" },
    { code: 'Enter', label: 'Enter', w: 2.25 },
  ],
  [
    { code: 'ShiftLeft', label: 'Shift', w: 2.25 },
    { code: 'KeyZ', label: 'Z' },
    { code: 'KeyX', label: 'X' },
    { code: 'KeyC', label: 'C' },
    { code: 'KeyV', label: 'V' },
    { code: 'KeyB', label: 'B' },
    { code: 'KeyN', label: 'N' },
    { code: 'KeyM', label: 'M' },
    { code: 'Comma', label: ',' },
    { code: 'Period', label: '.' },
    { code: 'Slash', label: '/' },
    { code: 'ShiftRight', label: 'RShift', w: 1.75 },
    { code: 'ArrowUp', label: '↑', w: 1 },
  ],
  [
    { code: 'ControlLeft', label: 'Ctrl', w: 1.3 },
    { code: 'MetaLeft', label: 'Win', w: 1.2 },
    { code: 'AltLeft', label: 'Alt', w: 1.2 },
    { code: 'Space', label: 'Space', w: 5.3 },
    { code: 'AltRight', label: 'RAlt', w: 1.2 },
    { code: 'ControlRight', label: 'RCtrl', w: 1.2 },
    { code: 'ArrowLeft', label: '←', w: 1 },
    { code: 'ArrowDown', label: '↓', w: 1 },
    { code: 'ArrowRight', label: '→', w: 1 },
  ],
];

const TOTAL_MAPPED_KEYS = KEY_ROWS.reduce((acc, row) => acc + row.length, 0);

const GHOSTING_COMBOS = [
  {
    id: 'wasdSprintJump',
    codes: ['KeyW', 'KeyA', 'ShiftLeft', 'Space'],
    label: 'W + A + Shift + Space',
  },
  {
    id: 'crouchStrafe',
    codes: ['KeyW', 'KeyD', 'ControlLeft', 'Space'],
    label: 'W + D + Ctrl + Space',
  },
  { id: 'mobaCast', codes: ['KeyQ', 'KeyW', 'KeyE', 'KeyR'], label: 'Q + W + E + R' },
  {
    id: 'arrowsQuad',
    codes: ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight'],
    label: '← + ↑ + ↓ + →',
  },
];

function playMechClick(audioCtxRef: React.MutableRefObject<AudioContext | null>) {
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
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.025);
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.026);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.03);
  } catch {
    // Ignore blocked audio context
  }
}

export default function KeyboardTesterPage() {
  const t = useTranslations('ToolUI.keyboardTesterOnline');

  const [tab, setTab] = useState<ToolTab>('keyboard');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(() => new Set());
  const [testedCodes, setTestedCodes] = useState<Set<string>>(() => new Set());
  const [passedCombos, setPassedCombos] = useState<Set<string>>(() => new Set());
  const [maxSimultaneous, setMaxSimultaneous] = useState(0);
  const [totalKeyPresses, setTotalKeyPresses] = useState(0);
  const [chatterFlags, setChatterFlags] = useState(0);
  const [lastKeyInfo, setLastKeyInfo] = useState<{
    key: string;
    code: string;
    location: number;
  } | null>(null);
  const [history, setHistory] = useState<string[]>([]);

  // Mouse Polling Rate state
  const [liveHz, setLiveHz] = useState(0);
  const [peakHz, setPeakHz] = useState(0);
  const [avgIntervalMs, setAvgIntervalMs] = useState<number | null>(null);
  const [pollingActive, setPollingActive] = useState(false);

  const lastReleaseRef = useRef<Record<string, number>>({});
  const audioCtxRef = useRef<AudioContext | null>(null);
  const moveTimestampsRef = useRef<number[]>([]);
  const pollingIdleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pollingIdleTimerRef.current) window.clearTimeout(pollingIdleTimerRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close();
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') return;

      // Keep essential browser shortcuts working
      if ((e.ctrlKey || e.metaKey) && ['KeyR', 'KeyW', 'KeyT', 'KeyL'].includes(e.code)) {
        return;
      }

      if (tab === 'keyboard' || tab === 'ghosting') {
        if (
          [
            'Space',
            'Tab',
            'ArrowUp',
            'ArrowDown',
            'ArrowLeft',
            'ArrowRight',
            'AltLeft',
            'AltRight',
          ].includes(e.code) ||
          /^F\d+$/.test(e.code)
        ) {
          e.preventDefault();
        }
      }

      if (e.repeat) return;

      const now = performance.now();
      const prevUp = lastReleaseRef.current[e.code];
      if (prevUp !== undefined && now - prevUp < 45) {
        setChatterFlags((c) => c + 1);
      }

      if (soundEnabled) {
        playMechClick(audioCtxRef);
      }

      setTotalKeyPresses((n) => n + 1);
      const displayKey = e.key === ' ' ? 'Space' : e.key;
      setLastKeyInfo({ key: displayKey, code: e.code, location: e.location });
      setHistory((prev) => [e.code, ...prev].slice(0, 12));

      setTestedCodes((prev) => {
        if (prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });

      setPressedCodes((prev) => {
        const next = new Set(prev);
        next.add(e.code);
        setMaxSimultaneous((m) => Math.max(m, next.size));
        setPassedCombos((combos) => {
          const nextCombos = new Set(combos);
          for (const c of GHOSTING_COMBOS) {
            if (c.codes.every((req) => next.has(req))) {
              nextCombos.add(c.id);
            }
          }
          return nextCombos;
        });
        return next;
      });
    };

    const onKeyUp = (e: KeyboardEvent) => {
      lastReleaseRef.current[e.code] = performance.now();
      setPressedCodes((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    const onBlur = () => {
      setPressedCodes(new Set());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [soundEnabled, tab]);

  const handleReset = useCallback(() => {
    setPressedCodes(new Set());
    setTestedCodes(new Set());
    setPassedCombos(new Set());
    setMaxSimultaneous(0);
    setTotalKeyPresses(0);
    setChatterFlags(0);
    setLastKeyInfo(null);
    setHistory([]);
    lastReleaseRef.current = {};
  }, []);

  const handleMousePollingMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const coalesced = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const stamps = coalesced.length > 0 ? coalesced.map((ev) => ev.timeStamp) : [e.timeStamp];
    const nowStamp = stamps[stamps.length - 1];

    const buf = moveTimestampsRef.current;
    for (const s of stamps) buf.push(s);

    // Keep last 450ms window
    const cutoff = nowStamp - 450;
    while (buf.length > 0 && buf[0] < cutoff) {
      buf.shift();
    }

    setPollingActive(true);
    if (pollingIdleTimerRef.current) window.clearTimeout(pollingIdleTimerRef.current);
    pollingIdleTimerRef.current = window.setTimeout(() => {
      setPollingActive(false);
    }, 350);

    if (buf.length >= 6) {
      const spanMs = buf[buf.length - 1] - buf[0];
      if (spanMs > 30) {
        const hz = Math.round(((buf.length - 1) / spanMs) * 1000);
        const clampedHz = Math.min(8200, Math.max(10, hz));
        setLiveHz(clampedHz);
        setPeakHz((p) => Math.max(p, clampedHz));
        setAvgIntervalMs(Number((1000 / clampedHz).toFixed(2)));
      }
    }
  };

  const resetPolling = () => {
    moveTimestampsRef.current = [];
    setLiveHz(0);
    setPeakHz(0);
    setAvgIntervalMs(null);
    setPollingActive(false);
  };

  const testedPercent = Math.min(100, Math.round((testedCodes.size / TOTAL_MAPPED_KEYS) * 100));

  const pollingTier = useMemo(() => {
    const refHz = peakHz || liveHz;
    if (refHz >= 2000) return 'ultra8k';
    if (refHz >= 850) return 'esports1k';
    if (refHz >= 400) return 'gaming500';
    return 'office125';
  }, [liveHz, peakHz]);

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

        {/* Tab Bar + Sound/Reset Controls */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginTop: '24px',
            marginBottom: '20px',
          }}
        >
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {(
              [
                { id: 'keyboard', icon: Keyboard },
                { id: 'ghosting', icon: Layers },
                { id: 'polling', icon: Gauge },
              ] as const
            ).map(({ id, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 16px',
                    borderRadius: '12px',
                    border: active ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                    background: active ? '#2563eb' : 'var(--bg-card)',
                    color: active ? '#ffffff' : 'var(--text-main)',
                    fontWeight: 700,
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                  }}
                >
                  <Icon size={16} />
                  {t(`tab_${id}`)}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-card)',
                color: soundEnabled ? '#34d399' : 'var(--text-muted)',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              {t('soundLabel')}
            </button>

            <button
              type="button"
              onClick={tab === 'polling' ? resetPolling : handleReset}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 14px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-card)',
                color: 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={15} />
              {t('resetBtn')}
            </button>
          </div>
        </div>

        {/* Telemetry Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))',
            gap: '12px',
            marginBottom: '20px',
          }}
        >
          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statTestedLabel')}
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#34d399' }}>
              {testedCodes.size} / {TOTAL_MAPPED_KEYS} ({testedPercent}%)
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statSimultaneousLabel')}
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#60a5fa' }}>
              {pressedCodes.size} ({t('peakLabel')}: {maxSimultaneous})
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statLastKeyLabel')}
            </div>
            <div
              style={{
                fontSize: '1.15rem',
                fontWeight: 800,
                color: 'var(--text-main)',
                marginTop: '2px',
              }}
            >
              {lastKeyInfo ? `${lastKeyInfo.code} (${lastKeyInfo.key})` : t('pressAnyKeyHint')}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '14px 16px' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statChatterLabel')}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '1.35rem',
                fontWeight: 800,
                color: chatterFlags > 0 ? '#fbbf24' : '#34d399',
              }}
            >
              {chatterFlags > 0 && <AlertTriangle size={18} />}
              <span>{chatterFlags > 0 ? `${chatterFlags}` : t('chatterClean')}</span>
            </div>
          </div>
        </div>

        {/* Main Panel by Tab */}
        {tab === 'keyboard' && (
          <div style={cardStyle}>
            <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
              {t('keyboardLegend')}
            </div>

            {/* Responsive Virtual Keyboard Grid */}
            <div style={{ overflowX: 'auto', paddingBottom: '8px' }}>
              <div
                style={{ minWidth: '720px', display: 'flex', flexDirection: 'column', gap: '8px' }}
              >
                {KEY_ROWS.map((row, rIdx) => (
                  <div key={rIdx} style={{ display: 'flex', gap: '6px' }}>
                    {row.map((k) => {
                      const isDown = pressedCodes.has(k.code);
                      const isTested = testedCodes.has(k.code);
                      const bg = isDown
                        ? '#2563eb'
                        : isTested
                          ? 'rgba(16, 185, 129, 0.18)'
                          : 'var(--bg-main)';
                      const border = isDown
                        ? '1px solid #60a5fa'
                        : isTested
                          ? '1px solid #10b981'
                          : '1px solid var(--border-color)';
                      const textCol = isDown
                        ? '#ffffff'
                        : isTested
                          ? '#34d399'
                          : 'var(--text-main)';

                      return (
                        <div
                          key={k.code}
                          style={{
                            flex: k.w ?? 1,
                            height: '46px',
                            borderRadius: '8px',
                            background: bg,
                            border,
                            color: textCol,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: k.label.length > 3 ? '0.75rem' : '0.88rem',
                            boxShadow: isDown ? '0 0 12px rgba(59, 130, 246, 0.5)' : 'none',
                            transform: isDown ? 'translateY(1px)' : 'none',
                            userSelect: 'none',
                          }}
                        >
                          {k.label}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {/* Key History Strip */}
            <div
              style={{
                marginTop: '16px',
                paddingTop: '14px',
                borderTop: '1px solid var(--border-color)',
              }}
            >
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                {t('recentKeysLabel')} ({t('totalPressesLabel')}: {totalKeyPresses})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', minHeight: '28px' }}>
                {history.length === 0 ? (
                  <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    {t('pressAnyKeyHint')}
                  </span>
                ) : (
                  history.map((code, idx) => (
                    <span
                      key={`${code}-${idx}`}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '8px',
                        background: 'var(--bg-main)',
                        border: '1px solid var(--border-color)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        color: 'var(--text-main)',
                      }}
                    >
                      {code}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'ghosting' && (
          <div style={cardStyle}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0 0 8px 0' }}>
              {t('ghostingTitle')}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem', margin: '0 0 18px 0' }}>
              {t('ghostingDesc')}
            </p>

            {/* Live Held Keys Box */}
            <div
              style={{
                padding: '20px',
                borderRadius: '14px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                marginBottom: '20px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '12px',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                  {t('currentlyHeldLabel')}
                </span>
                <span style={{ fontWeight: 800, color: '#60a5fa', fontSize: '1.1rem' }}>
                  {pressedCodes.size} {t('keysActiveUnit')}
                </span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', minHeight: '36px' }}>
                {pressedCodes.size === 0 ? (
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                    {t('holdMultipleHint')}
                  </span>
                ) : (
                  [...pressedCodes].map((code) => (
                    <span
                      key={code}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        background: '#2563eb',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                      }}
                    >
                      {code}
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Gaming Combos Check */}
            <div style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '10px' }}>
              {t('combosTitle')}
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '10px',
              }}
            >
              {GHOSTING_COMBOS.map((c) => {
                const ok = passedCombos.has(c.id);
                return (
                  <div
                    key={c.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '12px',
                      background: ok ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-main)',
                      border: ok ? '1px solid #10b981' : '1px solid var(--border-color)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{c.label}</span>
                    <CheckCircle2 size={18} color={ok ? '#34d399' : '#64748b'} />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'polling' && (
          <div style={cardStyle}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '12px',
                marginBottom: '18px',
              }}
            >
              <div
                style={{
                  padding: '16px',
                  borderRadius: '14px',
                  background: 'rgba(59, 130, 246, 0.12)',
                  border: '1px solid rgba(59, 130, 246, 0.35)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {t('liveHzLabel')}
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: '#60a5fa' }}>
                  {liveHz} Hz
                </div>
              </div>
              <div
                style={{
                  padding: '16px',
                  borderRadius: '14px',
                  background: 'rgba(16, 185, 129, 0.12)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {t('peakHzLabel')}
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: '#34d399' }}>
                  {peakHz} Hz
                </div>
              </div>
              <div
                style={{
                  padding: '16px',
                  borderRadius: '14px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {t('intervalLabel')}
                </div>
                <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  {avgIntervalMs !== null ? `${avgIntervalMs} ms` : '—'}
                </div>
              </div>
              <div
                style={{
                  padding: '16px',
                  borderRadius: '14px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {t('tierLabel')}
                </div>
                <div
                  style={{
                    fontSize: '1.1rem',
                    fontWeight: 800,
                    color: '#fbbf24',
                    marginTop: '6px',
                  }}
                >
                  {t(`pollTier_${pollingTier}`)}
                </div>
              </div>
            </div>

            <div
              onPointerMove={handleMousePollingMove}
              style={{
                height: '280px',
                borderRadius: '16px',
                background: 'var(--bg-main)',
                border: pollingActive ? '2px solid #3b82f6' : '2px dashed var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                padding: '24px',
                userSelect: 'none',
                touchAction: 'none',
                cursor: 'crosshair',
              }}
            >
              <Mouse
                size={36}
                color={pollingActive ? '#60a5fa' : '#94a3b8'}
                style={{ marginBottom: '12px' }}
              />
              <div style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '6px' }}>
                {t('pollingBoxTitle')}
              </div>
              <p
                style={{
                  maxWidth: '460px',
                  color: 'var(--text-muted)',
                  fontSize: '0.9rem',
                  margin: 0,
                }}
              >
                {t('pollingBoxDesc')}
              </p>
            </div>
          </div>
        )}

        {/* Hardware Diagnostic Hub Cross-Links */}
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
            <Activity size={17} color="#34d399" />
            <span>{t('hubPrompt')}</span>
          </div>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <Link
              prefetch={false}
              href="/tools/mic-test-online"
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
              {t('linkMic')} <ArrowRight size={14} />
            </Link>
            <Link
              prefetch={false}
              href="/tools/webcam-test-online"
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
              {t('linkWebcam')} <ArrowRight size={14} />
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

        {/* SEO Content & FAQs */}
        <div style={{ marginTop: '28px' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="keyboard-tester-online"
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
