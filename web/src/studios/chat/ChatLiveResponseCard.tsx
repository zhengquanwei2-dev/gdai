import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Settings, Square } from 'lucide-react';
import type { TaskItem } from '../../core/types';
import { Badge, Button } from '../../ui/Primitives';
import { MarkdownView, type ExtractedArtifact } from '../../ui/MarkdownView';
import { InlineOrbAvatar } from '../../orb/InlineOrbAvatar';

const MODE_LABELS: Record<string, string> = {
  auto: '智能调度',
  chat: '深度对话',
  code: '网页编程',
  image: '图像创作',
  speech: '语音合成',
};

function resolveActiveModelLabel(task: TaskItem | null, fallbackMode: string): string {
  const sel = task?.modelSelection;
  const modelId =
    sel?.chat?.modelId ||
    sel?.coding?.modelId ||
    sel?.image?.modelId ||
    sel?.speech?.modelId ||
    '';
  const modeName = MODE_LABELS[task?.requestedMode || fallbackMode] || '对话';
  return modelId ? `${modelId} · ${modeName}` : modeName;
}

function detectStage(task: TaskItem | null): {
  stepIndex: 0 | 1 | 2;
  headline: string;
  detail: string;
  isToolStep: boolean;
} {
  const partial = task?.partial || '';
  if (partial.length > 0) {
    return {
      stepIndex: 2,
      headline: '正在实时输出回复',
      detail: '内容生成中，支持随时中断并保留已输出文本',
      isToolStep: false,
    };
  }
  const steps = task?.steps || [];
  const lastStep = steps.length > 0 ? steps[steps.length - 1]?.label || '' : '';
  const msg = lastStep || task?.message || '';
  const isToolStep = /工具|检索|代码|生图|文件|画布|配音|搜索|tool/i.test(msg);
  if (isToolStep) {
    return {
      stepIndex: 1,
      headline: '正在调用工坊工具',
      detail: msg || '执行检索与工具调用中…',
      isToolStep: true,
    };
  }
  if (steps.length > 0 || task?.state === 'running') {
    return {
      stepIndex: 1,
      headline: '正在深度思考与组织回复',
      detail: msg || '模型已连接，正在推演最佳回答…',
      isToolStep: false,
    };
  }
  return {
    stepIndex: 0,
    headline: '正在连接上游模型',
    detail: msg || '已发送请求，等待首个响应分片…',
    isToolStep: false,
  };
}

export function ChatLiveResponseCard({
  runningTask,
  mode,
  elapsedSec,
  onStop,
  onOpenModelSettings,
  onOpenArtifact,
}: {
  runningTask: TaskItem | null;
  mode: string;
  elapsedSec: number;
  onStop: () => void;
  onOpenModelSettings: () => void;
  onOpenArtifact: (a: ExtractedArtifact) => void;
}) {
  const [stepsExpanded, setStepsExpanded] = useState(false);
  const streamStartAtRef = useRef<number | null>(null);
  const partial = runningTask?.partial || '';
  const hasPartial = partial.length > 0;
  const steps = runningTask?.steps || [];

  useEffect(() => {
    if (hasPartial && streamStartAtRef.current === null) {
      streamStartAtRef.current = Date.now();
    } else if (!hasPartial) {
      streamStartAtRef.current = null;
    }
  }, [hasPartial, runningTask?.id]);

  const stage = detectStage(runningTask);
  const modelLabel = resolveActiveModelLabel(runningTask, mode);
  const streamSec = streamStartAtRef.current
    ? Math.max(0.5, (Date.now() - streamStartAtRef.current) / 1000)
    : Math.max(1, elapsedSec);
  const charsPerSec = hasPartial ? Math.round(partial.length / streamSec) : 0;
  const isSlowWait = !hasPartial && elapsedSec >= 10;

  // Phase 2: Once streaming text arrives, collapse into a sleek 1-line status ribbon above full-width live Markdown
  if (hasPartial) {
    return (
      <div className="ms-msg-row" role="status" aria-live="polite">
        <div className="ms-msg-bubble" style={{ borderColor: 'var(--brand-border)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="ms-live-stream-ribbon">
            <div className="ms-live-stream-meta">
              <InlineOrbAvatar
                size={34}
                scene="chat"
                waiting={false}
                initialAction="speaking"
                pokeCombo={false}
                label="AI 正在流式输出"
              />
              <strong style={{ color: 'var(--ink-primary)' }}>正在输出</strong>
              <Badge tone="brand">{modelLabel}</Badge>
              <span>{partial.length} 字</span>
              {charsPerSec > 0 && <span>· {charsPerSec} 字/秒</span>}
              {elapsedSec > 0 && <span>· {elapsedSec}s</span>}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {steps.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setStepsExpanded((v) => !v)}
                  aria-expanded={stepsExpanded}
                >
                  <ChevronDown
                    size={13}
                    style={{
                      transform: stepsExpanded ? 'rotate(180deg)' : undefined,
                      transition: 'transform 160ms ease',
                    }}
                  />
                  过程 ({steps.length})
                </Button>
              )}
              {runningTask && (
                <Button size="sm" variant="danger" onClick={onStop}>
                  <Square size={12} /> 停止
                </Button>
              )}
            </div>
          </div>

          {stepsExpanded && steps.length > 0 && (
            <div className="ms-step-timeline" role="group" aria-label="思考与执行过程">
              {steps.slice(-6).map((st, idx, arr) => (
                <div key={`${st.time}-${idx}`} className={`ms-step-row ${idx === arr.length - 1 ? 'is-current' : ''}`}>
                  <span className="ms-step-row-label">
                    <span className="ms-step-dot" aria-hidden="true" />
                    <span>{st.label}</span>
                  </span>
                </div>
              ))}
            </div>
          )}

          <div>
            <MarkdownView content={partial} onOpenArtifact={onOpenArtifact} />
            <span className="ms-stream-caret" aria-hidden="true" />
          </div>
        </div>
      </div>
    );
  }

  // Phase 1: Pre-stream intelligent thinking & milestone stage anchored by prominent 56px Star-Petal Jelly
  const milestones = ['连接模型', stage.isToolStep ? '工具调用' : '思考规划', '生成回复'];

  return (
    <div className="ms-msg-row" role="status" aria-live="polite">
      <div className="ms-live-think-card">
        <div className="ms-live-think-top">
          <InlineOrbAvatar
            size={56}
            elevated
            scene="chat"
            waiting
            waitingStyle={stage.isToolStep ? 'wave' : 'bloom'}
            pokeCombo={false}
            label="星瓣 AI 正在思考"
          />

          <div className="ms-live-think-body">
            <div className="ms-live-think-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="ms-live-think-title">
                  <span className="ms-live-pulse-dot" aria-hidden="true" />
                  <span>{stage.headline}</span>
                </span>
                <Badge tone="brand">{modelLabel}</Badge>
                <span className="ms-hint" style={{ fontSize: '0.76rem', fontVariantNumeric: 'tabular-nums' }}>
                  已耗时 {elapsedSec}s
                </span>
              </div>
              {runningTask && (
                <Button size="sm" variant="danger" onClick={onStop}>
                  <Square size={12} /> 停止生成
                </Button>
              )}
            </div>

            <div className="ms-live-milestones" role="group" aria-label="执行阶段">
              {milestones.map((label, idx) => {
                const done = idx < stage.stepIndex;
                const active = idx === stage.stepIndex;
                return (
                  <span
                    key={label}
                    className={`ms-live-milestone ${done ? 'is-done' : active ? 'is-active' : ''}`}
                  >
                    {done ? (
                      <Check size={12} aria-hidden="true" />
                    ) : active ? (
                      <span className="ms-live-pulse-dot" aria-hidden="true" />
                    ) : null}
                    <span>{label}</span>
                  </span>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span className="ms-hint" style={{ fontSize: '0.78rem' }}>{stage.detail}</span>
              {steps.length > 1 && (
                <button
                  type="button"
                  className="ms-hint"
                  style={{ fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                  onClick={() => setStepsExpanded((v) => !v)}
                  aria-expanded={stepsExpanded}
                >
                  <ChevronDown
                    size={12}
                    style={{ transform: stepsExpanded ? 'rotate(180deg)' : undefined, transition: 'transform 160ms ease' }}
                  />
                  {stepsExpanded ? '收起步骤' : `查看 ${steps.length} 条步骤`}
                </button>
              )}
            </div>
          </div>
        </div>

        {stepsExpanded && steps.length > 0 && (
          <div className="ms-step-timeline" role="group" aria-label="详细执行步骤">
            {steps.slice(-6).map((st, idx, arr) => (
              <div key={`${st.time}-${idx}`} className={`ms-step-row ${idx === arr.length - 1 ? 'is-current' : ''}`}>
                <span className="ms-step-row-label">
                  <span className="ms-step-dot" aria-hidden="true" />
                  <span>{st.label}</span>
                </span>
              </div>
            ))}
          </div>
        )}

        {isSlowWait && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              paddingTop: 8,
              borderTop: '1px dashed var(--border-default)',
              fontSize: '0.78rem',
              color: 'var(--ink-secondary)',
            }}
          >
            <span>上游模型响应偏慢，可能正在深度推理或排队中，你可以继续等待或切换备用模型。</span>
            <Button size="sm" variant="ghost" onClick={onOpenModelSettings}>
              <Settings size={13} /> 检查 / 切换模型
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
