export interface SpeechTimestamp {
  text: string;
  startMs: number;
  endMs: number;
}

export interface SpeechSegment {
  id: string;
  text: string;
  speaker?: string;
  speed?: number;
  pauseAfterMs?: number;
  audioUrl?: string;
  durationMs?: number;
  timestamps?: SpeechTimestamp[];
}

export interface SpeechCue extends SpeechTimestamp {
  id: string;
  speaker?: string;
  segmentId: string;
  segmentStartMs: number;
  segmentEndMs: number;
  audioUrl?: string;
  source: 'timestamp' | 'measured' | 'interpolated' | 'estimated';
}

export function estimateSpeechMs(text: string, speed = 1) {
  const count = Array.from(text.replace(/\s/g, '')).length;
  return count ? Math.max(600, Math.round((count * 1000) / (4.4 * Math.max(0.5, speed)))) : 0;
}

function sentences(text: string) {
  const parts = text.trim().split(/(?<=[。！？!?；;…])(?=[^。！？!?；;…」”’】）])/u);
  return parts.flatMap((part) => part.split(/\r?\n|(?<=[.」”’】）])\s+/u)).map((line) => line.trim()).filter(Boolean);
}

function validTimestamps(segment: SpeechSegment, durationMs: number) {
  let lastMs = 0;
  if (!segment.timestamps?.length) return null;
  for (const cue of segment.timestamps) {
    if (!cue || typeof cue.text !== 'string' || !cue.text.trim() || !Number.isFinite(cue.startMs) || !Number.isFinite(cue.endMs)) return null;
    const start = Math.round(cue.startMs);
    const end = Math.round(cue.endMs);
    if (start < lastMs || end <= start || (durationMs && end > durationMs)) return null;
    lastMs = end;
  }
  return segment.timestamps;
}

export function buildSpeechTimeline(segments: SpeechSegment[]): SpeechCue[] {
  const cues: SpeechCue[] = [];
  let cursor = 0;
  let estimatedOffset = false;
  for (const segment of segments) {
    if (!segment.text.trim()) continue;
    const measured = Number.isFinite(segment.durationMs) ? Math.max(0, Math.round(segment.durationMs!)) : 0;
    const stamps = validTimestamps(segment, measured);
    const duration = measured || (stamps ? Math.round(stamps[stamps.length - 1].endMs) : estimateSpeechMs(segment.text, segment.speed));
    const base = {
      speaker: segment.speaker?.trim(),
      audioUrl: segment.audioUrl,
      segmentId: segment.id,
      segmentStartMs: cursor,
      segmentEndMs: cursor + duration,
    };
    const add = (index: number, text: string, startMs: number, endMs: number, source: SpeechCue['source']) => {
      cues.push({
        ...base,
        id: `${segment.id}:${index}`,
        text: text.trim(),
        startMs: cursor + Math.round(startMs),
        endMs: cursor + Math.round(endMs),
        source: estimatedOffset ? 'estimated' : source,
      });
    };
    if (stamps) {
      stamps.forEach((stamp, i) => add(i, stamp.text, stamp.startMs, stamp.endMs, 'timestamp'));
    } else {
      let parts = sentences(segment.text);
      if (parts.length > duration) parts = [segment.text];
      const weights = parts.map((part) => Array.from(part.replace(/\s/g, '')).length);
      const totalWeight = weights.reduce((sum, n) => sum + n, 0);
      let used = 0;
      let start = 0;
      for (const [index, part] of parts.entries()) {
        used += weights[index];
        const end = Math.max(start + 1, Math.min(duration - parts.length + index + 1, Math.round((duration * used) / totalWeight)));
        add(index, part, start, end, !measured ? 'estimated' : parts.length === 1 ? 'measured' : 'interpolated');
        start = end;
      }
    }
    // A guessed segment length also shifts all subsequent absolute timecodes.
    if (!measured && !stamps) estimatedOffset = true;
    cursor += duration + Math.max(0, Math.round(segment.pauseAfterMs || 0));
  }
  return cues;
}

export function formatSpeechTime(ms: number) {
  const value = Math.max(0, Math.round(ms));
  const hours = Math.floor(value / 3600000);
  const minutes = Math.floor((value / 60000) % 60);
  const seconds = Math.floor((value / 1000) % 60);
  const clock = [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
  return `${clock},${String(value % 1000).padStart(3, '0')}`;
}

export function renderSrt(cues: Array<SpeechTimestamp & { speaker?: string }>) {
  return cues.map((cue, index) => {
    const speaker = cue.speaker?.trim() ? `${cue.speaker.trim()}：` : '';
    const line = (speaker + cue.text.trim()).replace(/[\r\n]+/g, ' ');
    return `${index + 1}\n${formatSpeechTime(cue.startMs)} --> ${formatSpeechTime(cue.endMs)}\n${line}\n`;
  }).join('\n');
}
