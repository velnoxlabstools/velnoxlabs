'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  ConnectionsMode,
  ConnectionsPuzzle,
  PuzzleGroup,
  TileItem,
  GuessRecord,
  DIFFICULTY_STYLES,
  buildPuzzleFromSeed,
  buildCustomPuzzle,
  encodeCustomPayload,
  decodeCustomPayload,
  evaluateGuess,
  shuffleWithRng,
  createRng,
  hashSeedString,
  getUtcDateKey,
  buildEmojiGridText,
} from './connectionsEngine';
import {
  Calendar,
  Infinity as InfinityIcon,
  Smile,
  PlusSquare,
  Shuffle,
  Eraser,
  Send,
  Lightbulb,
  Volume2,
  VolumeX,
  HelpCircle,
  X,
  Trophy,
  Flame,
  Copy,
  Check,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';

interface StoredStats {
  solved: number;
  streak: number;
  bestStreak: number;
}

interface CustomDraftGroup {
  title: string;
  wordsText: string;
}

const STORAGE_KEY = 'velnoxlabs_connections_stats_v1';
const MAX_MISTAKES = 4;

const DEFAULT_STATS: StoredStats = {
  solved: 0,
  streak: 0,
  bestStreak: 0,
};

const EMPTY_DRAFT: CustomDraftGroup[] = [
  { title: '', wordsText: '' },
  { title: '', wordsText: '' },
  { title: '', wordsText: '' },
  { title: '', wordsText: '' },
];

export default function ConnectionsUnlimitedGamePage() {
  const t = useTranslations('ToolUI.connectionsUnlimitedGame');

  const resolveCategory = useCallback(
    (specId: string): { title: string; words: string[] } => {
      const raw = t(`cat_${specId}`);
      const parts = raw
        .split('|')
        .map((p) => p.trim())
        .filter(Boolean);
      return {
        title: parts[0] ?? specId,
        words: parts.slice(1, 5),
      };
    },
    [t]
  );

  // SSR-safe deterministic initial puzzle (upgraded cleanly on mount)
  const initialPuzzle = useMemo(
    () => buildPuzzleFromSeed('velnox-connections-ssr-init', resolveCategory),
    [resolveCategory]
  );

  const [mode, setMode] = useState<ConnectionsMode>('unlimited');
  const [puzzle, setPuzzle] = useState<ConnectionsPuzzle>(initialPuzzle);
  const [remainingTiles, setRemainingTiles] = useState<TileItem[]>(initialPuzzle.tiles);
  const [solvedGroups, setSolvedGroups] = useState<PuzzleGroup[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mistakesUsed, setMistakesUsed] = useState<number>(0);
  const [guessHistory, setGuessHistory] = useState<GuessRecord[]>([]);
  const [guessedKeys, setGuessedKeys] = useState<Set<string>>(new Set());
  const [hintUsed, setHintUsed] = useState<boolean>(false);
  const [hintedTileIds, setHintedTileIds] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');

  const [stats, setStats] = useState<StoredStats>(DEFAULT_STATS);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [showCustomModal, setShowCustomModal] = useState<boolean>(false);
  const [customDraft, setCustomDraft] = useState<CustomDraftGroup[]>(EMPTY_DRAFT);
  const [customError, setCustomError] = useState<string | null>(null);
  const [customCopied, setCustomCopied] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [dailyDateKey, setDailyDateKey] = useState<string>('');

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const puzzleCountRef = useRef<number>(1);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 2100);
  }, []);

  const playSound = useCallback(
    (type: 'tap' | 'solve' | 'wrong' | 'win') => {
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

        if (type === 'tap') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(420, now);
          osc.frequency.exponentialRampToValueAtTime(520, now + 0.04);
          gain.gain.setValueAtTime(0.05, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
          osc.start(now);
          osc.stop(now + 0.05);
        } else if (type === 'solve' || type === 'win') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(type === 'win' ? 523 : 440, now);
          osc.frequency.exponentialRampToValueAtTime(type === 'win' ? 987 : 660, now + 0.2);
          gain.gain.setValueAtTime(0.1, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
          osc.start(now);
          osc.stop(now + 0.24);
        } else {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(210, now);
          osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
          gain.gain.setValueAtTime(0.07, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc.start(now);
          osc.stop(now + 0.16);
        }
      } catch {
        // Ignore restricted audio environments
      }
    },
    [soundEnabled]
  );

  const loadPuzzle = useCallback((nextMode: ConnectionsMode, nextPuzzle: ConnectionsPuzzle) => {
    setMode(nextMode);
    setPuzzle(nextPuzzle);
    setRemainingTiles(nextPuzzle.tiles);
    setSolvedGroups([]);
    setSelectedIds([]);
    setMistakesUsed(0);
    setGuessHistory([]);
    setGuessedKeys(new Set());
    setHintUsed(false);
    setHintedTileIds(new Set());
    setStatus('playing');
    setCopiedShare(false);
    setToastMsg(null);
  }, []);

  const startFreshMode = useCallback(
    (targetMode: 'daily' | 'unlimited' | 'relaxed') => {
      const todayUtc = getUtcDateKey();
      setDailyDateKey(todayUtc);
      const seedStr =
        targetMode === 'daily'
          ? `velnox-connections-daily-${todayUtc}`
          : `velnox-connections-${targetMode}-${Date.now()}-${puzzleCountRef.current++}`;
      const built = buildPuzzleFromSeed(seedStr, resolveCategory);
      loadPuzzle(targetMode, built);
    },
    [resolveCategory, loadPuzzle]
  );

  // Load saved stats + check URL custom puzzle + seed initial unlimited board on mount
  useEffect(() => {
    const todayUtc = getUtcDateKey();
    setDailyDateKey(todayUtc);

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredStats>;
        setStats({
          solved: Number(parsed.solved) || 0,
          streak: Number(parsed.streak) || 0,
          bestStreak: Number(parsed.bestStreak) || 0,
        });
      }
    } catch {
      // Ignore storage read failure
    }

    const params = new URLSearchParams(window.location.search);
    const customParam = params.get('p');
    if (customParam) {
      const decoded = decodeCustomPayload(customParam);
      if (decoded) {
        loadPuzzle('custom', decoded);
        return;
      }
    }

    const fresh = buildPuzzleFromSeed(`velnox-connections-init-${Date.now()}`, resolveCategory);
    loadPuzzle('unlimited', fresh);
  }, [loadPuzzle, resolveCategory]);

  // Re-localize active built-in puzzle cleanly if locale changes while keeping same seed
  useEffect(() => {
    if (puzzle.seedKey === 'custom') return;
    const updated = buildPuzzleFromSeed(puzzle.seedKey, resolveCategory);
    setPuzzle(updated);
    const solvedIds = new Set(solvedGroups.map((g) => g.id));
    setSolvedGroups(updated.groups.filter((g) => solvedIds.has(g.id)));
    setRemainingTiles((prev) => {
      const wordById = new Map(updated.tiles.map((item) => [item.id, item]));
      return prev.map((tItem) => wordById.get(tItem.id) ?? tItem);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolveCategory]);

  const toggleSelectTile = (tileId: string) => {
    if (status !== 'playing') return;
    setSelectedIds((prev) => {
      if (prev.includes(tileId)) {
        playSound('tap');
        return prev.filter((id) => id !== tileId);
      }
      if (prev.length >= 4) return prev;
      playSound('tap');
      return [...prev, tileId];
    });
  };

  const handleShuffle = () => {
    if (status !== 'playing') return;
    const rng = createRng(hashSeedString(`shuf-${Date.now()}-${remainingTiles.length}`));
    setRemainingTiles((prev) => shuffleWithRng(prev, rng));
    playSound('tap');
  };

  const handleUseHint = () => {
    if (hintUsed || status !== 'playing') return;
    const solvedIds = new Set(solvedGroups.map((g) => g.id));
    const targetGroup = puzzle.groups.find((g) => !solvedIds.has(g.id));
    if (!targetGroup) return;

    const matchingTiles = remainingTiles
      .filter((tile) => tile.groupId === targetGroup.id)
      .slice(0, 2);
    if (matchingTiles.length < 2) return;

    setHintedTileIds(new Set(matchingTiles.map((m) => m.id)));
    setHintUsed(true);
    playSound('tap');
    showToast(t('hintAppliedToast'));
  };

  const persistStats = (won: boolean) => {
    setStats((prev) => {
      const nextStreak = won ? prev.streak + 1 : 0;
      const next: StoredStats = {
        solved: won ? prev.solved + 1 : prev.solved,
        streak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write error
      }
      return next;
    });
  };

  const handleSubmitGuess = () => {
    if (status !== 'playing' || selectedIds.length !== 4) return;

    const sortedKey = [...selectedIds].sort().join('|');
    if (guessedKeys.has(sortedKey)) {
      showToast(t('alreadyGuessedToast'));
      return;
    }

    const selectedTiles = remainingTiles.filter((tile) => selectedIds.includes(tile.id));
    const solvedIds = new Set(solvedGroups.map((g) => g.id));
    const remainingGroups = puzzle.groups.filter((g) => !solvedIds.has(g.id));
    const evalRes = evaluateGuess(selectedTiles, remainingGroups);

    const nextGuessed = new Set(guessedKeys);
    nextGuessed.add(sortedKey);
    setGuessedKeys(nextGuessed);

    if (evalRes.kind === 'solved') {
      const nextSolved = [...solvedGroups, evalRes.group];
      const nextRemaining = remainingTiles.filter((tile) => tile.groupId !== evalRes.group.id);
      const nextHistory: GuessRecord[] = [
        ...guessHistory,
        {
          tileIds: selectedTiles.map((x) => x.id),
          difficulties: [
            evalRes.group.difficulty,
            evalRes.group.difficulty,
            evalRes.group.difficulty,
            evalRes.group.difficulty,
          ],
        },
      ];

      setSolvedGroups(nextSolved);
      setRemainingTiles(nextRemaining);
      setSelectedIds([]);
      setHintedTileIds(new Set());
      setGuessHistory(nextHistory);

      if (nextSolved.length === 4) {
        setStatus('won');
        playSound('win');
        persistStats(true);
      } else {
        playSound('solve');
      }
      return;
    }

    const nextHistory: GuessRecord[] = [
      ...guessHistory,
      {
        tileIds: selectedTiles.map((x) => x.id),
        difficulties: evalRes.difficulties,
      },
    ];
    setGuessHistory(nextHistory);
    playSound('wrong');

    if (evalRes.kind === 'oneAway') {
      showToast(t('oneAwayToast'));
    } else {
      showToast(t('notQuiteToast'));
    }

    const nextMistakes = mistakesUsed + 1;
    setMistakesUsed(nextMistakes);

    if (mode !== 'relaxed' && nextMistakes >= MAX_MISTAKES) {
      // Reveal all remaining groups cleanly in difficulty order
      const allSorted = [
        ...solvedGroups,
        ...remainingGroups.sort((a, b) => {
          const order = { yellow: 0, green: 1, blue: 2, purple: 3 };
          return order[a.difficulty] - order[b.difficulty];
        }),
      ];
      setSolvedGroups(allSorted);
      setRemainingTiles([]);
      setSelectedIds([]);
      setStatus('lost');
      persistStats(false);
    }
  };

  const handleCopyResults = async () => {
    const modeLabel =
      mode === 'daily'
        ? t('modeDaily')
        : mode === 'relaxed'
          ? t('modeRelaxed')
          : mode === 'custom'
            ? t('modeCustom')
            : t('modeUnlimited');
    const gridText = buildEmojiGridText(guessHistory);
    const fullText = `${t('shareHeader', { mode: modeLabel, mistakes: mistakesUsed })}\n${gridText}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const parseCustomDraft = () => {
    return customDraft.map((item) => ({
      title: item.title,
      words: item.wordsText
        .split(/[,|\n]/)
        .map((w) => w.trim())
        .filter(Boolean),
    }));
  };

  const handlePlayCustom = () => {
    const parsed = parseCustomDraft();
    const built = buildCustomPuzzle(parsed);
    if (!built) {
      setCustomError(t('customErrorMsg'));
      return;
    }
    setCustomError(null);
    setShowCustomModal(false);
    loadPuzzle('custom', built);
  };

  const handleCopyCustomLink = async () => {
    const parsed = parseCustomDraft();
    const built = buildCustomPuzzle(parsed);
    if (!built) {
      setCustomError(t('customErrorMsg'));
      return;
    }
    setCustomError(null);
    const token = encodeCustomPayload(parsed);
    const url = `${window.location.origin}${window.location.pathname}?p=${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCustomCopied(true);
      setTimeout(() => setCustomCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const mistakesLeft = Math.max(0, MAX_MISTAKES - mistakesUsed);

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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
            <button
              type="button"
              onClick={() => startFreshMode('daily')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: '10px',
                border: mode === 'daily' ? '1px solid #f59e0b' : '1px solid var(--border-color)',
                background: mode === 'daily' ? 'rgba(245, 158, 11, 0.16)' : 'transparent',
                color: mode === 'daily' ? '#fbbf24' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <Calendar size={14} />
              {t('modeDaily')}
            </button>

            <button
              type="button"
              onClick={() => startFreshMode('unlimited')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: '10px',
                border:
                  mode === 'unlimited' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                background: mode === 'unlimited' ? 'rgba(56, 189, 248, 0.16)' : 'transparent',
                color: mode === 'unlimited' ? '#38bdf8' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <InfinityIcon size={14} />
              {t('modeUnlimited')}
            </button>

            <button
              type="button"
              onClick={() => startFreshMode('relaxed')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: '10px',
                border: mode === 'relaxed' ? '1px solid #34d399' : '1px solid var(--border-color)',
                background: mode === 'relaxed' ? 'rgba(52, 211, 153, 0.16)' : 'transparent',
                color: mode === 'relaxed' ? '#34d399' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <Smile size={14} />
              {t('modeRelaxed')}
            </button>

            <button
              type="button"
              onClick={() => {
                setCustomError(null);
                setShowCustomModal(true);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: '10px',
                border: mode === 'custom' ? '1px solid #c084fc' : '1px solid var(--border-color)',
                background: mode === 'custom' ? 'rgba(192, 132, 252, 0.16)' : 'transparent',
                color: mode === 'custom' ? '#d8b4fe' : 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <PlusSquare size={14} />
              {t('modeCustom')}
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              onClick={handleUseHint}
              disabled={hintUsed || status !== 'playing'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '7px 11px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background:
                  !hintUsed && status === 'playing' ? 'rgba(250, 204, 21, 0.14)' : 'transparent',
                color: !hintUsed && status === 'playing' ? '#fbbf24' : 'var(--text-muted)',
                fontWeight: 600,
                fontSize: '0.82rem',
                cursor: !hintUsed && status === 'playing' ? 'pointer' : 'not-allowed',
                opacity: !hintUsed && status === 'playing' ? 1 : 0.55,
              }}
            >
              <Lightbulb size={14} />
              {hintUsed ? t('hintUsedBtn') : t('hintBtn')}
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
          </div>
        </div>

        {/* Scoreboard Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '8px',
            marginBottom: '10px',
          }}
        >
          <div
            style={{
              padding: '7px 10px',
              borderRadius: '12px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '2px' }}>
              {t('solvedGroupsLabel')}
            </div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#38bdf8' }}>
              {solvedGroups.length}/4
            </div>
          </div>

          <div
            style={{
              padding: '7px 10px',
              borderRadius: '12px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '3px' }}>
              {mode === 'relaxed' ? t('mistakesCountLabel') : t('mistakesLeftLabel')}
            </div>
            {mode === 'relaxed' ? (
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#34d399' }}>
                {mistakesUsed}
              </div>
            ) : (
              <div
                style={{ display: 'flex', justifyContent: 'center', gap: '6px', paddingTop: '3px' }}
              >
                {Array.from({ length: MAX_MISTAKES }).map((_, i) => (
                  <span
                    key={i}
                    style={{
                      width: '11px',
                      height: '11px',
                      borderRadius: '50%',
                      background: i < mistakesLeft ? '#f87171' : 'rgba(148, 163, 184, 0.25)',
                      display: 'inline-block',
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          <div
            style={{
              padding: '7px 10px',
              borderRadius: '12px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontSize: '0.72rem',
                color: 'var(--text-muted)',
                marginBottom: '2px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Flame size={12} color="#fb923c" />
              {t('streakLabel')}
            </div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fb923c' }}>
              {stats.streak}
            </div>
          </div>

          <div
            style={{
              padding: '7px 10px',
              borderRadius: '12px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontSize: '0.72rem',
                color: 'var(--text-muted)',
                marginBottom: '2px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <Trophy size={12} color="#fbbf24" />
              {t('totalSolvedLabel')}
            </div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#fbbf24' }}>
              {stats.solved}
            </div>
          </div>
        </div>

        {/* Main 4x4 Board Card */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '16px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          {/* Prompt & Toast */}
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
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              {mode === 'daily' && dailyDateKey ? (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    background: 'rgba(245, 158, 11, 0.14)',
                    color: '#fbbf24',
                    fontWeight: 600,
                  }}
                >
                  <Calendar size={13} />
                  {t('dailyBadge')}: {dailyDateKey}
                </span>
              ) : (
                <span>{t('instructionBanner')}</span>
              )}
            </div>

            {toastMsg && (
              <div
                style={{
                  padding: '4px 12px',
                  borderRadius: '999px',
                  background: '#0f172a',
                  border: '1px solid #fbbf24',
                  color: '#fbbf24',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                }}
              >
                {toastMsg}
              </div>
            )}
          </div>

          {/* Solved Colored Group Banners */}
          {solvedGroups.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                marginBottom: remainingTiles.length > 0 ? '8px' : '14px',
              }}
            >
              {solvedGroups.map((group) => {
                const pal = DIFFICULTY_STYLES[group.difficulty];
                return (
                  <div
                    key={group.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '12px',
                      background: pal.bg,
                      border: `1px solid ${pal.border}`,
                      color: pal.text,
                      textAlign: 'center',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.88rem',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.03em',
                        marginBottom: '3px',
                      }}
                    >
                      {group.title}
                    </div>
                    <div style={{ fontSize: '0.92rem', fontWeight: 600 }}>
                      {group.words.join(', ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Remaining 4-Column Word Grid */}
          {remainingTiles.length > 0 && (
            <div
              role="grid"
              aria-label={t('boardAriaLabel')}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gap: '7px',
                marginBottom: '12px',
              }}
            >
              {remainingTiles.map((tile) => {
                const isSelected = selectedIds.includes(tile.id);
                const isHinted = hintedTileIds.has(tile.id);
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => toggleSelectTile(tile.id)}
                    style={{
                      minHeight: '48px',
                      padding: '6px',
                      borderRadius: '10px',
                      border: isSelected
                        ? '2px solid #38bdf8'
                        : isHinted
                          ? '2px dashed #fbbf24'
                          : '1px solid var(--border-color)',
                      background: isSelected
                        ? '#0284c7'
                        : isHinted
                          ? 'rgba(251, 191, 36, 0.14)'
                          : 'var(--bg-main)',
                      color: isSelected ? '#ffffff' : 'var(--text-main)',
                      fontWeight: 700,
                      fontSize: tile.word.length > 12 ? '0.76rem' : '0.88rem',
                      lineHeight: 1.2,
                      textAlign: 'center',
                      wordBreak: 'break-word',
                      cursor: 'pointer',
                      transition: 'transform 90ms ease, background 110ms ease',
                      transform: isSelected ? 'scale(0.97)' : 'scale(1)',
                    }}
                  >
                    {tile.word}
                  </button>
                );
              })}
            </div>
          )}

          {/* Action Bar: Shuffle, Deselect, Submit */}
          {status === 'playing' ? (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <button
                type="button"
                onClick={handleShuffle}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 15px',
                  borderRadius: '999px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-main)',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.86rem',
                  cursor: 'pointer',
                }}
              >
                <Shuffle size={15} />
                {t('shuffleBtn')}
              </button>

              <button
                type="button"
                onClick={() => setSelectedIds([])}
                disabled={selectedIds.length === 0}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 15px',
                  borderRadius: '999px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-main)',
                  color: selectedIds.length > 0 ? 'var(--text-main)' : 'var(--text-muted)',
                  fontWeight: 600,
                  fontSize: '0.86rem',
                  cursor: selectedIds.length > 0 ? 'pointer' : 'not-allowed',
                  opacity: selectedIds.length > 0 ? 1 : 0.55,
                }}
              >
                <Eraser size={15} />
                {t('deselectBtn')}
              </button>

              <button
                type="button"
                onClick={handleSubmitGuess}
                disabled={selectedIds.length !== 4}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 20px',
                  borderRadius: '999px',
                  border: 'none',
                  background:
                    selectedIds.length === 4
                      ? 'linear-gradient(90deg, #06b6d4, #2563eb)'
                      : 'rgba(148, 163, 184, 0.25)',
                  color: selectedIds.length === 4 ? '#ffffff' : 'var(--text-muted)',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: selectedIds.length === 4 ? 'pointer' : 'not-allowed',
                }}
              >
                <Send size={15} />
                {t('submitBtn')}
              </button>
            </div>
          ) : (
            /* Result & Emoji Share Summary Box */
            <div
              style={{
                padding: '16px',
                borderRadius: '14px',
                background: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                textAlign: 'center',
              }}
            >
              <h3 style={{ margin: '0 0 6px', fontSize: '1.3rem', fontWeight: 800 }}>
                {status === 'won' ? t('winTitle') : t('loseTitle')}
              </h3>
              <p style={{ margin: '0 0 12px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                {status === 'won' ? t('winSubtitle') : t('loseSubtitle')}
              </p>

              <pre
                style={{
                  margin: '0 auto 14px',
                  fontFamily: 'inherit',
                  fontSize: '1.15rem',
                  lineHeight: 1.35,
                  letterSpacing: '0.1em',
                }}
              >
                {buildEmojiGridText(guessHistory)}
              </pre>

              <div
                style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '10px' }}
              >
                <button
                  type="button"
                  onClick={handleCopyResults}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '10px 16px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-card)',
                    color: 'var(--text-main)',
                    fontWeight: 600,
                    fontSize: '0.86rem',
                    cursor: 'pointer',
                  }}
                >
                  {copiedShare ? <Check size={15} color="#34d399" /> : <Copy size={15} />}
                  {copiedShare ? t('copiedBtn') : t('copyResultBtn')}
                </button>

                <button
                  type="button"
                  onClick={() => startFreshMode(mode === 'relaxed' ? 'relaxed' : 'unlimited')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '10px 18px',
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
                  {t('nextPuzzleBtn')}
                </button>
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
              <ArrowRight size={15} color="#38bdf8" />
            </Link>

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
              <ArrowRight size={15} color="#38bdf8" />
            </Link>
          </div>
        </div>

        {/* Custom Puzzle Builder Modal */}
        {showCustomModal && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 90,
              background: 'rgba(0,0,0,0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '520px',
                maxHeight: '90vh',
                overflowY: 'auto',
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
                  marginBottom: '10px',
                }}
              >
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
                  {t('customModalTitle')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCustomModal(false)}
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
              <p style={{ margin: '0 0 14px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                {t('customModalSubtitle')}
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {customDraft.map((grp, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '10px',
                      borderRadius: '12px',
                      background: 'var(--bg-main)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <input
                      type="text"
                      value={grp.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomDraft((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, title: val } : item))
                        );
                      }}
                      placeholder={`${t('customGroupTitlePlaceholder')} #${idx + 1}`}
                      style={{
                        width: '100%',
                        marginBottom: '6px',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-card)',
                        color: 'var(--text-main)',
                        fontSize: '0.85rem',
                      }}
                    />
                    <input
                      type="text"
                      value={grp.wordsText}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomDraft((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, wordsText: val } : item))
                        );
                      }}
                      placeholder={t('customWordsPlaceholder')}
                      style={{
                        width: '100%',
                        padding: '7px 10px',
                        borderRadius: '8px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-card)',
                        color: 'var(--text-main)',
                        fontSize: '0.85rem',
                      }}
                    />
                  </div>
                ))}
              </div>

              {customError && (
                <div
                  style={{
                    marginTop: '10px',
                    color: '#f87171',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                  }}
                >
                  {customError}
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
                <button
                  type="button"
                  onClick={handleCopyCustomLink}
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
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  {customCopied ? <Check size={15} color="#34d399" /> : <Copy size={15} />}
                  {customCopied ? t('copiedBtn') : t('copyCustomLinkBtn')}
                </button>

                <button
                  type="button"
                  onClick={handlePlayCustom}
                  style={{
                    flex: 1,
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: 'none',
                    background: 'linear-gradient(90deg, #06b6d4, #2563eb)',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                  }}
                >
                  {t('playCustomBtn')}
                </button>
              </div>
            </div>
          </div>
        )}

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
            toolSlug="connections-unlimited-game"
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
