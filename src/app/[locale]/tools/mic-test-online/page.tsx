'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useTranslations, useLocale } from 'next-intl';
import { GlobalContainer } from '@/components/layout';
import { SectionHeading } from '@/components/ui';
import { ToolSeoContent } from '@/features/tools/sections/ToolSeoContent';
import {
  Mic,
  MicOff,
  Volume2,
  Headphones,
  Play,
  Square,
  Download,
  AlertTriangle,
  CheckCircle2,
  Radio,
  Sliders,
  Cpu,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';

type MicStatus = 'idle' | 'working' | 'quiet' | 'clipping' | 'denied' | 'not_found' | 'error';

interface MicHardwareInfo {
  label: string;
  sampleRate: string;
  channels: string;
  latency: string;
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
}

export default function MicTestOnlinePage() {
  const tUI = useTranslations('ToolUI.micTestOnline');
  const locale = useLocale();

  const [isTesting, setIsTesting] = useState(false);
  const [status, setStatus] = useState<MicStatus>('idle');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  // Audio processing constraints
  const [echoCancel, setEchoCancel] = useState(true);
  const [noiseSuppress, setNoiseSuppress] = useState(true);
  const [autoGain, setAutoGain] = useState(true);

  // Live metrics
  const [volumePct, setVolumePct] = useState(0);
  const [peakPct, setPeakPct] = useState(0);
  const [dbApprox, setDbApprox] = useState(-60);
  const [hwInfo, setHwInfo] = useState<MicHardwareInfo | null>(null);

  // Live loopback ("Hear yourself")
  const [loopbackOn, setLoopbackOn] = useState(false);

  // Recording & Playback
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordSeconds, setRecordSeconds] = useState(0);

  // Speaker / Headphone test state
  const [activeSpeakerSide, setActiveSpeakerSide] = useState<'left' | 'both' | 'right' | null>(
    null
  );

  // Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const monitorGainRef = useRef<GainNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const silenceCounterRef = useRef(0);

  const loadDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const mics = list.filter((d) => d.kind === 'audioinput');
      setDevices(mics);
      if (mics.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(mics[0].deviceId);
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

  const stopTest = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    setIsRecording(false);
    setLoopbackOn(false);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    monitorGainRef.current = null;
    setIsTesting(false);
    setVolumePct(0);
    setDbApprox(-60);
    setStatus('idle');
  }, []);

  useEffect(() => {
    return () => {
      stopTest();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [stopTest, recordedUrl]);

  const drawLoop = useCallback(() => {
    const analyser = analyserRef.current;
    const canvas = canvasRef.current;
    if (!analyser || !canvas) return;

    const bufferLength = analyser.fftSize;
    const timeData = new Uint8Array(bufferLength);
    analyser.getByteTimeDomainData(timeData);

    // Compute RMS volume
    let sumSq = 0;
    let maxPeak = 0;
    for (let i = 0; i < bufferLength; i++) {
      const v = (timeData[i] - 128) / 128;
      sumSq += v * v;
      if (Math.abs(v) > maxPeak) maxPeak = Math.abs(v);
    }
    const rms = Math.sqrt(sumSq / bufferLength);
    const pct = Math.min(100, Math.round(rms * 260));
    const db = rms > 0.0001 ? Math.max(-60, Math.round(20 * Math.log10(rms))) : -60;

    setVolumePct(pct);
    setDbApprox(db);
    setPeakPct((prev) => Math.max(pct, Math.max(0, prev - 1)));

    if (maxPeak >= 0.96) {
      silenceCounterRef.current = 0;
      setStatus('clipping');
    } else if (pct >= 4) {
      silenceCounterRef.current = 0;
      setStatus('working');
    } else {
      silenceCounterRef.current += 1;
      if (silenceCounterRef.current > 90) {
        setStatus('quiet');
      }
    }

    // Draw waveform
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Center guide line
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      // Waveform line
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = maxPeak >= 0.96 ? '#ef4444' : pct >= 4 ? '#10b981' : '#3b82f6';
      ctx.beginPath();

      const sliceWidth = w / bufferLength;
      let x = 0;
      for (let i = 0; i < bufferLength; i++) {
        const v = timeData[i] / 128.0;
        const y = (v * h) / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += sliceWidth;
      }
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    }

    rafRef.current = requestAnimationFrame(drawLoop);
  }, []);

  const startTest = useCallback(
    async (overrideDeviceId?: string) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStatus('error');
        return;
      }

      stopTest();
      silenceCounterRef.current = 0;

      const targetDevice = overrideDeviceId ?? selectedDeviceId;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: targetDevice ? { exact: targetDevice } : undefined,
            echoCancellation: echoCancel,
            noiseSuppression: noiseSuppress,
            autoGainControl: autoGain,
          },
        });

        streamRef.current = stream;
        await loadDevices();

        const AudioContextCls =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const audioCtx = new AudioContextCls();
        audioCtxRef.current = audioCtx;

        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.8;
        analyserRef.current = analyser;

        const monitorGain = audioCtx.createGain();
        monitorGain.gain.value = 0;
        monitorGainRef.current = monitorGain;

        source.connect(analyser);
        source.connect(monitorGain);
        monitorGain.connect(audioCtx.destination);

        // Extract hardware settings
        const track = stream.getAudioTracks()[0];
        if (track) {
          const settings = track.getSettings() as MediaTrackSettings & { latency?: number };
          setHwInfo({
            label: track.label || tUI('defaultMicLabel'),
            sampleRate: settings.sampleRate
              ? `${settings.sampleRate} Hz`
              : `${audioCtx.sampleRate} Hz`,
            channels: settings.channelCount ? `${settings.channelCount} ch` : '1 ch',
            latency:
              typeof settings.latency === 'number'
                ? `${Math.round(settings.latency * 1000)} ms`
                : `${Math.round((audioCtx.baseLatency || 0.01) * 1000)} ms`,
            echoCancellation: Boolean(settings.echoCancellation ?? echoCancel),
            noiseSuppression: Boolean(settings.noiseSuppression ?? noiseSuppress),
            autoGainControl: Boolean(settings.autoGainControl ?? autoGain),
          });
        }

        setIsTesting(true);
        setPeakPct(0);
        setStatus('working');
        rafRef.current = requestAnimationFrame(drawLoop);
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setStatus('denied');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setStatus('not_found');
        } else {
          setStatus('error');
        }
      }
    },
    [selectedDeviceId, echoCancel, noiseSuppress, autoGain, stopTest, loadDevices, drawLoop, tUI]
  );

  // Toggle live loopback ("Hear yourself")
  const toggleLoopback = () => {
    if (!isTesting || !monitorGainRef.current || !audioCtxRef.current) return;
    const next = !loopbackOn;
    monitorGainRef.current.gain.setTargetAtTime(
      next ? 0.85 : 0,
      audioCtxRef.current.currentTime,
      0.05
    );
    setLoopbackOn(next);
  };

  // Record & Playback
  const toggleRecording = () => {
    if (!isTesting || !streamRef.current) return;

    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      setIsRecording(false);
      return;
    }

    if (recordedUrl) {
      URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
    }

    chunksRef.current = [];
    const recorder = new MediaRecorder(streamRef.current);
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      const url = URL.createObjectURL(blob);
      setRecordedUrl(url);
    };

    recorder.start();
    setRecordSeconds(0);
    setIsRecording(true);
    recordTimerRef.current = setInterval(() => {
      setRecordSeconds((s) => {
        if (s >= 29) {
          recorder.stop();
          if (recordTimerRef.current) clearInterval(recordTimerRef.current);
          setIsRecording(false);
          return 30;
        }
        return s + 1;
      });
    }, 1000);
  };

  // Speaker / Headphone Test (Left / Both / Right)
  const playSpeakerTone = (side: 'left' | 'both' | 'right') => {
    try {
      const AudioContextCls =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioContextCls();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner = ctx.createStereoPanner();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(
        side === 'left' ? 440 : side === 'right' ? 587.33 : 523.25,
        ctx.currentTime
      );
      panner.pan.value = side === 'left' ? -1 : side === 'right' ? 1 : 0;

      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.75);

      osc.connect(gain);
      gain.connect(panner);
      panner.connect(ctx.destination);

      setActiveSpeakerSide(side);
      osc.start();
      osc.stop(ctx.currentTime + 0.8);
      osc.onended = () => {
        setActiveSpeakerSide(null);
        ctx.close().catch(() => {});
      };
    } catch {
      setActiveSpeakerSide(null);
    }
  };

  const statusMeta = (() => {
    switch (status) {
      case 'working':
        return { label: tUI('statusWorking'), color: '#10b981', bg: 'rgba(16, 185, 129, 0.16)' };
      case 'quiet':
        return { label: tUI('statusQuiet'), color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.16)' };
      case 'clipping':
        return { label: tUI('statusClipping'), color: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)' };
      case 'denied':
        return { label: tUI('statusDenied'), color: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)' };
      case 'not_found':
        return { label: tUI('statusNotFound'), color: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)' };
      case 'error':
        return { label: tUI('statusError'), color: '#ef4444', bg: 'rgba(239, 68, 68, 0.16)' };
      default:
        return { label: tUI('statusIdle'), color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.16)' };
    }
  })();

  const roomQualityLabel = !isTesting
    ? '—'
    : volumePct < 10
      ? tUI('roomQuiet')
      : volumePct < 45
        ? tUI('roomGood')
        : tUI('roomLoud');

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
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => (isTesting ? stopTest() : startTest())}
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
              {isTesting ? <MicOff size={16} /> : <Mic size={16} />}
              {isTesting ? tUI('stopTest') : tUI('startTest')}
            </button>

            {/* Device Selector */}
            <select
              value={selectedDeviceId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedDeviceId(nextId);
                if (isTesting) startTest(nextId);
              }}
              aria-label={tUI('selectMic')}
              style={{
                padding: '8px 10px',
                borderRadius: '10px',
                border: '1px solid #475569',
                background: 'var(--bg-page)',
                color: 'var(--text-main)',
                fontSize: '0.84rem',
                maxWidth: '240px',
              }}
            >
              {devices.length === 0 ? (
                <option value="">{tUI('defaultMicOption')}</option>
              ) : (
                devices.map((d, i) => (
                  <option key={d.deviceId || i} value={d.deviceId}>
                    {d.label || `${tUI('micNumber')} ${i + 1}`}
                  </option>
                ))
              )}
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

          {/* Live Status Pill */}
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
            {status === 'working' ? <CheckCircle2 size={15} /> : <Radio size={15} />}
            {statusMeta.label}
          </span>
        </div>

        {/* Main 1-Screen Workspace Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '12px',
          }}
        >
          {/* Left: Live Waveform + Volume Meter + Playback */}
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>{tUI('waveformTitle')}</span>
              <span style={{ fontSize: '0.8rem', opacity: 0.8 }}>
                {isTesting ? `${volumePct}% (${dbApprox} dB)` : tUI('clickStartPrompt')}
              </span>
            </div>

            <canvas
              ref={canvasRef}
              width={460}
              height={110}
              style={{
                width: '100%',
                height: '110px',
                borderRadius: '12px',
                background: 'rgba(15, 23, 42, 0.45)',
                border: '1px solid #475569',
              }}
            />

            {/* Volume Progress Bar */}
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '0.78rem',
                  marginBottom: '4px',
                }}
              >
                <span>{tUI('inputLevel')}</span>
                <span>
                  {tUI('peakLabel')}: {peakPct}% • {roomQualityLabel}
                </span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: '10px',
                  borderRadius: '999px',
                  background: 'rgba(148, 163, 184, 0.2)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${volumePct}%`,
                    height: '100%',
                    borderRadius: '999px',
                    transition: 'width 0.08s linear',
                    background: volumePct > 85 ? '#ef4444' : volumePct > 15 ? '#10b981' : '#3b82f6',
                  }}
                />
              </div>
            </div>

            {/* Record & Playback + Hear Yourself */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <button
                type="button"
                disabled={!isTesting}
                onClick={toggleRecording}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 13px',
                  borderRadius: '10px',
                  border: '1px solid #475569',
                  background: isRecording ? '#ef4444' : 'rgba(59, 130, 246, 0.16)',
                  color: isRecording ? '#ffffff' : 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: isTesting ? 'pointer' : 'not-allowed',
                  opacity: isTesting ? 1 : 0.5,
                }}
              >
                {isRecording ? <Square size={14} /> : <Play size={14} />}
                {isRecording ? `${tUI('stopRec')} (${recordSeconds}s)` : tUI('recordSample')}
              </button>

              <button
                type="button"
                disabled={!isTesting}
                onClick={toggleLoopback}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 13px',
                  borderRadius: '10px',
                  border: loopbackOn ? '1px solid #10b981' : '1px solid #475569',
                  background: loopbackOn ? 'rgba(16, 185, 129, 0.18)' : 'transparent',
                  color: loopbackOn ? '#10b981' : 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: isTesting ? 'pointer' : 'not-allowed',
                  opacity: isTesting ? 1 : 0.5,
                }}
              >
                <Headphones size={14} />
                {loopbackOn ? tUI('hearYourselfOn') : tUI('hearYourselfOff')}
              </button>
            </div>

            {loopbackOn && (
              <p style={{ margin: 0, fontSize: '0.76rem', color: '#f59e0b' }}>
                ⚠️ {tUI('headphoneWarning')}
              </p>
            )}

            {recordedUrl && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 10px',
                  borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.35)',
                  border: '1px solid #475569',
                }}
              >
                <audio controls src={recordedUrl} style={{ height: '32px', flex: 1 }} />
                <a
                  href={recordedUrl}
                  download="mic-test-recording.webm"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '6px 10px',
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
            )}
          </div>

          {/* Right: Speaker Test + Audio Controls + Hardware Info */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Speaker & Headphone Test */}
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
                <Volume2 size={16} color="#3b82f6" />
                {tUI('speakerTestTitle')}
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: '8px',
                }}
              >
                {(['left', 'both', 'right'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => playSpeakerTone(side)}
                    style={{
                      padding: '8px 6px',
                      borderRadius: '10px',
                      border:
                        activeSpeakerSide === side ? '1px solid #10b981' : '1px solid #475569',
                      background:
                        activeSpeakerSide === side
                          ? 'rgba(16, 185, 129, 0.18)'
                          : 'rgba(15, 23, 42, 0.25)',
                      color: 'var(--text-main)',
                      fontWeight: 600,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                    }}
                  >
                    {tUI(`speaker_${side}`)}
                  </button>
                ))}
              </div>
            </div>

            {/* Audio Enhancement Toggles */}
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
                <Sliders size={16} color="#8b5cf6" />
                {tUI('audioSettingsTitle')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {[
                  { key: 'echo', label: tUI('echoCancel'), val: echoCancel, set: setEchoCancel },
                  {
                    key: 'noise',
                    label: tUI('noiseSuppress'),
                    val: noiseSuppress,
                    set: setNoiseSuppress,
                  },
                  { key: 'gain', label: tUI('autoGain'), val: autoGain, set: setAutoGain },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => item.set(!item.val)}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '999px',
                      border: item.val ? '1px solid #8b5cf6' : '1px solid #475569',
                      background: item.val ? 'rgba(139, 92, 246, 0.18)' : 'transparent',
                      color: 'var(--text-main)',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {item.val ? '✓ ' : ''}
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Hardware Diagnostics */}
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
                  marginBottom: '8px',
                }}
              >
                <Cpu size={16} color="#10b981" />
                {tUI('hwInfoTitle')}
              </div>
              {hwInfo ? (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '6px',
                    fontSize: '0.78rem',
                  }}
                >
                  <div>
                    <span style={{ opacity: 0.7 }}>{tUI('hwSampleRate')}: </span>
                    <strong>{hwInfo.sampleRate}</strong>
                  </div>
                  <div>
                    <span style={{ opacity: 0.7 }}>{tUI('hwChannels')}: </span>
                    <strong>{hwInfo.channels}</strong>
                  </div>
                  <div>
                    <span style={{ opacity: 0.7 }}>{tUI('hwLatency')}: </span>
                    <strong>{hwInfo.latency}</strong>
                  </div>
                  <div>
                    <span style={{ opacity: 0.7 }}>{tUI('hwEcho')}: </span>
                    <strong>{hwInfo.echoCancellation ? 'ON' : 'OFF'}</strong>
                  </div>
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.75 }}>{tUI('hwIdleHint')}</p>
              )}
            </div>
          </div>
        </div>

        {/* Auto-Troubleshooter Alert (when denied / not found / quiet) */}
        {(status === 'denied' ||
          status === 'not_found' ||
          status === 'quiet' ||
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

        {/* Cross-link to Fix My Speaker */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
            <Link
              prefetch={false}
              href={`/${locale}/tools/webcam-test-online`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                color: '#10b981',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              {tUI('crossPromoCamCta')}
              <ArrowRight size={14} />
            </Link>
            <Link
              prefetch={false}
              href={`/${locale}/tools/fix-my-speaker`}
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
        </div>

        <div style={{ marginTop: 'var(--space-10)' }}>
          <ToolSeoContent
            includeBreadcrumb
            toolSlug="mic-test-online"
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
            ]}
          />
        </div>
      </div>
    </GlobalContainer>
  );
}
