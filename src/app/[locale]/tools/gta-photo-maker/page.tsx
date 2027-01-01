'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  Upload,
  Download,
  RotateCcw,
  Sparkles,
  Image as ImageIcon,
  ArrowRight,
  Sliders,
} from 'lucide-react';

type GtaPreset = 'wasted' | 'busted' | 'mission_passed' | 'vice_neon';

const PRESET_DEFAULT_TEXT: Record<GtaPreset, string> = {
  wasted: 'WASTED',
  busted: 'BUSTED',
  mission_passed: 'MISSION PASSED!',
  vice_neon: 'LEONIDA VI',
};

const PRESET_DEFAULT_SUB: Record<GtaPreset, string> = {
  wasted: '',
  busted: '',
  mission_passed: 'RESPECT +',
  vice_neon: 'VICE CITY',
};

export default function GtaPhotoMakerPage() {
  const tUI = useTranslations('ToolUI.gtaPhotoMaker');
  const locale = useLocale();

  const [preset, setPreset] = useState<GtaPreset>('wasted');
  const [mainText, setMainText] = useState<string>(PRESET_DEFAULT_TEXT.wasted);
  const [subText, setSubText] = useState<string>(PRESET_DEFAULT_SUB.wasted);
  const [intensity, setIntensity] = useState<number>(85);
  const [textScale, setTextScale] = useState<number>(100);
  const [hasCustomImg, setHasCustomImg] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handlePresetChange = (next: GtaPreset) => {
    setPreset(next);
    setMainText(PRESET_DEFAULT_TEXT[next]);
    setSubText(PRESET_DEFAULT_SUB[next]);
  };

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 1. Draw either uploaded photo or Vice City procedural sunset scene
    if (imgRef.current && hasCustomImg) {
      const img = imgRef.current;
      const scale = Math.max(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (w - dw) / 2;
      const dy = (h - dh) / 2;

      if (preset === 'wasted') {
        const grayPct = Math.round((intensity / 100) * 90);
        ctx.filter = `grayscale(${grayPct}%) contrast(${100 + Math.round(intensity * 0.25)}%)`;
      } else if (preset === 'busted') {
        ctx.filter = `grayscale(${Math.round(intensity * 0.55)}%) contrast(115%)`;
      } else if (preset === 'mission_passed') {
        ctx.filter = `saturate(${100 + Math.round(intensity * 0.35)}%) contrast(108%)`;
      } else {
        ctx.filter = `saturate(${100 + Math.round(intensity * 0.5)}%) contrast(112%)`;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.filter = 'none';
    } else {
      // Procedural Vice City / Leonida sample backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#1e1b4b');
      sky.addColorStop(0.55, '#9d174d');
      sky.addColorStop(1, '#f97316');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Sun
      ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.54, 74, 0, Math.PI * 2);
      ctx.fill();

      // Horizon & Palm silhouettes
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      // City skyline silhouette
      const buildings = [45, 75, 55, 105, 65, 90, 50, 80, 110, 60, 70, 50];
      const bw = w / buildings.length;
      buildings.forEach((bh, i) => {
        ctx.fillRect(i * bw + 4, h * 0.72 - bh, bw - 8, bh);
      });

      if (preset === 'wasted') {
        ctx.fillStyle = `rgba(15, 23, 42, ${(intensity / 100) * 0.45})`;
        ctx.fillRect(0, 0, w, h);
      }
    }

    // 2. Preset Color Tint & Vignette
    const alpha = intensity / 100;
    if (preset === 'wasted') {
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.15, w / 2, h / 2, w * 0.65);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, `rgba(127, 29, 29, ${0.65 * alpha})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    } else if (preset === 'busted') {
      const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.15, w / 2, h / 2, w * 0.65);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, `rgba(30, 58, 138, ${0.7 * alpha})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    } else if (preset === 'vice_neon') {
      const tint = ctx.createLinearGradient(0, 0, w, h);
      tint.addColorStop(0, `rgba(236, 72, 153, ${0.28 * alpha})`);
      tint.addColorStop(1, `rgba(139, 92, 246, ${0.28 * alpha})`);
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, w - 24, h - 24);
    }

    // 3. Dark center bar for Wasted / Busted / Mission Passed
    if (preset === 'wasted' || preset === 'busted') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      ctx.fillRect(0, h / 2 - 52, w, 104);
    }

    // 4. Render Main GTA Typography
    const fontSize = Math.round(62 * (textScale / 100));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `italic 900 ${fontSize}px Impact, "Arial Black", sans-serif`;

    const mainY = subText.trim() ? h / 2 - 14 : h / 2;
    const textColor =
      preset === 'wasted'
        ? '#ef4444'
        : preset === 'busted'
          ? '#60a5fa'
          : preset === 'mission_passed'
            ? '#facc15'
            : '#ffffff';

    if (preset === 'vice_neon') {
      ctx.shadowColor = '#ec4899';
      ctx.shadowBlur = 22;
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 10;
    }

    ctx.lineWidth = Math.max(4, Math.round(fontSize * 0.12));
    ctx.strokeStyle = '#000000';
    ctx.strokeText(mainText || ' ', w / 2, mainY);

    ctx.fillStyle = textColor;
    ctx.fillText(mainText || ' ', w / 2, mainY);
    ctx.shadowBlur = 0;

    // 5. Subtitle (e.g. RESPECT + or VICE CITY)
    if (subText.trim()) {
      const subSize = Math.round(28 * (textScale / 100));
      ctx.font = `900 ${subSize}px Impact, "Arial Black", sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#000000';
      ctx.strokeText(subText, w / 2, mainY + fontSize * 0.72);
      ctx.fillStyle = preset === 'vice_neon' ? '#f472b6' : '#ffffff';
      ctx.fillText(subText, w / 2, mainY + fontSize * 0.72);
    }
  }, [preset, mainText, subText, intensity, textScale, hasCustomImg]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setHasCustomImg(true);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleReset = () => {
    imgRef.current = null;
    setHasCustomImg(false);
    setPreset('wasted');
    setMainText(PRESET_DEFAULT_TEXT.wasted);
    setSubText(PRESET_DEFAULT_SUB.wasted);
    setIntensity(85);
    setTextScale(100);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `gta-${preset}-photo.png`;
    a.click();
  };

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

        {/* Preset Selector Bar */}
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
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {(['wasted', 'busted', 'mission_passed', 'vice_neon'] as GtaPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handlePresetChange(p)}
                style={{
                  padding: '8px 14px',
                  borderRadius: '10px',
                  border: preset === p ? '1px solid #ec4899' : '1px solid #475569',
                  background: preset === p ? '#db2777' : 'transparent',
                  color: preset === p ? '#ffffff' : 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                {tUI(`preset_${p}`)}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '10px',
                border: '1px solid #3b82f6',
                background: 'rgba(59, 130, 246, 0.16)',
                color: 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <Upload size={15} />
              {tUI('uploadBtn')}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                borderRadius: '10px',
                border: 'none',
                background: '#10b981',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <Download size={15} />
              {tUI('downloadBtn')}
            </button>
          </div>
        </div>

        {/* Main 1-Screen Workspace */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '12px',
          }}
        >
          {/* Left: Live Canvas Preview */}
          <div
            style={{
              borderRadius: '16px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.82rem',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontWeight: 700,
                }}
              >
                <ImageIcon size={15} color="#ec4899" />
                {tUI('previewTitle')}
              </span>
              <span style={{ opacity: 0.75 }}>
                {hasCustomImg ? tUI('customPhotoActive') : tUI('sampleSceneLabel')}
              </span>
            </div>

            <canvas
              ref={canvasRef}
              width={720}
              height={420}
              style={{
                width: '100%',
                height: 'auto',
                borderRadius: '12px',
                border: '1px solid #475569',
                background: '#090d16',
              }}
            />
          </div>

          {/* Right: Text & Effect Controls */}
          <div
            style={{
              borderRadius: '16px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 700,
                fontSize: '0.92rem',
              }}
            >
              <Sliders size={16} color="#8b5cf6" />
              {tUI('controlsTitle')}
            </div>

            <div>
              <label
                style={{ display: 'block', fontSize: '0.78rem', opacity: 0.8, marginBottom: '4px' }}
              >
                {tUI('mainTextLabel')}
              </label>
              <input
                type="text"
                value={mainText}
                onChange={(e) => setMainText(e.target.value)}
                placeholder={tUI('mainTextPlaceholder')}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: '1px solid #475569',
                  background: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                }}
              />
            </div>

            <div>
              <label
                style={{ display: 'block', fontSize: '0.78rem', opacity: 0.8, marginBottom: '4px' }}
              >
                {tUI('subTextLabel')}
              </label>
              <input
                type="text"
                value={subText}
                onChange={(e) => setSubText(e.target.value)}
                placeholder={tUI('subTextPlaceholder')}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: '1px solid #475569',
                  background: 'var(--bg-page)',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                }}
              />
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.78rem',
                  marginBottom: '4px',
                }}
              >
                <span>{tUI('intensityLabel')}</span>
                <strong>{intensity}%</strong>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.78rem',
                  marginBottom: '4px',
                }}
              >
                <span>{tUI('textScaleLabel')}</span>
                <strong>{textScale}%</strong>
              </div>
              <input
                type="range"
                min={50}
                max={140}
                value={textScale}
                onChange={(e) => setTextScale(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>

            <button
              type="button"
              onClick={handleReset}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '9px 14px',
                borderRadius: '10px',
                border: '1px solid #475569',
                background: 'transparent',
                color: 'var(--text-main)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={14} />
              {tUI('resetBtn')}
            </button>
          </div>
        </div>

        {/* Cross-link strip to GTA 6 Name & Font Generator */}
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
            {tUI('crossPromoCta')}
            <ArrowRight size={14} />
          </Link>
        </div>

        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="gta-photo-maker"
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
