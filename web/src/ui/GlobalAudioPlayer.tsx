import { Pause, Play, X } from 'lucide-react';
import { useAudioPlayer } from '../core/store';
import './globalAudioPlayer.css';

const speeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

function timestamp(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

export function GlobalAudioPlayer() {
  const {
    track, kind, playing, currentTime, duration, playbackRate,
    togglePlay, seek, setPlaybackRate, closePlayer,
  } = useAudioPlayer();
  if (!track) return null;

  const transport = kind !== 'case' || duration > 0;
  const action = playing ? '暂停播放' : '继续播放';
  const progress = kind === 'speech'
    ? `${Math.round(currentTime / duration * 100)}%`
    : `${timestamp(currentTime)} / ${duration ? timestamp(duration) : '–:––'}`;
  const rates = speeds.includes(playbackRate) ? speeds : [...speeds, playbackRate].sort((a, b) => a - b);
  return (
    <section className="gdai-audio-player" data-playing={playing} aria-label="全局音频播放器">
      {transport && (
        <button className="gdai-audio-toggle" type="button" aria-label={action} title={action} onClick={togglePlay}>
          {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
      )}
      <div className="gdai-audio-detail">
        <div className="gdai-audio-caption">
          <strong key={track.id} title={[track.title, track.subtitle].filter(Boolean).join(' · ')}>{track.title}</strong>
          {transport && <span>{progress}</span>}
        </div>
        {transport && (
          <input
            type="range"
            aria-label={kind === 'speech' ? '朗读进度' : '播放进度'}
            aria-valuetext={progress}
            min={0}
            max={duration || 1}
            step={kind === 'speech' ? 1 : 0.1}
            value={Math.min(currentTime, duration)}
            disabled={!duration}
            onChange={(event) => seek(event.currentTarget.valueAsNumber)}
          />
        )}
      </div>
      {transport && (
        <select
          aria-label="播放倍速"
          title="播放倍速"
          value={playbackRate}
          onChange={(event) => setPlaybackRate(Number(event.currentTarget.value))}
        >
          {rates.map((rate) => <option value={rate} key={rate}>{Number(rate.toFixed(2))}×</option>)}
        </select>
      )}
      <button type="button" aria-label="关闭播放器" title="关闭播放器" onClick={closePlayer}>
        <X size={18} />
      </button>
    </section>
  );
}
