'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import { NextStepTools } from '@/features/tools/sections/NextStepTools';
import {
  CITY_ZONES,
  EXAMPLE_CITY_IDS,
  buildMeetingIcs,
  classifyWorkStatus,
  findBestOverlapSlots,
  formatDateShortInZone,
  formatTimeInZone,
  formatUtcOffset,
  getCityById,
  getDayDelta,
  getDefaultPresetForLocale,
  getLocalParts,
  getOffsetMinutes,
  getZoneAbbr,
  isDstActive,
  zonedLocalToUtc,
} from './timeZoneEngine';
import { getLocalizedCityName } from './cityNames';
import {
  CalendarPlus,
  Check,
  Clock,
  Copy,
  Globe,
  Home,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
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

function downloadTextFile(content: string, filename: string, mime: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mime });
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

export default function TimeZoneMeetingPlannerPage() {
  const t = useTranslations('ToolUI.timeZoneMeetingPlanner');
  const locale = useLocale();

  const initialPreset = getDefaultPresetForLocale(locale);
  const [cityIds, setCityIds] = useState<string[]>(initialPreset.cityIds);
  const [baseCityId, setBaseCityId] = useState<string>(initialPreset.baseCityId);
  const [dateStr, setDateStr] = useState<string>('2027-01-15');
  const [meetingMinutes, setMeetingMinutes] = useState<number>(9 * 60);
  const [durationMin, setDurationMin] = useState<number>(60);
  const [hour12, setHour12] = useState<boolean>(locale === 'en');
  const [cityToAdd, setCityToAdd] = useState<string>('sydney');
  const [copied, setCopied] = useState<boolean>(false);

  // Sync default date, base city, city list, and clock format when locale changes
  useEffect(() => {
    const preset = getDefaultPresetForLocale(locale);
    setCityIds(preset.cityIds);
    setBaseCityId(preset.baseCityId);
    setHour12(locale === 'en');
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    setDateStr(`${y}-${m}-${d}`);
  }, [locale]);

  const cityName = (c: { id: string; city: string }) => getLocalizedCityName(c.id, c.city, locale);

  const selectedCities = useMemo(
    () =>
      cityIds.map((id) => getCityById(id)).filter((c): c is NonNullable<typeof c> => Boolean(c)),
    [cityIds]
  );

  const baseCity = useMemo(
    () => getCityById(baseCityId) ?? selectedCities[0] ?? CITY_ZONES[0],
    [baseCityId, selectedCities]
  );

  const selectedHour = Math.floor(meetingMinutes / 60);
  const selectedMinute = meetingMinutes % 60;

  const meetingUtc = useMemo(
    () => zonedLocalToUtc(dateStr, selectedHour, selectedMinute, baseCity.timeZone),
    [dateStr, selectedHour, selectedMinute, baseCity.timeZone]
  );

  const endUtc = useMemo(
    () => new Date(meetingUtc.getTime() + durationMin * 60000),
    [meetingUtc, durationMin]
  );

  const recommendations = useMemo(
    () => findBestOverlapSlots(dateStr, baseCity.timeZone, selectedCities, 4),
    [dateStr, baseCity.timeZone, selectedCities]
  );

  const cityRows = useMemo(() => {
    return selectedCities.map((city) => {
      const startParts = getLocalParts(meetingUtc, city.timeZone);
      const offsetMin = getOffsetMinutes(meetingUtc, city.timeZone);
      const baseOffsetMin = getOffsetMinutes(meetingUtc, baseCity.timeZone);
      const diffHours = (offsetMin - baseOffsetMin) / 60;
      const status = classifyWorkStatus(startParts.hour, startParts.minute);
      const dayDelta = getDayDelta(meetingUtc, baseCity.timeZone, city.timeZone);
      const dst = isDstActive(meetingUtc, city.timeZone);
      const abbr = getZoneAbbr(meetingUtc, city.timeZone, locale);
      const hours = Array.from({ length: 24 }, (_, h) => {
        const slotUtc = zonedLocalToUtc(dateStr, h, 0, baseCity.timeZone);
        const p = getLocalParts(slotUtc, city.timeZone);
        return {
          baseHour: h,
          localHour: p.hour,
          localMinute: p.minute,
          status: classifyWorkStatus(p.hour, p.minute),
          dayDelta: getDayDelta(slotUtc, baseCity.timeZone, city.timeZone),
        };
      });
      return {
        city,
        startParts,
        offsetMin,
        diffHours,
        status,
        dayDelta,
        dst,
        abbr,
        hours,
      };
    });
  }, [selectedCities, meetingUtc, baseCity.timeZone, dateStr, locale]);

  const availableToAdd = useMemo(
    () => CITY_ZONES.filter((c) => !cityIds.includes(c.id)),
    [cityIds]
  );

  const handleAddCity = () => {
    if (!cityToAdd || cityIds.includes(cityToAdd) || cityIds.length >= 8) return;
    const next = [...cityIds, cityToAdd];
    setCityIds(next);
    const remaining = CITY_ZONES.find((c) => !next.includes(c.id));
    if (remaining) setCityToAdd(remaining.id);
  };

  const handleRemoveCity = (id: string) => {
    if (cityIds.length <= 2) return;
    const next = cityIds.filter((x) => x !== id);
    setCityIds(next);
    if (baseCityId === id) {
      setBaseCityId(next[0]);
    }
  };

  const handleLoadExample = () => {
    setCityIds(EXAMPLE_CITY_IDS);
    setBaseCityId('london');
    setDateStr('2027-06-15');
    setMeetingMinutes(13 * 60);
    setDurationMin(45);
  };

  const handleReset = () => {
    const preset = getDefaultPresetForLocale(locale);
    setCityIds(preset.cityIds);
    setBaseCityId(preset.baseCityId);
    setMeetingMinutes(9 * 60);
    setDurationMin(60);
    if (typeof window !== 'undefined') {
      const now = new Date();
      setDateStr(
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
      );
    }
  };

  const formatOffsetMeta = (abbr: string, offsetMin: number) => {
    const utcStr = formatUtcOffset(offsetMin);
    if (!abbr || /^(GMT|UTC)([+-]\d+(:\d+)?)?$/i.test(abbr.trim())) {
      return utcStr;
    }
    return `${abbr} · ${utcStr}`;
  };

  const buildInviteText = () => {
    const lines = [
      `${t('inviteTitle')} (${durationMin} min)`,
      ...cityRows.map((row) => {
        const startStr = formatTimeInZone(meetingUtc, row.city.timeZone, locale, hour12);
        const endStr = formatTimeInZone(endUtc, row.city.timeZone, locale, hour12);
        const dateLabel = formatDateShortInZone(meetingUtc, row.city.timeZone, locale);
        return `• ${cityName(row.city)} (${formatOffsetMeta(row.abbr, row.offsetMin)}): ${dateLabel}, ${startStr} – ${endStr}`;
      }),
    ];
    return lines.join('\n');
  };

  const handleCopyInvite = async () => {
    const ok = await safeCopy(buildInviteText());
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadIcs = () => {
    const ics = buildMeetingIcs(t('inviteTitle'), buildInviteText(), meetingUtc, durationMin);
    downloadTextFile(ics, `meeting-${dateStr}.ics`, 'text/calendar;charset=utf-8');
  };

  const statusColors = (status: 'working' | 'stretch' | 'off') => {
    if (status === 'working') {
      return { bg: 'rgba(16,185,129,0.22)', fg: '#059669', border: 'rgba(16,185,129,0.4)' };
    }
    if (status === 'stretch') {
      return { bg: 'rgba(245,158,11,0.20)', fg: '#b45309', border: 'rgba(245,158,11,0.4)' };
    }
    return { bg: 'rgba(100,116,139,0.12)', fg: 'var(--text-muted)', border: 'var(--border-color)' };
  };

  const formatDiffBadge = (diffHours: number) => {
    if (diffHours === 0) return t('baseLabel');
    const sign = diffHours > 0 ? '+' : '';
    const formatted = Number.isInteger(diffHours) ? String(diffHours) : diffHours.toFixed(1);
    return `${sign}${formatted}h`;
  };

  return (
    <GlobalContainer>
      <style>{`
        .tz-wrap { max-width: 1120px; margin: 0 auto; padding: 20px 12px 48px; }
        .tz-controls { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
        .tz-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
        .tz-grid-scroll { overflow-x: auto; border-radius: 10px; border: 1px solid var(--border-color); }
        .tz-grid-table { width: 100%; border-collapse: collapse; min-width: 820px; font-size: 0.72rem; }
        .tz-grid-table th, .tz-grid-table td { border: 1px solid var(--border-color); padding: 4px 2px; text-align: center; }
        .tz-grid-city { text-align: left !important; padding: 8px 10px !important; min-width: 150px; background: var(--bg-card); position: sticky; left: 0; z-index: 2; }
        @media (max-width: 780px) {
          .tz-controls { grid-template-columns: 1fr 1fr; }
        }
        @media (max-width: 480px) {
          .tz-controls { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="tz-wrap">
        <div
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
              <Globe size={26} color="#10b981" aria-hidden="true" />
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

        {/* Controls Card */}
        <div style={{ ...cardStyle, marginBottom: '16px' }}>
          <div className="tz-controls">
            <div>
              <label htmlFor="tz-date" style={labelStyle}>
                {t('dateLabel')}
              </label>
              <input
                id="tz-date"
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="tz-duration" style={labelStyle}>
                {t('durationLabel')}
              </label>
              <select
                id="tz-duration"
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
                style={inputStyle}
              >
                {[30, 45, 60, 90].map((m) => (
                  <option key={m} value={m}>
                    {new Intl.NumberFormat(locale, {
                      style: 'unit',
                      unit: 'minute',
                      unitDisplay: 'short',
                    }).format(m)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tz-add" style={labelStyle}>
                {t('addCityLabel')}
              </label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <select
                  id="tz-add"
                  value={cityToAdd}
                  onChange={(e) => setCityToAdd(e.target.value)}
                  style={inputStyle}
                  disabled={cityIds.length >= 8 || availableToAdd.length === 0}
                >
                  {availableToAdd.map((c) => (
                    <option key={c.id} value={c.id}>
                      {cityName(c)} ({c.country})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddCity}
                  disabled={cityIds.length >= 8 || availableToAdd.length === 0}
                  style={{
                    ...btnSecondary,
                    backgroundColor: '#10b981',
                    color: '#fff',
                    borderColor: '#10b981',
                    padding: '8px 10px',
                    opacity: cityIds.length >= 8 ? 0.5 : 1,
                  }}
                  aria-label={t('addCityBtn')}
                >
                  <Plus size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div>
              <label style={labelStyle}>{t('clockFormatLabel')}</label>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  onClick={() => setHour12(true)}
                  style={{
                    ...btnSecondary,
                    flex: 1,
                    justifyContent: 'center',
                    backgroundColor: hour12 ? '#10b981' : 'var(--bg-page)',
                    color: hour12 ? '#fff' : 'var(--text-main)',
                    borderColor: hour12 ? '#10b981' : 'var(--border-color)',
                  }}
                >
                  12h
                </button>
                <button
                  type="button"
                  onClick={() => setHour12(false)}
                  style={{
                    ...btnSecondary,
                    flex: 1,
                    justifyContent: 'center',
                    backgroundColor: !hour12 ? '#10b981' : 'var(--bg-page)',
                    color: !hour12 ? '#fff' : 'var(--text-main)',
                    borderColor: !hour12 ? '#10b981' : 'var(--border-color)',
                  }}
                >
                  24h
                </button>
              </div>
            </div>
          </div>

          {/* Meeting Time Slider */}
          <div style={{ marginTop: '14px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
                marginBottom: '6px',
              }}
            >
              <label htmlFor="tz-slider" style={{ ...labelStyle, margin: 0 }}>
                <Clock
                  size={13}
                  style={{ verticalAlign: '-2px', marginRight: '5px' }}
                  aria-hidden="true"
                />
                {t('baseTimeLabel')}:{' '}
                <strong style={{ color: 'var(--text-main)' }}>
                  {cityName(baseCity)} —{' '}
                  {formatTimeInZone(meetingUtc, baseCity.timeZone, locale, hour12)}
                </strong>
              </label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" onClick={handleCopyInvite} style={btnSecondary}>
                  {copied ? (
                    <Check size={14} color="#10b981" aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {copied ? t('copied') : t('copyInvite')}
                </button>
                <button type="button" onClick={handleDownloadIcs} style={btnSecondary}>
                  <CalendarPlus size={14} color="#10b981" aria-hidden="true" />
                  {t('exportIcs')}
                </button>
              </div>
            </div>
            <input
              id="tz-slider"
              type="range"
              min={0}
              max={23 * 60 + 45}
              step={15}
              value={meetingMinutes}
              onChange={(e) => setMeetingMinutes(Number(e.target.value))}
              style={{ width: '100%', accentColor: '#10b981' }}
            />
          </div>
        </div>

        {/* Selected City Cards */}
        <div className="tz-cards" style={{ marginBottom: '16px' }}>
          {cityRows.map((row) => {
            const sc = statusColors(row.status);
            const isBase = row.city.id === baseCity.id;
            return (
              <div
                key={row.city.id}
                style={{
                  ...cardStyle,
                  padding: '14px',
                  borderColor: isBase ? '#10b981' : 'var(--border-color)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '6px',
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '0.96rem',
                        color: 'var(--text-main)',
                      }}
                    >
                      {cityName(row.city)}
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                      {formatOffsetMeta(row.abbr, row.offsetMin)} · {formatDiffBadge(row.diffHours)}
                      {row.dst ? ` · ${t('dstActive')}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {!isBase && (
                      <button
                        type="button"
                        onClick={() => setBaseCityId(row.city.id)}
                        style={{ ...btnSecondary, padding: '4px 6px' }}
                        title={t('setBase')}
                        aria-label={t('setBase')}
                      >
                        <Home size={13} aria-hidden="true" />
                      </button>
                    )}
                    {cityIds.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveCity(row.city.id)}
                        style={{ ...btnSecondary, padding: '4px 6px' }}
                        title={t('removeCity')}
                        aria-label={t('removeCity')}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
                <div
                  style={{
                    marginTop: '10px',
                    fontSize: '1.25rem',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                  }}
                >
                  {formatTimeInZone(meetingUtc, row.city.timeZone, locale, hour12)}
                  <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                    {' '}
                    – {formatTimeInZone(endUtc, row.city.timeZone, locale, hour12)}
                  </span>
                </div>
                <div
                  style={{
                    marginTop: '6px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px',
                    fontSize: '0.74rem',
                  }}
                >
                  <span style={{ color: 'var(--text-muted)' }}>
                    {formatDateShortInZone(meetingUtc, row.city.timeZone, locale)}
                    {row.dayDelta !== 0 && (
                      <strong style={{ marginLeft: '4px', color: '#b45309' }}>
                        ({row.dayDelta > 0 ? `+${row.dayDelta}d` : `${row.dayDelta}d`})
                      </strong>
                    )}
                  </span>
                  <span
                    style={{
                      padding: '2px 7px',
                      borderRadius: '999px',
                      backgroundColor: sc.bg,
                      color: sc.fg,
                      fontWeight: 600,
                    }}
                  >
                    {row.status === 'working'
                      ? t('statusWorking')
                      : row.status === 'stretch'
                        ? t('statusStretch')
                        : t('statusOff')}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Best Overlap Recommendations */}
        <div style={{ ...cardStyle, marginBottom: '16px' }}>
          <h2
            style={{
              fontSize: '1rem',
              fontWeight: 700,
              margin: '0 0 10px',
              color: 'var(--text-main)',
            }}
          >
            {t('bestSlotsTitle')}
          </h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {recommendations.map((slot) => {
              const active = selectedHour === slot.baseHour && selectedMinute === 0;
              return (
                <button
                  key={slot.baseHour}
                  type="button"
                  onClick={() => setMeetingMinutes(slot.baseHour * 60)}
                  style={{
                    ...btnSecondary,
                    borderColor: active ? '#10b981' : 'var(--border-color)',
                    backgroundColor: active ? 'rgba(16,185,129,0.12)' : 'var(--bg-page)',
                  }}
                >
                  <strong>
                    {formatTimeInZone(slot.utcDate, baseCity.timeZone, locale, hour12)}
                  </strong>
                  <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                    ({slot.workingCount}/{selectedCities.length} {t('statusWorking').toLowerCase()})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 24-Hour Interactive Overlap Grid */}
        <div style={{ ...cardStyle, marginBottom: '16px' }}>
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
            <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
              {t('gridTitle')}
            </h2>
            <div
              style={{
                display: 'flex',
                gap: '12px',
                fontSize: '0.74rem',
                color: 'var(--text-muted)',
              }}
            >
              <span>
                <span
                  style={{
                    display: 'inline-block',
                    width: '10px',
                    height: '10px',
                    borderRadius: '3px',
                    backgroundColor: 'rgba(16,185,129,0.35)',
                    marginRight: '4px',
                  }}
                />
                {t('statusWorking')} (9–17)
              </span>
              <span>
                <span
                  style={{
                    display: 'inline-block',
                    width: '10px',
                    height: '10px',
                    borderRadius: '3px',
                    backgroundColor: 'rgba(245,158,11,0.35)',
                    marginRight: '4px',
                  }}
                />
                {t('statusStretch')} (7–9 / 17–20)
              </span>
              <span>
                <span
                  style={{
                    display: 'inline-block',
                    width: '10px',
                    height: '10px',
                    borderRadius: '3px',
                    backgroundColor: 'rgba(100,116,139,0.2)',
                    marginRight: '4px',
                  }}
                />
                {t('statusOff')}
              </span>
            </div>
          </div>

          <div className="tz-grid-scroll">
            <table className="tz-grid-table">
              <thead>
                <tr>
                  <th className="tz-grid-city">{t('cityHeader')}</th>
                  {Array.from({ length: 24 }, (_, h) => (
                    <th
                      key={h}
                      onClick={() => setMeetingMinutes(h * 60)}
                      style={{
                        cursor: 'pointer',
                        backgroundColor: h === selectedHour ? '#10b981' : 'var(--bg-card)',
                        color: h === selectedHour ? '#fff' : 'var(--text-muted)',
                      }}
                    >
                      {String(h).padStart(2, '0')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cityRows.map((row) => (
                  <tr key={row.city.id}>
                    <td className="tz-grid-city">
                      <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>
                        {cityName(row.city)}
                      </div>
                      <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                        {formatUtcOffset(row.offsetMin)}
                      </div>
                    </td>
                    {row.hours.map((cell) => {
                      const sc = statusColors(cell.status);
                      const isSel = cell.baseHour === selectedHour;
                      return (
                        <td
                          key={cell.baseHour}
                          onClick={() => setMeetingMinutes(cell.baseHour * 60)}
                          style={{
                            cursor: 'pointer',
                            backgroundColor: sc.bg,
                            color: isSel ? '#047857' : 'var(--text-main)',
                            fontWeight: isSel ? 800 : 500,
                            outline: isSel ? '2px solid #10b981' : undefined,
                            outlineOffset: isSel ? '-2px' : undefined,
                          }}
                        >
                          {cell.localMinute === 0
                            ? String(cell.localHour).padStart(2, '0')
                            : `${cell.localHour}:${String(cell.localMinute).padStart(2, '0')}`}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '8px 0 0' }}>
            {t('gridHint')}
          </p>
        </div>

        <NextStepTools currentSlug="time-zone-meeting-planner" />
        <ToolSeoContent
          toolSlug="time-zone-meeting-planner"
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
    </GlobalContainer>
  );
}
