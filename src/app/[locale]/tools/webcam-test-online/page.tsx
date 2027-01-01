'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  Camera,
  VideoOff,
  FlipHorizontal,
  Grid,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  ArrowRight,
  Aperture,
  Maximize2,
} from 'lucide-react';

type CamStatus = 'idle' | 'working' | 'denied' | 'not_found' | 'in_use' | 'error';
type ResPreset = 'auto' | '720p' | '1080p' | '4k';

interface CamHardwareInfo {
  label: string;
  resolution: string;
  fps: string;
  aspectRatio: string;
}

const RES_CONSTRAINTS: Record<ResPreset, { width?: number; height?: number }> = {
  auto: {},
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
  '4k': { width: 3840, height: 2160 },
};

export default function WebcamTestOnlinePage() {
  const tUI = useTranslations('ToolUI.webcamTestOnline');
  const locale = useLocale();

  const [isTesting, setIsTesting] = useState(false);
  const [status, setStatus] = useState<CamStatus>('idle');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [resPreset, setResPreset] = useState<ResPreset>('auto');

  const [mirrored, setMirrored] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [hwInfo, setHwInfo] = useState<CamHardwareInfo | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const loadDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const cams = list.filter((d) => d.kind === 'videoinput');
      setDevices(cams);
      if (cams.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(cams[0].deviceId);
      }
    } catch {
      // Ignore
    }
  }, [selectedDeviceId]);

  useEffect(() => {
    loadDevices();
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', loadDevices);
      return () => navigator.mediaDevices.removeEventListener('devicechange', loadDevices);
    }
  }, [loadDevices]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsTesting(false);
    setStatus('idle');
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startCamera = useCallback(
    async (overrideDeviceId?: string, overrideRes?: ResPreset) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        return;
      }

      stopCamera();
      const targetDevice = overrideDeviceId ?? selectedDeviceId;
      const targetRes = overrideRes ?? resPreset;
      const dim = RES_CONSTRAINTS[targetRes];

      try {
        const videoConstraints: MediaTrackConstraints = {
          deviceId: targetDevice ? { exact: targetDevice } : undefined,
          width: dim.width ? { ideal: dim.width } : undefined,
          height: dim.height ? { ideal: dim.height } : undefined,
        };

        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false,
        });

        streamRef.current = stream;
        await loadDevices();

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const track = stream.getVideoTracks()[0];
        if (track) {
          const s = track.getSettings();
          const w = s.width || videoRef.current?.videoWidth || 0;
          const h = s.height || videoRef.current?.videoHeight || 0;
          const aspect =
            w && h
              ? Math.abs(w / h - 16 / 9) < 0.05
                ? '16:9'
                : Math.abs(w / h - 4 / 3) < 0.05
                  ? '4:3'
                  : `${w}:${h}`
              : '—';

          setHwInfo({
            label: track.label || tUI('defaultCamLabel'),
            resolution: w && h ? `${w} × ${h}` : '—',
            fps: s.frameRate ? `${Math.round(s.frameRate)} fps` : '—',
            aspectRatio: aspect,
          });
        }

        setIsTesting(true);
        setStatus('working');
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setStatus('denied');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setStatus('not_found');
        } else if (name === 'NotReadableError' || name === 'TrackStartError') {
          setStatus('in_use');
        } else {
          setStatus('error');
        }
      }
    },
    [selectedDeviceId, resPreset, stopCamera, loadDevices, tUI]
  );

  const takeSnapshot = () => {
    const video = videoRef.current;
    if (!video || !isTesting || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (mirrored) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    setSnapshotUrl(canvas.toDataURL('image/png'));
  };

  const toggleFullscreen = () => {
    if (!stageRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      stageRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  const statusMeta = (() => {
    switch (status) {
      case 'working':
        return { label: tUI('statusWorking'), color: '#10b981', bg: 'rgba(16, 185, 129, 0.16)' };
      case 'denied':
        return { label: tUI('statusDenied'), color: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)' };
      case 'not_found':
        return { label: tUI('statusNotFound'), color: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)' };
      case 'in_use':
        return { label: tUI('statusInUse'), color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.16)' };
      case 'error':
        return { label: tUI('statusError'), color: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)' };
      default:
        return { label: tUI('statusIdle'), color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.16)' };
    }
  })();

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

        {/* Top Control Bar */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => (isTesting ? stopCamera() : startCamera())}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '9px 18px',
                borderRadius: '10px',
                border: 'none',
                background: isTesting ? '#ef4444' : '#2563eb',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer',
              }}
            >
              {isTesting ? <VideoOff size={16} /> : <Camera size={16} />}
              {isTesting ? tUI('stopTest') : tUI('startTest')}
            </button>

            <select
              value={selectedDeviceId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedDeviceId(nextId);
                if (isTesting) startCamera(nextId, resPreset);
              }}
              aria-label={tUI('selectCam')}
              style={{
                padding: '8px 10px',
                borderRadius: '10px',
                border: '1px solid #475569',
                background: 'var(--bg-page)',
                color: 'var(--text-main)',
                fontSize: '0.84rem',
                maxWidth: '220px',
              }}
            >
              {devices.length === 0 ? (
                <option value="">{tUI('defaultCamOption')}</option>
              ) : (
                devices.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || `${tUI('camNumber')} ${i + 1}`}
                  </option>
                ))
              )}
            </select>

            <select
              value={resPreset}
              onChange={(e) => {
                const nextRes = e.target.value as ResPreset;
                setResPreset(nextRes);
                if (isTesting) startCamera(selectedDeviceId, nextRes);
              }}
              aria-label={tUI('resolutionLabel')}
              style={{
                padding: '8px 10px',
                borderRadius: '10px',
                border: '1px solid #475569',
                background: 'var(--bg-page)',
                color: 'var(--text-main)',
                fontSize: '0.84rem',
              }}
            >
              <option value="auto">Auto</option>
              <option value="720p">HD 720p</option>
              <option value="1080p">Full HD 1080p</option>
              <option value="4k">4K UHD</option>
            </select>

            <button
              type="button"
              onClick={loadDevices}
              title={tUI('refreshDevices')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '8px',
                borderRadius: '10px',
                border: '1px solid #475569',
                background: 'transparent',
                color: 'var(--text-main)',
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={15} />
            </button>
          </div>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '999px',
              background: statusMeta.bg,
              color: statusMeta.color,
              fontWeight: 700,
              fontSize: '0.82rem',
            }}
          >
            <CheckCircle2 size={15} />
            {statusMeta.label}
          </span>
        </div>

        {/* Main 1-Screen Camera Stage + Sidebar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '12px',
          }}
        >
          {/* Left: Video Preview + Action Bar */}
          <div
            style={{
              borderRadius: '16px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div
              ref={stageRef}
              style={{
                position: 'relative',
                width: '100%',
                aspectRatio: '16 / 9',
                borderRadius: '12px',
                overflow: 'hidden',
                background: 'rgba(15, 23, 42, 0.65)',
                border: '1px solid #475569',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: mirrored ? 'scaleX(-1)' : 'none',
                  display: isTesting ? 'block' : 'none',
                }}
              />

              {!isTesting && (
                <div style={{ textAlign: 'center', padding: '16px', opacity: 0.75 }}>
                  <Camera size={36} style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                    {tUI('clickStartPrompt')}
                  </div>
                </div>
              )}

              {/* Rule of Thirds Grid Overlay */}
              {isTesting && showGrid && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gridTemplateRows: 'repeat(3, 1fr)',
                  }}
                >
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} style={{ border: '1px solid rgba(255, 255, 255, 0.25)' }} />
                  ))}
                </div>
              )}
            </div>

            {/* Video Action Toolbar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button
                type="button"
                disabled={!isTesting}
                onClick={takeSnapshot}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  borderRadius: '10px',
                  border: '1px solid #475569',
                  background: 'rgba(59, 130, 246, 0.16)',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: isTesting ? 'pointer' : 'not-allowed',
                  opacity: isTesting ? 1 : 0.5,
                }}
              >
                <Aperture size={15} />
                {tUI('takePhoto')}
              </button>

              <button
                type="button"
                onClick={() => setMirrored((m) => !m)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  border: mirrored ? '1px solid #8b5cf6' : '1px solid #475569',
                  background: mirrored ? 'rgba(139, 92, 246, 0.16)' : 'transparent',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                <FlipHorizontal size={15} />
                {tUI('mirrorBtn')}
              </button>

              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  border: showGrid ? '1px solid #10b981' : '1px solid #475569',
                  background: showGrid ? 'rgba(16, 185, 129, 0.16)' : 'transparent',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                <Grid size={15} />
                {tUI('gridBtn')}
              </button>

              <button
                type="button"
                disabled={!isTesting}
                onClick={toggleFullscreen}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  border: '1px solid #475569',
                  background: 'transparent',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: isTesting ? 'pointer' : 'not-allowed',
                  opacity: isTesting ? 1 : 0.5,
                }}
              >
                <Maximize2 size={15} />
                {tUI('fullscreenBtn')}
              </button>
            </div>
          </div>

          {/* Right: Hardware Specs + Snapshot Preview */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                borderRadius: '16px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                padding: '14px 16px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  marginBottom: '10px',
                }}
              >
                <Cpu size={16} color="#10b981" />
                {tUI('hwInfoTitle')}
              </div>
              {hwInfo ? (
                <div style={{ display: 'grid', gap: '8px', fontSize: '0.82rem' }}>
                  <div>
                    <span style={{ opacity: 0.7 }}>{tUI('hwDevice')}: </span>
                    <strong>{hwInfo.label}</strong>
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                      gap: '8px',
                    }}
                  >
                    <div>
                      <span style={{ opacity: 0.7 }}>{tUI('hwResolution')}: </span>
                      <strong>{hwInfo.resolution}</strong>
                    </div>
                    <div>
                      <span style={{ opacity: 0.7 }}>{tUI('hwFps')}: </span>
                      <strong>{hwInfo.fps}</strong>
                    </div>
                    <div>
                      <span style={{ opacity: 0.7 }}>{tUI('hwAspect')}: </span>
                      <strong>{hwInfo.aspectRatio}</strong>
                    </div>
                  </div>
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: '0.82rem', opacity: 0.75 }}>{tUI('hwIdleHint')}</p>
              )}
            </div>

            {snapshotUrl && (
              <div
                style={{
                  borderRadius: '16px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  padding: '14px 16px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '8px',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                    {tUI('snapshotTitle')}
                  </span>
                  <a
                    href={snapshotUrl}
                    download="webcam-test-snapshot.png"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '5px 10px',
                      borderRadius: '8px',
                      background: '#2563eb',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      textDecoration: 'none',
                    }}
                  >
                    <Download size={13} />
                    {tUI('downloadBtn')}
                  </a>
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={snapshotUrl}
                  alt="Webcam snapshot"
                  style={{ width: '100%', borderRadius: '10px', border: '1px solid #475569' }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Auto-Troubleshooter */}
        {(status === 'denied' ||
          status === 'not_found' ||
          status === 'in_use' ||
          status === 'error') && (
          <div
            style={{
              marginTop: '12px',
              padding: '14px 16px',
              borderRadius: '14px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                fontWeight: 700,
                fontSize: '0.9rem',
                marginBottom: '6px',
                color: '#f87171',
              }}
            >
              <AlertTriangle size={16} />
              {tUI('troubleTitle')}
            </div>
            <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.83rem', lineHeight: 1.55 }}>
              <li>{tUI('trouble1')}</li>
              <li>{tUI('trouble2')}</li>
              <li>{tUI('trouble3')}</li>
            </ul>
          </div>
        )}

        {/* Cross-link to Mic Test Online */}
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
            href={`/${locale}/tools/mic-test-online`}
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
            toolSlug="webcam-test-online"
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
