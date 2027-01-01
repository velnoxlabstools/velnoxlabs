'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  HeistId,
  CAYO_TARGETS,
  CASINO_TARGETS,
  DOOMSDAY_ACTS,
  APARTMENT_HEISTS,
  formatGtaCash,
} from './heistData';
import { DollarSign, Users, Shield, Award, Copy, Check, ArrowRight, Sparkles } from 'lucide-react';

export default function GtaHeistPayoutCalculatorPage() {
  const tUI = useTranslations('ToolUI.gtaHeistCalculator');
  const locale = useLocale();

  const [heist, setHeist] = useState<HeistId>('cayo');
  const [hardMode, setHardMode] = useState<boolean>(true);
  const [players, setPlayers] = useState<number>(2);
  const [hostCut, setHostCut] = useState<number>(85);
  const [elite, setElite] = useState<boolean>(false);

  // Sub-selections
  const [cayoTargetId, setCayoTargetId] = useState<string>('cayo_diamond');
  const [cayoSecondary, setCayoSecondary] = useState<number>(450000);
  const [cayoSafe, setCayoSafe] = useState<boolean>(true);

  const [casinoTargetId, setCasinoTargetId] = useState<string>('casino_artwork');
  const [casinoNpcCut, setCasinoNpcCut] = useState<number>(19);

  const [doomsdayId, setDoomsdayId] = useState<string>('dd_act2');
  const [apartmentId, setApartmentId] = useState<string>('apt_pacific');
  const [copied, setCopied] = useState<boolean>(false);

  const handleHeistChange = (next: HeistId) => {
    setHeist(next);
    if (next === 'cayo') {
      setPlayers(1);
      setHostCut(100);
    } else if (next === 'casino' || next === 'doomsday') {
      setPlayers(2);
      setHostCut(85);
    } else {
      const preset = APARTMENT_HEISTS.find((a) => a.id === apartmentId) || APARTMENT_HEISTS[4];
      setPlayers(preset.minPlayers);
      setHostCut(preset.minPlayers === 2 ? 70 : 55);
    }
  };

  const handlePlayersChange = (count: number) => {
    setPlayers(count);
    if (count === 1) {
      setHostCut(100);
    } else if (count === 2) {
      setHostCut(85);
    } else if (count === 3) {
      setHostCut(70);
    } else {
      setHostCut(55);
    }
  };

  const calc = useMemo(() => {
    let gross = 0;
    let fees = 0;
    let setupCost = 0;
    let elitePerPlayer = 0;

    if (heist === 'cayo') {
      const target = CAYO_TARGETS.find((c) => c.id === cayoTargetId) || CAYO_TARGETS[0];
      const primary = hardMode ? target.hard : target.normal;
      const safeVal = cayoSafe ? 75000 : 0;
      gross = primary + cayoSecondary + safeVal;
      setupCost = 100000;
      fees = Math.round(gross * 0.12); // 10% fencing + 2% Pavel
      elitePerPlayer = hardMode ? 100000 : 50000;
    } else if (heist === 'casino') {
      const target = CASINO_TARGETS.find((c) => c.id === casinoTargetId) || CASINO_TARGETS[0];
      gross = hardMode ? target.hard : target.normal;
      setupCost = 25000;
      const lesterCut = Math.round(gross * 0.05);
      const npcCut = Math.round(gross * (casinoNpcCut / 100));
      fees = lesterCut + npcCut;
      elitePerPlayer = 100000;
    } else if (heist === 'doomsday') {
      const act = DOOMSDAY_ACTS.find((d) => d.id === doomsdayId) || DOOMSDAY_ACTS[0];
      gross = hardMode ? act.hard : act.normal;
      setupCost = act.setupCost;
      fees = 0;
      elitePerPlayer = act.eliteBonus;
    } else {
      const job = APARTMENT_HEISTS.find((a) => a.id === apartmentId) || APARTMENT_HEISTS[4];
      gross = hardMode ? job.hard : job.normal;
      setupCost = job.setupCost;
      fees = 0;
      elitePerPlayer = job.eliteBonus;
    }

    const netPool = Math.max(0, gross - fees);
    const effectiveHostPct = players === 1 ? 100 : hostCut;
    const crewPctEach = players > 1 ? (100 - effectiveHostPct) / (players - 1) : 0;

    const eliteAdd = elite ? elitePerPlayer : 0;
    const hostPayout = Math.round((netPool * effectiveHostPct) / 100) + eliteAdd;
    const crewPayoutEach = players > 1 ? Math.round((netPool * crewPctEach) / 100) + eliteAdd : 0;
    const hostNetProfit = hostPayout - setupCost;

    return {
      gross,
      fees,
      setupCost,
      netPool,
      effectiveHostPct,
      crewPctEach,
      hostPayout,
      crewPayoutEach,
      hostNetProfit,
      eliteAdd,
    };
  }, [
    heist,
    hardMode,
    players,
    hostCut,
    elite,
    cayoTargetId,
    cayoSecondary,
    cayoSafe,
    casinoTargetId,
    casinoNpcCut,
    doomsdayId,
    apartmentId,
  ]);

  const handleCopySummary = async () => {
    const lines = [
      `${tUI(`tab_${heist}`)} (${hardMode ? tUI('diffHard') : tUI('diffNormal')})`,
      `${tUI('grossLabel')}: ${formatGtaCash(calc.gross)}`,
      `${tUI('feesLabel')}: -${formatGtaCash(calc.fees)}`,
      `${tUI('netPoolLabel')}: ${formatGtaCash(calc.netPool)}`,
      `${tUI('hostTakeLabel')} (${calc.effectiveHostPct}%): ${formatGtaCash(calc.hostPayout)}`,
    ];
    if (players > 1) {
      lines.push(
        `${tUI('crewTakeLabel')} (${calc.crewPctEach.toFixed(1)}%): ${formatGtaCash(calc.crewPayoutEach)}`
      );
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const minPlayersAllowed =
    heist === 'cayo'
      ? 1
      : heist === 'apartment'
        ? (APARTMENT_HEISTS.find((a) => a.id === apartmentId)?.minPlayers ?? 4)
        : 2;

  const maxPlayersAllowed = heist === 'apartment' && apartmentId === 'apt_fleeca' ? 2 : 4;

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

        {/* Heist Tabs */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '8px',
            marginBottom: '12px',
          }}
        >
          {(['cayo', 'casino', 'doomsday', 'apartment'] as HeistId[]).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => handleHeistChange(h)}
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                border: heist === h ? '1px solid #10b981' : '1px solid #475569',
                background: heist === h ? '#059669' : 'var(--bg-card)',
                color: heist === h ? '#ffffff' : 'var(--text-main)',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              {tUI(`tab_${h}`)}
            </button>
          ))}
        </div>

        {/* Main 1-Screen Calculator Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '12px',
          }}
        >
          {/* Left: Heist Inputs */}
          <div
            style={{
              borderRadius: '16px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            {/* Target / Act / Job Selector */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.78rem',
                  opacity: 0.78,
                  marginBottom: '5px',
                }}
              >
                {tUI('targetLabel')}
              </label>
              {heist === 'cayo' && (
                <select
                  value={cayoTargetId}
                  onChange={(e) => setCayoTargetId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 10px',
                    borderRadius: '10px',
                    border: '1px solid #475569',
                    background: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.88rem',
                    fontWeight: 600,
                  }}
                >
                  {CAYO_TARGETS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {tUI(c.id)} ({formatGtaCash(hardMode ? c.hard : c.normal)})
                    </option>
                  ))}
                </select>
              )}

              {heist === 'casino' && (
                <select
                  value={casinoTargetId}
                  onChange={(e) => setCasinoTargetId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 10px',
                    borderRadius: '10px',
                    border: '1px solid #475569',
                    background: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.88rem',
                    fontWeight: 600,
                  }}
                >
                  {CASINO_TARGETS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {tUI(c.id)} ({formatGtaCash(hardMode ? c.hard : c.normal)})
                    </option>
                  ))}
                </select>
              )}

              {heist === 'doomsday' && (
                <select
                  value={doomsdayId}
                  onChange={(e) => setDoomsdayId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 10px',
                    borderRadius: '10px',
                    border: '1px solid #475569',
                    background: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.88rem',
                    fontWeight: 600,
                  }}
                >
                  {DOOMSDAY_ACTS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {tUI(d.id)} ({formatGtaCash(hardMode ? d.hard : d.normal)})
                    </option>
                  ))}
                </select>
              )}

              {heist === 'apartment' && (
                <select
                  value={apartmentId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setApartmentId(nextId);
                    const found = APARTMENT_HEISTS.find((a) => a.id === nextId);
                    if (found) {
                      setPlayers(found.minPlayers);
                      setHostCut(found.minPlayers === 2 ? 70 : 55);
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '9px 10px',
                    borderRadius: '10px',
                    border: '1px solid #475569',
                    background: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.88rem',
                    fontWeight: 600,
                  }}
                >
                  {APARTMENT_HEISTS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {tUI(a.id)} ({formatGtaCash(hardMode ? a.hard : a.normal)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Difficulty & Elite Toggles */}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setHardMode(false)}
                style={{
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: '10px',
                  border: !hardMode ? '1px solid #3b82f6' : '1px solid #475569',
                  background: !hardMode ? 'rgba(59, 130, 246, 0.18)' : 'transparent',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                {tUI('diffNormal')}
              </button>
              <button
                type="button"
                onClick={() => setHardMode(true)}
                style={{
                  flex: 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '5px',
                  padding: '8px 10px',
                  borderRadius: '10px',
                  border: hardMode ? '1px solid #ef4444' : '1px solid #475569',
                  background: hardMode ? 'rgba(239, 68, 68, 0.18)' : 'transparent',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                <Shield size={14} />
                {tUI('diffHard')}
              </button>
              <button
                type="button"
                onClick={() => setElite(!elite)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  border: elite ? '1px solid #f59e0b' : '1px solid #475569',
                  background: elite ? 'rgba(245, 158, 11, 0.18)' : 'transparent',
                  color: elite ? '#f59e0b' : 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                <Award size={14} />
                {tUI('eliteToggle')}
              </button>
            </div>

            {/* Cayo Specific: Secondary Loot & Safe */}
            {heist === 'cayo' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.78rem',
                      marginBottom: '4px',
                    }}
                  >
                    <span>{tUI('cayoSecondaryLabel')}</span>
                    <strong>{formatGtaCash(cayoSecondary)}</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1800000}
                    step={25000}
                    value={cayoSecondary}
                    onChange={(e) => setCayoSecondary(Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setCayoSafe(!cayoSafe)}
                  style={{
                    padding: '7px 12px',
                    borderRadius: '10px',
                    border: cayoSafe ? '1px solid #10b981' : '1px solid #475569',
                    background: cayoSafe ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
                    color: 'var(--text-main)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {cayoSafe ? '✓ ' : ''}
                  {tUI('cayoSafeToggle')} (+$75,000)
                </button>
              </div>
            )}

            {/* Casino Specific: NPC Support Crew Cut */}
            {heist === 'casino' && (
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.78rem',
                    marginBottom: '4px',
                  }}
                >
                  <span>{tUI('casinoNpcCutLabel')}</span>
                  <strong>{casinoNpcCut}%</strong>
                </div>
                <input
                  type="range"
                  min={14}
                  max={25}
                  value={casinoNpcCut}
                  onChange={(e) => setCasinoNpcCut(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
            )}

            {/* Player Count */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.78rem',
                  opacity: 0.8,
                  marginBottom: '6px',
                }}
              >
                <Users size={14} />
                {tUI('playersLabel')}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                {[1, 2, 3, 4].map((cnt) => {
                  const disabled = cnt < minPlayersAllowed || cnt > maxPlayersAllowed;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      disabled={disabled}
                      onClick={() => handlePlayersChange(cnt)}
                      style={{
                        flex: 1,
                        padding: '8px',
                        borderRadius: '10px',
                        border: players === cnt ? '1px solid #3b82f6' : '1px solid #475569',
                        background: players === cnt ? '#2563eb' : 'transparent',
                        color: players === cnt ? '#ffffff' : 'var(--text-main)',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        cursor: disabled ? 'not-allowed' : 'pointer',
                        opacity: disabled ? 0.35 : 1,
                      }}
                    >
                      {cnt}P
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Host Cut Slider */}
            {players > 1 && (
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '0.78rem',
                    marginBottom: '4px',
                  }}
                >
                  <span>{tUI('hostCutSliderLabel')}</span>
                  <strong>
                    {hostCut}% / {calc.crewPctEach.toFixed(1)}%
                  </strong>
                </div>
                <input
                  type="range"
                  min={15}
                  max={85}
                  step={5}
                  value={hostCut}
                  onChange={(e) => setHostCut(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
            )}
          </div>

          {/* Right: Payout Results Card */}
          <div
            style={{
              borderRadius: '16px',
              background: 'var(--bg-card)',
              border: '1px solid #475569',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '12px',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontWeight: 700,
                    fontSize: '0.94rem',
                  }}
                >
                  <DollarSign size={17} color="#10b981" />
                  {tUI('resultsTitle')}
                </span>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '6px 11px',
                    borderRadius: '8px',
                    border: '1px solid #475569',
                    background: 'transparent',
                    color: copied ? '#10b981' : 'var(--text-main)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  {copied ? tUI('copied') : tUI('copyBtn')}
                </button>
              </div>

              <div style={{ display: 'grid', gap: '8px', fontSize: '0.86rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ opacity: 0.78 }}>{tUI('grossLabel')}</span>
                  <strong>{formatGtaCash(calc.gross)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ opacity: 0.78 }}>{tUI('feesLabel')}</span>
                  <strong style={{ color: '#f87171' }}>-{formatGtaCash(calc.fees)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ opacity: 0.78 }}>{tUI('netPoolLabel')}</span>
                  <strong>{formatGtaCash(calc.netPool)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ opacity: 0.78 }}>{tUI('setupCostLabel')}</span>
                  <span>-{formatGtaCash(calc.setupCost)}</span>
                </div>
              </div>

              {/* Host & Crew Highlight Boxes */}
              <div style={{ display: 'grid', gap: '10px', marginTop: '14px' }}>
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    background: 'rgba(16, 185, 129, 0.14)',
                    border: '1px solid rgba(16, 185, 129, 0.45)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.76rem', opacity: 0.85 }}>
                      {tUI('hostTakeLabel')} ({calc.effectiveHostPct}%)
                    </div>
                    <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#10b981' }}>
                      {formatGtaCash(calc.hostPayout)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '0.76rem', opacity: 0.85 }}>
                    <div>{tUI('netProfitLabel')}</div>
                    <strong>{formatGtaCash(calc.hostNetProfit)}</strong>
                  </div>
                </div>

                {players > 1 && (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: '12px',
                      background: 'rgba(59, 130, 246, 0.14)',
                      border: '1px solid rgba(59, 130, 246, 0.4)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                      {tUI('crewTakeLabel')} ({calc.crewPctEach.toFixed(1)}%)
                    </span>
                    <strong style={{ fontSize: '1.15rem', color: '#60a5fa' }}>
                      {formatGtaCash(calc.crewPayoutEach)}
                    </strong>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Cross-link strip */}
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
            <Sparkles size={15} color="#ec4899" />
            {tUI('crossPromoText')}
          </span>
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
            <Link
              prefetch={false}
              href={`/${locale}/tools/gta-6-name-generator`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                color: '#3b82f6',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              {tUI('crossPromoNameCta')}
              <ArrowRight size={14} />
            </Link>
            <Link
              prefetch={false}
              href={`/${locale}/tools/gta-photo-maker`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                color: '#ec4899',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              {tUI('crossPromoPhotoCta')}
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="gta-heist-payout-calculator"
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
