import React, { useEffect, useState } from 'react';
import { CheckCircle2, Compass, Layers, Mic, Sparkles, Terminal } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Badge, Button } from '../ui/Primitives';
import { fireConfetti } from '../ui/InteractiveFX';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import { useAuth, useToast } from '../core/store';

const INTERESTS = [
  { id: 'campaign', label: '品牌上新', icon: <Layers size={15} /> },
  { id: 'social', label: '社媒内容', icon: <Sparkles size={15} /> },
  { id: 'design', label: '视觉设计', icon: <Layers size={15} /> },
  { id: 'audio', label: '配音故事', icon: <Mic size={15} /> },
  { id: 'site', label: '互动网页', icon: <Terminal size={15} /> },
  { id: 'game', label: '网页小游戏', icon: <Compass size={15} /> },
];

const TOUR_STEPS = [
  {title:'先试一个案例',body:'案例库有六个创作方向。选一份喜欢的作品，换成自己的标题、内容和品牌，直接预览。'},
  {title:'核对创作单',body:'在超级创作里填写日期、价格和受众。基础排版免费，使用 AI 前可以看到单项费用。'},
  {title:'挑选要交付的作品',body:'可以单独改一张海报、恢复以前的版本，或只把勾选的文件分享给客户。'},
];

const PRACTICE_STEPS = [
  { label: '定位指挥台输入框', detail: '输入任意创作意图并选择模式，演练全程不消耗任何真实积分。' },
  { label: '体验模板市场一键 Remix', detail: '在模板市场挑选东方雅瓷作品集或海报配方，1 秒生成可运行项目。' },
  { label: '预览实时沙箱与分享链接', detail: '生成带密码与过期时间的只读分享链接，直接发给客户评审。' },
  { label: '查看数字资产库与缩略图', detail: '自动生成高速 WebP 缩略图，跨项目一键复用任意图片与音频。' },
  { label: '掌握快捷键与深浅双色', detail: '随时按 Ctrl+K 快速跳转，或在左侧底部切换瓷釉浅色 / 曜石深色。' },
];

export function OnboardingOverlay({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { user, updateOnboarding } = useAuth();
  const { notify } = useToast();
  const [mode, setMode] = useState<'pick' | 'tour' | 'practice'>('pick');
  const [interests, setInterests] = useState<string[]>(['campaign', 'design']);
  const [stepIdx, setStepIdx] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setMode('pick');
      setStepIdx(0);
    }
  }, [open]);

  const toggleInterest = (id: string) => {
    setInterests((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const finish = async (skipped = false) => {
    if (saving) return;
    setSaving(true);
    try {
      await updateOnboarding({
        completed: !skipped,
        skipped,
        interests,
        step: skipped ? 0 : 5,
      });
      onOpenChange(false);
      if (!skipped) fireConfetti();
      notify({
        tone: 'success',
        title: skipped ? '已跳过引导，随时可在设置中重看' : '新手引导完成，祝你创作愉快！',
      });
    } catch {
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={(v) => {
        if (!v) void finish(true);
      }}
      title="首次使用专属引导"
      description="PC 端与移动端同步记录，按你的习惯定制创作起点"
      wide
    >
      {mode === 'pick' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            className="ms-card"
            style={{
              padding: 18,
              background: 'linear-gradient(135deg, var(--brand-soft), var(--bg-surface))',
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              flexWrap: 'wrap',
            }}
          >
            <InlineOrbAvatar size={84} elevated initialAction="celebrate" clickAction="wink" label="果冻AI 新手向导" />
            <div style={{ flex: 1, minWidth: 200 }}>
              <Badge tone="brand">欢迎，{user?.displayName || '创作者'}</Badge>
              <h2 style={{ margin: '8px 0 4px', fontSize: '1.15rem' }}>欢迎加入果冻AI 全能创作空间</h2>
              <p className="ms-hint" style={{ margin: 0 }}>
                先勾选你最常做的方向，再选择喜欢的上手方式（可随时跳过）。
              </p>
            </div>
          </div>

          <div>
            <div className="ms-label" style={{ marginBottom: 10 }}>
              <span>选择感兴趣的方向（可多选）</span>
              <span className="ms-hint">已选 {interests.length} 项</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {INTERESTS.map((item) => {
                const active = interests.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`ms-chip ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => toggleInterest(item.id)}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 12 }}>
            <button
              type="button"
              className="ms-card ms-card-interactive"
              style={{ padding: 16, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}
              onClick={() => {
                setMode('tour');
                setStepIdx(0);
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>基础引导 · 30 秒速览</strong>
                <Badge tone="brand">推荐</Badge>
              </div>
              <span className="ms-hint">3 张卡片快速看懂全能指挥台、六大工坊与云端快照保护。</span>
            </button>

            <button
              type="button"
              className="ms-card ms-card-interactive"
              style={{ padding: 16, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}
              onClick={() => {
                setMode('practice');
                setStepIdx(0);
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>进阶实操 · 5 步聚光灯演练</strong>
                <Badge tone="bronze">零积分消耗</Badge>
              </div>
              <span className="ms-hint">零基础专属：按步骤熟悉核心能力，演练过程绝不扣减真实积分。</span>
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, flexWrap: 'wrap', gap: 8 }}>
            <Button variant="ghost" disabled={saving} onClick={() => finish(true)}>
              暂不引导 / 跳过
            </Button>
            <Button variant="primary" disabled={saving} onClick={() => finish(false)}>
              保存偏好并开始创作
            </Button>
          </div>
        </div>
      )}

      {mode === 'tour' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="ms-progress">
            <div className="ms-progress-fill" style={{ width: `${((stepIdx + 1) / TOUR_STEPS.length) * 100}%` }} />
          </div>
          <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>{TOUR_STEPS[stepIdx].title}</h2>
            <p style={{ margin: 0, color: 'var(--ink-secondary)', lineHeight: 1.7 }}>{TOUR_STEPS[stepIdx].body}</p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Button variant="ghost" onClick={() => (stepIdx === 0 ? setMode('pick') : setStepIdx((s) => s - 1))}>
              上一步
            </Button>
            {stepIdx < TOUR_STEPS.length - 1 ? (
              <Button variant="primary" onClick={() => setStepIdx((s) => s + 1)}>
                下一张 ({stepIdx + 1}/{TOUR_STEPS.length})
              </Button>
            ) : (
              <Button variant="primary" disabled={saving} onClick={() => finish(false)}>
                完成速览，进入工作台
              </Button>
            )}
          </div>
        </div>
      )}

      {mode === 'practice' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ms-progress">
            <div className="ms-progress-fill" style={{ width: `${((stepIdx + 1) / PRACTICE_STEPS.length) * 100}%` }} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {PRACTICE_STEPS.map((st, idx) => {
              const done = idx < stepIdx;
              const current = idx === stepIdx;
              return (
                <div
                  key={st.label}
                  className="ms-card"
                  style={{
                    padding: '12px 14px',
                    borderColor: current ? 'var(--brand-border)' : 'var(--border-hairline)',
                    background: current ? 'var(--brand-soft)' : 'var(--bg-surface)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                  }}
                >
                  <CheckCircle2
                    size={18}
                    style={{
                      marginTop: 2,
                      color: done || current ? 'var(--brand)' : 'var(--ink-muted)',
                      flexShrink: 0,
                    }}
                  />
                  <div>
                    <strong style={{ fontSize: '0.9rem' }}>{st.label}</strong>
                    <div className="ms-hint">{st.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Button variant="ghost" onClick={() => setMode('pick')}>
              返回选择
            </Button>
            {stepIdx < PRACTICE_STEPS.length - 1 ? (
              <Button variant="primary" onClick={() => setStepIdx((s) => s + 1)}>
                标记本步已掌握，下一步
              </Button>
            ) : (
              <Button variant="primary" disabled={saving} onClick={() => finish(false)}>
                完成 5 步演练！
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
