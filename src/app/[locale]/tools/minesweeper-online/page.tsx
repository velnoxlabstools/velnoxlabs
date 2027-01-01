'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  MinesweeperMode,
  BoundedCell,
  InfiniteWorldState,
  INFINITE_WORLD_SIZE,
  INFINITE_VIEW_COLS,
  INFINITE_VIEW_ROWS,
  getModeConfig,
  createEmptyBoundedGrid,
  cloneBoundedGrid,
  populateMinesSafe,
  revealBoundedCell,
  chordBoundedCell,
  checkBoundedWin,
  findSafeHintCell,
  createInfiniteWorld,
  coordKey,
  isInfiniteMine,
  getInfiniteAdjacent,
  revealInfiniteCell,
  chordInfiniteCell,
} from './minesweeperEngine';
import {
  Bomb,
  Flag,
  Pickaxe,
  Lightbulb,
  RotateCcw,
  Volume2,
  VolumeX,
  HelpCircle,
  X,
  Trophy,
  Timer,
  Copy,
  Check,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  Compass,
  Infinity as InfinityIcon,
  Layers,
} from 'lucide-react';

interface StoredStats {
  bestBeginnerSec: number | null;
  bestIntermediateSec: number | null;
  bestExpertSec: number | null;
  bestEndlessStage: number;
  bestInfiniteScore: number;
}

const STORAGE_KEY = 'velnoxlabs_minesweeper_stats_v1';

const DEFAULT_STATS: StoredStats = {
  bestBeginnerSec: null,
  bestIntermediateSec: null,
  bestExpertSec: null,
  bestEndlessStage: 1,
  bestInfiniteScore: 0,
};

const NUMBER_COLORS: Record<number, string> = {
  1: '#38bdf8',
  2: '#34d399',
  3: '#f87171',
  4: '#a78bfa',
  5: '#fbbf24',
  6: '#2dd4bf',
  7: '#f472b6',
  8: '#cbd5e1',
};

function formatClock(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function MinesweeperOnlinePage() {
  const t = useTranslations('ToolUI.minesweeperOnline');

  // SSR-safe initial beginner grid
  const initialConfig = useMemo(() => getModeConfig('beginner', 1), []);
  const initialGrid = useMemo(
    () => createEmptyBoundedGrid(initialConfig.rows, initialConfig.cols),
    [initialConfig]
  );

  const [mode, setMode] = useState<MinesweeperMode>('beginner');
  const [actionTool, setActionTool] = useState<'dig' | 'flag'>('dig');
  const [grid, setGrid] = useState<BoundedCell[][]>(initialGrid);
  const [minesGenerated, setMinesGenerated] = useState<boolean>(false);
  const [totalMines, setTotalMines] = useState<number>(initialConfig.mines);
  const [endlessStage, setEndlessStage] = useState<number>(1);
  const [hintUsed, setHintUsed] = useState<boolean>(false);

  // Infinite 1000x1000 state (deterministic SSR seed)
  const [infWorld, setInfWorld] = useState<InfiniteWorldState>(() => createInfiniteWorld(20261217));
  const [camX, setCamX] = useState<number>(500 - Math.floor(INFINITE_VIEW_COLS / 2));
  const [camY, setCamY] = useState<number>(500 - Math.floor(INFINITE_VIEW_ROWS / 2));

  const [status, setStatus] = useState<'ready' | 'playing' | 'won' | 'lost'>('ready');
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [stats, setStats] = useState<StoredStats>(DEFAULT_STATS);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const audioCtxRef = useRef<AudioContext | null>(null);

  // Load saved records cleanly after mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredStats>;
        setStats({
          bestBeginnerSec:
            typeof parsed.bestBeginnerSec === 'number' ? parsed.bestBeginnerSec : null,
          bestIntermediateSec:
            typeof parsed.bestIntermediateSec === 'number' ? parsed.bestIntermediateSec : null,
          bestExpertSec: typeof parsed.bestExpertSec === 'number' ? parsed.bestExpertSec : null,
          bestEndlessStage: Number(parsed.bestEndlessStage) || 1,
          bestInfiniteScore: Number(parsed.bestInfiniteScore) || 0,
        });
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Stopwatch timer when actively playing
  useEffect(() => {
    if (status !== 'playing') return;
    const id = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [status]);

  const playSound = useCallback(
    (type: 'dig' | 'flag' | 'chord' | 'win' | 'boom') => {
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

        if (type === 'dig' || type === 'chord') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(type === 'chord' ? 520 : 380, now);
          osc.frequency.exponentialRampToValueAtTime(240, now + 0.05);
          gain.gain.setValueAtTime(0.06, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          osc.start(now);
          osc.stop(now + 0.06);
        } else if (type === 'flag') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(620, now);
          osc.frequency.exponentialRampToValueAtTime(760, now + 0.05);
          gain.gain.setValueAtTime(0.06, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          osc.start(now);
          osc.stop(now + 0.06);
        } else if (type === 'win') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(523, now);
          osc.frequency.exponentialRampToValueAtTime(987, now + 0.24);
          gain.gain.setValueAtTime(0.11, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
          osc.start(now);
          osc.stop(now + 0.28);
        } else {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(55, now + 0.28);
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          osc.start(now);
          osc.stop(now + 0.3);
        }
      } catch {
        // Ignore restricted audio environments
      }
    },
    [soundEnabled]
  );

  const persistRecords = useCallback((updater: (prev: StoredStats) => StoredStats) => {
    setStats((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failure
      }
      return next;
    });
  }, []);

  const startNewGame = useCallback((targetMode: MinesweeperMode, nextStage = 1) => {
    setMode(targetMode);
    setStatus('ready');
    setElapsedSec(0);
    setIsNewBest(false);
    setHintUsed(false);
    setCopied(false);

    if (targetMode === 'infinite1000') {
      const newSeed = (Date.now() ^ Math.floor(Math.random() * 999999)) >>> 0;
      setInfWorld(createInfiniteWorld(newSeed));
      setCamX(500 - Math.floor(INFINITE_VIEW_COLS / 2));
      setCamY(500 - Math.floor(INFINITE_VIEW_ROWS / 2));
    } else {
      const stage = targetMode === 'endless' ? nextStage : 1;
      const cfg = getModeConfig(targetMode, stage);
      setEndlessStage(stage);
      setTotalMines(cfg.mines);
      setGrid(createEmptyBoundedGrid(cfg.rows, cfg.cols));
      setMinesGenerated(false);
    }
  }, []);

  const panInfiniteCamera = useCallback(
    (dx: number, dy: number) => {
      if (mode !== 'infinite1000') return;
      setCamX((x) => Math.max(0, Math.min(INFINITE_WORLD_SIZE - INFINITE_VIEW_COLS, x + dx)));
      setCamY((y) => Math.max(0, Math.min(INFINITE_WORLD_SIZE - INFINITE_VIEW_ROWS, y + dy)));
    },
    [mode]
  );

  // Keyboard arrow / WASD panning in Infinite 1000x1000 mode
  useEffect(() => {
    if (mode !== 'infinite1000') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        panInfiniteCamera(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        panInfiniteCamera(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        panInfiniteCamera(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        panInfiniteCamera(1, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, panInfiniteCamera]);

  const handleBoundedCellAction = (r: number, c: number, forceFlag = false) => {
    if (status === 'won' || status === 'lost') return;

    const useFlag = forceFlag || actionTool === 'flag';
    const clicked = grid[r][c];

    // Toggle flag on unrevealed cell
    if (useFlag && !clicked.isRevealed) {
      const next = cloneBoundedGrid(grid);
      next[r][c].isFlagged = !next[r][c].isFlagged;
      setGrid(next);
      playSound('flag');
      return;
    }

    // Chord on revealed numbered cell
    if (clicked.isRevealed && clicked.adjacent > 0) {
      const chordRes = chordBoundedCell(grid, r, c);
      setGrid(chordRes.nextGrid);
      if (chordRes.hitMine) {
        setStatus('lost');
        playSound('boom');
        return;
      }
      if (chordRes.revealedDelta > 0) {
        playSound('chord');
        if (checkBoundedWin(chordRes.nextGrid)) {
          handleBoundedWin();
        }
      }
      return;
    }

    if (clicked.isRevealed || clicked.isFlagged) return;

    // First safe click populates mines
    let activeGrid = grid;
    if (!minesGenerated) {
      activeGrid = populateMinesSafe(grid, totalMines, r, c);
      setMinesGenerated(true);
      setStatus('playing');
    }

    const res = revealBoundedCell(activeGrid, r, c);
    setGrid(res.nextGrid);

    if (res.hitMine) {
      setStatus('lost');
      playSound('boom');
      return;
    }

    playSound('dig');
    if (checkBoundedWin(res.nextGrid)) {
      handleBoundedWin();
    }
  };

  const handleBoundedWin = () => {
    setStatus('won');
    playSound('win');
    const finishTime = elapsedSec;

    if (mode === 'beginner') {
      const isBetter = stats.bestBeginnerSec === null || finishTime < stats.bestBeginnerSec;
      if (isBetter) setIsNewBest(true);
      persistRecords((prev) => ({
        ...prev,
        bestBeginnerSec:
          prev.bestBeginnerSec === null ? finishTime : Math.min(prev.bestBeginnerSec, finishTime),
      }));
    } else if (mode === 'intermediate') {
      const isBetter = stats.bestIntermediateSec === null || finishTime < stats.bestIntermediateSec;
      if (isBetter) setIsNewBest(true);
      persistRecords((prev) => ({
        ...prev,
        bestIntermediateSec:
          prev.bestIntermediateSec === null
            ? finishTime
            : Math.min(prev.bestIntermediateSec, finishTime),
      }));
    } else if (mode === 'expert') {
      const isBetter = stats.bestExpertSec === null || finishTime < stats.bestExpertSec;
      if (isBetter) setIsNewBest(true);
      persistRecords((prev) => ({
        ...prev,
        bestExpertSec:
          prev.bestExpertSec === null ? finishTime : Math.min(prev.bestExpertSec, finishTime),
      }));
    } else if (mode === 'endless') {
      if (endlessStage >= stats.bestEndlessStage) setIsNewBest(true);
      persistRecords((prev) => ({
        ...prev,
        bestEndlessStage: Math.max(prev.bestEndlessStage, endlessStage + 1),
      }));
    }
  };

  const handleInfiniteCellAction = (gx: number, gy: number, forceFlag = false) => {
    if (status === 'lost') return;
    const key = coordKey(gx, gy);
    const isRev = infWorld.revealed.has(key);
    const isFlg = infWorld.flagged.has(key);
    const useFlag = forceFlag || actionTool === 'flag';

    if (useFlag && !isRev) {
      const nextFlagged = new Set(infWorld.flagged);
      if (nextFlagged.has(key)) nextFlagged.delete(key);
      else nextFlagged.add(key);

      let defusedCount = 0;
      nextFlagged.forEach((fKey) => {
        const [fxStr, fyStr] = fKey.split(',');
        if (isInfiniteMine(infWorld, Number(fxStr), Number(fyStr))) {
          defusedCount += 1;
        }
      });

      setInfWorld((prev) => ({
        ...prev,
        flagged: nextFlagged,
        minesDefused: defusedCount,
      }));
      playSound('flag');
      return;
    }

    if (isRev) {
      const chordRes = chordInfiniteCell(infWorld, gx, gy);
      setInfWorld(chordRes.next);
      if (chordRes.hitMine) {
        setStatus('lost');
        playSound('boom');
      } else if (chordRes.revealedDelta > 0) {
        playSound('chord');
        if (chordRes.next.score > stats.bestInfiniteScore) {
          setIsNewBest(true);
          persistRecords((prev) => ({
            ...prev,
            bestInfiniteScore: Math.max(prev.bestInfiniteScore, chordRes.next.score),
          }));
        }
      }
      return;
    }

    if (isFlg) return;
    if (status === 'ready') setStatus('playing');

    const res = revealInfiniteCell(infWorld, gx, gy);
    setInfWorld(res.next);

    if (res.hitMine) {
      setStatus('lost');
      playSound('boom');
      return;
    }

    playSound('dig');
    if (res.next.score > stats.bestInfiniteScore) {
      setIsNewBest(true);
      persistRecords((prev) => ({
        ...prev,
        bestInfiniteScore: Math.max(prev.bestInfiniteScore, res.next.score),
      }));
    }
  };

  const handleUseSafeHint = () => {
    if (hintUsed || mode === 'infinite1000' || status === 'won' || status === 'lost') return;
    let activeGrid = grid;
    if (!minesGenerated) {
      const rMid = Math.floor(grid.length / 2);
      const cMid = Math.floor((grid[0]?.length ?? 9) / 2);
      activeGrid = populateMinesSafe(grid, totalMines, rMid, cMid);
      setMinesGenerated(true);
      setStatus('playing');
    }
    const target = findSafeHintCell(activeGrid);
    if (!target) return;
    const res = revealBoundedCell(activeGrid, target[0], target[1]);
    setGrid(res.nextGrid);
    setHintUsed(true);
    playSound('chord');
    if (checkBoundedWin(res.nextGrid)) {
      handleBoundedWin();
    }
  };

  const flaggedCount = useMemo(() => {
    if (mode === 'infinite1000') return infWorld.flagged.size;
    let count = 0;
    for (const row of grid) {
      for (const cell of row) {
        if (cell.isFlagged) count += 1;
      }
    }
    return count;
  }, [mode, grid, infWorld]);

  const minesRemaining = Math.max(0, totalMines - flaggedCount);

  const displayBest = useMemo(() => {
    if (mode === 'beginner') {
      return stats.bestBeginnerSec !== null ? formatClock(stats.bestBeginnerSec) : '—';
    }
    if (mode === 'intermediate') {
      return stats.bestIntermediateSec !== null ? formatClock(stats.bestIntermediateSec) : '—';
    }
    if (mode === 'expert') {
      return stats.bestExpertSec !== null ? formatClock(stats.bestExpertSec) : '—';
    }
    if (mode === 'endless') {
      return `Stage ${stats.bestEndlessStage}`;
    }
    return Math.max(stats.bestInfiniteScore, infWorld.score).toLocaleString();
  }, [mode, stats, infWorld.score]);

  const getModeLabel = (m: MinesweeperMode): string => {
    switch (m) {
      case 'beginner':
        return t('modeBeginner');
      case 'intermediate':
        return t('modeIntermediate');
      case 'expert':
        return t('modeExpert');
      case 'endless':
        return t('modeEndless');
      case 'infinite1000':
        return t('modeInfinite1000');
    }
  };

  const handleCopyScore = async () => {
    const resultStr =
      mode === 'infinite1000'
        ? `${infWorld.score.toLocaleString()} pts (${infWorld.revealed.size} tiles)`
        : mode === 'endless'
          ? `Stage ${endlessStage} (${formatClock(elapsedSec)})`
          : formatClock(elapsedSec);
    const text = t('shareText', {
      mode: getModeLabel(mode),
      result: resultStr,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const boundedCols = grid[0]?.length ?? 9;

  return (
    <GlobalContainer>
      <div
        style={{
          paddingTop: 'var(--space-4)',
          paddingBottom: 'var(--space-12)',
          maxWidth: '960px',
          margin: '0 auto',
        }}
      >
        <SectionHeading title={t('title')} subtitle={t('subtitle')} />

        {/* Mode Tabs & Action Controls */}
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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {(
              ['beginner', 'intermediate', 'expert', 'endless', 'infinite1000'] as MinesweeperMode[]
            ).map((m) => {
              const isActive = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => startNewGame(m, 1)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '7px 11px',
                    borderRadius: '10px',
                    border: isActive ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                    background: isActive ? 'rgba(56, 189, 248, 0.16)' : 'transparent',
                    color: isActive ? '#38bdf8' : 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  {m === 'infinite1000' && <InfinityIcon size={14} />}
                  {m === 'endless' && <Layers size={14} />}
                  {getModeLabel(m)}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            {mode !== 'infinite1000' && (
              <button
                type="button"
                onClick={handleUseSafeHint}
                disabled={hintUsed || status === 'won' || status === 'lost'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '7px 11px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  background:
                    !hintUsed && status !== 'won' && status !== 'lost'
                      ? 'rgba(250, 204, 21, 0.14)'
                      : 'transparent',
                  color:
                    !hintUsed && status !== 'won' && status !== 'lost'
                      ? '#fbbf24'
                      : 'var(--text-muted)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor:
                    !hintUsed && status !== 'won' && status !== 'lost' ? 'pointer' : 'not-allowed',
                  opacity: !hintUsed && status !== 'won' && status !== 'lost' ? 1 : 0.55,
                }}
              >
                <Lightbulb size={14} />
                {hintUsed ? t('hintUsedBtn') : t('hintBtn')}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-label={soundEnabled ? t('soundOn') : t('soundOff')}
              title={soundEnabled ? t('soundOn') : t('soundOff')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'transparent',
                color: soundEnabled ? 'var(--text-main)' : 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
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
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'transparent',
                color: 'var(--text-main)',
                cursor: 'pointer',
              }}
            >
              <HelpCircle size={15} />
            </button>

            <button
              type="button"
              onClick={() => startNewGame(mode, mode === 'endless' ? endlessStage : 1)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 11px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-main)',
                color: 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.82rem',
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={14} />
              {t('restartBtn')}
            </button>
          </div>
        </div>

        {/* Scoreboard Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '10px',
            marginBottom: '12px',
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
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: '2px' }}>
              {mode === 'infinite1000' ? t('tilesSweptLabel') : t('minesLeftLabel')}
            </div>
            <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#f87171' }}>
              {mode === 'infinite1000' ? infWorld.revealed.size : minesRemaining}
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
                fontSize: '0.74rem',
                color: 'var(--text-muted)',
                marginBottom: '2px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Timer size={12} color="#38bdf8" />
              {mode === 'infinite1000' ? t('infiniteScoreLabel') : t('timeLabel')}
            </div>
            <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#38bdf8' }}>
              {mode === 'infinite1000' ? infWorld.score.toLocaleString() : formatClock(elapsedSec)}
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
                fontSize: '0.74rem',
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
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fbbf24' }}>
              {displayBest}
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
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: '2px' }}>
              {mode === 'infinite1000' ? t('coordsLabel') : t('stageLabel')}
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#34d399' }}>
              {mode === 'infinite1000'
                ? `${camX}, ${camY}`
                : mode === 'endless'
                  ? `#${endlessStage}`
                  : `${grid.length}×${boundedCols}`}
            </div>
          </div>
        </div>

        {/* Game Board Card */}
        <div
          style={{
            position: 'relative',
            padding: '16px',
            borderRadius: '18px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          {/* Mobile 1-Tap Dig vs Flag Toggle + Tips */}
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
            <div style={{ display: 'inline-flex', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setActionTool('dig')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 12px',
                  borderRadius: '10px',
                  border:
                    actionTool === 'dig' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                  background: actionTool === 'dig' ? 'rgba(56, 189, 248, 0.16)' : 'transparent',
                  color: actionTool === 'dig' ? '#38bdf8' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                <Pickaxe size={15} />
                {t('actionDig')}
              </button>

              <button
                type="button"
                onClick={() => setActionTool('flag')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 12px',
                  borderRadius: '10px',
                  border:
                    actionTool === 'flag' ? '1px solid #f43f5e' : '1px solid var(--border-color)',
                  background: actionTool === 'flag' ? 'rgba(244, 63, 94, 0.16)' : 'transparent',
                  color: actionTool === 'flag' ? '#fb7185' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                <Flag size={15} />
                {t('actionFlag')}
              </button>
            </div>

            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {mode === 'infinite1000'
                ? t('infiniteCamHint')
                : status === 'ready'
                  ? t('safeClickHint')
                  : t('chordHint')}
            </div>
          </div>

          {/* Camera Pan Controls for Infinite 1000x1000 Mode */}
          {mode === 'infinite1000' && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                marginBottom: '12px',
                padding: '8px 12px',
                borderRadius: '12px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
              }}
            >
              <button
                type="button"
                aria-label={t('panLeft')}
                onClick={() => panInfiniteCamera(-4, 0)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  cursor: 'pointer',
                }}
              >
                <ArrowLeft size={15} />
              </button>
              <button
                type="button"
                aria-label={t('panUp')}
                onClick={() => panInfiniteCamera(0, -4)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  cursor: 'pointer',
                }}
              >
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                aria-label={t('panDown')}
                onClick={() => panInfiniteCamera(0, 4)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  cursor: 'pointer',
                }}
              >
                <ArrowDown size={15} />
              </button>
              <button
                type="button"
                aria-label={t('panRight')}
                onClick={() => panInfiniteCamera(4, 0)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  cursor: 'pointer',
                }}
              >
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCamX(infWorld.startX - Math.floor(INFINITE_VIEW_COLS / 2));
                  setCamY(infWorld.startY - Math.floor(INFINITE_VIEW_ROWS / 2));
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-card)',
                  color: '#38bdf8',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Compass size={14} />
                {t('jumpCenterBtn')}
              </button>
            </div>
          )}

          {/* Grid Viewport */}
          <div style={{ overflowX: 'auto', paddingBottom: '4px' }}>
            {mode === 'infinite1000' ? (
              <div
                role="grid"
                aria-label={t('boardAriaLabel')}
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${INFINITE_VIEW_COLS}, minmax(28px, 34px))`,
                  gap: '3px',
                  width: 'fit-content',
                  margin: '0 auto',
                  padding: '8px',
                  borderRadius: '14px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  userSelect: 'none',
                }}
              >
                {Array.from({ length: INFINITE_VIEW_ROWS }).map((_, vy) =>
                  Array.from({ length: INFINITE_VIEW_COLS }).map((__, vx) => {
                    const gx = camX + vx;
                    const gy = camY + vy;
                    const key = coordKey(gx, gy);
                    const isRev = infWorld.revealed.has(key);
                    const isFlg = infWorld.flagged.has(key);
                    const isExploded = infWorld.explodedKey === key;
                    const showLostMine = status === 'lost' && isInfiniteMine(infWorld, gx, gy);
                    const adj = isRev ? getInfiniteAdjacent(infWorld, gx, gy) : 0;

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleInfiniteCellAction(gx, gy, false)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          handleInfiniteCellAction(gx, gy, true);
                        }}
                        aria-label={`${gx},${gy}`}
                        style={{
                          width: '32px',
                          height: '32px',
                          padding: 0,
                          borderRadius: '6px',
                          border: isExploded
                            ? '1px solid #ef4444'
                            : isRev
                              ? '1px solid rgba(148, 163, 184, 0.14)'
                              : '1px solid rgba(148, 163, 184, 0.25)',
                          background: isExploded
                            ? '#dc2626'
                            : isRev
                              ? 'rgba(15, 23, 42, 0.55)'
                              : 'rgba(51, 65, 85, 0.55)',
                          color: adj > 0 ? NUMBER_COLORS[adj] : 'var(--text-main)',
                          fontWeight: 800,
                          fontSize: '0.92rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        {isExploded || showLostMine ? (
                          <Bomb size={15} color={isExploded ? '#ffffff' : '#f87171'} />
                        ) : isFlg ? (
                          <Flag size={14} color="#fb7185" />
                        ) : isRev && adj > 0 ? (
                          adj
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            ) : (
              <div
                role="grid"
                aria-label={t('boardAriaLabel')}
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${boundedCols}, ${boundedCols >= 24 ? '28px' : '34px'})`,
                  gap: '3px',
                  width: 'fit-content',
                  margin: '0 auto',
                  padding: '8px',
                  borderRadius: '14px',
                  background: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  userSelect: 'none',
                }}
              >
                {grid.map((rowArr, r) =>
                  rowArr.map((cell, c) => {
                    const cellSize = boundedCols >= 24 ? '28px' : '34px';
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        onClick={() => handleBoundedCellAction(r, c, false)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          handleBoundedCellAction(r, c, true);
                        }}
                        aria-label={`${r + 1},${c + 1}`}
                        style={{
                          width: cellSize,
                          height: cellSize,
                          padding: 0,
                          borderRadius: '6px',
                          border: cell.exploded
                            ? '1px solid #ef4444'
                            : cell.isRevealed
                              ? '1px solid rgba(148, 163, 184, 0.14)'
                              : '1px solid rgba(148, 163, 184, 0.25)',
                          background: cell.exploded
                            ? '#dc2626'
                            : cell.isRevealed
                              ? 'rgba(15, 23, 42, 0.55)'
                              : 'rgba(51, 65, 85, 0.55)',
                          color:
                            cell.isRevealed && cell.adjacent > 0
                              ? NUMBER_COLORS[cell.adjacent]
                              : 'var(--text-main)',
                          fontWeight: 800,
                          fontSize: boundedCols >= 24 ? '0.82rem' : '0.94rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        {cell.isRevealed && cell.isMine ? (
                          <Bomb
                            size={boundedCols >= 24 ? 13 : 15}
                            color={cell.exploded ? '#ffffff' : '#f87171'}
                          />
                        ) : !cell.isRevealed && cell.isFlagged ? (
                          <Flag size={boundedCols >= 24 ? 12 : 14} color="#fb7185" />
                        ) : cell.isRevealed && cell.adjacent > 0 ? (
                          cell.adjacent
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Win / Loss Outcome Modal */}
          {(status === 'won' || status === 'lost') && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 40,
                borderRadius: '18px',
                background: 'rgba(15, 23, 42, 0.85)',
                backdropFilter: 'blur(5px)',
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
                    {t('bestTimeBadge')}
                  </div>
                )}

                <h3 style={{ margin: '0 0 6px', fontSize: '1.35rem', fontWeight: 800 }}>
                  {status === 'won'
                    ? mode === 'endless'
                      ? t('stageWinTitle')
                      : t('winTitle')
                    : mode === 'infinite1000'
                      ? t('infiniteEndTitle')
                      : t('loseTitle')}
                </h3>
                <p style={{ margin: '0 0 16px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  {status === 'won'
                    ? mode === 'endless'
                      ? t('stageWinSubtitle')
                      : t('winSubtitle')
                    : mode === 'infinite1000'
                      ? t('infiniteEndSubtitle')
                      : t('loseSubtitle')}
                </p>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '10px',
                    marginBottom: '18px',
                  }}
                >
                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {mode === 'infinite1000' ? t('infiniteScoreLabel') : t('finalTimeLabel')}
                    </div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#38bdf8' }}>
                      {mode === 'infinite1000'
                        ? infWorld.score.toLocaleString()
                        : formatClock(elapsedSec)}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {mode === 'endless' ? t('stageReachedLabel') : t('tilesClearedLabel')}
                    </div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#34d399' }}>
                      {mode === 'infinite1000'
                        ? infWorld.revealed.size
                        : mode === 'endless'
                          ? `#${endlessStage}`
                          : grid.flat().filter((c) => c.isRevealed && !c.isMine).length}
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
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-main)',
                      color: 'var(--text-main)',
                      fontWeight: 600,
                      fontSize: '0.86rem',
                      cursor: 'pointer',
                    }}
                  >
                    {copied ? <Check size={15} color="#34d399" /> : <Copy size={15} />}
                    {copied ? t('copiedBtn') : t('copyScoreBtn')}
                  </button>

                  {status === 'won' && mode === 'endless' ? (
                    <button
                      type="button"
                      onClick={() => startNewGame('endless', endlessStage + 1)}
                      style={{
                        flex: 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: 'none',
                        background: 'linear-gradient(90deg, #06b6d4, #2563eb)',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.86rem',
                        cursor: 'pointer',
                      }}
                    >
                      {t('nextStageBtn')}
                      <ArrowRight size={15} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startNewGame(mode, 1)}
                      style={{
                        flex: 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: 'none',
                        background: 'linear-gradient(90deg, #06b6d4, #2563eb)',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.86rem',
                        cursor: 'pointer',
                      }}
                    >
                      <RotateCcw size={15} />
                      {t('playAgainBtn')}
                    </button>
                  )}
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
              href="/tools/draw-perfect-circle-game"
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
              <span>{t('linkCircle')}</span>
              <ArrowRight size={15} color="#38bdf8" />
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
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="minesweeper-online"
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
