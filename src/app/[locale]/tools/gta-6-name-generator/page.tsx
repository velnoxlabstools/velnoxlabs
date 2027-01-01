'use client';

import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  GenderFilter,
  NameCategory,
  CityVibe,
  GtaProfile,
  INITIAL_PROFILE,
  generateGtaProfile,
  GTA_FONT_STYLES,
} from './gtaData';
import {
  Sparkles,
  Dices,
  Lock,
  Unlock,
  Copy,
  Check,
  Type,
  UserCheck,
  Download,
  ArrowRight,
  Wand2,
} from 'lucide-react';

type ActiveTab = 'generator' | 'fonts';

export default function Gta6NameGeneratorPage() {
  const tUI = useTranslations('ToolUI.gta6NameGenerator');
  const locale = useLocale();

  const [activeTab, setActiveTab] = useState<ActiveTab>('generator');
  const [gender, setGender] = useState<GenderFilter>('all');
  const [category, setCategory] = useState<NameCategory>('character');
  const [city, setCity] = useState<CityVibe>('leonida');

  const [locked, setLocked] = useState<Partial<Record<keyof GtaProfile, boolean>>>({});
  const [profile, setProfile] = useState<GtaProfile>(INITIAL_PROFILE);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [fontInput, setFontInput] = useState<string>('Mateo Vega');
  const bannerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const handleGenerate = useCallback(() => {
    setProfile((prev) => {
      const next = generateGtaProfile(gender, category, city, locked, prev);
      if (!locked.name) setFontInput(next.name);
      return next;
    });
  }, [gender, category, city, locked]);

  const toggleLock = (field: keyof GtaProfile) => {
    setLocked((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const copyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore
    }
  };

  const copyFullProfile = () => {
    const summary = [
      `${tUI('fieldName')}: ${profile.name}`,
      `${tUI('fieldAlias')}: ${tUI(profile.nickKey)}`,
      `${tUI('fieldAge')}: ${profile.age}`,
      `${tUI('fieldTurf')}: ${tUI(profile.turfKey)}`,
      `${tUI('fieldHustle')}: ${tUI(`hustle_${profile.hustleIdx}`)}`,
      `${tUI('fieldBackstory')}: ${tUI(`backstory_${profile.backstoryIdx}`)}`,
    ].join('\n');
    copyText(summary, 'full_card');
  };

  const fontResults = useMemo(() => {
    const clean = fontInput.trim() || 'LEONIDA VI';
    return GTA_FONT_STYLES.map((style) => ({
      id: style.id,
      label: tUI(style.labelKey),
      output: style.transform(clean),
    }));
  }, [fontInput, tUI]);

  // Draw Vice City / GTA 6 Neon Banner preview on canvas
  useEffect(() => {
    if (activeTab !== 'fonts') return;
    const canvas = bannerCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0f0728');
    grad.addColorStop(0.5, '#3b0764');
    grad.addColorStop(1, '#be185d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle sunset stripes
    ctx.fillStyle = 'rgba(251, 146, 60, 0.16)';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.72, 95, Math.PI, 0);
    ctx.fill();

    // Neon border
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Main GTA-style text
    const displayText = (fontInput.trim() || 'LEONIDA VI').slice(0, 26);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'italic 900 40px Impact, "Arial Black", sans-serif';

    ctx.shadowColor = '#ec4899';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(displayText, w / 2, h / 2 - 4);

    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#090d16';
    ctx.strokeText(displayText, w / 2, h / 2 - 4);

    // Sub-badge
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillStyle = '#fbcfe8';
    ctx.fillText('VICE / LEONIDA EDITION', w / 2, h - 22);
  }, [activeTab, fontInput]);

  const downloadBanner = () => {
    const canvas = bannerCanvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'gta6-neon-name.png';
    a.click();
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
        <SectionHeading title={tUI('title')} subtitle={tUI('subtitle')} />

        {/* Main Mode Tabs */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '12px',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('generator')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '9px 16px',
              borderRadius: '10px',
              border: activeTab === 'generator' ? '1px solid #ec4899' : '1px solid #475569',
              background: activeTab === 'generator' ? '#db2777' : 'var(--bg-card)',
              color: activeTab === 'generator' ? '#ffffff' : 'var(--text-main)',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
            }}
          >
            <UserCheck size={16} />
            {tUI('tabCharacter')}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fonts')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '9px 16px',
              borderRadius: '10px',
              border: activeTab === 'fonts' ? '1px solid #8b5cf6' : '1px solid #475569',
              background: activeTab === 'fonts' ? '#7c3aed' : 'var(--bg-card)',
              color: activeTab === 'fonts' ? '#ffffff' : 'var(--text-main)',
              fontWeight: 700,
              fontSize: '0.88rem',
              cursor: 'pointer',
            }}
          >
            <Type size={16} />
            {tUI('tabFonts')}
          </button>
        </div>

        {activeTab === 'generator' ? (
          <div>
            {/* Filters Bar */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '12px 14px',
                borderRadius: '14px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                marginBottom: '12px',
              }}
            >
              {/* Gender Filter */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {(['all', 'boy', 'girl'] as GenderFilter[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '999px',
                      border: gender === g ? '1px solid #3b82f6' : '1px solid #475569',
                      background: gender === g ? '#2563eb' : 'transparent',
                      color: gender === g ? '#ffffff' : 'var(--text-main)',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {tUI(`gender_${g}`)}
                  </button>
                ))}
              </div>

              {/* Category + City Selects */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as NameCategory)}
                  aria-label={tUI('categoryLabel')}
                  style={{
                    padding: '7px 10px',
                    borderRadius: '10px',
                    border: '1px solid #475569',
                    background: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.82rem',
                  }}
                >
                  <option value="character">{tUI('cat_character')}</option>
                  <option value="nickname">{tUI('cat_nickname')}</option>
                  <option value="crew">{tUI('cat_crew')}</option>
                  <option value="business">{tUI('cat_business')}</option>
                </select>

                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value as CityVibe)}
                  aria-label={tUI('cityLabel')}
                  style={{
                    padding: '7px 10px',
                    borderRadius: '10px',
                    border: '1px solid #475569',
                    background: 'var(--bg-page)',
                    color: 'var(--text-main)',
                    fontSize: '0.82rem',
                  }}
                >
                  <option value="leonida">{tUI('city_leonida')}</option>
                  <option value="los_santos">{tUI('city_los_santos')}</option>
                  <option value="liberty">{tUI('city_liberty')}</option>
                </select>
              </div>

              {/* Generate CTA */}
              <button
                type="button"
                onClick={handleGenerate}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '9px 18px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #ec4899, #8b5cf6)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                }}
              >
                <Dices size={16} />
                {tUI('generateBtn')}
              </button>
            </div>

            {/* Leonida ID Card */}
            <div
              style={{
                borderRadius: '16px',
                background: 'var(--bg-card)',
                border: '1px solid #475569',
                padding: '18px 16px',
              }}
            >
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
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: '#f472b6',
                  }}
                >
                  <Sparkles size={15} />
                  {tUI('idCardHeader')}
                </span>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setFontInput(profile.name);
                      setActiveTab('fonts');
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 11px',
                      borderRadius: '8px',
                      border: '1px solid #8b5cf6',
                      background: 'rgba(139, 92, 246, 0.16)',
                      color: 'var(--text-main)',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Wand2 size={13} />
                    {tUI('styleInFontBtn')}
                  </button>

                  <button
                    type="button"
                    onClick={copyFullProfile}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {copiedId === 'full_card' ? <Check size={13} /> : <Copy size={13} />}
                    {copiedId === 'full_card' ? tUI('copied') : tUI('copyCardBtn')}
                  </button>
                </div>
              </div>

              {/* Profile Fields Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: '10px',
                }}
              >
                {(
                  [
                    { key: 'name', label: tUI('fieldName'), val: profile.name },
                    { key: 'nickKey', label: tUI('fieldAlias'), val: tUI(profile.nickKey) },
                    { key: 'age', label: tUI('fieldAge'), val: String(profile.age) },
                    { key: 'turfKey', label: tUI('fieldTurf'), val: tUI(profile.turfKey) },
                    {
                      key: 'hustleIdx',
                      label: tUI('fieldHustle'),
                      val: tUI(`hustle_${profile.hustleIdx}`),
                    },
                  ] as const
                ).map((item) => {
                  const isLocked = Boolean(locked[item.key]);
                  return (
                    <div
                      key={item.key}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '12px',
                        background: 'rgba(15, 23, 42, 0.35)',
                        border: isLocked ? '1px solid #f59e0b' : '1px solid #475569',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>{item.label}</div>
                        <div
                          style={{ fontWeight: 700, fontSize: '0.96rem', wordBreak: 'break-word' }}
                        >
                          {item.val}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => copyText(item.val, item.key)}
                          title={tUI('copyBtn')}
                          style={{
                            padding: '6px',
                            borderRadius: '8px',
                            border: '1px solid #475569',
                            background: 'transparent',
                            color: copiedId === item.key ? '#10b981' : 'var(--text-main)',
                            cursor: 'pointer',
                          }}
                        >
                          {copiedId === item.key ? <Check size={13} /> : <Copy size={13} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLock(item.key)}
                          title={isLocked ? tUI('unlockBtn') : tUI('lockBtn')}
                          style={{
                            padding: '6px',
                            borderRadius: '8px',
                            border: isLocked ? '1px solid #f59e0b' : '1px solid #475569',
                            background: isLocked ? 'rgba(245, 158, 11, 0.16)' : 'transparent',
                            color: isLocked ? '#f59e0b' : 'var(--text-main)',
                            cursor: 'pointer',
                          }}
                        >
                          {isLocked ? <Lock size={13} /> : <Unlock size={13} />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Backstory Row */}
              <div
                style={{
                  marginTop: '10px',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: 'rgba(15, 23, 42, 0.35)',
                  border: locked.backstoryIdx ? '1px solid #f59e0b' : '1px solid #475569',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>{tUI('fieldBackstory')}</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 500 }}>
                    {tUI(`backstory_${profile.backstoryIdx}`)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleLock('backstoryIdx')}
                  title={locked.backstoryIdx ? tUI('unlockBtn') : tUI('lockBtn')}
                  style={{
                    padding: '6px',
                    borderRadius: '8px',
                    border: locked.backstoryIdx ? '1px solid #f59e0b' : '1px solid #475569',
                    background: locked.backstoryIdx ? 'rgba(245, 158, 11, 0.16)' : 'transparent',
                    color: locked.backstoryIdx ? '#f59e0b' : 'var(--text-main)',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {locked.backstoryIdx ? <Lock size={13} /> : <Unlock size={13} />}
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Tab 2: GTA 6 Font & Copy-Paste Text Generator */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                padding: '14px',
                borderRadius: '14px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '10px',
                alignItems: 'center',
              }}
            >
              <input
                type="text"
                value={fontInput}
                onChange={(e) => setFontInput(e.target.value)}
                placeholder={tUI('fontPlaceholder')}
                style={{
                  flex: 1,
                  minWidth: '220px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1px solid #475569',
                  background: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                }}
              />
              <button
                type="button"
                onClick={downloadBanner}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#db2777',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                <Download size={15} />
                {tUI('downloadBannerBtn')}
              </button>
            </div>

            {/* Vice City Neon Banner Canvas */}
            <canvas
              ref={bannerCanvasRef}
              width={720}
              height={150}
              style={{
                width: '100%',
                maxWidth: '720px',
                margin: '0 auto',
                borderRadius: '14px',
                border: '1px solid #475569',
              }}
            />

            {/* Copy-Paste Font Styles List */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '8px',
              }}
            >
              {fontResults.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '12px',
                    background: 'var(--bg-card)',
                    border: '1px solid #475569',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.72rem', opacity: 0.7 }}>{item.label}</div>
                    <div style={{ fontSize: '0.98rem', fontWeight: 700, wordBreak: 'break-word' }}>
                      {item.output}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(item.output, item.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid #475569',
                      background: copiedId === item.id ? 'rgba(16, 185, 129, 0.18)' : 'transparent',
                      color: copiedId === item.id ? '#10b981' : 'var(--text-main)',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    {copiedId === item.id ? <Check size={13} /> : <Copy size={13} />}
                    {copiedId === item.id ? tUI('copied') : tUI('copyBtn')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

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
          <span style={{ opacity: 0.85 }}>{tUI('crossPromoText')}</span>
          <Link
            prefetch={false}
            href={`/${locale}/tools/fancy-text-generator`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              color: '#3b82f6',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            {tUI('crossPromoCta')}
            <ArrowRight size={14} />
          </Link>
        </div>

        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="gta-6-name-generator"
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
