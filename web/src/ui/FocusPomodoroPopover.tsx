import React, { useEffect, useRef, useState } from 'react';
import { Music, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { playChime } from '../core/sound';
import { readBrandStorage, writeBrandStorage } from '../core/storage';
import { type AccentPalette, useAudioControl, useTheme, useToast } from '../core/store';
import { Badge, Button } from './Primitives';
import { Modal } from './Modal';
import { LiveSoundscapePlayer, SOUNDSCAPE_PRESETS, type SoundscapePresetId } from '../studios/speech/AudioSynthEngine';
import { orbPlay } from '../orb/orbBridge';

const FOCUS_MODES = [
  { label: '深度专注', minutes: 25 },
  { label: '敏捷冲刺', minutes: 15 },
  { label: '轻憩舒缓', minutes: 5 },
];

const QUICK_ACCENTS: Array<{ id: AccentPalette; color: string; name: string }> = [
  { id: 'celadon', color: '#0c6b53', name: '青绿' },
  { id: 'indigo', color: '#1d4ed8', name: '靛蓝' },
  { id: 'amber', color: '#9a4a09', name: '赤金' },
  { id: 'plum', color: '#6d28d9', name: '墨梅' },
  { id: 'cinnabar', color: '#be123c', name: '朱砂' },
];

export function usePomodoroController() {
  const { notify } = useToast();
  const { playing } = useAudioControl();
  const bgmVolume = playing ? 0.055 : 0.22;

  const [open, setOpen] = useState(false);
  const [totalSec, setTotalSec] = useState(25 * 60);
  const [leftSec, setLeftSec] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [completedCount, setCompletedCount] = useState(0);
  const [bgmOn, setBgmOn] = useState(false);
  const [bgmPreset, setBgmPreset] = useState<SoundscapePresetId>('rain');
  const [scratch, setScratch] = useState(() => {
    try {
      return readBrandStorage('focus-note') || '';
    } catch {
      return '';
    }
  });

  const bgmRef = useRef<LiveSoundscapePlayer | null>(null);

  useEffect(() => {
    bgmRef.current?.setVolume(bgmVolume);
  }, [bgmVolume]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setLeftSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setCompletedCount((c) => c + 1);
          playChime('success');
          orbPlay('love');
          notify({ tone: 'success', title: '一轮深度专注圆满完成！' });
          return totalSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, totalSec, notify]);

  useEffect(() => {
    return () => {
      bgmRef.current?.stop();
      bgmRef.current = null;
    };
  }, []);

  const toggleBgm = () => {
    if (bgmOn) {
      bgmRef.current?.stop();
      setBgmOn(false);
    } else {
      if (!bgmRef.current) bgmRef.current = new LiveSoundscapePlayer();
      bgmRef.current.start(bgmPreset, bgmVolume);
      setBgmOn(true);
    }
  };

  const selectBgmPreset = (presetId: SoundscapePresetId) => {
    setBgmPreset(presetId);
    if (bgmOn) {
      if (!bgmRef.current) bgmRef.current = new LiveSoundscapePlayer();
      bgmRef.current.start(presetId, bgmVolume);
    }
  };

  const selectMode = (minutes: number) => {
    setRunning(false);
    setTotalSec(minutes * 60);
    setLeftSec(minutes * 60);
  };

  const reset = () => {
    setRunning(false);
    setLeftSec(totalSec);
  };

  const updateScratch = (next: string) => {
    setScratch(next);
    try {
      writeBrandStorage('focus-note', next);
    } catch {}
  };

  const mm = String(Math.floor(leftSec / 60)).padStart(2, '0');
  const ss = String(leftSec % 60).padStart(2, '0');
  const pct = totalSec > 0 ? (totalSec - leftSec) / totalSec : 0;
  const dashOffset = Math.round(283 * (1 - pct));

  return {
    open,
    setOpen,
    totalSec,
    leftSec,
    running,
    setRunning,
    completedCount,
    bgmOn,
    bgmPreset,
    toggleBgm,
    selectBgmPreset,
    selectMode,
    reset,
    scratch,
    updateScratch,
    mm,
    ss,
    dashOffset,
  };
}

export type PomodoroController = ReturnType<typeof usePomodoroController>;

export function FocusPomodoroTopbarChip({ ctrl }: { ctrl: PomodoroController }) {
  if (!ctrl.running && !ctrl.bgmOn) return null;
  return (
    <Button
      variant={ctrl.running ? 'primary' : 'secondary'}
      size="sm"
      className="ms-desktop-only"
      onClick={() => ctrl.setOpen(true)}
      aria-label={`专注舱运行中（剩余 ${ctrl.mm}:${ctrl.ss}${ctrl.bgmOn ? '，氛围声景已开启' : ''}）`}
      title="点击打开专注番茄钟与声景陪伴"
    >
      {ctrl.running && <span className="ms-live-dot" style={{ background: 'currentColor' }} aria-hidden="true" />}
      {ctrl.running ? <Timer size={14} /> : <Music size={14} />}
      <span style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>
        {ctrl.running ? `${ctrl.mm}:${ctrl.ss}` : '声景中'}
      </span>
    </Button>
  );
}

export function FocusPomodoroModal({ ctrl }: { ctrl: PomodoroController }) {
  const { accent, setAccent } = useTheme();
  return (
    <Modal
      open={ctrl.open}
      onOpenChange={ctrl.setOpen}
      title="小果冻专注舱 · 番茄钟与声景陪伴"
      description="跨工坊常驻计时，关闭弹窗或切换页面都不会中断计时与声景"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {FOCUS_MODES.map((m) => (
              <button
                key={m.label}
                type="button"
                className={`ms-chip ${ctrl.totalSec === m.minutes * 60 ? 'is-active' : ''}`}
                onClick={() => ctrl.selectMode(m.minutes)}
              >
                {m.label} {m.minutes}m
              </button>
            ))}
          </div>
          <Badge tone="brand">今日完成 {ctrl.completedCount} 轮</Badge>
        </div>

        <div
          className="ms-card"
          style={{
            padding: 18,
            background: 'var(--bg-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-around',
            flexWrap: 'wrap',
            gap: 16,
          }}
        >
          <div style={{ position: 'relative', width: 112, height: 112 }}>
            <svg width="112" height="112" viewBox="0 0 112 112" aria-hidden="true">
              <circle cx="56" cy="56" r="45" fill="none" stroke="var(--border-strong)" strokeWidth="8" />
              <circle
                cx="56"
                cy="56"
                r="45"
                fill="none"
                stroke="var(--brand)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray="283"
                strokeDashoffset={String(ctrl.dashOffset)}
                transform="rotate(-90 56 56)"
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'grid',
                placeItems: 'center',
                fontFamily: 'var(--font-mono)',
                fontSize: '1.35rem',
                fontWeight: 800,
              }}
            >
              {ctrl.mm}:{ctrl.ss}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <span className="ms-hint" style={{ fontSize: '0.82rem' }}>
              {ctrl.running ? '保持心流专注中…' : '准备好开启下一轮专注'}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="primary" size="sm" onClick={() => ctrl.setRunning((r) => !r)}>
                {ctrl.running ? <Pause size={14} /> : <Play size={14} />}
                {ctrl.running ? '暂停计时' : '开始专注'}
              </Button>
              <Button variant="secondary" size="sm" onClick={ctrl.reset}>
                <RotateCcw size={14} /> 重置
              </Button>
            </div>
          </div>
        </div>

        {/* Ambient Soundscape Switcher */}
        <div className="ms-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.86rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Music size={14} style={{ color: 'var(--brand)' }} /> 专注氛围声景
            </strong>
            <Button size="sm" variant={ctrl.bgmOn ? 'danger' : 'secondary'} onClick={ctrl.toggleBgm}>
              {ctrl.bgmOn ? <Pause size={13} /> : <Play size={13} />} {ctrl.bgmOn ? '静音' : '开启伴奏'}
            </Button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {SOUNDSCAPE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`ms-chip ${ctrl.bgmPreset === p.id ? 'is-active' : ''}`}
                onClick={() => ctrl.selectBgmPreset(p.id)}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Scratchpad + Instant Accent Switch */}
        <div className="ms-field">
          <label className="ms-label" htmlFor="focus-scratch">本轮目标与随手便签（本地自动保存）</label>
          <textarea
            id="focus-scratch"
            className="ms-textarea"
            style={{ minBlockSize: 64 }}
            value={ctrl.scratch}
            onChange={(e) => ctrl.updateScratch(e.target.value)}
            placeholder="写下接下来 25 分钟最重要的一件事…"
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <span className="ms-hint">快捷换肤：</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {QUICK_ACCENTS.map((a) => (
              <button
                key={a.id}
                type="button"
                className={`ms-chip ${accent === a.id ? 'is-active' : ''}`}
                onClick={() => setAccent(a.id)}
              >
                <span style={{ width: 10, height: 10, borderRadius: '50%', background: a.color, display: 'inline-block' }} aria-hidden="true" />
                {a.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function FocusPomodoroTrigger({
  ctrl,
  onOpen,
}: {
  ctrl: PomodoroController;
  onOpen?: () => void;
}) {
  return (
    <Button
      variant={ctrl.running ? 'primary' : 'ghost'}
      size="sm"
      className="ms-desktop-only"
      onClick={() => {
        onOpen?.();
        ctrl.setOpen(true);
      }}
      aria-label={`打开专注番茄钟与伴奏舱（当前 ${ctrl.mm}:${ctrl.ss}）`}
      title="专注番茄钟与白噪音伴奏舱"
    >
      {ctrl.running && <span className="ms-live-dot" style={{ background: 'currentColor' }} aria-hidden="true" />}
      <Timer size={15} />
      <span style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>
        {ctrl.running ? `${ctrl.mm}:${ctrl.ss}` : '专注舱'}
      </span>
    </Button>
  );
}
