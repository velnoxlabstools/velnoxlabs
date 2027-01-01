'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  WordLength,
  TileState,
  WORD_BANKS,
  seededRandomWordle,
  evaluateWordleGuess,
  encodeCustomWord,
  decodeCustomWord,
} from './wordleData';
import {
  Sparkles,
  Flame,
  Trophy,
  Copy,
  Check,
  Calendar,
  Infinity as InfinityIcon,
  HelpCircle,
  X,
  RotateCcw,
  Delete,
  CornerDownLeft,
  ShieldAlert,
  Link2,
} from 'lucide-react';

type WordleMode = 'unlimited' | 'daily' | 'custom';

interface StoredWordleStats {
  played: number;
  won: number;
  streak: number;
  maxStreak: number;
}

const STORAGE_KEY = 'velnoxlabs_wordle_unlimited_stats_v1';
const MAX_GUESSES = 6;
const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function WordleUnlimitedGamePage() {
  const tUI = useTranslations('ToolUI.wordleUnlimitedGame');

  const [mode, setMode] = useState<WordleMode>('unlimited');
  const [wordLength, setWordLength] = useState<WordLength>(5);
  const [hardMode, setHardMode] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [showCustomModal, setShowCustomModal] = useState<boolean>(false);
  const [customWordInput, setCustomWordInput] = useState<string>('');
  const [customLinkCopied, setCustomLinkCopied] = useState<boolean>(false);
  const [customTarget, setCustomTarget] = useState<string | null>(null);

  const [stats, setStats] = useState<StoredWordleStats>({
    played: 0,
    won: 0,
    streak: 0,
    maxStreak: 0,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setStats(JSON.parse(raw));
    } catch {
      // Ignore
    }
    // Check URL ?c= custom challenge
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('c');
      if (code) {
        const decoded = decodeCustomWord(code);
        if (decoded) {
          setMode('custom');
          setCustomTarget(decoded);
          setWordLength(decoded.length as WordLength);
        }
      }
    }
  }, []);

  const saveStats = useCallback((next: StoredWordleStats) => {
    setStats(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const todayStr = useMemo(() => getTodayStr(), []);
  const [seedCounter, setSeedCounter] = useState<number>(() => Date.now());

  const targetWord = useMemo(() => {
    if (mode === 'custom' && customTarget) return customTarget;
    const bank = WORD_BANKS[wordLength];
    const seedStr =
      mode === 'daily'
        ? `wordle-daily-${todayStr}-${wordLength}`
        : `wordle-unlim-${seedCounter}-${wordLength}`;
    const rng = seededRandomWordle(seedStr);
    return bank[Math.floor(rng() * bank.length)];
  }, [mode, customTarget, wordLength, todayStr, seedCounter]);

  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [gameStatus, setGameStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [revealedHints, setRevealedHints] = useState<Record<number, string>>({});
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const resetBoard = useCallback((newSeed: boolean = false) => {
    setGuesses([]);
    setCurrentGuess('');
    setStatusMessage('');
    setGameStatus('playing');
    setHintsUsed(0);
    setRevealedHints({});
    setCopiedShare(false);
    if (newSeed) setSeedCounter((s) => s + 1);
  }, []);

  const handleLengthChange = (len: WordLength) => {
    setWordLength(len);
    if (mode === 'custom') setMode('unlimited');
    resetBoard(true);
  };

  const handleModeSwitch = (nextMode: 'unlimited' | 'daily') => {
    setMode(nextMode);
    setCustomTarget(null);
    resetBoard(nextMode === 'unlimited');
  };

  // Compute keyboard letter states
  const keyStates = useMemo(() => {
    const map: Record<string, TileState> = {};
    const priority: Record<TileState, number> = { empty: 0, absent: 1, present: 2, correct: 3 };
    guesses.forEach((g) => {
      const evalRow = evaluateWordleGuess(g, targetWord);
      g.split('').forEach((ch, idx) => {
        const st = evalRow[idx];
        if (!map[ch] || priority[st] > priority[map[ch]]) {
          map[ch] = st;
        }
      });
    });
    return map;
  }, [guesses, targetWord]);

  const submitGuess = useCallback(() => {
    if (gameStatus !== 'playing') return;
    if (currentGuess.length < wordLength) {
      setStatusMessage(tUI('notEnoughLetters'));
      return;
    }

    // Hard mode validation: must reuse revealed greens/yellows
    if (hardMode && guesses.length > 0) {
      const lastGuess = guesses[guesses.length - 1];
      const lastEval = evaluateWordleGuess(lastGuess, targetWord);
      for (let i = 0; i < wordLength; i++) {
        if (lastEval[i] === 'correct' && currentGuess[i] !== lastGuess[i]) {
          setStatusMessage(tUI('hardModeError', { letter: lastGuess[i], pos: i + 1 }));
          return;
        }
        if (lastEval[i] === 'present' && !currentGuess.includes(lastGuess[i])) {
          setStatusMessage(tUI('hardModeMissing', { letter: lastGuess[i] }));
          return;
        }
      }
    }

    const nextGuesses = [...guesses, currentGuess];
    setGuesses(nextGuesses);
    setCurrentGuess('');
    setStatusMessage('');

    if (currentGuess === targetWord) {
      setGameStatus('won');
      const nextStreak = stats.streak + 1;
      saveStats({
        played: stats.played + 1,
        won: stats.won + 1,
        streak: nextStreak,
        maxStreak: Math.max(stats.maxStreak, nextStreak),
      });
    } else if (nextGuesses.length >= MAX_GUESSES) {
      setGameStatus('lost');
      saveStats({
        ...stats,
        played: stats.played + 1,
        streak: 0,
      });
    }
  }, [gameStatus, currentGuess, wordLength, hardMode, guesses, targetWord, tUI, stats, saveStats]);

  const handleKeyInput = useCallback(
    (key: string) => {
      if (gameStatus !== 'playing') return;
      setStatusMessage('');
      if (key === 'ENTER') {
        submitGuess();
      } else if (key === 'BACK' || key === 'BACKSPACE') {
        setCurrentGuess((prev) => prev.slice(0, -1));
      } else if (/^[A-Z]$/.test(key) && currentGuess.length < wordLength) {
        setCurrentGuess((prev) => prev + key);
      }
    },
    [gameStatus, submitGuess, currentGuess.length, wordLength]
  );

  // Physical Keyboard Listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showCustomModal) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleKeyInput('ENTER');
      } else if (e.key === 'Backspace') {
        handleKeyInput('BACK');
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKeyInput(e.key.toUpperCase());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyInput, showCustomModal]);

  // Smart AI Hint
  const handleAiHint = () => {
    if (gameStatus !== 'playing' || hintsUsed >= 2) return;
    const unrevealedIndices: number[] = [];
    for (let i = 0; i < wordLength; i++) {
      const alreadyGreen = guesses.some((g) => g[i] === targetWord[i]);
      if (!alreadyGreen && !revealedHints[i]) {
        unrevealedIndices.push(i);
      }
    }
    if (unrevealedIndices.length === 0) return;
    const pickIdx = unrevealedIndices[Math.floor(Math.random() * unrevealedIndices.length)];
    setRevealedHints((prev) => ({ ...prev, [pickIdx]: targetWord[pickIdx] }));
    setHintsUsed((h) => h + 1);
    setStatusMessage(tUI('hintRevealedMsg', { letter: targetWord[pickIdx], pos: pickIdx + 1 }));
  };

  const handleCopyShare = () => {
    const grid = guesses
      .map((g) =>
        evaluateWordleGuess(g, targetWord)
          .map((st) => (st === 'correct' ? '🟩' : st === 'present' ? '🟨' : '⬛'))
          .join('')
      )
      .join('\n');
    const scoreStr = gameStatus === 'won' ? `${guesses.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`;
    const text = `VelnoxLabs Wordle (${wordLength}L) ${scoreStr}\n\n${grid}\n\nvelnoxlabs.com/tools/wordle-unlimited-game`;
    navigator.clipboard.writeText(text);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleCreateCustomLink = () => {
    const clean = customWordInput.toUpperCase().replace(/[^A-Z]/g, '');
    if (clean.length < 3 || clean.length > 6) return;
    const code = encodeCustomWord(clean);
    const url = `${window.location.origin}${window.location.pathname}?c=${code}`;
    navigator.clipboard.writeText(url);
    setCustomLinkCopied(true);
    setTimeout(() => setCustomLinkCopied(false), 2500);
  };

  return (
    <GlobalContainer maxWidth="2xl">
      <div style={{ paddingTop: 'var(--space-4)', paddingBottom: 'var(--space-12)' }}>
        <SectionHeading
          title={tUI('title')}
          subtitle={tUI('subtitle')}
          toolSlug="wordle-unlimited-game"
        />

        {/* Top Control Bar */}
        <div
          style={{
            marginTop: 'var(--space-3)',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '9px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '8px',
          }}
        >
          {/* Mode Buttons */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => handleModeSwitch('unlimited')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                border:
                  mode === 'unlimited' ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                backgroundColor: mode === 'unlimited' ? '#3b82f6' : 'var(--bg-page)',
                color: mode === 'unlimited' ? '#ffffff' : 'var(--text-main)',
              }}
            >
              <InfinityIcon size={14} />
              {tUI('modeUnlimited')}
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('daily')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: mode === 'daily' ? '1px solid #3b82f6' : '1px solid var(--border-color)',
                backgroundColor: mode === 'daily' ? '#3b82f6' : 'var(--bg-page)',
                color: mode === 'daily' ? '#ffffff' : 'var(--text-main)',
              }}
            >
              <Calendar size={14} />
              {tUI('modeDaily')}
            </button>
            <button
              type="button"
              onClick={() => setShowCustomModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                border: mode === 'custom' ? '1px solid #8b5cf6' : '1px solid var(--border-color)',
                backgroundColor: mode === 'custom' ? '#8b5cf6' : 'var(--bg-page)',
                color: mode === 'custom' ? '#ffffff' : 'var(--text-main)',
              }}
            >
              <Link2 size={14} />
              {tUI('customWordBtn')}
            </button>
          </div>

          {/* Right: Stats + Hard Mode + Help */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.78rem',
                fontWeight: 700,
                color: '#f59e0b',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                padding: '4px 10px',
                borderRadius: '16px',
              }}
            >
              <Flame size={13} /> {tUI('streakLabel')}: {stats.streak}
            </span>

            <button
              type="button"
              onClick={() => setHardMode((h) => !h)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: hardMode ? '#ef4444' : 'var(--bg-page)',
                color: hardMode ? '#ffffff' : 'var(--text-muted)',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <ShieldAlert size={13} />
              {tUI('hardModeLabel')}
            </button>

            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-page)',
                color: 'var(--text-main)',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <HelpCircle size={13} />
              {tUI('howToPlayBtn')}
            </button>
          </div>
        </div>

        {/* Word Length Selector + AI Hint Bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '10px',
          }}
        >
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            {([3, 4, 5, 6] as WordLength[]).map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => handleLengthChange(len)}
                style={{
                  padding: '4px 11px',
                  borderRadius: '16px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: '1px solid var(--border-color)',
                  backgroundColor: wordLength === len ? '#10b981' : 'var(--bg-card)',
                  color: wordLength === len ? '#ffffff' : 'var(--text-muted)',
                }}
              >
                {tUI('lettersOption', { count: len })}
              </button>
            ))}
            <span
              style={{
                padding: '3px 9px',
                borderRadius: '12px',
                fontSize: '0.72rem',
                fontWeight: 700,
                backgroundColor: 'rgba(59, 130, 246, 0.12)',
                color: '#60a5fa',
                border: '1px solid rgba(59, 130, 246, 0.25)',
              }}
            >
              🔤 {tUI('wordLangBadge')}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={handleAiHint}
              disabled={gameStatus !== 'playing' || hintsUsed >= 2}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: hintsUsed < 2 && gameStatus === 'playing' ? '#8b5cf6' : '#475569',
                color: '#ffffff',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: hintsUsed < 2 && gameStatus === 'playing' ? 'pointer' : 'not-allowed',
              }}
            >
              <Sparkles size={13} />
              {tUI('aiHintBtn')} ({2 - hintsUsed})
            </button>

            {mode === 'unlimited' && (
              <button
                type="button"
                onClick={() => resetBoard(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--text-main)',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={13} />
                {tUI('newWordBtn')}
              </button>
            )}
          </div>
        </div>

        {/* Guide */}
        {showGuide && (
          <div
            style={{
              backgroundColor: 'rgba(59, 130, 246, 0.08)',
              border: '1px solid rgba(59, 130, 246, 0.28)',
              borderRadius: '10px',
              padding: '10px 14px',
              marginBottom: '14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <div style={{ fontSize: '0.82rem', color: 'var(--text-main)' }}>
              <strong style={{ color: '#3b82f6' }}>🟩 {tUI('quickGuideTitle')}: </strong>
              {tUI('quickGuideBody')}
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* GAME BOARD */}
        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '14px',
            padding: '14px 12px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          {/* Revealed AI Hints Banner */}
          {Object.keys(revealedHints).length > 0 && (
            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#a78bfa' }}>
              ✨ {tUI('aiHintActiveLabel')}:{' '}
              {Array.from({ length: wordLength })
                .map((_, idx) => (revealedHints[idx] ? revealedHints[idx] : '_'))
                .join(' ')}
            </div>
          )}

          {/* Status Message */}
          {statusMessage && (
            <div
              style={{
                padding: '5px 12px',
                borderRadius: '8px',
                backgroundColor: 'rgba(245, 158, 11, 0.15)',
                color: '#f59e0b',
                fontSize: '0.8rem',
                fontWeight: 700,
              }}
            >
              {statusMessage}
            </div>
          )}

          {/* 6xN Wordle Grid */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {Array.from({ length: MAX_GUESSES }).map((_, rowIdx) => {
              const isSubmitted = rowIdx < guesses.length;
              const isCurrent = rowIdx === guesses.length && gameStatus === 'playing';
              const rowWord = isSubmitted ? guesses[rowIdx] : isCurrent ? currentGuess : '';
              const evalStates: TileState[] = isSubmitted
                ? evaluateWordleGuess(rowWord, targetWord)
                : Array(wordLength).fill('empty');

              return (
                <div key={rowIdx} style={{ display: 'flex', gap: '5px' }}>
                  {Array.from({ length: wordLength }).map((__, colIdx) => {
                    const ch = rowWord[colIdx] || '';
                    const st = evalStates[colIdx];
                    const bg =
                      st === 'correct'
                        ? '#10b981'
                        : st === 'present'
                          ? '#f59e0b'
                          : st === 'absent'
                            ? '#334155'
                            : 'rgba(15, 23, 42, 0.35)';
                    const borderCol = st !== 'empty' ? 'transparent' : ch ? '#3b82f6' : '#475569';

                    return (
                      <div
                        key={colIdx}
                        style={{
                          width: wordLength === 6 ? '40px' : '44px',
                          height: wordLength === 6 ? '40px' : '44px',
                          borderRadius: '7px',
                          border: `2px solid ${borderCol}`,
                          backgroundColor: bg,
                          color: st !== 'empty' ? '#ffffff' : 'var(--text-main)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '1.2rem',
                          fontWeight: 900,
                          userSelect: 'none',
                          transition: 'background-color 0.25s ease',
                        }}
                      >
                        {ch}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Win / Loss Banner */}
          {gameStatus !== 'playing' && (
            <div
              style={{
                width: '100%',
                maxWidth: '420px',
                backgroundColor:
                  gameStatus === 'won' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                border: `1px solid ${gameStatus === 'won' ? '#10b981' : '#ef4444'}`,
                borderRadius: '12px',
                padding: '16px',
                textAlign: 'center',
              }}
            >
              <Trophy
                size={28}
                style={{
                  color: gameStatus === 'won' ? '#10b981' : '#ef4444',
                  margin: '0 auto 6px auto',
                }}
              />
              <div style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '4px' }}>
                {gameStatus === 'won' ? tUI('winTitle') : tUI('loseTitle')}
              </div>
              <div
                style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '12px' }}
              >
                {tUI('secretWordLabel')}:{' '}
                <strong style={{ color: 'var(--text-main)' }}>{targetWord}</strong>
              </div>
              <div
                style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}
              >
                <button
                  type="button"
                  onClick={handleCopyShare}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: copiedShare ? '#10b981' : '#3b82f6',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {copiedShare ? <Check size={14} /> : <Copy size={14} />}
                  {copiedShare ? tUI('copied') : tUI('shareResultBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (mode !== 'unlimited') setMode('unlimited');
                    setCustomTarget(null);
                    resetBoard(true);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: '#8b5cf6',
                    color: '#ffffff',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <InfinityIcon size={14} />
                  {tUI('playNextWordBtn')}
                </button>
              </div>
            </div>
          )}

          {/* ON-SCREEN QWERTY KEYBOARD */}
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              marginTop: '2px',
            }}
          >
            {KEYBOARD_ROWS.map((row, rIdx) => (
              <div key={rIdx} style={{ display: 'flex', justifyContent: 'center', gap: '4px' }}>
                {row.map((key) => {
                  const st = keyStates[key];
                  const isWide = key === 'ENTER' || key === 'BACK';
                  const bg =
                    st === 'correct'
                      ? '#10b981'
                      : st === 'present'
                        ? '#f59e0b'
                        : st === 'absent'
                          ? '#1e293b'
                          : 'var(--bg-page)';
                  const col = st ? '#ffffff' : 'var(--text-main)';

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleKeyInput(key)}
                      style={{
                        flex: isWide ? 1.5 : 1,
                        height: '38px',
                        borderRadius: '6px',
                        border: '1px solid #475569',
                        backgroundColor: bg,
                        color: col,
                        fontSize: isWide ? '0.7rem' : '0.85rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {key === 'BACK' ? (
                        <Delete size={16} />
                      ) : key === 'ENTER' ? (
                        <CornerDownLeft size={16} />
                      ) : (
                        key
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Custom Word Modal */}
        {showCustomModal && (
          <div
            onClick={() => setShowCustomModal(false)}
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0,0,0,0.65)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 50,
              padding: '16px',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: '14px',
                padding: '22px',
                maxWidth: '400px',
                width: '100%',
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
                <strong style={{ fontSize: '1rem' }}>{tUI('customModalTitle')}</strong>
                <button
                  type="button"
                  onClick={() => setShowCustomModal(false)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
                {tUI('customModalDesc')}
              </p>
              <input
                type="text"
                maxLength={6}
                placeholder={tUI('customInputPlaceholder')}
                value={customWordInput}
                onChange={(e) =>
                  setCustomWordInput(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))
                }
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontSize: '1.1rem',
                  fontWeight: 800,
                  letterSpacing: '0.15em',
                  marginBottom: '12px',
                }}
              />
              <button
                type="button"
                onClick={handleCreateCustomLink}
                disabled={customWordInput.length < 3}
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: customLinkCopied ? '#10b981' : '#8b5cf6',
                  color: '#ffffff',
                  fontWeight: 700,
                  cursor: customWordInput.length >= 3 ? 'pointer' : 'not-allowed',
                }}
              >
                {customLinkCopied ? tUI('copied') : tUI('copyCustomLinkBtn')}
              </button>
            </div>
          </div>
        )}

        {/* SEO Content */}
        <ToolSeoContent
          includeBreadcrumb
          toolSlug="wordle-unlimited-game"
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
            { q: tUI('faq4Q'), a: tUI('faq4A') },
            { q: tUI('faq5Q'), a: tUI('faq5A') },
          ]}
        />
      </div>
    </GlobalContainer>
  );
}
