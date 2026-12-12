import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Download, Loader2, MessageSquare, Play, Sparkles, Square, Volume2 } from 'lucide-react';
import { api } from '../core/api';
import { speakText, stopSpeech } from '../core/audio';
import { CreditReceipt } from '../core/billing';
import { usePersistentDraft } from '../core/draftStore';
import { useRouter } from '../core/router';
import { useSseStream } from '../core/sse';
import { useAudioControl, useToast } from '../core/store';
import type { SpeechTask } from '../core/types';
import { consumeStudioHandoff, setStudioHandoff, studioPath } from '../studios/studioHandoff';
import { useMobileGeneration } from './useMobileGeneration';
import { Button, formatRelativeTime } from '../ui/Primitives';

const SPEED_OPTIONS = [
  { value: 0.85, label: '舒缓 0.85×' },
  { value: 1, label: '自然 1.0×' },
  { value: 1.15, label: '明快 1.15×' },
];

export function MobileSpeechView({ projectId }: { projectId: string }) {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const { playTrack, track } = useAudioControl();
  const generation = useMobileGeneration('speech');
  const previewId = `mobile-speech:${projectId}`;
  const auditioning = track?.id === previewId;

  const { value: text, setValue: setText } = usePersistentDraft(`m-speech:${projectId}`);
  const [speed, setSpeed] = useState(1);
  const [tasks, setTasks] = useState<SpeechTask[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadTasks = useCallback(async () => {
    try {
      const res = await api.listSpeechTasks(projectId);
      setTasks(res.tasks || []);
    } catch {}
  }, [projectId]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    const handoff = consumeStudioHandoff(projectId, 'speech');
    if (handoff?.prompt?.trim()) setText(handoff.prompt.trim());
  }, [projectId, setText]);

  useSseStream(
    `/api/projects/${encodeURIComponent(projectId)}/events`,
    (ev) => {
      if (ev.kind === 'speech' || ev.kind === 'task' || ev.kind === 'done') loadTasks();
    },
    () => loadTasks(),
  );

  const handleAudition = () => {
    if (auditioning) {
      stopSpeech(previewId);
      return;
    }
    const clean = text.trim();
    if (!clean) {
      notify({ tone: 'warning', title: '先写几句想配音的台词吧' });
      return;
    }
    speakText(clean, {
      id: previewId, rate: speed, title: '设备朗读 · ' + clean.slice(0, 20),
      onError: () => notify({ tone: 'warning', title: '设备朗读不可用，请检查系统语音设置后重试' }),
    });
  };

  const handleSynthesize = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const clean = text.trim();
    if (!clean || submitting || generation.blocked) return;
    setSubmitting(true);
    try {
      const payload = { text: clean, speed, inputMode: 'literal', quotedCredits: generation.total };
      await generation.submit(payload, requestId => api.submitSpeech(projectId, { ...payload, requestId }));
      notify({ tone: 'success', title: '已提交高清配音，完成后会出现在下方列表' });
      await loadTasks();
    } catch (err) {
      notify({ tone: 'error', title: '提交配音失败', description: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="m-studio-page">
      <header className="m-topbar">
        <div className="m-topbar-brand" style={{ flex: 1 }}>
          <button
            type="button"
            className="m-icon-btn"
            aria-label="返回"
            onClick={() => {
              if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
              navigate({ page: 'home' });
            }}
          >
            <ArrowLeft size={18} />
          </button>
          <span className="m-topbar-title">轻量配音</span>
        </div>
        <Button size="sm" variant="ghost" onClick={() => {
          if (text.trim()) setStudioHandoff({ projectId, target: 'speech', source: 'speech', prompt: text.trim(), speed });
          navigate(studioPath(projectId, 'speech'));
        }}>多轨编辑</Button>
        <Button size="sm" variant="secondary" onClick={() => navigate({ page: 'studio', projectId, studio: 'chat' })}>
          <MessageSquare size={14} /> 去对话
        </Button>
      </header>

      <div className="m-studio-scroll">
        <form className="m-card" onSubmit={handleSynthesize} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ms-field">
            <label className="ms-label" htmlFor="m-speech-text">配音台词</label>
            <textarea
              id="m-speech-text"
              className="ms-textarea"
              rows={4}
              value={text}
              onChange={(e) => { stopSpeech(previewId); setText(e.target.value); }}
              placeholder="输入或粘贴一段短视频旁白、产品介绍或故事台词…"
              style={{ fontSize: '16px' }}
            />
          </div>

          <div className="ms-field">
            <span className="ms-label">朗读语速</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
              {SPEED_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={speed === opt.value}
                  className={`ms-chip ${speed === opt.value ? 'is-active' : ''}`}
                  style={{ minBlockSize: 38, justifyContent: 'center' }}
                  onClick={() => { stopSpeech(previewId); setSpeed(opt.value); }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {text.trim() && tasks.some(task => task.state === 'done') &&
            !tasks.some(task => task.state === 'done' && task.text?.trim() === text.trim()) &&
            <p className="ms-hint">台词有变化，需重新合成。已有录音仍使用原台词。</p>}
          {generation.price}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            <Button type="button" variant="secondary" size="lg" onClick={handleAudition} style={{ borderRadius: 999, whiteSpace: 'nowrap' }}>
              {auditioning ? <><Square size={15} /> 停止</> : <><Volume2 size={15} /> 设备朗读</>}
            </Button>
            <Button type="submit" variant="primary" size="lg" disabled={!text.trim() || submitting || generation.blocked} style={{ borderRadius: 999, whiteSpace: 'nowrap' }}>
              <Sparkles size={15} /> {submitting ? '合成中…' : 'AI 合成'}
            </Button>
          </div>
        </form>

        {/* Generated Audio Clips */}
        <section aria-label="已生成的配音" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 750 }}>本项目的配音作品 ({tasks.length})</h2>
          {tasks.length === 0 ? (
            <div className="m-card" style={{ textAlign: 'center', color: 'var(--ink-muted)', fontSize: '0.86rem' }}>
              还没有合成记录，输入台词点上方按钮试试吧。
            </div>
          ) : (
            tasks.map((t) => {
              const running = t.state === 'running' || t.state === 'queued';
              return (
                <div key={t.id} className="m-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: '0.9rem', color: 'var(--ink-primary)', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                    {t.text}
                  </div>
                  <CreditReceipt taskId={t.id} state={t.state} className="ms-hint" />
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{formatRelativeTime(t.createdAt)}</span>
                    {running ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.8rem', color: 'var(--brand)', fontWeight: 700 }}>
                        <Loader2 size={14} className="ms-spin-icon" /> 合成中…
                      </span>
                    ) : t.state === 'done' && t.audioUrl ? (
                      <div style={{ display: 'inline-flex', gap: 8 }}>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => playTrack({ id: t.id, title: (t.text || '配音音频').slice(0, 18), subtitle: 'AI 合成', src: t.audioUrl! })}
                        >
                          <Play size={13} /> 播放
                        </Button>
                        <a className="ms-btn ms-btn-secondary ms-btn-sm" href={t.audioUrl} download={`gdai-speech-${t.id.slice(0, 6)}.mp3`}>
                          <Download size={13} /> 下载
                        </a>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>{t.message || '未能生成'}</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
