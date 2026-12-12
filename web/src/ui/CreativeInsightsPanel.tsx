import React, { useEffect, useState } from 'react';
import { Award, Flame, Layers, Sparkles } from 'lucide-react';
import { api } from '../core/api';
import type { CreativeInsights } from '../core/types';
import { Badge, formatBytes } from './Primitives';
import { SpotlightCard } from './InteractiveFX';

const HEAT_COLORS = [
  'var(--bg-subtle)',
  'color-mix(in srgb, var(--brand) 28%, var(--bg-surface))',
  'color-mix(in srgb, var(--brand) 52%, var(--bg-surface))',
  'color-mix(in srgb, var(--brand) 78%, var(--bg-surface))',
  'var(--brand)',
];

export function CreativeInsightsPanel() {
  const [data, setData] = useState<CreativeInsights | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .getCreativeInsights()
      .then((res) => {
        if (alive) setData(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!data) return null;

  // Group 84 days into 12 columns of 7 days
  const weeks: Array<CreativeInsights['heatmap']> = [];
  for (let i = 0; i < data.heatmap.length; i += 7) {
    weeks.push(data.heatmap.slice(i, i + 7));
  }
  const maxStudio = Math.max(1, ...data.studioBreakdown.map((s) => s.count));
  const unlockedCount = data.milestones.filter((m) => m.unlocked).length;

  return (
    <section aria-label="个人创作热力与成就洞察" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <h2 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Flame size={18} style={{ color: 'var(--brand)' }} /> 创作热力与工坊档案
        </h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Badge tone="brand">连续创作 {data.summary.activeStreakDays} 天</Badge>
          <Badge tone="neutral">已解锁 {unlockedCount} / {data.milestones.length} 成就</Badge>
          <Badge tone="neutral">资产占用 {formatBytes(data.summary.storageBytes)}</Badge>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 14 }}>
        {/* Left: 12-Week Porcelain Activity Heatmap */}
        <SpotlightCard className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.94rem' }}>近 12 周创作活跃热力图</strong>
            <span className="ms-hint" style={{ fontSize: '0.76rem' }}>最长连击 {data.summary.longestStreakDays} 天</span>
          </div>
          <div
            role="img"
            aria-label={`近 12 周创作活跃热力图，累计 ${data.summary.totalProjects} 个项目，${data.summary.totalAssets} 份作品`}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
              gap: 5,
              padding: '6px 0',
            }}
          >
            {weeks.map((week, wIdx) => (
              <div key={wIdx} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {week.map((cell) => (
                  <span
                    key={cell.day}
                    title={`${cell.day}：${cell.count} 次创作活动`}
                    style={{
                      aspectRatio: '1 / 1',
                      width: '100%',
                      borderRadius: 4,
                      background: HEAT_COLORS[cell.level] || HEAT_COLORS[0],
                      border: '1px solid var(--border-hairline)',
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
            <span>12 周前</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              低
              {HEAT_COLORS.map((c, i) => (
                <span key={i} style={{ width: 10, height: 10, borderRadius: 2, background: c, border: '1px solid var(--border-hairline)', display: 'inline-block' }} />
              ))}
              高
            </span>
            <span>今天</span>
          </div>
        </SpotlightCard>

        {/* Right: Studio Mastery + Milestones */}
        <SpotlightCard className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.94rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Layers size={15} style={{ color: 'var(--brand)' }} /> 六大工坊创作分布
            </strong>
            <span className="ms-hint" style={{ fontSize: '0.76rem' }}>云端实时同步</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {data.studioBreakdown.map((st) => {
              const pct = Math.max(st.count > 0 ? 12 : 4, Math.round((st.count / maxStudio) * 100));
              const unifiedLabel =
                st.label === '节点工作流'
                  ? '工作流'
                  : st.label === '网页 IDE'
                    ? '编程 IDE'
                    : st.label === '对话与 Artifact'
                      ? '深度对话'
                      : st.label;
              return (
                <div key={st.id} style={{ display: 'grid', gridTemplateColumns: '76px minmax(0, 1fr) 36px', alignItems: 'center', gap: 10, fontSize: '0.8rem' }}>
                  <span style={{ color: 'var(--ink-secondary)', fontWeight: 600 }}>{unifiedLabel}</span>
                  <div
                    className="ms-progress"
                    style={{
                      height: 8,
                      borderRadius: 999,
                      background: 'var(--bg-subtle)',
                      overflow: 'hidden',
                    }}
                  >
                    <span
                      style={{
                        display: 'block',
                        height: '100%',
                        width: `${pct}%`,
                        borderRadius: 999,
                        background: st.count > 0 ? 'var(--brand)' : 'var(--border-strong)',
                        opacity: st.count > 0 ? 1 : 0.45,
                        transition: 'width .4s var(--ease)',
                      }}
                    />
                  </div>
                  <span style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--ink-muted)' }}>{st.count}</span>
                </div>
              );
            })}
          </div>

          <div style={{ paddingTop: 10, borderTop: '1px solid var(--border-hairline)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            {data.milestones.map((m) => (
              <div
                key={m.id}
                style={{
                  padding: '8px 10px',
                  borderRadius: 'var(--radius-sm)',
                  border: m.unlocked ? '1px solid var(--brand-border)' : '1px dashed var(--border-default)',
                  background: m.unlocked ? 'var(--brand-soft)' : 'var(--bg-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
                title={`${m.desc}（${m.progress}/${m.target}）`}
              >
                {m.unlocked ? (
                  <Award size={15} style={{ color: 'var(--brand)', flexShrink: 0 }} />
                ) : (
                  <Sparkles size={14} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
                )}
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: '0.78rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {m.title}
                  </strong>
                  <span className="ms-hint" style={{ fontSize: '0.68rem' }}>
                    {m.unlocked ? '已点亮' : `${m.progress}/${m.target}`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}
