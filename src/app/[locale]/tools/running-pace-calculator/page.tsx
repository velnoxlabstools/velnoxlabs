'use client';

import React, { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  KM_PER_MILE,
  RACE_PRESETS,
  REFERENCE_PACE_CHART,
  buildSplits,
  calculateTrainingZones,
  formatPaceMMSS,
  formatTimeHMS,
  fromKm,
  hmsToSeconds,
  predictRaceTimes,
  solveRunningPace,
  toKm,
  type DistanceUnit,
  type PaceSolveMode,
  type SplitStrategy,
} from './runningPaceEngine';
import {
  Activity,
  Check,
  Copy,
  FileSpreadsheet,
  HeartPulse,
  Info,
  Printer,
  RotateCcw,
  Sparkles,
  Timer,
} from 'lucide-react';

async function safeCopy(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback
  }
  if (typeof document === 'undefined') return false;
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

function csvSafeCell(v: string): string {
  const s = String(v);
  const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${guarded.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: string[][], filename: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const content = '\uFEFF' + rows.map((r) => r.map(csvSafeCell).join(',')).join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const cardStyle: React.CSSProperties = {
  padding: '18px',
  borderRadius: '14px',
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: '8px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.88rem',
  outline: 'none',
  boxSizing: 'border-box',
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '0.75rem',
  fontWeight: 600,
  color: 'var(--text-muted)',
  marginBottom: '4px',
};

const btnSecondary: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '6px',
  padding: '8px 12px',
  borderRadius: '9px',
  border: '1px solid var(--border-color)',
  backgroundColor: 'var(--bg-page)',
  color: 'var(--text-main)',
  fontSize: '0.82rem',
  fontWeight: 600,
  cursor: 'pointer',
};

type ActiveTab = 'calc' | 'splits' | 'zones';

export default function RunningPaceCalculatorPage() {
  const t = useTranslations('ToolUI.runningPaceCalculator');

  const [tab, setTab] = useState<ActiveTab>('calc');
  const [solveMode, setSolveMode] = useState<PaceSolveMode>('pace');
  const [distValue, setDistValue] = useState<string>('5');
  const [distUnit, setDistUnit] = useState<DistanceUnit>('km');
  const [timeH, setTimeH] = useState<string>('0');
  const [timeM, setTimeM] = useState<string>('25');
  const [timeS, setTimeS] = useState<string>('0');
  const [paceM, setPaceM] = useState<string>('5');
  const [paceS, setPaceS] = useState<string>('0');
  const [paceUnit, setPaceUnit] = useState<'km' | 'mi'>('km');
  const [splitUnit, setSplitUnit] = useState<'km' | 'mi' | '400m'>('km');
  const [strategy, setStrategy] = useState<SplitStrategy>('even');
  const [biasPct, setBiasPct] = useState<number>(3);
  const [age, setAge] = useState<string>('30');
  const [restingHr, setRestingHr] = useState<string>('58');
  const [copied, setCopied] = useState<boolean>(false);

  const solved = useMemo(() => {
    const rawDistKm = toKm(Number(distValue) || 0, distUnit);
    const rawTimeSec = hmsToSeconds(Number(timeH), Number(timeM), Number(timeS));
    const rawPaceSec = (Number(paceM) || 0) * 60 + (Number(paceS) || 0);
    const rawPacePerKm = paceUnit === 'mi' ? rawPaceSec / KM_PER_MILE : rawPaceSec;

    if (solveMode === 'pace') {
      return solveRunningPace(rawDistKm, rawTimeSec);
    }
    if (solveMode === 'time') {
      if (rawDistKm <= 0 || rawPacePerKm <= 0) return null;
      return solveRunningPace(rawDistKm, rawDistKm * rawPacePerKm);
    }
    // solve distance
    if (rawTimeSec <= 0 || rawPacePerKm <= 0) return null;
    return solveRunningPace(rawTimeSec / rawPacePerKm, rawTimeSec);
  }, [solveMode, distValue, distUnit, timeH, timeM, timeS, paceM, paceS, paceUnit]);

  const splits = useMemo(
    () =>
      solved
        ? buildSplits(solved.distanceKm, solved.totalSeconds, splitUnit, strategy, biasPct)
        : [],
    [solved, splitUnit, strategy, biasPct]
  );

  const predictions = useMemo(
    () => (solved ? predictRaceTimes(solved.distanceKm, solved.totalSeconds) : []),
    [solved]
  );

  const zoneData = useMemo(() => {
    const rhr = restingHr.trim() ? Number(restingHr) : null;
    return calculateTrainingZones(
      solved?.distanceKm ?? 5,
      solved?.totalSeconds ?? 1500,
      Number(age) || 30,
      rhr && Number.isFinite(rhr) ? rhr : null
    );
  }, [solved, age, restingHr]);

  const handlePreset = (km: number) => {
    setDistValue(Number(fromKm(km, distUnit).toFixed(distUnit === 'm' ? 0 : 2)).toString());
  };

  const handleLoadExample = () => {
    setSolveMode('pace');
    setDistValue('10');
    setDistUnit('km');
    setTimeH('0');
    setTimeM('50');
    setTimeS('0');
    setAge('32');
    setRestingHr('56');
    setStrategy('negative');
    setBiasPct(3);
  };

  const handleReset = () => {
    setSolveMode('pace');
    setDistValue('5');
    setDistUnit('km');
    setTimeH('0');
    setTimeM('25');
    setTimeS('0');
    setPaceM('5');
    setPaceS('0');
    setPaceUnit('km');
    setStrategy('even');
    setBiasPct(3);
  };

  const handleCopySummary = async () => {
    if (!solved) return;
    const text = [
      `${t('title')}`,
      `${t('distanceLabel')}: ${solved.distanceKm.toFixed(2)} km (${(solved.distanceKm / KM_PER_MILE).toFixed(2)} mi)`,
      `${t('timeLabel')}: ${formatTimeHMS(solved.totalSeconds)}`,
      `${t('paceLabel')}: ${formatPaceMMSS(solved.paceSecPerKm)} /km | ${formatPaceMMSS(solved.paceSecPerMi)} /mi`,
      `${t('speedLabel')}: ${solved.speedKmh.toFixed(2)} km/h | ${solved.speedMph.toFixed(2)} mph`,
      `400m ${t('lapWord')}: ${formatPaceMMSS(solved.lap400mSeconds)}`,
    ].join('\n');
    const ok = await safeCopy(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportCsv = () => {
    if (splits.length === 0) return;
    const rows: string[][] = [
      ['#', 'Split', 'Segment Time', 'Pace /km', 'Cumulative'],
      ...splits.map((s) => [
        String(s.index),
        s.label,
        formatTimeHMS(s.segmentSeconds),
        formatPaceMMSS(s.segmentPaceSecPerKm),
        formatTimeHMS(s.cumulativeSeconds),
      ]),
    ];
    downloadCsv(rows, 'running-splits.csv');
  };

  const zoneMeta = (z: 1 | 2 | 3 | 4 | 5) => {
    const map: Record<1 | 2 | 3 | 4 | 5, { name: string; desc: string }> = {
      1: { name: t('z1Name'), desc: t('z1Desc') },
      2: { name: t('z2Name'), desc: t('z2Desc') },
      3: { name: t('z3Name'), desc: t('z3Desc') },
      4: { name: t('z4Name'), desc: t('z4Desc') },
      5: { name: t('z5Name'), desc: t('z5Desc') },
    };
    return map[z];
  };

  return (
    <GlobalContainer>
      <style>{`
        .rp-wrap { max-width: 1080px; margin: 0 auto; padding: 20px 12px 48px; }
        .rp-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
        .rp-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
        .rp-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
        .rp-table th, .rp-table td { padding: 8px 9px; border-bottom: 1px solid var(--border-color); text-align: left; }
        @media (max-width: 820px) {
          .rp-grid { grid-template-columns: 1fr; }
        }
        @media print {
          .rp-no-print { display: none !important; }
        }
      `}</style>

      <div className="rp-wrap">
        <div
          className="rp-no-print"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '18px',
          }}
        >
          <div>
            <h1
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontSize: 'clamp(1.4rem, 2.5vw, 1.95rem)',
                fontWeight: 800,
                color: 'var(--text-main)',
                margin: '0 0 6px',
              }}
            >
              <Activity size={26} color="#10b981" aria-hidden="true" />
              {t('title')}
            </h1>
            <p style={{ margin: 0, fontSize: '0.93rem', color: 'var(--text-muted)' }}>
              {t('subtitle')}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={handleLoadExample} style={btnSecondary}>
              <Sparkles size={14} color="#10b981" aria-hidden="true" />
              {t('loadExample')}
            </button>
            <button type="button" onClick={handleReset} style={btnSecondary}>
              <RotateCcw size={14} aria-hidden="true" />
              {t('reset')}
            </button>
          </div>
        </div>

        {/* Feature Tabs */}
        <div
          className="rp-no-print"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}
        >
          {(
            [
              { id: 'calc', label: t('tabCalc'), icon: Timer },
              { id: 'splits', label: t('tabSplits'), icon: Activity },
              { id: 'zones', label: t('tabZones'), icon: HeartPulse },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                style={{
                  ...btnSecondary,
                  backgroundColor: active ? '#10b981' : 'var(--bg-card)',
                  color: active ? '#fff' : 'var(--text-main)',
                  borderColor: active ? '#10b981' : 'var(--border-color)',
                }}
              >
                <Icon size={15} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Inputs + Summary */}
        <div className="rp-grid" style={{ marginBottom: '16px' }}>
          <div style={cardStyle}>
            <label style={labelStyle}>{t('solveForLabel')}</label>
            <div style={{ display: 'flex', gap: '6px', marginBottom: '12px' }}>
              {(['pace', 'time', 'distance'] as PaceSolveMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSolveMode(m)}
                  style={{
                    ...btnSecondary,
                    flex: 1,
                    justifyContent: 'center',
                    padding: '6px 8px',
                    fontSize: '0.78rem',
                    backgroundColor: solveMode === m ? 'rgba(16,185,129,0.14)' : 'var(--bg-page)',
                    borderColor: solveMode === m ? '#10b981' : 'var(--border-color)',
                    color: solveMode === m ? '#059669' : 'var(--text-main)',
                  }}
                >
                  {m === 'pace'
                    ? t('paceLabel')
                    : m === 'time'
                      ? t('timeLabel')
                      : t('distanceLabel')}
                </button>
              ))}
            </div>

            {solveMode !== 'distance' && (
              <div style={{ marginBottom: '12px' }}>
                <label htmlFor="rp-dist" style={labelStyle}>
                  {t('distanceLabel')}
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    id="rp-dist"
                    type="number"
                    min="0"
                    step="any"
                    value={distValue}
                    onChange={(e) => setDistValue(e.target.value)}
                    style={{ ...inputStyle, flex: 2 }}
                  />
                  <select
                    aria-label={t('unitLabel')}
                    value={distUnit}
                    onChange={(e) => setDistUnit(e.target.value as DistanceUnit)}
                    style={{ ...inputStyle, flex: 1 }}
                  >
                    <option value="km">km</option>
                    <option value="mi">mi</option>
                    <option value="m">m</option>
                  </select>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '7px' }}>
                  {RACE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handlePreset(p.distanceKm)}
                      style={{ ...btnSecondary, padding: '3px 7px', fontSize: '0.72rem' }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {solveMode !== 'time' && (
              <div style={{ marginBottom: '12px' }}>
                <label style={labelStyle}>{t('timeLabel')} (hh : mm : ss)</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                  <input
                    aria-label={t('hoursLabel')}
                    type="number"
                    min="0"
                    value={timeH}
                    onChange={(e) => setTimeH(e.target.value)}
                    placeholder="h"
                    style={inputStyle}
                  />
                  <input
                    aria-label={t('minutesLabel')}
                    type="number"
                    min="0"
                    max="59"
                    value={timeM}
                    onChange={(e) => setTimeM(e.target.value)}
                    placeholder="m"
                    style={inputStyle}
                  />
                  <input
                    aria-label={t('secondsLabel')}
                    type="number"
                    min="0"
                    max="59"
                    value={timeS}
                    onChange={(e) => setTimeS(e.target.value)}
                    placeholder="s"
                    style={inputStyle}
                  />
                </div>
              </div>
            )}

            {solveMode !== 'pace' && (
              <div>
                <label style={labelStyle}>{t('paceLabel')} (mm : ss)</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                  <input
                    aria-label={t('minutesLabel')}
                    type="number"
                    min="0"
                    value={paceM}
                    onChange={(e) => setPaceM(e.target.value)}
                    style={inputStyle}
                  />
                  <input
                    aria-label={t('secondsLabel')}
                    type="number"
                    min="0"
                    max="59"
                    value={paceS}
                    onChange={(e) => setPaceS(e.target.value)}
                    style={inputStyle}
                  />
                  <select
                    aria-label={t('unitLabel')}
                    value={paceUnit}
                    onChange={(e) => setPaceUnit(e.target.value as 'km' | 'mi')}
                    style={inputStyle}
                  >
                    <option value="km">/km</option>
                    <option value="mi">/mi</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Primary Results Card */}
          <div style={cardStyle}>
            {solved ? (
              <>
                <div className="rp-stats">
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'rgba(16,185,129,0.12)',
                      border: '1px solid rgba(16,185,129,0.35)',
                    }}
                  >
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                      {t('paceLabel')} (/km)
                    </div>
                    <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#059669' }}>
                      {formatPaceMMSS(solved.paceSecPerKm)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                      {t('paceLabel')} (/mi)
                    </div>
                    <div
                      style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--text-main)' }}
                    >
                      {formatPaceMMSS(solved.paceSecPerMi)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                      {t('timeLabel')} · {solved.distanceKm.toFixed(2)} km
                    </div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)' }}>
                      {formatTimeHMS(solved.totalSeconds)}
                    </div>
                  </div>
                  <div
                    style={{
                      padding: '12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-page)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                      {t('speedLabel')} · 400m {formatPaceMMSS(solved.lap400mSeconds)}
                    </div>
                    <div
                      style={{ fontSize: '1.12rem', fontWeight: 800, color: 'var(--text-main)' }}
                    >
                      {solved.speedKmh.toFixed(2)} km/h
                      <span
                        style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 500 }}
                      >
                        {' '}
                        ({solved.speedMph.toFixed(2)} mph)
                      </span>
                    </div>
                  </div>
                </div>

                <div
                  className="rp-no-print"
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}
                >
                  <button type="button" onClick={handleCopySummary} style={btnSecondary}>
                    {copied ? (
                      <Check size={14} color="#10b981" aria-hidden="true" />
                    ) : (
                      <Copy size={14} aria-hidden="true" />
                    )}
                    {copied ? t('copied') : t('copySummary')}
                  </button>
                  <button type="button" onClick={handleExportCsv} style={btnSecondary}>
                    <FileSpreadsheet size={14} color="#10b981" aria-hidden="true" />
                    {t('exportCsv')}
                  </button>
                  <button
                    type="button"
                    onClick={() => typeof window !== 'undefined' && window.print()}
                    style={btnSecondary}
                  >
                    <Printer size={14} aria-hidden="true" />
                    {t('printBtn')}
                  </button>
                </div>

                {/* Mandatory informational /disclaimer link */}
                <p
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.74rem',
                    color: 'var(--text-muted)',
                    margin: '12px 0 0',
                    lineHeight: 1.45,
                  }}
                >
                  <Info size={13} style={{ flexShrink: 0 }} aria-hidden="true" />
                  <span>
                    {t('disclaimerNote')}{' '}
                    <Link
                      href="/disclaimer"
                      prefetch={false}
                      style={{ color: '#059669', fontWeight: 600, textDecoration: 'underline' }}
                    >
                      {t('disclaimerLinkText')}
                    </Link>
                  </span>
                </p>
              </>
            ) : (
              <p style={{ color: 'var(--text-muted)', margin: 0 }}>{t('invalidInput')}</p>
            )}
          </div>
        </div>

        {/* Tab 1: Riegel Race Predictor + Pace Reference Chart */}
        {tab === 'calc' && (
          <>
            <div style={{ ...cardStyle, marginBottom: '16px' }}>
              <h2
                style={{
                  fontSize: '1rem',
                  fontWeight: 700,
                  margin: '0 0 10px',
                  color: 'var(--text-main)',
                }}
              >
                {t('predictorTitle')}
              </h2>
              <div style={{ overflowX: 'auto' }}>
                <table className="rp-table">
                  <thead>
                    <tr>
                      <th>{t('distanceLabel')}</th>
                      <th>{t('timeLabel')}</th>
                      <th>/km</th>
                      <th>/mi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {predictions.map((p) => (
                      <tr key={p.id}>
                        <td style={{ fontWeight: 600 }}>{p.label}</td>
                        <td style={{ fontWeight: 700, color: '#059669' }}>
                          {formatTimeHMS(p.predictedSeconds)}
                        </td>
                        <td>{formatPaceMMSS(p.paceSecPerKm)}</td>
                        <td>{formatPaceMMSS(p.paceSecPerMi)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ ...cardStyle, marginBottom: '16px' }}>
              <h2
                style={{
                  fontSize: '1rem',
                  fontWeight: 700,
                  margin: '0 0 10px',
                  color: 'var(--text-main)',
                }}
              >
                {t('chartTitle')}
              </h2>
              <div style={{ overflowX: 'auto' }}>
                <table className="rp-table">
                  <thead>
                    <tr>
                      <th>/km</th>
                      <th>/mi</th>
                      <th>km/h</th>
                      <th>mph</th>
                      <th>5K</th>
                      <th>10K</th>
                      <th>21.1K</th>
                      <th>42.2K</th>
                    </tr>
                  </thead>
                  <tbody>
                    {REFERENCE_PACE_CHART.map((row) => (
                      <tr key={row.paceSecPerKm}>
                        <td style={{ fontWeight: 700 }}>{formatPaceMMSS(row.paceSecPerKm)}</td>
                        <td>{formatPaceMMSS(row.paceSecPerMi)}</td>
                        <td>{row.speedKmh.toFixed(1)}</td>
                        <td>{row.speedMph.toFixed(1)}</td>
                        <td>{formatTimeHMS(row.time5k)}</td>
                        <td>{formatTimeHMS(row.time10k)}</td>
                        <td>{formatTimeHMS(row.timeHalf)}</td>
                        <td>{formatTimeHMS(row.timeMarathon)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* Tab 2: Splits & Strategy */}
        {tab === 'splits' && (
          <div style={{ ...cardStyle, marginBottom: '16px' }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'end',
                gap: '12px',
                marginBottom: '12px',
              }}
            >
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <div>
                  <label htmlFor="rp-split-unit" style={labelStyle}>
                    {t('splitUnitLabel')}
                  </label>
                  <select
                    id="rp-split-unit"
                    value={splitUnit}
                    onChange={(e) => setSplitUnit(e.target.value as 'km' | 'mi' | '400m')}
                    style={{ ...inputStyle, width: '120px' }}
                  >
                    <option value="km">1 km</option>
                    <option value="mi">1 mi</option>
                    <option value="400m">400m</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="rp-strategy" style={labelStyle}>
                    {t('strategyLabel')}
                  </label>
                  <select
                    id="rp-strategy"
                    value={strategy}
                    onChange={(e) => setStrategy(e.target.value as SplitStrategy)}
                    style={{ ...inputStyle, width: '160px' }}
                  >
                    <option value="even">{t('strategyEven')}</option>
                    <option value="negative">{t('strategyNegative')}</option>
                    <option value="positive">{t('strategyPositive')}</option>
                  </select>
                </div>
                {strategy !== 'even' && (
                  <div>
                    <label htmlFor="rp-bias" style={labelStyle}>
                      {t('splitShiftLabel')} ({biasPct}%)
                    </label>
                    <input
                      id="rp-bias"
                      type="range"
                      min={1}
                      max={8}
                      step={1}
                      value={biasPct}
                      onChange={(e) => setBiasPct(Number(e.target.value))}
                      style={{ width: '130px', accentColor: '#10b981', marginTop: '10px' }}
                    />
                  </div>
                )}
              </div>
            </div>

            <div style={{ overflowX: 'auto', maxHeight: '420px' }}>
              <table className="rp-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{t('splitCol')}</th>
                    <th>{t('segmentCol')}</th>
                    <th>{t('paceLabel')} (/km)</th>
                    <th>{t('cumulativeCol')}</th>
                  </tr>
                </thead>
                <tbody>
                  {splits.map((s) => (
                    <tr key={s.index}>
                      <td>{s.index}</td>
                      <td style={{ fontWeight: 600 }}>{s.label}</td>
                      <td>{formatTimeHMS(s.segmentSeconds)}</td>
                      <td>{formatPaceMMSS(s.segmentPaceSecPerKm)}</td>
                      <td style={{ fontWeight: 700, color: '#059669' }}>
                        {formatTimeHMS(s.cumulativeSeconds)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Zone 2 & Training Zones */}
        {tab === 'zones' && (
          <div style={{ ...cardStyle, marginBottom: '16px' }}>
            <h2
              style={{
                fontSize: '1rem',
                fontWeight: 700,
                margin: '0 0 10px',
                color: 'var(--text-main)',
              }}
            >
              {t('zonesTitle')}
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
              <div>
                <label htmlFor="rp-age" style={labelStyle}>
                  {t('ageLabel')}
                </label>
                <input
                  id="rp-age"
                  type="number"
                  min="12"
                  max="100"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  style={{ ...inputStyle, width: '110px' }}
                />
              </div>
              <div>
                <label htmlFor="rp-rhr" style={labelStyle}>
                  {t('restingHrLabel')}
                </label>
                <input
                  id="rp-rhr"
                  type="number"
                  min="35"
                  max="120"
                  value={restingHr}
                  onChange={(e) => setRestingHr(e.target.value)}
                  style={{ ...inputStyle, width: '130px' }}
                />
              </div>
              <div
                style={{
                  alignSelf: 'end',
                  fontSize: '0.82rem',
                  color: 'var(--text-muted)',
                  paddingBottom: '8px',
                }}
              >
                {t('maxHrLabel')}:{' '}
                <strong style={{ color: 'var(--text-main)' }}>{zoneData.maxHr} bpm</strong> ·{' '}
                {t('thresholdLabel')}:{' '}
                <strong style={{ color: '#059669' }}>
                  {formatPaceMMSS(zoneData.thresholdPaceSecPerKm)} /km
                </strong>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table className="rp-table">
                <thead>
                  <tr>
                    <th>{t('zoneCol')}</th>
                    <th>/km</th>
                    <th>/mi</th>
                    <th>bpm</th>
                    <th>{t('purposeCol')}</th>
                  </tr>
                </thead>
                <tbody>
                  {zoneData.zones.map((z) => {
                    const meta = zoneMeta(z.zone);
                    return (
                      <tr
                        key={z.zone}
                        style={{
                          backgroundColor: z.zone === 2 ? 'rgba(16,185,129,0.1)' : undefined,
                        }}
                      >
                        <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              width: '10px',
                              height: '10px',
                              borderRadius: '999px',
                              backgroundColor: z.color,
                              marginRight: '6px',
                            }}
                          />
                          Z{z.zone} · {meta.name}
                        </td>
                        <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                          {formatPaceMMSS(z.fastSecPerKm)} – {formatPaceMMSS(z.slowSecPerKm)}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {formatPaceMMSS(z.fastSecPerKm * KM_PER_MILE)} –{' '}
                          {formatPaceMMSS(z.slowSecPerKm * KM_PER_MILE)}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          {z.hrMin}–{z.hrMax}
                        </td>
                        <td style={{ color: 'var(--text-muted)' }}>{meta.desc}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="rp-no-print">
          <NextStepTools currentSlug="running-pace-calculator" />
        </div>
        <div className="rp-no-print">
          <ToolSeoContent
            toolSlug="running-pace-calculator"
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
              { q: t('faq5Q'), a: t('faq5A') },
              { q: t('faq6Q'), a: t('faq6A') },
              { q: t('faq7Q'), a: t('faq7A') },
              { q: t('faq8Q'), a: t('faq8A') },
            ]}
            includeBreadcrumb
          />
        </div>
      </div>
    </GlobalContainer>
  );
}
