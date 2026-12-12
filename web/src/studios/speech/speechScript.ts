import { useEffect, useState } from 'react';
import { request } from '../../core/api';
import type { SpeechParagraph, SpeechTask } from '../../core/types';
import type { SpeechTimestamp } from './speechTiming';

export interface SpeechTake extends SpeechTask {
  preview?: boolean;
  clarity?: boolean;
  model?: { providerId: string; modelId: string; revision?: number };
  timestamps?: SpeechTimestamp[];
  audioProcessing?: { durationSeconds?: number } | null;
}

interface Model {
  providerId: string;
  modelId: string;
  provider?: { revision: number } | null;
  adapter: string;
}

export function matchesScript(para: SpeechParagraph, task: SpeechTake | undefined, model: Model) {
  if (!task || task.preview || task.text?.trim() !== para.text.trim()) return false;
  if ((task.voiceId || '') !== para.voiceId.trim() || (task.speed ?? 1) !== para.speed ||
    (task.volume ?? 0) !== (model.adapter === 'fish-audio' ? para.volume : 0) ||
    (task.inputMode || 'literal') !== para.inputMode || (para.clarity && !task.clarity)) return false;
  if (!task.model || !model.providerId) return true;
  return task.model.providerId === model.providerId && task.model.modelId === model.modelId &&
    (!task.model.revision || !model.provider?.revision || model.provider.revision === task.model.revision);
}

export function speechBatchInput(paragraphs: SpeechParagraph[], model: Model) {
  const modelSelection = model.providerId && model.modelId ? { providerId: model.providerId, modelId: model.modelId } : undefined;
  return {
    modelSelection,
    paragraphs: paragraphs.filter((p) => p.text.trim()).map((p) => ({
      ...p,
      volume: model.adapter === 'fish-audio' ? p.volume : 0,
    })),
  };
}

interface SpeechQuote {
  unit: number;
  total: number;
  count: number;
  reusedIds: string[];
}

export function useSpeechQuote(projectId: string, input: ReturnType<typeof speechBatchInput>, enabled: boolean, taskSignature: string) {
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ key: string; quote?: SpeechQuote; error?: string }>();
  const payload = enabled && input.paragraphs.length ? JSON.stringify(input) : '';
  const key = JSON.stringify([projectId, payload, taskSignature, attempt]);
  useEffect(() => {
    if (!payload) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const quote = await request<SpeechQuote>(`/api/projects/${encodeURIComponent(projectId)}/speech-quote`, {
          method: 'POST', body: JSON.parse(payload), signal: controller.signal,
        });
        if (!controller.signal.aborted) setResult({ key, quote });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ key, error: (error as Error).message });
      }
    }, 320);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [key, projectId, payload]);
  const current = result?.key === key ? result : undefined;
  return { quote: current?.quote, quoteError: current?.error, refreshQuote: () => retry((value) => value + 1) };
}
