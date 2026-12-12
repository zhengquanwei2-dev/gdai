import { useEffect, useMemo, useState } from 'react';
import { Download, Pause, Play, RotateCcw, Save } from 'lucide-react';
import { useAudioPlayer, useToast } from '../../core/store';
import { Button } from '../../ui/Primitives';
import { buildSpeechTimeline, formatSpeechTime, renderSrt, type SpeechCue, type SpeechSegment } from './speechTiming';
import './speech.css';

const sourceLabels = {
  timestamp: '原始时间戳',
  measured: '分段实测',
  interpolated: '段长实测 · 句内估算',
  estimated: '时间估算',
};

function readDuration(url: string, signal: AbortSignal) {
  return new Promise<number>((resolve) => {
    const audio = new Audio();
    const done = () => {
      const duration = Math.round(audio.duration * 1000);
      window.clearTimeout(timer);
      signal.removeEventListener('abort', done);
      audio.onloadedmetadata = audio.onerror = null;
      audio.removeAttribute('src');
      audio.load();
      resolve(Number.isFinite(duration) && duration > 0 ? duration : 0);
    };
    const timer = window.setTimeout(done, 9000);
    signal.addEventListener('abort', done, { once: true });
    audio.onloadedmetadata = audio.onerror = done;
    audio.preload = 'metadata';
    audio.src = url;
  });
}

function useMeasuredSegments(segments: SpeechSegment[]) {
  const [durations, setDurations] = useState(new Map<string, number>());
  const pending = new Set<string>();
  for (const item of segments) {
    if (item.audioUrl && !item.durationMs && !durations.has(item.audioUrl)) pending.add(item.audioUrl);
  }
  const sources = JSON.stringify([...pending]);
  useEffect(() => {
    const urls: string[] = JSON.parse(sources);
    if (!urls.length) return;
    const controller = new AbortController();
    const measured = new Map<string, number>();
    const load = async () => {
      while (urls.length && !controller.signal.aborted) {
        const url = urls.shift()!;
        measured.set(url, await readDuration(url, controller.signal));
      }
    };
    // Bound concurrent media requests on mobile, including long scripts.
    void Promise.all([load(), load(), load()]).then(() => {
      if (!controller.signal.aborted) setDurations((prev) => new Map([...prev, ...measured]));
    });
    return () => controller.abort();
  }, [sources]);
  const cues = useMemo(() => buildSpeechTimeline(segments.map((item) => ({
    ...item,
    durationMs: item.durationMs || (item.audioUrl ? durations.get(item.audioUrl) : undefined),
  }))), [durations, segments]);
  return { cues, loading: pending.size > 0 };
}

interface CueEdits {
  start?: string;
  end?: string;
  text?: string;
}

function cueKey(cue: SpeechCue) {
  return JSON.stringify([cue.id, cue.audioUrl, cue.text, cue.startMs, cue.endMs]);
}

function asTime(value: string | undefined, fallback: number) {
  if (value === undefined) return fallback;
  return value.trim() ? Math.round(Number(value) * 1000) : NaN;
}

interface TimelineProps {
  projectId: string;
  segments: SpeechSegment[];
  title?: string;
  onSave?: (srt: string) => Promise<void>;
}

export function SpeechTimeline({ projectId, segments, title = '配音', onSave }: TimelineProps) {
  const { cues, loading } = useMeasuredSegments(segments);
  const { track, currentTime, playing, togglePlay, playTrack } = useAudioPlayer();
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);
  const storageKey = `gdai:speech-cues:${projectId}:${title}`;
  const [edits, setEdits] = useState<Record<string, CueEdits>>(() => {
    try { return JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch { return {}; }
  });
  function update(key: string, change?: CueEdits) {
    const next = { ...edits };
    if (change) next[key] = { ...next[key], ...change };
    else delete next[key];
    setEdits(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* The in-memory version still exports. */ }
  }
  const adjusted = useMemo(() => cues.map((cue) => {
    const edit = edits[cueKey(cue)];
    return {
      ...cue,
      text: edit?.text ?? cue.text,
      startMs: asTime(edit?.start, cue.startMs),
      endMs: asTime(edit?.end, cue.endMs),
    };
  }), [cues, edits]);
  const invalid = adjusted.findIndex((cue, i) => !cue.text.trim() || !Number.isFinite(cue.startMs) || !Number.isFinite(cue.endMs) ||
    cue.startMs < cue.segmentStartMs || cue.endMs <= cue.startMs || cue.endMs > cue.segmentEndMs || (i && cue.startMs < adjusted[i - 1].endMs));
  const disabled = !adjusted.length || invalid !== -1 || loading || saving;

  function download() {
    const url = URL.createObjectURL(new Blob([renderSrt(adjusted)], { type: 'application/x-subrip;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${title}-字幕.srt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function save() {
    if (!onSave || disabled) return;
    setSaving(true);
    try {
      await onSave(renderSrt(adjusted));
      notify({ tone: 'success', title: '字幕已保存' });
    } catch (error) {
      notify({ tone: 'error', title: '保存字幕失败', description: (error as Error).message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="speech-captions" aria-label="逐句校对字幕">
      <div className="speech-row">
        <span className="ms-hint" role="status">{loading ? '正在读取音频时长…' : `${cues.length} 句 · 时间单位为秒`}</span>
        {onSave && <Button variant="secondary" size="sm" onClick={save} disabled={disabled}><Save size={14} /> 保存字幕</Button>}
        <Button size="sm" onClick={download} disabled={disabled}><Download size={14} /> 导出 SRT</Button>
      </div>
      {invalid >= 0 && <p className="speech-problem" role="alert">请核对第 {invalid + 1} 句的文字、先后顺序和时间范围 ({formatSpeechTime(cues[invalid].segmentStartMs)} 至 {formatSpeechTime(cues[invalid].segmentEndMs)})。</p>}
      <div className="speech-caption-list">
        {adjusted.map((cue, index) => {
          const key = cueKey(cues[index]);
          const edit = edits[key];
          const relativeMs = cue.startMs - cue.segmentStartMs;
          const position = currentTime * 1000 + cue.segmentStartMs;
          const active = track?.src === cue.audioUrl && position >= cue.startMs && position < cue.endMs;
          const pause = playing && active;
          return (
            <div className={`speech-caption ${active && cue.audioUrl ? 'is-current' : ''}`} key={key}>
              <div className="speech-row">
                <Button size="icon" variant={pause ? 'primary' : 'secondary'}
                  disabled={!cue.audioUrl || invalid === index || loading}
                  aria-label={pause ? '暂停播放' : `跳转播放第 ${index + 1} 句`}
                  title={cue.audioUrl ? '从本句播放' : '合成后可跳转播放'}
                  onClick={() => {
                    if (pause) togglePlay();
                    else if (cue.audioUrl) playTrack({ id: cue.segmentId, src: cue.audioUrl, title: cue.speaker || title, subtitle: cue.text }, relativeMs / 1000);
                  }}>
                  {pause ? <Pause size={14} /> : <Play size={14} />}
                </Button>
                <strong>{index + 1} {cue.speaker}</strong>
                <span className="ms-hint">{sourceLabels[cue.source]}{edit && ' · 已校对'}</span>
                {edit && <Button variant="ghost" size="icon" title="还原本句" aria-label={`还原第 ${index + 1} 句`} onClick={() => update(key)}><RotateCcw size={14} /></Button>}
              </div>
              <div className="speech-caption-fields">
                <label>开始<input type="number" className="ms-input" step="0.001" min={cue.segmentStartMs / 1000} max={cue.segmentEndMs / 1000}
                  aria-label={`第 ${index + 1} 句开始时间`} value={edit?.start ?? (cue.startMs / 1000).toFixed(3)} disabled={loading}
                  onChange={(e) => update(key, { start: e.target.value })} /></label>
                <label>结束<input type="number" className="ms-input" step="0.001" min={cue.segmentStartMs / 1000} max={cue.segmentEndMs / 1000}
                  aria-label={`第 ${index + 1} 句结束时间`} value={edit?.end ?? (cue.endMs / 1000).toFixed(3)} disabled={loading}
                  onChange={(e) => update(key, { end: e.target.value })} /></label>
                <textarea className="ms-textarea" rows={2} value={cue.text} aria-label={`第 ${index + 1} 句字幕`} disabled={loading}
                  onChange={(e) => update(key, { text: e.target.value })} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
