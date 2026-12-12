import React, { useCallback, useEffect, useState } from 'react';
import {
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  HardDrive,
  Link2,
  Lock,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { api } from '../../core/api';
import { copyText } from '../../core/clipboard';
import { useRouter } from '../../core/router';
import { useToast } from '../../core/store';
import type { AdminOpsContentResponse } from '../../core/types';
import { Badge, Button, EmptyState, KpiCard, Switch, formatShortDateTime } from '../../ui/Primitives';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Modal } from '../../ui/Modal';
import { TemplateReviews } from './TemplateReviews';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const KIND_LABELS: Record<string, string> = {
  chat: '对话提示词',
  image: '图像风格',
  code: '应用模板',
  speech: '配音剧本',
  workflow: '工作流',
};

export function AdminContentPanel({ refreshVersion }: { refreshVersion: number }) {
  const { navigate } = useRouter();
  const { notify } = useToast();
  const [data, setData] = useState<AdminOpsContentResponse | null>(null);
  const [section, setSection] = useState<'shares' | 'marketplace' | 'storage'>('shares');
  const [search, setSearch] = useState('');
  const [revokeShare, setRevokeShare] = useState<AdminOpsContentResponse['shares'][number] | null>(null);
  const [deleteMarket, setDeleteMarket] = useState<AdminOpsContentResponse['marketplace'][number] | null>(null);
  const [createTplOpen, setCreateTplOpen] = useState(false);
  const [tplTitle, setTplTitle] = useState('');
  const [tplKind, setTplKind] = useState<'chat' | 'image' | 'code' | 'speech' | 'workflow'>('chat');
  const [tplCat, setTplCat] = useState('官方精选');
  const [tplSummary, setTplSummary] = useState('');
  const [tplPrompt, setTplPrompt] = useState('');
  const [tplTags, setTplTags] = useState('');
  const [tplFeatured, setTplFeatured] = useState(true);
  const [savingTpl, setSavingTpl] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.adminOpsContent();
      setData(res);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load, refreshVersion]);

  const activeShares = (data?.shares || []).filter(
    (s) => !s.revokedAt && (!s.expiresAt || s.expiresAt > new Date().toISOString()),
  );
  const totalShareViews = (data?.shares || []).reduce((acc, s) => acc + s.viewCount, 0);
  const featuredCount = (data?.marketplace || []).filter((m) => m.featured).length;
  const totalStorageTop = (data?.storageTop || []).reduce((acc, s) => acc + s.bytes, 0);
  const maxProjBytes = Math.max(1, ...(data?.storageTop || []).map((s) => s.bytes));

  const q = search.trim().toLowerCase();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="ms-kpi-grid">
        <KpiCard
          label="生效公开外链 / 总外链"
          value={`${activeShares.length} / ${data?.shares.length ?? 0}`}
          sub={`累计访问 ${totalShareViews.toLocaleString()} 次`}
        />
        <KpiCard
          label="市场模板 / 精选推荐"
          value={`${data?.marketplace.length ?? 0} / ${featuredCount}`}
          sub="支持一键置顶与上下架治理"
        />
        <KpiCard
          label="Top 15 项目存储合计"
          value={formatBytes(totalStorageTop)}
          sub="便于排查大文件与空间占用"
        />
      </div>

      {/* Sub-navigation + search */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div className="ms-admin-chip-row" role="tablist" aria-label="内容治理视图">
          {[
            { id: 'shares' as const, label: `公开分享审计 (${data?.shares.length ?? 0})` },
            { id: 'marketplace' as const, label: `模板市场运营 (${data?.marketplace.length ?? 0})` },
            { id: 'storage' as const, label: `存储占用排行 (${data?.storageTop.length ?? 0})` },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={section === opt.id}
              className={`ms-admin-chip ${section === opt.id ? 'is-active' : ''}`}
              onClick={() => setSection(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            className="ms-input"
            style={{ maxWidth: 280 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索名称、Slug、分类或作者…"
            aria-label="搜索内容治理列表"
          />
          <Button size="sm" variant="primary" onClick={() => setCreateTplOpen(true)}>
            <Plus size={14} /> 发布官方模板
          </Button>
        </div>
      </div>

      {/* 1. Public Shares Audit */}
      {section === 'shares' && (
        !data || data.shares.length === 0 ? (
          <EmptyState icon={<Link2 size={32} />} title="暂无对外公开分享链接" description="当用户分享项目作品或演示页时，此处会实时列出并支持安全审计与一键撤销。" />
        ) : (
          <div className="ms-table-wrap" role="region" aria-label="公开分享外链列表">
            <table className="ms-table ms-table-responsive">
              <thead>
                <tr>
                  <th scope="col">分享标题 / 项目</th>
                  <th scope="col">发布者</th>
                  <th scope="col">安全与状态</th>
                  <th scope="col">访问量</th>
                  <th scope="col">创建时间</th>
                  <th scope="col">操作</th>
                </tr>
              </thead>
              <tbody>
                {data.shares
                  .filter((s) => !q || `${s.title} ${s.projectTitle} ${s.slug} ${s.ownerUsername}`.toLowerCase().includes(q))
                  .map((s) => {
                    const expired = Boolean(s.expiresAt && s.expiresAt <= new Date().toISOString());
                    const revoked = Boolean(s.revokedAt);
                    const shareUrl = `${window.location.origin}/share/${s.slug}`;
                    return (
                      <tr key={s.id} className="ms-content-auto">
                        <td data-label="分享标题 / 项目">
                          <strong>{s.title}</strong>
                          <div className="ms-hint">/share/{s.slug} · {s.projectTitle}</div>
                        </td>
                        <td data-label="发布者">@{s.ownerUsername}</td>
                        <td data-label="安全与状态">
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {revoked ? (
                              <Badge tone="danger">已撤销</Badge>
                            ) : expired ? (
                              <Badge tone="neutral">已过期</Badge>
                            ) : (
                              <Badge tone="success">生效中</Badge>
                            )}
                            {s.hasPasscode && (
                              <Badge tone="bronze"><Lock size={11} /> 口令保护</Badge>
                            )}
                          </div>
                        </td>
                        <td data-label="访问量" className="ms-tabular">{s.viewCount.toLocaleString()}</td>
                        <td data-label="创建时间" className="ms-tabular">{formatShortDateTime(s.createdAt)}</td>
                        <td data-label="操作">
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={async () => {
                                const copied = await copyText(shareUrl);
                                notify({ tone: copied ? 'success' : 'error', title: copied ? '分享链接已复制' : '请手动复制分享链接', description: copied ? undefined : shareUrl });
                              }}
                            >
                              <Copy size={12} /> 复制
                            </Button>
                            {!revoked && (
                              <Button size="sm" variant="danger" onClick={() => setRevokeShare(s)}>
                                撤销外链
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* 2. Marketplace Governance */}
      {section === 'marketplace' && <TemplateReviews refreshVersion={refreshVersion} onReviewed={load} />}
      {section === 'marketplace' && (
        !data || data.marketplace.length === 0 ? (
          <EmptyState icon={<Sparkles size={32} />} title="暂无市场模板条目" description="创作者或官方发布至创意市场的模板将显示在此。" />
        ) : (
          <div className="ms-table-wrap" role="region" aria-label="模板市场治理列表">
            <table className="ms-table ms-table-responsive">
              <thead>
                <tr>
                  <th scope="col">模板名称 / 摘要</th>
                  <th scope="col">类型 / 分类</th>
                  <th scope="col">作者</th>
                  <th scope="col">复用次数</th>
                  <th scope="col">状态</th>
                  <th scope="col">治理操作</th>
                </tr>
              </thead>
              <tbody>
                {data.marketplace
                  .filter((m) => !q || `${m.title} ${m.summary} ${m.category} ${m.authorName}`.toLowerCase().includes(q))
                  .map((m) => (
                    <tr key={m.id} className="ms-content-auto">
                      <td data-label="模板名称 / 摘要" style={{ maxWidth: 320 }}>
                        <strong>{m.title}</strong>
                        <div className="ms-hint" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {m.summary || m.slug}
                        </div>
                      </td>
                      <td data-label="类型 / 分类">
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <Badge tone="brand">{KIND_LABELS[m.kind] || m.kind}</Badge>
                          <Badge>{m.category}</Badge>
                        </div>
                      </td>
                      <td data-label="作者">{m.authorName}</td>
                      <td data-label="复用次数" className="ms-tabular">{m.remixCount.toLocaleString()}</td>
                      <td data-label="状态">
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {m.featured && <Badge tone="bronze">精选置顶</Badge>}
                          <Badge tone={m.visibility === 'public' ? 'success' : 'neutral'}>
                            {m.visibility === 'public' ? '公开展示' : '已下架隐藏'}
                          </Badge>
                        </div>
                      </td>
                      <td data-label="治理操作">
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={async () => {
                              await api.adminOpsUpdateMarketplace(m.id, { featured: !m.featured });
                              notify({ tone: 'success', title: m.featured ? '已取消精选置顶' : '已设为精选置顶' });
                              await load();
                            }}
                          >
                            <Star size={12} /> {m.featured ? '取消精选' : '设为精选'}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={async () => {
                              const nextVis = m.visibility === 'public' ? 'hidden' : 'public';
                              await api.adminOpsUpdateMarketplace(m.id, { visibility: nextVis });
                              notify({ tone: 'success', title: nextVis === 'public' ? '已恢复公开展示' : '已下架隐藏该模板' });
                              await load();
                            }}
                          >
                            {m.visibility === 'public' ? <><EyeOff size={12} /> 下架</> : <><Eye size={12} /> 上架</>}
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => setDeleteMarket(m)}>
                            <Trash2 size={12} /> 移除
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* 3. Storage Top Projects */}
      {section === 'storage' && (
        !data || data.storageTop.length === 0 ? (
          <EmptyState icon={<HardDrive size={32} />} title="暂无项目存储数据" description="当项目产生图像、音频或代码产物时，此处将展示空间占用排行。" />
        ) : (
          <div className="ms-card ms-card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {data.storageTop
              .filter((p) => !q || `${p.title} ${p.ownerUsername}`.toLowerCase().includes(q))
              .map((p) => {
                const pct = Math.round((p.bytes / maxProjBytes) * 100);
                return (
                  <div key={p.id} className="ms-admin-storage-row">
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <strong>{p.title}</strong>{' '}
                          <span className="ms-hint">@{p.ownerUsername} · {p.assetCount} 资产 · {p.messageCount} 消息</span>
                        </span>
                        <strong className="ms-tabular" style={{ flexShrink: 0 }}>{formatBytes(p.bytes)}</strong>
                      </div>
                      <div className="ms-admin-meter">
                        <div className="ms-admin-meter-fill" style={{ width: `${Math.max(p.bytes > 0 ? 4 : 0, pct)}%` }} />
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => navigate({ page: 'studio', projectId: p.id, studio: 'files' })}
                    >
                      <ExternalLink size={12} /> 查看资产
                    </Button>
                  </div>
                );
              })}
          </div>
        )
      )}

      <ConfirmDialog
        open={Boolean(revokeShare)}
        onOpenChange={(v) => { if (!v) setRevokeShare(null); }}
        title="立即撤销该公开分享外链？"
        description={`撤销后外部访客将无法继续访问「${revokeShare?.title || ''}」(/s/${revokeShare?.slug || ''})。`}
        confirmLabel="撤销外链"
        danger
        onConfirm={async () => {
          if (!revokeShare) return;
          await api.adminOpsRevokeShare(revokeShare.id);
          notify({ tone: 'success', title: '公开分享链接已立即失效' });
          setRevokeShare(null);
          await load();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteMarket)}
        onOpenChange={(v) => { if (!v) setDeleteMarket(null); }}
        title={`从市场移除「${deleteMarket?.title || ''}」？`}
        description="创作者的投稿会退回私人原稿。官方模板将永久删除。"
        confirmLabel="确认移除"
        danger
        onConfirm={async () => {
          if (!deleteMarket) return;
          await api.adminOpsDeleteMarketplace(deleteMarket.id);
          notify({ tone: 'success', title: '已从市场移除' });
          setDeleteMarket(null);
          await load();
        }}
      />

      {/* Publish Official Curated Marketplace Template Modal */}
      <Modal
        open={createTplOpen}
        onOpenChange={setCreateTplOpen}
        title="发布果冻AI 官方精选模板"
        description="发布后立即展示在创意市场中，供全站创作者一键复用与二次创作。"
      >
        <form
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          onSubmit={async (e) => {
            e.preventDefault();
            if (!tplTitle.trim()) return;
            setSavingTpl(true);
            try {
              await api.adminOpsCreateMarketplace({
                title: tplTitle.trim(),
                kind: tplKind,
                category: tplCat.trim() || '官方精选',
                summary: tplSummary.trim(),
                prompt: tplPrompt.trim(),
                tags: tplTags.split(/[,，\s]+/).map((x) => x.trim()).filter(Boolean),
                featured: tplFeatured,
              });
              setCreateTplOpen(false);
              setTplTitle('');
              setTplSummary('');
              setTplPrompt('');
              setTplTags('');
              setSection('marketplace');
              notify({ tone: 'success', title: '官方模板已上线创意市场' });
              await load();
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            } finally {
              setSavingTpl(false);
            }
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="ms-field">
              <label className="ms-label" htmlFor="tpl-title">模板名称</label>
              <input id="tpl-title" className="ms-input" required value={tplTitle} onChange={(e) => setTplTitle(e.target.value)} placeholder="例如：SaaS 产品发布页脚本" />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="tpl-kind">所属工作台</label>
              <select id="tpl-kind" className="ms-select" value={tplKind} onChange={(e) => setTplKind(e.target.value as 'chat' | 'image' | 'code' | 'speech' | 'workflow')}>
                <option value="chat">对话提示词</option>
                <option value="image">图像风格</option>
                <option value="code">应用模板</option>
                <option value="speech">配音剧本</option>
                <option value="workflow">可视化工作流</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div className="ms-field">
              <label className="ms-label" htmlFor="tpl-cat">展示分类</label>
              <input id="tpl-cat" className="ms-input" value={tplCat} onChange={(e) => setTplCat(e.target.value)} />
            </div>
            <div className="ms-field">
              <label className="ms-label" htmlFor="tpl-tags">标签（逗号分隔）</label>
              <input id="tpl-tags" className="ms-input" value={tplTags} onChange={(e) => setTplTags(e.target.value)} placeholder="营销, 极简, 官网" />
            </div>
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="tpl-sum">模板简介</label>
            <input id="tpl-sum" className="ms-input" value={tplSummary} onChange={(e) => setTplSummary(e.target.value)} placeholder="一句话描述该模板适用场景与产出效果…" />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="tpl-prompt">默认提示词 / 剧本模板（可选）</label>
            <textarea id="tpl-prompt" className="ms-textarea" rows={3} value={tplPrompt} onChange={(e) => setTplPrompt(e.target.value)} placeholder="输入一键复刻时自动填入的提示词或脚本内容…" />
          </div>
          <Switch label="立即设为创意市场「精选置顶」" checked={tplFeatured} onCheckedChange={setTplFeatured} />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setCreateTplOpen(false)}>取消</Button>
            <Button type="submit" variant="primary" disabled={savingTpl || !tplTitle.trim()}>
              {savingTpl ? '发布中…' : '立即发布上架'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
