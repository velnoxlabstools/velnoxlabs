'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  ShapeMode,
  RankTierKey,
  EvaluationResult,
  evaluateStroke,
  accuracyToStrokeColor,
} from './geometryEngine';
import {
  Circle,
  Square,
  Triangle,
  Eye,
  EyeOff,
  Volume2,
  VolumeX,
  HelpCircle,
  X,
  Trophy,
  Target,
  RotateCcw,
  Copy,
  Check,
  ArrowRight,
  Award,
} from 'lucide-react';

interface StoredStats {
  bestCircle: number;
  bestSquare: number;
  bestTriangle: number;
  attempts: number;
}

const STORAGE_KEY = 'velnoxlabs_draw_perfect_stats_v1';
const CANVAS_W = 560;
const CANVAS_H = 400;
const CENTER = { x: CANVAS_W / 2, y: CANVAS_H / 2 };

const DEFAULT_STATS: StoredStats = {
  bestCircle: 0,
  bestSquare: 0,
  bestTriangle: 0,
  attempts: 0,
};

function drawPolygonPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  apothem: number,
  sides: number,
  rotNormalRad: number
) {
  const circumR = apothem / Math.cos(Math.PI / sides);
  const startVertex = rotNormalRad - Math.PI / sides;
  ctx.beginPath();
  for (let i = 0; i <= sides; i += 1) {
    const theta = startVertex + (i * Math.PI * 2) / sides;
    const vx = cx + Math.cos(theta) * circumR;
    const vy = cy + Math.sin(theta) * circumR;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}

export default function DrawPerfectCircleGamePage() {
  const t = useTranslations('ToolUI.drawPerfectCircleGame');

  const [mode, setMode] = useState<ShapeMode>('circle');
  const [showGuideGhost, setShowGuideGhost] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showHelp, setShowHelp] = useState<boolean>(false);

  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [liveEval, setLiveEval] = useState<EvaluationResult | null>(null);
  const [finalResult, setFinalResult] = useState<EvaluationResult | null>(null);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [stats, setStats] = useState<StoredStats>(DEFAULT_STATS);
  const [copied, setCopied] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointsRef = useRef<{ x: number; y: number }[]>([]);
  const drawingRef = useRef<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Load saved records cleanly on client mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredStats>;
        setStats({
          bestCircle: Number(parsed.bestCircle) || 0,
          bestSquare: Number(parsed.bestSquare) || 0,
          bestTriangle: Number(parsed.bestTriangle) || 0,
          attempts: Number(parsed.attempts) || 0,
        });
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const playFeedbackTone = useCallback(
    (type: 'good' | 'record' | 'error') => {
      if (!soundEnabled) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'record') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(523, now);
          osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
          gain.gain.setValueAtTime(0.11, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.start(now);
          osc.stop(now + 0.22);
        } else if (type === 'good') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(440, now);
          osc.frequency.exponentialRampToValueAtTime(587, now + 0.12);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
          osc.start(now);
          osc.stop(now + 0.15);
        } else {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(190, now);
          osc.frequency.exponentialRampToValueAtTime(130, now + 0.14);
          gain.gain.setValueAtTime(0.06, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc.start(now);
          osc.stop(now + 0.16);
        }
      } catch {
        // Ignore browser audio errors
      }
    },
    [soundEnabled]
  );

  // Redraw canvas scene whenever stroke, mode, guide, or result updates
  const renderCanvas = useCallback(
    (
      evalData: EvaluationResult | null,
      activeMode: ShapeMode,
      guideOn: boolean,
      finished: boolean
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(CANVAS_W * dpr);
      const targetH = Math.round(CANVAS_H * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // Clean dark drawing backdrop with subtle grid
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < CANVAS_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, CANVAS_H);
        ctx.stroke();
      }
      for (let gy = 40; gy < CANVAS_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CANVAS_W, gy);
        ctx.stroke();
      }

      // Optional practice guide ghost
      if (guideOn) {
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.lineWidth = 2;
        if (activeMode === 'circle') {
          ctx.beginPath();
          ctx.arc(CENTER.x, CENTER.y, 125, 0, Math.PI * 2);
          ctx.stroke();
        } else if (activeMode === 'square') {
          drawPolygonPath(ctx, CENTER.x, CENTER.y, 115, 4, 0);
          ctx.stroke();
        } else {
          drawPolygonPath(ctx, CENTER.x, CENTER.y, 80, 3, Math.PI / 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Fitted ideal overlay after completing a valid stroke
      if (finished && evalData && evalData.valid) {
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.lineWidth = 2;
        if (activeMode === 'circle') {
          ctx.beginPath();
          ctx.arc(CENTER.x, CENTER.y, evalData.estimatedScale, 0, Math.PI * 2);
          ctx.stroke();
        } else if (activeMode === 'square') {
          drawPolygonPath(
            ctx,
            CENTER.x,
            CENTER.y,
            evalData.estimatedScale,
            4,
            evalData.bestTiltRad
          );
          ctx.stroke();
        } else {
          drawPolygonPath(
            ctx,
            CENTER.x,
            CENTER.y,
            evalData.estimatedScale,
            3,
            Math.PI / 2 + evalData.bestTiltRad
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // Center anchor dot
      ctx.beginPath();
      ctx.arc(CENTER.x, CENTER.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(CENTER.x, CENTER.y, 11, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Heat-mapped drawn stroke segments
      const colored = evalData?.coloredPoints ?? [];
      if (colored.length >= 2) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 5;
        for (let i = 1; i < colored.length; i += 1) {
          const prev = colored[i - 1];
          const curr = colored[i];
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.strokeStyle = accuracyToStrokeColor(curr.errorNorm);
          ctx.stroke();
        }
      }

      ctx.restore();
    },
    []
  );

  useEffect(() => {
    const activeEval = isDrawing ? liveEval : finalResult;
    renderCanvas(activeEval, mode, showGuideGhost, !isDrawing && finalResult !== null);
  }, [isDrawing, liveEval, finalResult, mode, showGuideGhost, renderCanvas]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: CENTER.x, y: CENTER.y };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H,
    };
  };

  const resetAttempt = useCallback((nextMode?: ShapeMode) => {
    if (nextMode) setMode(nextMode);
    pointsRef.current = [];
    drawingRef.current = false;
    setIsDrawing(false);
    setLiveEval(null);
    setFinalResult(null);
    setIsNewBest(false);
    setCopied(false);
  }, []);

  const currentBest =
    mode === 'square'
      ? stats.bestSquare
      : mode === 'triangle'
        ? stats.bestTriangle
        : stats.bestCircle;

  const getRankLabel = (rank: RankTierKey): string => {
    switch (rank) {
      case 'worldRecord':
        return t('rankWorldRecord');
      case 'grandmaster':
        return t('rankGrandmaster');
      case 'pro':
        return t('rankPro');
      case 'good':
        return t('rankGood');
      default:
        return t('rankKeepTrying');
    }
  };

  const finishStroke = useCallback(() => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setIsDrawing(false);

    const evaluated = evaluateStroke(pointsRef.current, CENTER, mode, true);
    setFinalResult(evaluated);
    setLiveEval(null);

    if (!evaluated.valid) {
      playFeedbackTone('error');
      return;
    }

    const prevBest =
      mode === 'square'
        ? stats.bestSquare
        : mode === 'triangle'
          ? stats.bestTriangle
          : stats.bestCircle;
    const hitNewBest = evaluated.scorePercent > prevBest;
    setIsNewBest(hitNewBest);

    setStats((prev) => {
      const next: StoredStats = {
        bestCircle:
          mode === 'circle' ? Math.max(prev.bestCircle, evaluated.scorePercent) : prev.bestCircle,
        bestSquare:
          mode === 'square' ? Math.max(prev.bestSquare, evaluated.scorePercent) : prev.bestSquare,
        bestTriangle:
          mode === 'triangle'
            ? Math.max(prev.bestTriangle, evaluated.scorePercent)
            : prev.bestTriangle,
        attempts: prev.attempts + 1,
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });

    playFeedbackTone(hitNewBest ? 'record' : 'good');
  }, [mode, stats, playFeedbackTone]);

  const handleCopyScore = async () => {
    if (!finalResult || !finalResult.valid) return;
    const modeLabel =
      mode === 'circle' ? t('modeCircle') : mode === 'square' ? t('modeSquare') : t('modeTriangle');
    const text = t('shareText', {
      mode: modeLabel,
      score: finalResult.scorePercent.toFixed(1),
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const activeResult = isDrawing ? liveEval : finalResult;

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '920px',
          margin: '0 auto',
        }}
      >
        <SectionHeading title={t('title')} subtitle={t('subtitle')} />

        {/* Controls Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '12px 14px',
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            marginBottom: '12px',
          }}
        >
          {/* Shape Mode Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              onClick={() => resetAttempt('circle')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 13px',
                borderRadius: '10px',
                border: mode === 'circle' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                background: mode === 'circle' ? 'rgba(56, 189, 248, 0.16)' : 'transparent',
                color: mode === 'circle' ? '#38bdf8' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              <Circle size={15} />
              {t('modeCircle')}
            </button>

            <button
              type="button"
              onClick={() => resetAttempt('square')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 13px',
                borderRadius: '10px',
                border: mode === 'square' ? '1px solid #10b981' : '1px solid var(--border-color)',
                background: mode === 'square' ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
                color: mode === 'square' ? '#34d399' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              <Square size={15} />
              {t('modeSquare')}
            </button>

            <button
              type="button"
              onClick={() => resetAttempt('triangle')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 13px',
                borderRadius: '10px',
                border: mode === 'triangle' ? '1px solid #f59e0b' : '1px solid var(--border-color)',
                background: mode === 'triangle' ? 'rgba(245, 158, 11, 0.16)' : 'transparent',
                color: mode === 'triangle' ? '#fbbf24' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              <Triangle size={15} />
              {t('modeTriangle')}
            </button>
          </div>

          {/* Guide Toggle, Sound, Help, Clear */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setShowGuideGhost((g) => !g)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '10px',
                border: showGuideGhost ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                background: showGuideGhost ? 'rgba(56, 189, 248, 0.14)' : 'transparent',
                color: showGuideGhost ? '#38bdf8' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              {showGuideGhost ? <Eye size={15} /> : <EyeOff size={15} />}
              {showGuideGhost ? t('guideOn') : t('guideOff')}
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={soundEnabled ? t('soundOn') : t('soundOff')}
              title={soundEnabled ? t('soundOn') : t('soundOff')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'transparent',
                color: soundEnabled ? 'var(--text-main)' : 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>

            <button
              type="button"
              onClick={() => setShowHelp(true)}
              aria-label={t('howToPlayBtn')}
              title={t('howToPlayBtn')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'transparent',
                color: 'var(--text-main)',
                cursor: 'pointer',
              }}
            >
              <HelpCircle size={16} />
            </button>

            <button
              type="button"
              onClick={() => resetAttempt()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-main)',
                color: 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={15} />
              {t('clearBtn')}
            </button>
          </div>
        </div>

        {/* Scoreboard */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '10px',
            marginBottom: '14px',
          }}
        >
          <div
            style={{
              padding: '10px 12px',
              borderRadius: '14px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '2px' }}>
              {t('scoreLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#38bdf8' }}>
              {finalResult && finalResult.valid ? `${finalResult.scorePercent.toFixed(1)}%` : '—'}
            </div>
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: '14px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
                marginBottom: '2px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Trophy size={12} color="#fbbf24" />
              {t('bestLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fbbf24' }}>
              {currentBest > 0 ? `${currentBest.toFixed(1)}%` : '—'}
            </div>
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: '14px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '2px' }}>
              {t('attemptsLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-main)' }}>
              {stats.attempts}
            </div>
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: '14px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
                marginBottom: '2px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Target size={12} color="#34d399" />
              {t('targetLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#34d399' }}>98.5%+</div>
          </div>
        </div>

        {/* Drawing Canvas Card */}
        <div
          style={{
            padding: '16px',
            borderRadius: '18px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          {/* Hint Strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '12px',
              fontSize: '0.84rem',
              color: 'var(--text-muted)',
            }}
          >
            <span>
              {isDrawing ? t('drawingHint') : finalResult ? t('retryHint') : t('idleHint')}
            </span>

            {isNewBest && finalResult && finalResult.valid && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  background: 'rgba(251, 191, 36, 0.16)',
                  color: '#fbbf24',
                  fontWeight: 700,
                  fontSize: '0.78rem',
                }}
              >
                <Trophy size={13} />
                {t('newBestBadge')}
              </span>
            )}
          </div>

          {/* Canvas + Live Center Percentage Overlay */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: `${CANVAS_W}px`,
              margin: '0 auto',
            }}
          >
            <canvas
              ref={canvasRef}
              aria-label={t('canvasAriaLabel')}
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                const pt = toCanvasCoords(e.clientX, e.clientY);
                pointsRef.current = [pt];
                drawingRef.current = true;
                setIsDrawing(true);
                setFinalResult(null);
                setIsNewBest(false);
                setCopied(false);
                setLiveEval(evaluateStroke([pt], CENTER, mode, false));
              }}
              onPointerMove={(e) => {
                if (!drawingRef.current) return;
                const pt = toCanvasCoords(e.clientX, e.clientY);
                const pts = pointsRef.current;
                const last = pts[pts.length - 1];
                if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 2.5) {
                  pts.push(pt);
                  setLiveEval(evaluateStroke(pts, CENTER, mode, false));
                }
              }}
              onPointerUp={() => finishStroke()}
              onPointerCancel={() => finishStroke()}
              style={{
                width: '100%',
                aspectRatio: `${CANVAS_W} / ${CANVAS_H}`,
                borderRadius: '14px',
                border: '1px solid var(--border-color)',
                cursor: 'crosshair',
                touchAction: 'none',
                display: 'block',
              }}
            />

            {/* Floating Live or Final Percentage Readout */}
            {activeResult && (activeResult.valid || activeResult.errorReason) && (
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -145%)',
                  pointerEvents: 'none',
                  textAlign: 'center',
                }}
              >
                {activeResult.errorReason ? (
                  <div
                    style={{
                      padding: '5px 12px',
                      borderRadius: '999px',
                      background: 'rgba(239, 68, 68, 0.9)',
                      color: '#ffffff',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {activeResult.errorReason === 'tooClose'
                      ? t('errTooClose')
                      : activeResult.errorReason === 'tooSmall'
                        ? t('errTooSmall')
                        : t('errIncomplete')}
                  </div>
                ) : (
                  <div
                    style={{
                      fontSize: isDrawing ? '1.85rem' : '2.35rem',
                      fontWeight: 900,
                      letterSpacing: '-0.02em',
                      color:
                        activeResult.scorePercent >= 93.5
                          ? '#34d399'
                          : activeResult.scorePercent >= 82
                            ? '#fbbf24'
                            : '#f87171',
                      textShadow: '0 2px 12px rgba(15, 23, 42, 0.9)',
                    }}
                  >
                    {activeResult.scorePercent.toFixed(1)}%
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Result Breakdown & Share Card */}
          {finalResult && finalResult.valid && (
            <div
              style={{
                maxWidth: `${CANVAS_W}px`,
                margin: '14px auto 0',
                padding: '14px',
                borderRadius: '14px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px',
                  marginBottom: '12px',
                }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                  <Award size={18} color="#fbbf24" />
                  <span style={{ fontWeight: 700, fontSize: '0.96rem' }}>
                    {getRankLabel(finalResult.rankKey)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCopyScore}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 12px',
                    borderRadius: '9px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-card)',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  {copied ? <Check size={14} color="#34d399" /> : <Copy size={14} />}
                  {copied ? t('copiedBtn') : t('copyScoreBtn')}
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: '10px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('shapeScoreLabel')}
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#38bdf8' }}>
                    {finalResult.shapeScore.toFixed(1)}%
                  </div>
                </div>

                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: '10px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('symmetryScoreLabel')}
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#34d399' }}>
                    {finalResult.symmetryScore.toFixed(1)}%
                  </div>
                </div>

                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: '10px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {t('closureScoreLabel')}
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#fbbf24' }}>
                    {finalResult.closureScore.toFixed(1)}%
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Cross-links */}
        <div
          style={{
            marginTop: '16px',
            padding: '14px 16px',
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          <div
            style={{
              fontSize: '0.88rem',
              fontWeight: 700,
              marginBottom: '10px',
              color: 'var(--text-main)',
            }}
          >
            {t('moreGamesTitle')}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '10px',
            }}
          >
            <Link
              prefetch={false}
              href="/tools/block-puzzle-unlimited"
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
                fontSize: '0.85rem',
                fontWeight: 600,
              }}
            >
              <span>{t('linkBlockPuzzle')}</span>
              <ArrowRight size={15} color="#38bdf8" />
            </Link>

            <Link
              prefetch={false}
              href="/tools/watermelon-merge-game"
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
                fontSize: '0.85rem',
                fontWeight: 600,
              }}
            >
              <span>{t('linkWatermelon')}</span>
              <ArrowRight size={15} color="#38bdf8" />
            </Link>

            <Link
              prefetch={false}
              href="/tools/reaction-time-test"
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
                fontSize: '0.85rem',
                fontWeight: 600,
              }}
            >
              <span>{t('linkReaction')}</span>
              <ArrowRight size={15} color="#38bdf8" />
            </Link>
          </div>
        </div>

        {/* How to Play Modal */}
        {showHelp && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 90,
              background: 'rgba(0,0,0,0.65)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '440px',
                borderRadius: '16px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                padding: '20px',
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
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                  {t('guideTitle')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowHelp(false)}
                  aria-label={t('closeBtn')}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-main)',
                    cursor: 'pointer',
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.88rem', lineHeight: 1.65 }}>
                <li>{t('guide1')}</li>
                <li>{t('guide2')}</li>
                <li>{t('guide3')}</li>
                <li>{t('guide4')}</li>
              </ul>
            </div>
          </div>
        )}

        {/* SEO Article + FAQs */}
        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="draw-perfect-circle-game"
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
