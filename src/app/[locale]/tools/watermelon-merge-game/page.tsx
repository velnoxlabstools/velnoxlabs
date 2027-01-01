'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  WatermelonMode,
  FruitKey,
  PhysicsWorld,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  FRUIT_TIERS,
  createPhysicsWorld,
  pickNextDropLevel,
  hashSeedString,
  clampDropX,
  getFruitRadius,
  spawnFruit,
  shakeWorldJar,
  stepPhysicsWorld,
  drawFruitSprite,
} from './watermelonEngine';
import {
  Sparkles,
  Zap,
  Smile,
  Trophy,
  Flame,
  RotateCcw,
  Volume2,
  VolumeX,
  HelpCircle,
  X,
  Copy,
  Check,
  ArrowRight,
  RefreshCw,
  Waves,
  AlertTriangle,
} from 'lucide-react';

interface StoredStats {
  bestClassic: number;
  bestBlitz: number;
  bestKids: number;
  totalWatermelons: number;
}

const STORAGE_KEY = 'velnoxlabs_watermelon_merge_stats_v1';

const DEFAULT_STATS: StoredStats = {
  bestClassic: 0,
  bestBlitz: 0,
  bestKids: 0,
  totalWatermelons: 0,
};

const FRUIT_NAME_KEY_MAP: Record<FruitKey, string> = {
  cherry: 'fruitCherry',
  strawberry: 'fruitStrawberry',
  grape: 'fruitGrape',
  clementine: 'fruitClementine',
  orange: 'fruitOrange',
  apple: 'fruitApple',
  pear: 'fruitPear',
  peach: 'fruitPeach',
  pineapple: 'fruitPineapple',
  melon: 'fruitMelon',
  watermelon: 'fruitWatermelon',
};

export default function WatermelonMergeGamePage() {
  const t = useTranslations('ToolUI.watermelonMergeGame');

  // SSR-safe deterministic initial fruit pair
  const initialRng = useMemo(() => {
    const seed = hashSeedString('velnox-watermelon-ssr-init');
    const first = pickNextDropLevel(seed);
    const second = pickNextDropLevel(first.nextRngState);
    return {
      current: first.level,
      next: second.level,
      rngState: second.nextRngState,
    };
  }, []);

  const [mode, setMode] = useState<WatermelonMode>('classic');
  const [score, setScore] = useState<number>(0);
  const [watermelons, setWatermelons] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(1);
  const [largestLevel, setLargestLevel] = useState<number>(initialRng.current);
  const [nextLevel, setNextLevel] = useState<number>(initialRng.next);

  const [isDanger, setIsDanger] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [shakeUsed, setShakeUsed] = useState<boolean>(false);
  const [swapUsed, setSwapUsed] = useState<boolean>(false);
  const [stats, setStats] = useState<StoredStats>(DEFAULT_STATS);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<PhysicsWorld>(createPhysicsWorld('classic'));
  const rngRef = useRef<number>(initialRng.rngState);
  const currentLevelRef = useRef<number>(initialRng.current);
  const nextLevelRef = useRef<number>(initialRng.next);
  const aimXRef = useRef<number>(WORLD_WIDTH / 2);
  const lastDropMsRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gameOverRecordedRef = useRef<boolean>(false);
  const modeRef = useRef<WatermelonMode>('classic');
  const statsRef = useRef<StoredStats>(DEFAULT_STATS);
  const soundRef = useRef<boolean>(true);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    statsRef.current = stats;
  }, [stats]);

  const showTempBanner = useCallback((msg: string) => {
    setBannerMsg(msg);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => setBannerMsg(null), 2000);
  }, []);

  const playSound = useCallback((type: 'drop' | 'merge' | 'watermelon' | 'gameover', level = 0) => {
    if (!soundRef.current) return;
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

      if (type === 'drop') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.06);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.start(now);
        osc.stop(now + 0.07);
      } else if (type === 'merge') {
        const base = 360 + level * 42;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.4, now + 0.12);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === 'watermelon') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.exponentialRampToValueAtTime(1046, now + 0.25);
        gain.gain.setValueAtTime(0.13, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.28);
      } else if (type === 'gameover') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(230, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.3);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.start(now);
        osc.stop(now + 0.32);
      }
    } catch {
      // Ignore restricted audio environments
    }
  }, []);

  const persistBest = useCallback(
    (
      finalScore: number,
      wmCount: number,
      targetMode: WatermelonMode,
      incrementTotalWm: boolean
    ) => {
      setStats((prev) => {
        const next: StoredStats = {
          bestClassic:
            targetMode === 'classic' ? Math.max(prev.bestClassic, finalScore) : prev.bestClassic,
          bestBlitz: targetMode === 'blitz' ? Math.max(prev.bestBlitz, finalScore) : prev.bestBlitz,
          bestKids: targetMode === 'kids' ? Math.max(prev.bestKids, finalScore) : prev.bestKids,
          totalWatermelons: incrementTotalWm
            ? prev.totalWatermelons + wmCount
            : prev.totalWatermelons,
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota issues
        }
        return next;
      });
    },
    []
  );

  // Load saved stats and randomize initial queue after hydration
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredStats>;
        setStats({
          bestClassic: Number(parsed.bestClassic) || 0,
          bestBlitz: Number(parsed.bestBlitz) || 0,
          bestKids: Number(parsed.bestKids) || 0,
          totalWatermelons: Number(parsed.totalWatermelons) || 0,
        });
      }
    } catch {
      // Ignore malformed storage
    }

    const clientSeed = hashSeedString(`velnox-watermelon-${Date.now()}`);
    const first = pickNextDropLevel(clientSeed);
    const second = pickNextDropLevel(first.nextRngState);
    rngRef.current = second.nextRngState;
    currentLevelRef.current = first.level;
    nextLevelRef.current = second.level;
    setNextLevel(second.level);
    setLargestLevel(first.level);
  }, []);

  // Main 60fps physics + Canvas render loop
  useEffect(() => {
    let rafId = 0;
    let prevTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      const world = worldRef.current;
      const merges = stepPhysicsWorld(world, dt);

      if (merges.length > 0) {
        for (const ev of merges) {
          if (ev.doubleWatermelon) {
            playSound('watermelon');
            showTempBanner(`${t('doubleWatermelonBanner')} +${ev.points}`);
          } else {
            playSound('merge', ev.newLevel);
          }
        }
        setScore(world.score);
        setWatermelons(world.watermelonsCreated);
        setMaxCombo(world.maxCombo);
        setLargestLevel(world.largestLevel);

        const activeMode = modeRef.current;
        const currentBestVal =
          activeMode === 'blitz'
            ? statsRef.current.bestBlitz
            : activeMode === 'kids'
              ? statsRef.current.bestKids
              : statsRef.current.bestClassic;
        if (world.score > currentBestVal) {
          setIsNewBest(true);
          persistBest(world.score, world.watermelonsCreated, activeMode, false);
        }
      }

      setIsDanger(world.isDanger);

      if (world.isGameOver && !gameOverRecordedRef.current) {
        gameOverRecordedRef.current = true;
        setIsGameOver(true);
        playSound('gameover');
        persistBest(world.score, world.watermelonsCreated, modeRef.current, true);
      }

      // Draw frame onto canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const targetW = Math.round(WORLD_WIDTH * dpr);
          const targetH = Math.round(WORLD_HEIGHT * dpr);
          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

          // Jar interior backdrop
          const bgGrad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
          bgGrad.addColorStop(0, '#0f172a');
          bgGrad.addColorStop(1, '#1e293b');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

          // Jar side and floor rim walls
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(2, 72);
          ctx.lineTo(2, WORLD_HEIGHT - 2);
          ctx.lineTo(WORLD_WIDTH - 2, WORLD_HEIGHT - 2);
          ctx.lineTo(WORLD_WIDTH - 2, 72);
          ctx.stroke();

          // Danger dashed line
          ctx.save();
          ctx.setLineDash([7, 6]);
          ctx.strokeStyle = world.isDanger
            ? `rgba(239, 68, 68, ${0.65 + 0.35 * Math.sin(now * 0.012)})`
            : 'rgba(248, 113, 113, 0.38)';
          ctx.lineWidth = world.isDanger ? 2.5 : 1.5;
          ctx.beginPath();
          ctx.moveTo(8, world.dangerY);
          ctx.lineTo(WORLD_WIDTH - 8, world.dangerY);
          ctx.stroke();
          ctx.restore();

          // Aim guide & current fruit preview at top when playing
          if (!world.isGameOver) {
            const heldLevel = currentLevelRef.current;
            const aimX = clampDropX(aimXRef.current, heldLevel, world.mode);
            const heldR = getFruitRadius(heldLevel, world.mode);

            ctx.save();
            ctx.setLineDash([4, 6]);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(aimX, world.dropY + heldR + 2);
            ctx.lineTo(aimX, WORLD_HEIGHT - 12);
            ctx.stroke();
            ctx.restore();

            drawFruitSprite(ctx, heldLevel, aimX, world.dropY, heldR, 0);
          }

          // Active physics fruit bodies
          for (const b of world.bodies) {
            drawFruitSprite(ctx, b.level, b.x, b.y, b.radius, b.angle);
          }

          // Juice burst particles
          for (const p of world.particles) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Floating merge points
          for (const f of world.floaters) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
            ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#0f172a';
            ctx.fillText(f.text, f.x + 1, f.y + 1);
            ctx.fillStyle = f.color;
            ctx.fillText(f.text, f.x, f.y);
            ctx.restore();
          }

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [persistBest, playSound, showTempBanner, t]);

  const startNewGame = useCallback((targetMode: WatermelonMode) => {
    const newWorld = createPhysicsWorld(targetMode);
    worldRef.current = newWorld;
    modeRef.current = targetMode;
    gameOverRecordedRef.current = false;

    const seed = hashSeedString(
      `velnox-wm-${targetMode}-${Date.now()}-${Math.floor(Math.random() * 99999)}`
    );
    const first = pickNextDropLevel(seed);
    const second = pickNextDropLevel(first.nextRngState);
    rngRef.current = second.nextRngState;
    currentLevelRef.current = first.level;
    nextLevelRef.current = second.level;
    aimXRef.current = WORLD_WIDTH / 2;

    setMode(targetMode);
    setScore(0);
    setWatermelons(0);
    setMaxCombo(1);
    setLargestLevel(first.level);
    setNextLevel(second.level);
    setIsDanger(false);
    setIsGameOver(false);
    setIsNewBest(false);
    setShakeUsed(false);
    setSwapUsed(false);
    setCopied(false);
    setBannerMsg(null);
  }, []);

  const dropCurrentFruit = useCallback(
    (rawWorldX?: number) => {
      const world = worldRef.current;
      if (world.isGameOver) return;

      const now = performance.now();
      const cooldownMs = modeRef.current === 'blitz' ? 260 : 380;
      if (now - lastDropMsRef.current < cooldownMs) return;
      lastDropMsRef.current = now;

      const dropX = rawWorldX !== undefined ? rawWorldX : aimXRef.current;
      const clampedX = clampDropX(dropX, currentLevelRef.current, world.mode);
      aimXRef.current = clampedX;

      spawnFruit(world, currentLevelRef.current, clampedX);
      playSound('drop');

      const upcoming = nextLevelRef.current;
      const roll = pickNextDropLevel(rngRef.current);
      rngRef.current = roll.nextRngState;
      currentLevelRef.current = upcoming;
      nextLevelRef.current = roll.level;

      setNextLevel(roll.level);
      setLargestLevel(world.largestLevel);
    },
    [playSound]
  );

  const clientXToWorldX = (clientX: number): number => {
    const canvas = canvasRef.current;
    if (!canvas) return WORLD_WIDTH / 2;
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / Math.max(1, rect.width)) * WORLD_WIDTH;
  };

  const handleShake = () => {
    if (shakeUsed || isGameOver) return;
    shakeWorldJar(worldRef.current);
    setShakeUsed(true);
    playSound('merge', 3);
  };

  const handleSwapNext = () => {
    if (swapUsed || isGameOver) return;
    const cur = currentLevelRef.current;
    const nxt = nextLevelRef.current;
    currentLevelRef.current = nxt;
    nextLevelRef.current = cur;
    setNextLevel(cur);
    setSwapUsed(true);
    playSound('drop');
  };

  const getFruitLabel = useCallback(
    (level: number): string => {
      const tier = FRUIT_TIERS[level] ?? FRUIT_TIERS[0];
      return t(FRUIT_NAME_KEY_MAP[tier.key]);
    },
    [t]
  );

  const currentBest = useMemo(() => {
    if (mode === 'blitz') return stats.bestBlitz;
    if (mode === 'kids') return stats.bestKids;
    return stats.bestClassic;
  }, [mode, stats]);

  const handleCopyScore = async () => {
    const modeLabel =
      mode === 'classic' ? t('modeClassic') : mode === 'blitz' ? t('modeBlitz') : t('modeKids');
    const text = t('shareText', {
      mode: modeLabel,
      score: score.toLocaleString(),
      watermelons,
      fruit: getFruitLabel(largestLevel),
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const nextTier = FRUIT_TIERS[nextLevel] ?? FRUIT_TIERS[0];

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

        {/* Mode Switcher & Utility Bar */}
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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              onClick={() => startNewGame('classic')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 13px',
                borderRadius: '10px',
                border: mode === 'classic' ? '1px solid #22c55e' : '1px solid var(--border-color)',
                background: mode === 'classic' ? 'rgba(34, 197, 94, 0.16)' : 'transparent',
                color: mode === 'classic' ? '#4ade80' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              <Sparkles size={15} />
              {t('modeClassic')}
            </button>

            <button
              type="button"
              onClick={() => startNewGame('blitz')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 13px',
                borderRadius: '10px',
                border: mode === 'blitz' ? '1px solid #f97316' : '1px solid var(--border-color)',
                background: mode === 'blitz' ? 'rgba(249, 115, 22, 0.16)' : 'transparent',
                color: mode === 'blitz' ? '#fb923c' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              <Zap size={15} />
              {t('modeBlitz')}
            </button>

            <button
              type="button"
              onClick={() => startNewGame('kids')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 13px',
                borderRadius: '10px',
                border: mode === 'kids' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                background: mode === 'kids' ? 'rgba(56, 189, 248, 0.16)' : 'transparent',
                color: mode === 'kids' ? '#38bdf8' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              <Smile size={15} />
              {t('modeKids')}
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handleShake}
              disabled={shakeUsed || isGameOver}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: !shakeUsed && !isGameOver ? 'rgba(245, 158, 11, 0.15)' : 'transparent',
                color: !shakeUsed && !isGameOver ? '#fbbf24' : 'var(--text-muted)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: !shakeUsed && !isGameOver ? 'pointer' : 'not-allowed',
                opacity: !shakeUsed && !isGameOver ? 1 : 0.55,
              }}
            >
              <Waves size={15} />
              {shakeUsed ? t('shakeUsedBtn') : t('shakeBtn')}
            </button>

            <button
              type="button"
              onClick={handleSwapNext}
              disabled={swapUsed || isGameOver}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: !swapUsed && !isGameOver ? 'rgba(139, 92, 246, 0.15)' : 'transparent',
                color: !swapUsed && !isGameOver ? '#c4b5fd' : 'var(--text-muted)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: !swapUsed && !isGameOver ? 'pointer' : 'not-allowed',
                opacity: !swapUsed && !isGameOver ? 1 : 0.55,
              }}
            >
              <RefreshCw size={15} />
              {swapUsed ? t('swapUsedBtn') : t('swapBtn')}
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
              onClick={() => setShowGuide(true)}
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
              onClick={() => startNewGame(mode)}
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
              {t('restartBtn')}
            </button>
          </div>
        </div>

        {/* Live Scoreboard */}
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
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#4ade80' }}>
              {score.toLocaleString()}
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
              {Math.max(currentBest, score).toLocaleString()}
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
              {t('watermelonsLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#22c55e' }}>
              {watermelons}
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
              <Flame size={12} color="#fb923c" />
              {t('comboLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#fb923c' }}>
              x{maxCombo}
            </div>
          </div>
        </div>

        {/* Main Play Stage */}
        <div
          style={{
            position: 'relative',
            padding: '16px',
            borderRadius: '18px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          {/* HUD Top Row inside Stage: Next Fruit + Danger / Banner */}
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
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {isDanger ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: 'rgba(239, 68, 68, 0.16)',
                    color: '#f87171',
                    fontWeight: 700,
                  }}
                >
                  <AlertTriangle size={14} />
                  {t('dangerWarning')}
                </span>
              ) : bannerMsg ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 12px',
                    borderRadius: '999px',
                    background: 'linear-gradient(90deg, #eab308, #22c55e)',
                    color: '#0f172a',
                    fontWeight: 800,
                  }}
                >
                  {bannerMsg}
                </span>
              ) : (
                <span>{t('aimHint')}</span>
              )}
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 12px',
                borderRadius: '12px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
              }}
            >
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                {t('nextLabel')}:
              </span>
              <span
                style={{
                  width: '16px',
                  height: '16px',
                  borderRadius: '50%',
                  background: `radial-gradient(circle at 30% 30%, ${nextTier.highlight}, ${nextTier.color})`,
                  border: `1.5px solid ${nextTier.stroke}`,
                  display: 'inline-block',
                }}
              />
              <span style={{ fontSize: '0.84rem', fontWeight: 700 }}>
                {getFruitLabel(nextLevel)}
              </span>
            </div>
          </div>

          {/* Interactive 60fps Jar Canvas */}
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <canvas
              ref={canvasRef}
              tabIndex={0}
              aria-label={t('canvasAriaLabel')}
              onPointerDown={(e) => {
                aimXRef.current = clientXToWorldX(e.clientX);
              }}
              onPointerMove={(e) => {
                aimXRef.current = clientXToWorldX(e.clientX);
              }}
              onPointerUp={(e) => {
                const wx = clientXToWorldX(e.clientX);
                dropCurrentFruit(wx);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  aimXRef.current = Math.max(20, aimXRef.current - 18);
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  aimXRef.current = Math.min(WORLD_WIDTH - 20, aimXRef.current + 18);
                } else if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  dropCurrentFruit();
                }
              }}
              style={{
                width: '100%',
                maxWidth: '400px',
                aspectRatio: `${WORLD_WIDTH} / ${WORLD_HEIGHT}`,
                borderRadius: '14px',
                cursor: isGameOver ? 'default' : 'crosshair',
                touchAction: 'none',
                display: 'block',
                outline: 'none',
              }}
            />
          </div>

          {/* Fruit Evolution Chain */}
          <div
            style={{
              marginTop: '16px',
              padding: '10px 12px',
              borderRadius: '12px',
              background: 'var(--bg-main)',
              border: '1px solid var(--border-color)',
            }}
          >
            <div
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                color: 'var(--text-muted)',
                marginBottom: '8px',
              }}
            >
              {t('evolutionTitle')}
            </div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '6px',
                alignItems: 'center',
              }}
            >
              {FRUIT_TIERS.map((tier, idx) => (
                <div
                  key={tier.key}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 8px',
                    borderRadius: '999px',
                    background: 'var(--bg-card)',
                    border:
                      tier.level === largestLevel
                        ? `1px solid ${tier.color}`
                        : '1px solid var(--border-color)',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                  }}
                >
                  <span
                    style={{
                      width: `${Math.min(18, 9 + idx)}px`,
                      height: `${Math.min(18, 9 + idx)}px`,
                      borderRadius: '50%',
                      background: `radial-gradient(circle at 30% 30%, ${tier.highlight}, ${tier.color})`,
                      border: `1px solid ${tier.stroke}`,
                      display: 'inline-block',
                    }}
                  />
                  <span>{t(FRUIT_NAME_KEY_MAP[tier.key])}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Game Over Modal Overlay */}
          {isGameOver && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 40,
                borderRadius: '18px',
                background: 'rgba(15, 23, 42, 0.86)',
                backdropFilter: 'blur(6px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px',
              }}
            >
              <div
                style={{
                  width: '100%',
                  maxWidth: '390px',
                  borderRadius: '16px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  padding: '22px',
                  textAlign: 'center',
                }}
              >
                {isNewBest && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 12px',
                      borderRadius: '999px',
                      background: 'rgba(251, 191, 36, 0.16)',
                      color: '#fbbf24',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      marginBottom: '10px',
                    }}
                  >
                    <Trophy size={13} />
                    {t('newBestBadge')}
                  </div>
                )}

                <h3 style={{ margin: '0 0 6px', fontSize: '1.4rem', fontWeight: 800 }}>
                  {t('gameOverTitle')}
                </h3>
                <p style={{ margin: '0 0 16px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  {t('gameOverSubtitle')}
                </p>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                    gap: '8px',
                    marginBottom: '18px',
                  }}
                >
                  <div
                    style={{
                      padding: '10px 6px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {t('finalScore')}
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#4ade80' }}>
                      {score.toLocaleString()}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '10px 6px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {t('watermelonsCreatedLabel')}
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#22c55e' }}>
                      {watermelons}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '10px 6px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {t('largestFruitLabel')}
                    </div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#fbbf24' }}>
                      {getFruitLabel(largestLevel)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={handleCopyScore}
                    style={{
                      flex: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-main)',
                      color: 'var(--text-main)',
                      fontWeight: 600,
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                    }}
                  >
                    {copied ? <Check size={15} color="#4ade80" /> : <Copy size={15} />}
                    {copied ? t('copiedBtn') : t('copyScoreBtn')}
                  </button>

                  <button
                    type="button"
                    onClick={() => startNewGame(mode)}
                    style={{
                      flex: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: 'none',
                      background: 'linear-gradient(90deg, #16a34a, #059669)',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                    }}
                  >
                    <RotateCcw size={15} />
                    {t('playAgainBtn')}
                  </button>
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
              <ArrowRight size={15} color="#4ade80" />
            </Link>

            <Link
              prefetch={false}
              href="/tools/brain-games-online"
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
              <span>{t('linkBrainGames')}</span>
              <ArrowRight size={15} color="#4ade80" />
            </Link>

            <Link
              prefetch={false}
              href="/tools/wordle-unlimited-game"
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
              <span>{t('linkWordle')}</span>
              <ArrowRight size={15} color="#4ade80" />
            </Link>
          </div>
        </div>

        {/* How to Play Modal */}
        {showGuide && (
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
                  onClick={() => setShowGuide(false)}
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
          <NextStepTools currentSlug="watermelon-merge-game" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="watermelon-merge-game"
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
