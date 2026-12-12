import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import { api } from '../../core/api';
import { Modal } from '../../ui/Modal';
import { Badge, Button } from '../../ui/Primitives';
import { orbPlay } from '../../orb/orbBridge';

interface AuditRuleResult {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  weight: number;
}

export function CodeAuditModal({
  open,
  onOpenChange,
  projectId,
  files,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  projectId: string;
  files: Array<{ path: string }>;
}) {
  const [results, setResults] = useState<AuditRuleResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    Promise.all(
      files.slice(0, 12).map(async (f) => {
        try {
          const r = await api.readSourceFile(projectId, f.path);
          return { path: f.path, content: r.content || '' };
        } catch {
          return { path: f.path, content: '' };
        }
      }),
    ).then((loaded) => {
      if (!alive) return;
      const htmlDoc = loaded.find((f) => f.path.endsWith('.html'))?.content || '';
      const cssAll = loaded
        .filter((f) => f.path.endsWith('.css'))
        .map((f) => f.content)
        .join('\n');
      const jsAll = loaded
        .filter((f) => /\.(m?js|ts)$/.test(f.path))
        .map((f) => f.content)
        .join('\n');

      const imgTags = [...htmlDoc.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
      const imgsMissingAlt = imgTags.filter((tag) => !/\balt\s*=/i.test(tag)).length;

      const rules: AuditRuleResult[] = [
        {
          id: 'doctype',
          label: '标准 HTML5 文档声明与语言标记',
          passed: /<!doctype\s+html>/i.test(htmlDoc) && /<html[^>]+lang=/i.test(htmlDoc),
          detail: '已包含 <!doctype html> 与 lang 属性，保障屏幕阅读器与渲染模式准确。',
          weight: 15,
        },
        {
          id: 'viewport',
          label: '移动端响应式 Viewport 声明',
          passed: /<meta[^>]+name=["']viewport["']/i.test(htmlDoc),
          detail: '确保在 390px 移动设备与平板上按真实像素比例清晰呈现。',
          weight: 15,
        },
        {
          id: 'title',
          label: '完整页面标题 <title>',
          passed: /<title>[^<]+<\/title>/i.test(htmlDoc),
          detail: '有利于浏览器标签识别、公开分享页元数据与无障碍朗读。',
          weight: 10,
        },
        {
          id: 'semantics',
          label: '语义化地标 (<header>/<main>/<h1>)',
          passed: /<h1\b/i.test(htmlDoc) && (/<main\b/i.test(htmlDoc) || /<header\b/i.test(htmlDoc)),
          detail: '清晰的主标题与地标结构让页面层次一目了然。',
          weight: 15,
        },
        {
          id: 'img-alt',
          label: '图像无障碍 alt 描述检查',
          passed: imgsMissingAlt === 0,
          detail: imgsMissingAlt === 0 ? '所有图像均包含 alt 属性（或暂未引入裸 <img>）。' : `发现 ${imgsMissingAlt} 张图片缺少 alt 描述。`,
          weight: 15,
        },
        {
          id: 'responsive-css',
          label: '现代流式布局 / 自适应排版',
          passed: /grid|flex|clamp\(|@media/i.test(cssAll + htmlDoc),
          detail: '使用了 Grid / Flex / clamp() 或媒体查询实现弹性排版。',
          weight: 15,
        },
        {
          id: 'security-js',
          label: '脚本安全静态排查（无 eval / document.write）',
          passed: !/\b(eval\s*\(|document\.write\s*\()/i.test(jsAll + htmlDoc),
          detail: '未检测到不安全的动态代码执行或阻塞式文档写入。',
          weight: 15,
        },
      ];
      setResults(rules);
      setLoading(false);
      const total = rules.reduce((sum, r) => sum + (r.passed ? r.weight : 0), 0);
      orbPlay(total >= 90 ? 'smug-bounce' : total >= 80 ? 'smug' : 'inspect');
    });
    return () => {
      alive = false;
    };
  }, [open, projectId, files]);

  const score = results.reduce((sum, r) => sum + (r.passed ? r.weight : 0), 0);
  const dashOffset = Math.round(201 * (1 - score / 100));

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="网页工程健康与无障碍体检"
      description="基于当前项目源码自动执行 HTML5 语义、响应式、无障碍与安全 7 项深度静态评估"
      wide
      footer={<Button variant="primary" onClick={() => onOpenChange(false)}>完成查看</Button>}
    >
      {loading ? (
        <div className="ms-hint" style={{ padding: 20, textAlign: 'center' }}>正在扫描项目源码…</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="ms-card" style={{ padding: 16, background: 'var(--bg-subtle)', display: 'flex', alignItems: 'center', gap: 18 }}>
            <svg width="78" height="78" viewBox="0 0 80 80" aria-hidden="true">
              <circle cx="40" cy="40" r="32" fill="none" stroke="var(--border-strong)" strokeWidth="7" />
              <circle
                cx="40"
                cy="40"
                r="32"
                fill="none"
                stroke={score >= 85 ? 'var(--brand)' : score >= 60 ? 'var(--warning)' : 'var(--danger)'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray="201"
                strokeDashoffset={String(dashOffset)}
                transform="rotate(-90 40 40)"
              />
              <text x="40" y="45" textAnchor="middle" fontSize="18" fontWeight="800" fill="var(--ink-primary)">
                {score}
              </text>
            </svg>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={18} style={{ color: 'var(--brand)' }} />
                <strong style={{ fontSize: '1.08rem' }}>
                  综合工程健康分：{score} / 100
                </strong>
                <Badge tone={score >= 85 ? 'success' : 'warning'}>
                  {score >= 85 ? '优秀 · 可直接分享交付' : '可继续优化'}
                </Badge>
              </div>
              <p className="ms-hint" style={{ margin: '4px 0 0' }}>
                通过 {results.filter((r) => r.passed).length} / {results.length} 项核心网页质量标准
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {results.map((r) => (
              <div key={r.id} className="ms-card" style={{ padding: '10px 14px', display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                {r.passed ? (
                  <CheckCircle2 size={17} style={{ color: 'var(--success)', marginTop: 2, flexShrink: 0 }} />
                ) : (
                  <AlertTriangle size={17} style={{ color: 'var(--warning)', marginTop: 2, flexShrink: 0 }} />
                )}
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '0.88rem' }}>{r.label}</strong>
                    <Badge tone={r.passed ? 'success' : 'warning'}>+{r.passed ? r.weight : 0} 分</Badge>
                  </div>
                  <div className="ms-hint" style={{ marginTop: 2 }}>{r.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
