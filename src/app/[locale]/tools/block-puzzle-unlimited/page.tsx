'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  GameMode,
  BoardGrid,
  TrayPiece,
  GameSnapshot,
  PIECE_PALETTE,
  createEmptyBoard,
  cloneBoard,
  generateTray,
  canPlacePiece,
  getClearPreview,
  applyPlacement,
  hasAnyValidMove,
  hashSeedString,
  getUtcDateKey,
} from './puzzleEngine';
import {
  Grid,
  Calendar,
  Undo2,
  RotateCcw,
  Volume2,
  VolumeX,
  Trophy,
  Flame,
  Sparkles,
  HelpCircle,
  X,
  Copy,
  Check,
  ArrowRight,
  Layers,
} from 'lucide-react';

interface StoredStats {
  best8x8: number;
  best10x10: number;
  bestDaily: number;
  dailyDate: string;
  gamesPlayed: number;
}

const STORAGE_KEY = 'velnoxlabs_block_puzzle_stats_v1';

const DEFAULT_STATS: StoredStats = {
  best8x8: 0,
  best10x10: 0,
  bestDaily: 0,
  dailyDate: '',
  gamesPlayed: 0,
};

function getGridSizeForMode(mode: GameMode): number {
  return mode === '10x10' ? 10 : 8;
}

function createInitialState(mode: GameMode, seedStr: string) {
  const size = getGridSizeForMode(mode);
  const seed = hashSeedString(seedStr);
  const { tray, nextRngState } = generateTray(seed, 1);
  return {
    board: createEmptyBoard(size),
    tray: tray as (TrayPiece | null)[],
    rngState: nextRngState,
    trayCounter: 2,
  };
}

export default function BlockPuzzleUnlimitedPage() {
  const t = useTranslations('ToolUI.blockPuzzleUnlimited');

  // SSR-safe deterministic initial state (randomized cleanly on mount for non-daily modes)
  const initialSetup = useMemo(() => createInitialState('8x8', 'block-puzzle-ssr-init-8x8'), []);

  const [mode, setMode] = useState<GameMode>('8x8');
  const [board, setBoard] = useState<BoardGrid>(initialSetup.board);
  const [tray, setTray] = useState<(TrayPiece | null)[]>(initialSetup.tray);
  const [rngState, setRngState] = useState<number>(initialSetup.rngState);
  const [trayCounter, setTrayCounter] = useState<number>(initialSetup.trayCounter);

  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [bestCombo, setBestCombo] = useState<number>(0);
  const [linesCleared, setLinesCleared] = useState<number>(0);
  const [piecesPlaced, setPiecesPlaced] = useState<number>(0);

  const [undoSnapshot, setUndoSnapshot] = useState<GameSnapshot | null>(null);
  const [undoUsed, setUndoUsed] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [dailyDateKey, setDailyDateKey] = useState<string>('');

  const [stats, setStats] = useState<StoredStats>(DEFAULT_STATS);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Tap-to-place & Hover preview state
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [hoverAnchor, setHoverAnchor] = useState<{ row: number; col: number } | null>(null);

  // Pointer drag-and-drop state
  const [dragSlot, setDragSlot] = useState<number | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragAnchor, setDragAnchor] = useState<{ row: number; col: number } | null>(null);
  const [isTouchDrag, setIsTouchDrag] = useState<boolean>(false);

  // Visual feedback state
  const [flashingCells, setFlashingCells] = useState<Set<string>>(new Set());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const dragStartRef = useRef<{
    slot: number;
    startX: number;
    startY: number;
    moved: boolean;
    pointerType: string;
  } | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const boardSize = board.length;

  // Web Audio lightweight sound effects
  const playTone = useCallback(
    (type: 'place' | 'clear' | 'combo' | 'gameover', comboLevel = 1) => {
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

        if (type === 'place') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(320, now);
          osc.frequency.exponentialRampToValueAtTime(480, now + 0.06);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
          osc.start(now);
          osc.stop(now + 0.08);
        } else if (type === 'clear' || type === 'combo') {
          const baseFreq = type === 'combo' ? 520 + Math.min(comboLevel, 6) * 55 : 440;
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(baseFreq, now);
          osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.45, now + 0.16);
          gain.gain.setValueAtTime(0.11, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
          osc.start(now);
          osc.stop(now + 0.19);
        } else if (type === 'gameover') {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(240, now);
          osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
          gain.gain.setValueAtTime(0.07, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
          osc.start(now);
          osc.stop(now + 0.3);
        }
      } catch {
        // Ignore audio errors on restricted devices
      }
    },
    [soundEnabled]
  );

  // Load saved stats and randomize initial tray cleanly on client mount
  useEffect(() => {
    const todayUtc = getUtcDateKey();
    setDailyDateKey(todayUtc);

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredStats>;
        setStats({
          best8x8: Number(parsed.best8x8) || 0,
          best10x10: Number(parsed.best10x10) || 0,
          bestDaily: parsed.dailyDate === todayUtc ? Number(parsed.bestDaily) || 0 : 0,
          dailyDate: todayUtc,
          gamesPlayed: Number(parsed.gamesPlayed) || 0,
        });
      } else {
        setStats({ ...DEFAULT_STATS, dailyDate: todayUtc });
      }
    } catch {
      setStats({ ...DEFAULT_STATS, dailyDate: todayUtc });
    }

    // Seed initial client run cleanly
    const freshSeed = `block-puzzle-8x8-${Date.now()}`;
    const fresh = createInitialState('8x8', freshSeed);
    setBoard(fresh.board);
    setTray(fresh.tray);
    setRngState(fresh.rngState);
    setTrayCounter(fresh.trayCounter);
  }, []);

  const currentBest = useMemo(() => {
    if (mode === '10x10') return stats.best10x10;
    if (mode === 'daily') return stats.bestDaily;
    return stats.best8x8;
  }, [mode, stats]);

  const persistBestScore = useCallback(
    (finalScore: number, targetMode: GameMode, countGameIncrement: boolean) => {
      const todayUtc = getUtcDateKey();
      setStats((prev) => {
        const next: StoredStats = {
          best8x8: targetMode === '8x8' ? Math.max(prev.best8x8, finalScore) : prev.best8x8,
          best10x10: targetMode === '10x10' ? Math.max(prev.best10x10, finalScore) : prev.best10x10,
          bestDaily:
            targetMode === 'daily'
              ? Math.max(prev.dailyDate === todayUtc ? prev.bestDaily : 0, finalScore)
              : prev.dailyDate === todayUtc
                ? prev.bestDaily
                : 0,
          dailyDate: todayUtc,
          gamesPlayed: countGameIncrement ? prev.gamesPlayed + 1 : prev.gamesPlayed,
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    []
  );

  const startNewGame = useCallback((targetMode: GameMode) => {
    const todayUtc = getUtcDateKey();
    setDailyDateKey(todayUtc);
    const seedStr =
      targetMode === 'daily'
        ? `velnox-block-daily-${todayUtc}`
        : `velnox-block-${targetMode}-${Date.now()}-${Math.floor(Math.random() * 99999)}`;
    const setup = createInitialState(targetMode, seedStr);

    setMode(targetMode);
    setBoard(setup.board);
    setTray(setup.tray);
    setRngState(setup.rngState);
    setTrayCounter(setup.trayCounter);
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setLinesCleared(0);
    setPiecesPlaced(0);
    setUndoSnapshot(null);
    setUndoUsed(false);
    setIsGameOver(false);
    setIsNewBest(false);
    setSelectedSlot(null);
    setHoverAnchor(null);
    setDragSlot(null);
    setDragPos(null);
    setDragAnchor(null);
    setFlashingCells(new Set());
    setToastMsg(null);
    setCopied(false);
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 1500);
  }, []);

  // Core placement handler shared by both Tap-to-Place and Pointer Drag-and-Drop
  const executePlacement = useCallback(
    (slotIndex: number, anchorRow: number, anchorCol: number) => {
      if (isGameOver) return false;
      const piece = tray[slotIndex];
      if (!piece) return false;
      if (!canPlacePiece(board, piece, anchorRow, anchorCol)) return false;

      // Save undo snapshot before mutating state
      const snapshot: GameSnapshot = {
        board: cloneBoard(board),
        tray: tray.map((p) => (p ? { ...p } : null)),
        score,
        combo,
        bestCombo,
        linesCleared,
        piecesPlaced,
        rngState,
        trayCounter,
      };

      const outcome = applyPlacement(board, piece, anchorRow, anchorCol, combo);
      if (!outcome) return false;

      // Flash cleared rows/cols briefly
      if (outcome.totalClearedLines > 0) {
        const flashSet = new Set<string>();
        for (const r of outcome.clearedRows) {
          for (let c = 0; c < board.length; c += 1) {
            flashSet.add(`${r}-${c}`);
          }
        }
        for (const c of outcome.clearedCols) {
          for (let r = 0; r < board.length; r += 1) {
            flashSet.add(`${r}-${c}`);
          }
        }
        setFlashingCells(flashSet);
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        flashTimerRef.current = setTimeout(() => setFlashingCells(new Set()), 240);
      }

      const nextScore = score + outcome.pointsEarned;
      const nextBestCombo = Math.max(bestCombo, outcome.nextCombo);
      const nextLines = linesCleared + outcome.totalClearedLines;

      // Audio & banner callouts
      if (outcome.allClearBonus) {
        playTone('combo', outcome.nextCombo + 2);
        showToast(`${t('allClearBanner')} +${outcome.pointsEarned}`);
      } else if (outcome.totalClearedLines > 0 && outcome.nextCombo >= 2) {
        playTone('combo', outcome.nextCombo);
        showToast(`${t('comboBanner')} x${outcome.nextCombo} (+${outcome.pointsEarned})`);
      } else if (outcome.totalClearedLines > 0) {
        playTone('clear', outcome.nextCombo);
        showToast(`+${outcome.pointsEarned} ${t('pointsToast')}`);
      } else {
        playTone('place');
      }

      // Consume slot & regenerate tray if all 3 slots empty
      let nextTray = tray.map((p, idx) => (idx === slotIndex ? null : p));
      let nextRng = rngState;
      let nextCounter = trayCounter;

      if (nextTray.every((p) => p === null)) {
        const generated = generateTray(rngState, trayCounter);
        nextTray = generated.tray;
        nextRng = generated.nextRngState;
        nextCounter = trayCounter + 1;
      }

      const anyMoveLeft = hasAnyValidMove(outcome.nextBoard, nextTray);

      setUndoSnapshot(snapshot);
      setBoard(outcome.nextBoard);
      setTray(nextTray);
      setRngState(nextRng);
      setTrayCounter(nextCounter);
      setScore(nextScore);
      setCombo(outcome.nextCombo);
      setBestCombo(nextBestCombo);
      setLinesCleared(nextLines);
      setPiecesPlaced((p) => p + 1);
      setSelectedSlot(null);
      setHoverAnchor(null);
      setDragSlot(null);
      setDragPos(null);
      setDragAnchor(null);

      if (nextScore > currentBest) {
        setIsNewBest(true);
        persistBestScore(nextScore, mode, false);
      }

      if (!anyMoveLeft) {
        setIsGameOver(true);
        persistBestScore(nextScore, mode, true);
        setTimeout(() => playTone('gameover'), 180);
      }

      return true;
    },
    [
      isGameOver,
      tray,
      board,
      score,
      combo,
      bestCombo,
      linesCleared,
      piecesPlaced,
      rngState,
      trayCounter,
      currentBest,
      mode,
      playTone,
      showToast,
      persistBestScore,
      t,
    ]
  );

  const handleUndo = () => {
    if (undoUsed || !undoSnapshot || isGameOver) return;
    setBoard(undoSnapshot.board);
    setTray(undoSnapshot.tray);
    setScore(undoSnapshot.score);
    setCombo(undoSnapshot.combo);
    setBestCombo(undoSnapshot.bestCombo);
    setLinesCleared(undoSnapshot.linesCleared);
    setPiecesPlaced(undoSnapshot.piecesPlaced);
    setRngState(undoSnapshot.rngState);
    setTrayCounter(undoSnapshot.trayCounter);
    setUndoUsed(true);
    setUndoSnapshot(null);
    setSelectedSlot(null);
    setHoverAnchor(null);
    playTone('place');
  };

  // Compute grid anchor from pointer screen coordinates
  const getAnchorFromClientPoint = useCallback(
    (clientX: number, clientY: number, piece: TrayPiece, applyTouchLift: boolean) => {
      const boardEl = boardRef.current;
      if (!boardEl) return null;
      const rect = boardEl.getBoundingClientRect();
      const effectiveY = applyTouchLift ? clientY - 52 : clientY;

      const cellW = rect.width / boardSize;
      const cellH = rect.height / boardSize;
      const gx = (clientX - rect.left) / cellW;
      const gy = (effectiveY - rect.top) / cellH;

      const pRows = piece.matrix.length;
      const pCols = piece.matrix[0]?.length ?? 1;

      const anchorCol = Math.round(gx - pCols / 2);
      const anchorRow = Math.round(gy - pRows / 2);

      if (gx < -1.5 || gy < -1.5 || gx > boardSize + 1.5 || gy > boardSize + 1.5) {
        return null;
      }

      return { row: anchorRow, col: anchorCol };
    },
    [boardSize]
  );

  // Global pointer tracking for smooth drag-and-drop on mouse & touch
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const info = dragStartRef.current;
      if (!info) return;
      const piece = tray[info.slot];
      if (!piece) return;

      const dist = Math.hypot(e.clientX - info.startX, e.clientY - info.startY);
      if (!info.moved && dist > 6) {
        info.moved = true;
        setDragSlot(info.slot);
        setSelectedSlot(info.slot);
        setIsTouchDrag(info.pointerType === 'touch');
      }

      if (info.moved) {
        const touchLift = info.pointerType === 'touch';
        setDragPos({ x: e.clientX, y: e.clientY });
        setDragAnchor(getAnchorFromClientPoint(e.clientX, e.clientY, piece, touchLift));
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const info = dragStartRef.current;
      if (!info) return;
      dragStartRef.current = null;

      const piece = tray[info.slot];
      if (info.moved && piece) {
        const touchLift = info.pointerType === 'touch';
        const target = getAnchorFromClientPoint(e.clientX, e.clientY, piece, touchLift);
        if (target && canPlacePiece(board, piece, target.row, target.col)) {
          executePlacement(info.slot, target.row, target.col);
        } else {
          setDragSlot(null);
          setDragPos(null);
          setDragAnchor(null);
        }
      } else {
        // Short tap toggles selection for tap-to-place mode
        setDragSlot(null);
        setDragPos(null);
        setDragAnchor(null);
        setSelectedSlot((prev) => (prev === info.slot ? null : info.slot));
        setHoverAnchor(null);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [tray, board, getAnchorFromClientPoint, executePlacement]);

  // Active piece + active preview anchor (either from dragging or from tap-hovering)
  const activeSlot = dragSlot !== null ? dragSlot : selectedSlot;
  const activePiece = activeSlot !== null ? tray[activeSlot] : null;
  const activeAnchor = dragSlot !== null ? dragAnchor : hoverAnchor;

  const previewInfo = useMemo(() => {
    if (!activePiece || !activeAnchor) {
      return {
        valid: false,
        ghostCells: new Set<string>(),
        clearRows: new Set<number>(),
        clearCols: new Set<number>(),
      };
    }

    const valid = canPlacePiece(board, activePiece, activeAnchor.row, activeAnchor.col);
    const ghostCells = new Set<string>();
    for (let r = 0; r < activePiece.matrix.length; r += 1) {
      for (let c = 0; c < activePiece.matrix[0].length; c += 1) {
        if (activePiece.matrix[r][c] === 1) {
          const br = activeAnchor.row + r;
          const bc = activeAnchor.col + c;
          if (br >= 0 && bc >= 0 && br < boardSize && bc < boardSize) {
            ghostCells.add(`${br}-${bc}`);
          }
        }
      }
    }

    const clearRes = valid
      ? getClearPreview(board, activePiece, activeAnchor.row, activeAnchor.col)
      : { rows: [], cols: [] };

    return {
      valid,
      ghostCells,
      clearRows: new Set<number>(clearRes.rows),
      clearCols: new Set<number>(clearRes.cols),
    };
  }, [activePiece, activeAnchor, board, boardSize]);

  // Center-snapped anchor when user hovers/taps a specific grid cell in tap-to-place mode
  const getTapAnchor = useCallback(
    (cellRow: number, cellCol: number, piece: TrayPiece) => {
      const pRows = piece.matrix.length;
      const pCols = piece.matrix[0]?.length ?? 1;
      const row = Math.max(0, Math.min(boardSize - pRows, cellRow - Math.floor(pRows / 2)));
      const col = Math.max(0, Math.min(boardSize - pCols, cellCol - Math.floor(pCols / 2)));
      return { row, col };
    },
    [boardSize]
  );

  const handleCopyScore = async () => {
    const modeName =
      mode === '8x8' ? t('mode8x8') : mode === '10x10' ? t('mode10x10') : t('modeDaily');
    const text = t('shareText', {
      mode: modeName,
      score: score.toLocaleString(),
      lines: linesCleared,
      combo: bestCombo,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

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

        {/* Mode Switcher & Utility Controls */}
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
          {/* Game Modes */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              onClick={() => startNewGame('8x8')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 13px',
                borderRadius: '10px',
                border: mode === '8x8' ? '1px solid #06b6d4' : '1px solid var(--border-color)',
                background: mode === '8x8' ? 'rgba(6, 182, 212, 0.16)' : 'transparent',
                color: mode === '8x8' ? '#22d3ee' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              <Grid size={15} />
              {t('mode8x8')}
            </button>

            <button
              type="button"
              onClick={() => startNewGame('10x10')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 13px',
                borderRadius: '10px',
                border: mode === '10x10' ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                background: mode === '10x10' ? 'rgba(59, 130, 246, 0.16)' : 'transparent',
                color: mode === '10x10' ? '#60a5fa' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              <Layers size={15} />
              {t('mode10x10')}
            </button>

            <button
              type="button"
              onClick={() => startNewGame('daily')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 13px',
                borderRadius: '10px',
                border: mode === 'daily' ? '1px solid #f59e0b' : '1px solid var(--border-color)',
                background: mode === 'daily' ? 'rgba(245, 158, 11, 0.16)' : 'transparent',
                color: mode === 'daily' ? '#fbbf24' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              <Calendar size={15} />
              {t('modeDaily')}
            </button>
          </div>

          {/* Undo, Sound, Restart, Help */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoUsed || !undoSnapshot || isGameOver}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background:
                  !undoUsed && undoSnapshot && !isGameOver
                    ? 'rgba(16, 185, 129, 0.15)'
                    : 'transparent',
                color: !undoUsed && undoSnapshot && !isGameOver ? '#34d399' : 'var(--text-muted)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: !undoUsed && undoSnapshot && !isGameOver ? 'pointer' : 'not-allowed',
                opacity: !undoUsed && undoSnapshot && !isGameOver ? 1 : 0.55,
              }}
            >
              <Undo2 size={15} />
              {undoUsed ? t('undoUsedBtn') : t('undoBtn')}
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

        {/* Live Scoreboard Strip */}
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
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#22d3ee' }}>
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
              <Flame size={12} color="#f97316" />
              {t('comboLabel')}
            </div>
            <div
              style={{
                fontSize: '1.35rem',
                fontWeight: 800,
                color: combo > 0 ? '#fb923c' : 'var(--text-main)',
              }}
            >
              {combo > 0 ? `x${combo}` : '—'}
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
              <Sparkles size={12} color="#34d399" />
              {t('linesLabel')}
            </div>
            <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#34d399' }}>
              {linesCleared}
            </div>
          </div>
        </div>

        {/* Main Game Stage: Grid Board + 3-Piece Tray */}
        <div
          style={{
            position: 'relative',
            padding: '16px',
            borderRadius: '18px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          {/* Daily UTC Badge & Floating Callout Toast */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              marginBottom: '12px',
              minHeight: '28px',
            }}
          >
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              {mode === 'daily' && dailyDateKey ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: 'rgba(245, 158, 11, 0.14)',
                    color: '#fbbf24',
                    fontWeight: 600,
                  }}
                >
                  <Calendar size={13} />
                  {t('dailyBadge')}: {dailyDateKey}
                </span>
              ) : activeSlot !== null ? (
                <span>{t('selectPieceHint')}</span>
              ) : (
                <span>{t('dragOrTapHint')}</span>
              )}
            </div>

            {toastMsg && (
              <div
                style={{
                  padding: '4px 12px',
                  borderRadius: '999px',
                  background: 'linear-gradient(90deg, #06b6d4, #3b82f6)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  boxShadow: '0 4px 14px rgba(6, 182, 212, 0.35)',
                }}
              >
                {toastMsg}
              </div>
            )}
          </div>

          {/* Grid Board */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              ref={boardRef}
              role="grid"
              aria-label={t('boardAriaLabel')}
              onMouseLeave={() => {
                if (dragSlot === null) setHoverAnchor(null);
              }}
              style={{
                width: '100%',
                maxWidth: boardSize === 10 ? '430px' : '400px',
                aspectRatio: '1 / 1',
                display: 'grid',
                gridTemplateColumns: `repeat(${boardSize}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${boardSize}, minmax(0, 1fr))`,
                gap: boardSize === 10 ? '3px' : '4px',
                padding: '8px',
                borderRadius: '14px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                userSelect: 'none',
                touchAction: 'manipulation',
              }}
            >
              {board.map((rowArr, r) =>
                rowArr.map((cellColor, c) => {
                  const key = `${r}-${c}`;
                  const isFlashing = flashingCells.has(key);
                  const isGhost = previewInfo.ghostCells.has(key);
                  const isWillClear =
                    previewInfo.valid &&
                    (previewInfo.clearRows.has(r) || previewInfo.clearCols.has(c));

                  const palette = cellColor ? PIECE_PALETTE[cellColor] : null;
                  const activePalette = activePiece ? PIECE_PALETTE[activePiece.color] : null;

                  let cellBg = 'rgba(148, 163, 184, 0.12)';
                  let cellBorder = '1px solid rgba(148, 163, 184, 0.15)';
                  let cellShadow = 'none';
                  let cellTransform = 'scale(1)';

                  if (palette) {
                    cellBg = `linear-gradient(135deg, ${palette.highlight} 0%, ${palette.fill} 65%)`;
                    cellBorder = `1px solid ${palette.border}`;
                    cellShadow = `inset 0 2px 3px rgba(255,255,255,0.28), 0 2px 6px ${palette.glow}`;
                  }

                  if (isWillClear) {
                    cellBorder = '2px solid #fbbf24';
                    cellShadow = '0 0 12px rgba(251, 191, 36, 0.55)';
                  }

                  if (isGhost && activePalette) {
                    if (previewInfo.valid) {
                      cellBg = activePalette.glow;
                      cellBorder = `2px dashed ${activePalette.highlight}`;
                      cellTransform = 'scale(0.96)';
                    } else {
                      cellBg = 'rgba(239, 68, 68, 0.25)';
                      cellBorder = '2px dashed #ef4444';
                    }
                  }

                  if (isFlashing) {
                    cellBg = '#fef08a';
                    cellShadow = '0 0 16px rgba(250, 204, 21, 0.85)';
                    cellTransform = 'scale(1.06)';
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      onMouseEnter={() => {
                        if (dragSlot === null && selectedSlot !== null && tray[selectedSlot]) {
                          setHoverAnchor(getTapAnchor(r, c, tray[selectedSlot]!));
                        }
                      }}
                      onClick={() => {
                        if (selectedSlot !== null && tray[selectedSlot]) {
                          const anchor = getTapAnchor(r, c, tray[selectedSlot]!);
                          executePlacement(selectedSlot, anchor.row, anchor.col);
                        }
                      }}
                      aria-label={`${r + 1},${c + 1}`}
                      style={{
                        width: '100%',
                        height: '100%',
                        padding: 0,
                        borderRadius: boardSize === 10 ? '5px' : '6px',
                        background: cellBg,
                        border: cellBorder,
                        boxShadow: cellShadow,
                        transform: cellTransform,
                        transition: 'transform 110ms ease, background 110ms ease',
                        cursor: selectedSlot !== null ? 'pointer' : 'default',
                      }}
                    />
                  );
                })
              )}
            </div>

            {/* 3-Piece Tray */}
            <div
              style={{
                width: '100%',
                maxWidth: '540px',
                marginTop: '16px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px',
                  fontSize: '0.82rem',
                  color: 'var(--text-muted)',
                }}
              >
                <span style={{ fontWeight: 600 }}>{t('trayTitle')}</span>
                <span>
                  {t('piecesLeft')}: {tray.filter(Boolean).length}/3
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: '10px',
                }}
              >
                {tray.map((piece, idx) => {
                  const isSelected = selectedSlot === idx;
                  const isBeingDragged = dragSlot === idx;
                  const fitsSomewhere = piece ? hasAnyValidMove(board, [piece]) : false;

                  return (
                    <div
                      key={piece ? piece.uid : `empty-slot-${idx}`}
                      onPointerDown={(e) => {
                        if (!piece || isGameOver) return;
                        e.preventDefault();
                        dragStartRef.current = {
                          slot: idx,
                          startX: e.clientX,
                          startY: e.clientY,
                          moved: false,
                          pointerType: e.pointerType,
                        };
                      }}
                      style={{
                        minHeight: '108px',
                        borderRadius: '14px',
                        background: isSelected ? 'rgba(6, 182, 212, 0.14)' : 'var(--bg-main)',
                        border: isSelected ? '2px solid #06b6d4' : '1px solid var(--border-color)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '10px',
                        cursor: piece && !isGameOver ? 'grab' : 'default',
                        touchAction: piece ? 'none' : 'auto',
                        opacity: !piece ? 0.35 : isBeingDragged ? 0.25 : !fitsSomewhere ? 0.45 : 1,
                        transition: 'border-color 120ms ease, background 120ms ease',
                      }}
                    >
                      {piece && (
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: `repeat(${piece.matrix[0].length}, 18px)`,
                            gridTemplateRows: `repeat(${piece.matrix.length}, 18px)`,
                            gap: '3px',
                            pointerEvents: 'none',
                          }}
                        >
                          {piece.matrix.map((mRow, mr) =>
                            mRow.map((val, mc) => {
                              const pal = PIECE_PALETTE[piece.color];
                              return (
                                <div
                                  key={`${mr}-${mc}`}
                                  style={{
                                    width: '18px',
                                    height: '18px',
                                    borderRadius: '4px',
                                    background:
                                      val === 1
                                        ? `linear-gradient(135deg, ${pal.highlight} 0%, ${pal.fill} 70%)`
                                        : 'transparent',
                                    border: val === 1 ? `1px solid ${pal.border}` : 'none',
                                    boxShadow:
                                      val === 1 ? 'inset 0 1px 2px rgba(255,255,255,0.3)' : 'none',
                                  }}
                                />
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Floating Drag Ghost */}
          {dragSlot !== null && dragPos && tray[dragSlot] && (
            <div
              style={{
                position: 'fixed',
                left: dragPos.x,
                top: isTouchDrag ? dragPos.y - 52 : dragPos.y,
                transform: 'translate(-50%, -50%) scale(1.12)',
                pointerEvents: 'none',
                zIndex: 80,
                display: 'grid',
                gridTemplateColumns: `repeat(${tray[dragSlot]!.matrix[0].length}, 28px)`,
                gridTemplateRows: `repeat(${tray[dragSlot]!.matrix.length}, 28px)`,
                gap: '4px',
                filter: 'drop-shadow(0 10px 18px rgba(0, 0, 0, 0.4))',
              }}
            >
              {tray[dragSlot]!.matrix.map((mRow, mr) =>
                mRow.map((val, mc) => {
                  const pal = PIECE_PALETTE[tray[dragSlot]!.color];
                  return (
                    <div
                      key={`${mr}-${mc}`}
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '6px',
                        background:
                          val === 1
                            ? `linear-gradient(135deg, ${pal.highlight} 0%, ${pal.fill} 68%)`
                            : 'transparent',
                        border: val === 1 ? `1px solid ${pal.border}` : 'none',
                      }}
                    />
                  );
                })
              )}
            </div>
          )}

          {/* Game Over Overlay */}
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
                  maxWidth: '380px',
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
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#22d3ee' }}>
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
                      {t('linesClearedLabel')}
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#34d399' }}>
                      {linesCleared}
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
                      {t('bestComboLabel')}
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fb923c' }}>
                      x{Math.max(1, bestCombo)}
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
                    {copied ? <Check size={15} color="#34d399" /> : <Copy size={15} />}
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
                      background: 'linear-gradient(90deg, #06b6d4, #2563eb)',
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

        {/* Related Free Browser Games */}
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
              <ArrowRight size={15} color="#22d3ee" />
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
              <ArrowRight size={15} color="#22d3ee" />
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
              <ArrowRight size={15} color="#22d3ee" />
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
          <NextStepTools currentSlug="block-puzzle-unlimited" />
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="block-puzzle-unlimited"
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
