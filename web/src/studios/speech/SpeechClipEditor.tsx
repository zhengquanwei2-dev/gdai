import { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Play, Save } from 'lucide-react';
import { api } from '../../core/api';
import { useToast } from '../../core/store';
import { Button } from '../../ui/Primitives';
import { Modal } from '../../ui/Modal';
import { encodeWav } from './AudioSynthEngine';
import './speech.css';

export type EditableClip = { id: string; src: string; title: string };

async function renderSelection(source: AudioBuffer, start: number, end: number, gainDb: number, fade: number) {
  const frames = Math.min(source.length, Math.round(end * source.sampleRate)) - Math.round(start * source.sampleRate);
  const ctx = new OfflineAudioContext(Math.min(2, source.numberOfChannels), frames, source.sampleRate);
  const sound = ctx.createBufferSource();
  sound.buffer = source;
  const volume = ctx.createGain();
  const amplitude = Math.pow(10, gainDb / 20);
  const seconds = frames / source.sampleRate;
  const ramp = Math.min(fade, seconds / 2);
  if (ramp > 0) {
    volume.gain.setValueAtTime(0, 0);
    volume.gain.linearRampToValueAtTime(amplitude, ramp);
    volume.gain.setValueAtTime(amplitude, seconds - ramp);
    volume.gain.linearRampToValueAtTime(0, seconds);
  } else {
    volume.gain.value = amplitude;
  }
  sound.connect(volume).connect(ctx.destination);
  sound.start(0, start, seconds);
  return encodeWav(await ctx.startRendering());
}

export function SpeechClipEditor({ projectId, clip, onClose, onRefresh }: {
  projectId: string;
  clip: EditableClip;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}) {
  const { notify } = useToast();
  const [source, setSource] = useState<AudioBuffer>();
  const [peaks, setPeaks] = useState<number[]>([]);
  const [start, setStart] = useState('0');
  const [end, setEnd] = useState('');
  const [gain, setGain] = useState(0);
  const [fade, setFade] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [result, setResult] = useState<{ url: string; blob: Blob }>();
  const audio = useRef<HTMLAudioElement>(null);
  const duration = source ? Math.floor(source.duration * 1000) / 1000 : 0;
  const from = Number(start);
  const to = Number(end);
  const valid = Boolean(start && end && from >= 0 && to <= duration && to - from >= 0.01);
  const filename = `${clip.title.replace(/\.(?:mp3|wav)$/i, '').replace(/[\\/:*?"<>|]/g, '').slice(0, 55)}-剪辑.wav`;

  useEffect(() => {
    const controller = new AbortController();
    async function loadClip() {
      const response = await fetch(clip.src, { signal: controller.signal });
      if (!response.ok) throw Error('读取音频失败，请检查原音频是否可用。');
      const buffer = await response.arrayBuffer();
      const ctx = new OfflineAudioContext(2, 1, 44100);
      const decoded = await ctx.decodeAudioData(buffer);
      if (controller.signal.aborted) return;
      const data = decoded.getChannelData(0);
      const bars = 120;
      const span = Math.ceil(data.length / bars);
      const levels = Array.from({ length: bars }, (_, i) => {
        let level = 0;
        for (let j = i * span; j < Math.min(data.length, (i + 1) * span); j++) level = Math.max(level, Math.abs(data[j]));
        return level;
      });
      const peak = Math.max(0.001, ...levels);
      setPeaks(levels.map((n) => n / peak));
      setEnd(String(Math.floor(decoded.duration * 1000) / 1000));
      setSource(decoded);
    }
    loadClip().catch((err) => {
      if (!controller.signal.aborted) setError(err.message || '无法解码音频');
    });
    return () => controller.abort();
  }, [clip.src]);

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);
  useEffect(() => {
    setResult(undefined);
    setSaved(false);
  }, [start, end, gain, fade]);

  async function preview() {
    if (!source || !valid || busy) return;
    setBusy(true);
    try {
      const blob = await renderSelection(source, from, to, gain, fade);
      if (!audio.current) return;
      const url = URL.createObjectURL(blob);
      setResult({ url, blob });
      audio.current.src = url;
      await audio.current.play().catch(() => {});
    } catch (err) {
      notify({ tone: 'error', title: '处理音频失败', description: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!result || busy) return;
    setBusy(true);
    try {
      await api.uploadBlob(projectId, result.blob, filename);
      setSaved(true);
      notify({ tone: 'success', title: '剪辑已另存到项目音频' });
      await onRefresh();
    } catch (err) {
      notify({ tone: 'error', title: '保存剪辑失败', description: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onOpenChange={(open) => { if (!open) onClose(); }} title="音频剪辑" description={clip.title}>
      {error ? <p role="alert" className="speech-problem">{error}</p> : !source ? <span role="status">正在读取原音频…</span> : (
        <div className="speech-editor">
          <div className="speech-clip-wave" role="img" aria-label={`音频波形，已选 ${from.toFixed(2)} 至 ${to.toFixed(2)} 秒`}>
            {peaks.map((peak, i) => <i key={i} style={{ height: `${Math.max(2, peak * 100)}%` }}
              className={duration * (i + 0.5) / peaks.length >= from && duration * (i + 0.5) / peaks.length < to ? 'is-selected' : ''} />)}
          </div>
          <fieldset className="speech-edit-fields" disabled={busy}>
            <label>起点（秒）<input className="ms-input" type="number" min={0} max={duration} step={0.001} value={start} onChange={(e) => setStart(e.target.value)} />
              <input type="range" aria-label="选区起点" min={0} max={duration} step={0.001} value={from} onChange={(e) => setStart(e.target.value)} /></label>
            <label>终点（秒）<input className="ms-input" type="number" min={0} max={duration} step={0.001} value={end} onChange={(e) => setEnd(e.target.value)} />
              <input type="range" aria-label="选区终点" min={0} max={duration} step={0.001} value={to} onChange={(e) => setEnd(e.target.value)} /></label>
            <label>增益 {gain} dB<input type="range" min={-18} max={12} step={1} value={gain} onChange={(e) => setGain(Number(e.target.value))} /></label>
            <label>淡入淡出 {Math.min(fade, Math.max(0, to - from) / 2).toFixed(2)} 秒<input type="range" min={0} max={2} step={0.05} value={fade} onChange={(e) => setFade(Number(e.target.value))} /></label>
          </fieldset>
          <div className="speech-row">
            <span className="ms-hint">{valid ? `已选 ${(to - from).toFixed(3)} / ${duration} 秒` : `起止时间须在 0 至 ${duration} 秒内，至少保留 0.01 秒`}</span>
            {!result && <Button size="sm" onClick={preview} disabled={busy || !valid}>{busy ? <Loader2 className="ms-spin-icon" size={14} /> : <Play size={14} />} 试听剪辑</Button>}
          </div>
          <audio ref={audio} controls hidden={!result} data-audio-title={filename} src={result?.url} style={{ width: '100%' }} />
          {result && <div className="speech-row">
            <a className="ms-btn ms-btn-secondary ms-btn-sm" href={result.url} download={filename}><Download size={14} /> 导出 WAV</a>
            <Button size="sm" onClick={save} disabled={busy || saved}><Save size={14} /> {saved ? '已保存' : '另存到项目'}</Button>
          </div>}
        </div>
      )}
    </Modal>
  );
}
