import React, { useMemo, useState } from 'react';
import { Check, Copy, Sparkles, Wand2 } from 'lucide-react';
import { copyText } from '../core/clipboard';
import { Modal } from './Modal';
import { Badge, Button } from './Primitives';

type CraftKind = 'auto' | 'chat' | 'code' | 'image' | 'speech';

const MODE_LABELS: Record<CraftKind, string> = {
  auto: '智能调度',
  chat: '深度对话',
  code: '网页编程',
  image: '商业生图',
  speech: '旁白配音',
};

const STYLE_TAGS: Record<CraftKind, string[]> = {
  auto: ['东方瓷釉极简', '现代编辑杂志感', '专业商业级', '高信息密度'],
  chat: ['结构化清单', '第一性原理拆解', '附量化验收指标', '可直接落地执行'],
  code: ['响应式自适应', '瓷釉浅色 + 曜石深色双主题', '流畅微交互动效', '零外部依赖单页可预览'],
  image: ['清晨柔和窗光', '宋代天青哑光釉面', '85mm 浅景深静物摄影', '商业海报顶部留白构图'],
  speech: ['双角色情感对话', '电影旁白空间感', '标注 0.5s 呼吸停顿', '节奏抑扬顿挫'],
};

const TONE_OPTIONS = ['克制高级', '温暖亲和', '前沿极客', '史诗电影感'];
const OUTPUT_DEPTH = ['精炼直接', '标准完整', '深度旗舰版'];

export function PromptCraftModal({
  open,
  onOpenChange,
  initialPrompt,
  mode,
  onApply,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initialPrompt: string;
  mode: CraftKind;
  onApply: (crafted: string) => void;
}) {
  const [subject, setSubject] = useState(initialPrompt);
  const [selectedTags, setSelectedTags] = useState<string[]>([STYLE_TAGS[mode][0], STYLE_TAGS[mode][1]]);
  const [tone, setTone] = useState('克制高级');
  const [depth, setDepth] = useState('标准完整');
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    if (open) {
      setSubject(initialPrompt);
      setSelectedTags([STYLE_TAGS[mode][0], STYLE_TAGS[mode][1]]);
    }
  }, [open, initialPrompt, mode]);

  const toggleTag = (t: string) => {
    setSelectedTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const composed = useMemo(() => {
    const core = subject.trim() || '一款融合东方美学与现代效率的创意作品';
    const tagsStr = selectedTags.length ? selectedTags.join('、') : '高完成度商业级质感';
    if (mode === 'image') {
      return `${core}。画面风格：${tagsStr}；整体情绪基调：${tone}；细节层级：${depth}，色彩克制和谐，光影层次通透，适合直接用于商业级主视觉。`;
    }
    if (mode === 'code') {
      return `请为我构建「${core}」。设计规范：${tagsStr}；审美基调：${tone}；实现深度：${depth}。请保证清晰的视觉层级、键盘无障碍焦点、平滑微动效，并确保开箱即可在浏览器沙箱流畅交互。`;
    }
    if (mode === 'speech') {
      return `请围绕「${core}」创作一段高质量配音剧本。演播要求：${tagsStr}；语调氛围：${tone}；篇幅规格：${depth}。请为每句标注角色、情绪与停顿节奏，方便直接导入多轨配音台。`;
    }
    return `请以「${tone}」的表达基调，按「${depth}」规格完成以下任务：${core}。重点融合：${tagsStr}，直接给出可落地的核心方案与行动清单。`;
  }, [subject, selectedTags, tone, depth, mode]);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="AI 灵感增幅 · 提示词工坊"
      description="将简短想法实时编排为高命中率的结构化专业指令"
      wide
      footer={
        <>
          <Button
            variant="secondary"
            onClick={async () => {
              const ok = await copyText(composed);
              if (ok) {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              }
            }}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? '已复制' : '复制提示词'}
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              onApply(composed);
              onOpenChange(false);
            }}
          >
            <Wand2 size={15} /> 填入输入框
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="ms-field">
          <label className="ms-label" htmlFor="craft-subject">
            <span>核心想法（一句话即可）</span>
            <Badge tone="brand">{MODE_LABELS[mode]}</Badge>
          </label>
          <input
            id="craft-subject"
            className="ms-input"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="例如：独立茶室品牌官网 / 宋代青瓷商业静物海报 / 新品发布旁白"
          />
        </div>

        <div className="ms-field">
          <span className="ms-label">质感与特性强化（多选）</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {STYLE_TAGS[mode].map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className={`ms-chip ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => toggleTag(tag)}
                >
                  <Sparkles size={13} /> {tag}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <div className="ms-field">
            <span className="ms-label">情绪基调</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {TONE_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`ms-chip ${tone === item ? 'is-active' : ''}`}
                  aria-pressed={tone === item}
                  onClick={() => setTone(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div className="ms-field">
            <span className="ms-label">输出规格</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {OUTPUT_DEPTH.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`ms-chip ${depth === item ? 'is-active' : ''}`}
                  aria-pressed={depth === item}
                  onClick={() => setDepth(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div
          className="ms-card"
          style={{
            padding: 14,
            background: 'var(--bg-subtle)',
            borderColor: 'var(--brand-border)',
          }}
        >
          <div className="ms-label" style={{ marginBottom: 6 }}>
            <span>实时生成的专业提示词</span>
            <span className="ms-hint">{composed.length} 字</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.65, color: 'var(--ink-primary)' }}>
            {composed}
          </p>
        </div>
      </div>
    </Modal>
  );
}
