'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Maximize2,
  Monitor,
  Play,
  Square,
  Wrench,
  X,
} from 'lucide-react';

interface ColorTestDef {
  id: string;
  hex: string;
  darkText: boolean;
}

const TEST_COLORS: ColorTestDef[] = [
  { id: 'black', hex: '#000000', darkText: false },
  { id: 'white', hex: '#FFFFFF', darkText: true },
  { id: 'red', hex: '#FF0000', darkText: false },
  { id: 'green', hex: '#00FF00', darkText: true },
  { id: 'blue', hex: '#0000FF', darkText: false },
  { id: 'cyan', hex: '#00FFFF', darkText: true },
  { id: 'magenta', hex: '#FF00FF', darkText: false },
  { id: 'yellow', hex: '#FFFF00', darkText: true },
  { id: 'grey', hex: '#141414', darkText: false },
];

const FIXER_CYCLE = ['#FF0000', '#00FF00', '#0000FF', '#FFFFFF', '#000000'];

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function DeadPixelTestPage() {
  const t = useTranslations('ToolUI.deadPixelTest');

  const [colorIdx, setColorIdx] = useState(0);
  const [inspectOpen, setInspectOpen] = useState(false);

  // Screen Telemetry
  const [screenInfo, setScreenInfo] = useState<{
    w: number;
    h: number;
    dpr: number;
    depth: number;
    hz: number | null;
  }>({ w: 0, h: 0, dpr: 1, depth: 24, hz: null });

  // Stuck Pixel Fixer
  const [fixerRunning, setFixerRunning] = useState(false);
  const [fixerColorIdx, setFixerColorIdx] = useState(0);
  const [fixerSize, setFixerSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [fixerSeconds, setFixerSeconds] = useState(0);
  const [boxPos, setBoxPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  const fixerBoxArenaRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  // Detect screen specs + estimate display Hz smoothly on mount
  useEffect(() => {
    const updateScreen = () => {
      setScreenInfo((prev) => ({
        ...prev,
        w: window.screen.width,
        h: window.screen.height,
        dpr: Number((window.devicePixelRatio || 1).toFixed(2)),
        depth: window.screen.colorDepth || 24,
      }));
    };
    updateScreen();

    let rafId = 0;
    let frames = 0;
    let start = 0;
    const measureHz = (ts: number) => {
      if (start === 0) start = ts;
      frames++;
      if (ts - start >= 600) {
        const hz = Math.round((frames / (ts - start)) * 1000);
        setScreenInfo((prev) => ({ ...prev, hz: Math.min(500, Math.max(24, hz)) }));
        return;
      }
      rafId = window.requestAnimationFrame(measureHz);
    };
    rafId = window.requestAnimationFrame(measureHz);

    window.addEventListener('resize', updateScreen);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateScreen);
    };
  }, []);

  const exitInspection = useCallback(() => {
    setInspectOpen(false);
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);

  const startInspection = useCallback((idx: number) => {
    setColorIdx(idx);
    setInspectOpen(true);
    try {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } catch {
      // iOS / Safari fallback seamlessly uses the full-viewport fixed overlay
    }
  }, []);

  // Sync Escape or native fullscreen exit
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setInspectOpen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard navigation inside fullscreen test
  useEffect(() => {
    if (!inspectOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        exitInspection();
        return;
      }
      if (e.code === 'ArrowRight' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        setColorIdx((c) => (c + 1) % TEST_COLORS.length);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setColorIdx((c) => (c - 1 + TEST_COLORS.length) % TEST_COLORS.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exitInspection, inspectOpen]);

  // Stuck Pixel Fixer rapid RGB loop
  useEffect(() => {
    if (!fixerRunning) return;
    let rafId = 0;
    let step = 0;
    const tick = () => {
      step = (step + 1) % FIXER_CYCLE.length;
      setFixerColorIdx(step);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    const secTimer = window.setInterval(() => {
      setFixerSeconds((s) => s + 1);
    }, 1000);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(secTimer);
    };
  }, [fixerRunning]);

  const moveFixerBox = (clientX: number, clientY: number) => {
    const arena = fixerBoxArenaRef.current;
    if (!arena) return;
    const rect = arena.getBoundingClientRect();
    const x = Math.min(92, Math.max(8, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.min(88, Math.max(12, ((clientY - rect.top) / rect.height) * 100));
    setBoxPos({ x, y });
  };

  const activeColor = TEST_COLORS[colorIdx];
  const fixerPx = fixerSize === 'sm' ? 56 : fixerSize === 'md' ? 96 : 148;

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

        {/* Fullscreen Overlay */}
        {inspectOpen && (
          <div
            onClick={() => setColorIdx((c) => (c + 1) % TEST_COLORS.length)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              backgroundColor: activeColor.hex,
              cursor: 'pointer',
              userSelect: 'none',
            }}
          >
            <div
              style={{
                position: 'fixed',
                top: '16px',
                right: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 14px',
                borderRadius: '10px',
                background: 'rgba(15, 23, 42, 0.72)',
                color: '#ffffff',
                fontSize: '0.82rem',
                fontWeight: 600,
                backdropFilter: 'blur(6px)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <span>
                {t(`color_${activeColor.id}`)} ({colorIdx + 1}/{TEST_COLORS.length}) ·{' '}
                {t('fullscreenHint')}
              </span>
              <button
                type="button"
                aria-label={t('exitFullscreenBtn')}
                onClick={exitInspection}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#ffffff',
                  cursor: 'pointer',
                  fontWeight: 700,
                }}
              >
                <X size={14} />
                {t('exitFullscreenBtn')}
              </button>
            </div>
          </div>
        )}

        {/* Screen Telemetry Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '12px',
            marginTop: '24px',
            marginBottom: '20px',
          }}
        >
          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statResolutionLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#60a5fa' }}>
              {screenInfo.w > 0 ? `${screenInfo.w} × ${screenInfo.h}` : '—'}
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statDprLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#34d399' }}>
              {screenInfo.dpr}x
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statColorDepthLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
              {screenInfo.depth}-bit
            </div>
          </div>
          <div style={{ ...cardStyle, padding: '14px 16px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t('statRefreshLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fbbf24' }}>
              {screenInfo.hz !== null ? `~${screenInfo.hz} Hz` : '...'}
            </div>
          </div>
        </div>

        {/* Main 2-Card Layout */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '24px',
            alignItems: 'start',
          }}
        >
          {/* Card 1: Fullscreen Dead Pixel Color Inspector */}
          <div style={cardStyle}>
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}
            >
              <Monitor size={20} color="#60a5fa" />
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
                {t('inspectorTitle')}
              </h2>
            </div>
            <p
              style={{
                color: 'var(--text-muted)',
                fontSize: '0.9rem',
                margin: '0 0 18px 0',
                lineHeight: 1.55,
              }}
            >
              {t('inspectorDesc')}
            </p>

            <button
              type="button"
              onClick={() => startInspection(colorIdx)}
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                padding: '14px 20px',
                borderRadius: '12px',
                border: 'none',
                background: '#2563eb',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '1rem',
                cursor: 'pointer',
                marginBottom: '18px',
              }}
            >
              <Maximize2 size={18} />
              {t('startFullscreenBtn')}
            </button>

            <div
              style={{
                fontSize: '0.84rem',
                fontWeight: 600,
                color: 'var(--text-muted)',
                marginBottom: '10px',
              }}
            >
              {t('pickColorLabel')}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
              {TEST_COLORS.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => startInspection(idx)}
                  style={{
                    padding: '12px 8px',
                    borderRadius: '10px',
                    background: c.hex,
                    color: c.darkText ? '#0f172a' : '#ffffff',
                    border: '2px solid var(--border-color)',
                    fontWeight: 700,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  {t(`color_${c.id}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Card 2: Stuck Pixel Repair / RGB Flasher */}
          <div style={cardStyle}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Wrench size={20} color="#34d399" />
                <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: 0 }}>
                  {t('fixerTitle')}
                </h2>
              </div>
              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#34d399' }}>
                {formatSeconds(fixerSeconds)}
              </span>
            </div>

            <p
              style={{
                color: 'var(--text-muted)',
                fontSize: '0.9rem',
                margin: '0 0 12px 0',
                lineHeight: 1.55,
              }}
            >
              {t('fixerDesc')}
            </p>

            {/* Photosensitive Safety Alert */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'rgba(251, 191, 36, 0.12)',
                border: '1px solid rgba(251, 191, 36, 0.35)',
                color: '#fde68a',
                fontSize: '0.8rem',
                marginBottom: '14px',
              }}
            >
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{t('epilepsyWarning')}</span>
            </div>

            {/* Controls */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                marginBottom: '14px',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  if (!fixerRunning) setFixerSeconds(0);
                  setFixerRunning((r) => !r);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 18px',
                  borderRadius: '10px',
                  border: 'none',
                  background: fixerRunning ? '#dc2626' : '#10b981',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {fixerRunning ? <Square size={15} /> : <Play size={15} />}
                {fixerRunning ? t('stopFixerBtn') : t('startFixerBtn')}
              </button>

              <div style={{ display: 'flex', gap: '6px' }}>
                {(['sm', 'md', 'lg'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setFixerSize(s)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border:
                        fixerSize === s ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                      background: fixerSize === s ? 'rgba(59, 130, 246, 0.15)' : 'var(--bg-main)',
                      color: 'var(--text-main)',
                      fontWeight: 600,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    {t(`size_${s}`)}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Draggable Fixer Canvas */}
            <div
              ref={fixerBoxArenaRef}
              onPointerDown={(e) => {
                draggingRef.current = true;
                moveFixerBox(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) moveFixerBox(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerLeave={() => {
                draggingRef.current = false;
              }}
              style={{
                position: 'relative',
                height: '210px',
                borderRadius: '14px',
                background: '#090d16',
                border: '1px solid var(--border-color)',
                overflow: 'hidden',
                cursor: 'grab',
                touchAction: 'none',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: `${boxPos.x}%`,
                  top: `${boxPos.y}%`,
                  transform: 'translate(-50%, -50%)',
                  width: `${fixerPx}px`,
                  height: `${fixerPx}px`,
                  borderRadius: '10px',
                  border: '2px solid rgba(255,255,255,0.65)',
                  background: fixerRunning
                    ? FIXER_CYCLE[fixerColorIdx]
                    : 'repeating-linear-gradient(45deg, #1e293b, #1e293b 8px, #0f172a 8px, #0f172a 16px)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  textAlign: 'center',
                  padding: '6px',
                  userSelect: 'none',
                }}
              >
                {!fixerRunning && t('dragBoxHint')}
              </div>
            </div>
          </div>
        </div>

        {/* Dead vs Stuck vs Hot Pixel Comparison */}
        <div style={{ ...cardStyle, marginTop: '24px' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0 0 14px 0' }}>
            {t('guideTableTitle')}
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
                  <th style={{ padding: '12px' }}>{t('colType')}</th>
                  <th style={{ padding: '12px' }}>{t('colAppearance')}</th>
                  <th style={{ padding: '12px' }}>{t('colFixable')}</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700 }}>{t('type_dead')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{t('app_dead')}</td>
                  <td style={{ padding: '12px', color: '#f87171', fontWeight: 600 }}>
                    {t('fix_dead')}
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px', fontWeight: 700 }}>{t('type_stuck')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{t('app_stuck')}</td>
                  <td style={{ padding: '12px', color: '#34d399', fontWeight: 600 }}>
                    {t('fix_stuck')}
                  </td>
                </tr>
                <tr>
                  <td style={{ padding: '12px', fontWeight: 700 }}>{t('type_hot')}</td>
                  <td style={{ padding: '12px', color: 'var(--text-muted)' }}>{t('app_hot')}</td>
                  <td style={{ padding: '12px', color: '#fbbf24', fontWeight: 600 }}>
                    {t('fix_hot')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Hardware Hub Cross-Links */}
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
            <Activity size={17} color="#60a5fa" />
            <span>{t('hubPrompt')}</span>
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
              href="/tools/mic-test-online"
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
              {t('linkMic')} <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {/* SEO Content & FAQs */}
        <div style={{ marginTop: '28px' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="dead-pixel-test"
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
