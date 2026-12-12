import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Blocks, MessageSquare, Plug, Plus, RefreshCw, Search, Sparkles, Terminal, Trash2 } from 'lucide-react';
import { api } from '../core/api';
import { useAuth, useProjects, useToast } from '../core/store';
import { useRouter } from '../core/router';
import type { PluginItem, SkillItem } from '../core/types';
import { Badge, Button, EmptyState, SegmentedTabs } from '../ui/Primitives';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { RowActionMenu } from '../ui/RowActionMenu';
import { InlineOrbAvatar } from '../orb/InlineOrbAvatar';
import './libraryMotion.css';

function stripSkillFrontmatter(raw: string): { summary: string; body: string } {
  const cleaned = String(raw || '')
    .replace(/^---[\s\S]*?---\s*/m, '')
    .replace(/^(?:source|commit|author|license|adapted\s+from|cline)[^\n]*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const firstParagraph = cleaned
    .split(/\n\n+/)
    .map((p) => p.replace(/^#+\s*/, '').trim())
    .find((p) => p.length > 8);
  return {
    summary: (firstParagraph || cleaned).slice(0, 140),
    body: cleaned,
  };
}

export function CapabilitiesPage() {
  const { user } = useAuth();
  const { refreshProjects } = useProjects();
  const { navigate } = useRouter();
  const { notify } = useToast();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState<'skills' | 'plugins'>('skills');
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [plugins, setPlugins] = useState<PluginItem[]>([]);
  const [skillQuery, setSkillQuery] = useState('');
  const deferredSkillQuery = useDeferredValue(skillQuery);
  const [discoveredTools, setDiscoveredTools] = useState<Record<string, Array<{ name: string; description?: string }>>>({});
  const [probingId, setProbingId] = useState('');
  const [pendingDeleteSkill, setPendingDeleteSkill] = useState<SkillItem | null>(null);
  const [pendingDeletePlugin, setPendingDeletePlugin] = useState<PluginItem | null>(null);

  const [skillModal, setSkillModal] = useState(false);
  const [skillName, setSkillName] = useState('');
  const [skillDesc, setSkillDesc] = useState('');
  const [skillSource, setSkillSource] = useState('');

  const [pluginModal, setPluginModal] = useState(false);
  const [plugName, setPlugName] = useState('');
  const [plugUrl, setPlugUrl] = useState('');
  const [plugKey, setPlugKey] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const s = (await api.getSettings()) as { skills?: SkillItem[]; plugins?: PluginItem[] };
      setSkills(s.skills || []);
      setPlugins(s.plugins || []);
    } catch {}
    finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDiscover = async (p: PluginItem) => {
    setProbingId(p.id);
    try {
      const res = await api.discoverPlugin(p.id);
      setDiscoveredTools((prev) => ({ ...prev, [p.id]: res.tools || [] }));
      notify({ tone: 'success', title: `已探测到 ${(res.tools || []).length} 个 MCP 工具` });
    } catch (err) {
      notify({ tone: 'error', title: '探测 MCP 工具失败', description: (err as Error).message });
    } finally {
      setProbingId('');
    }
  };

  const filteredSkills = useMemo(() => {
    const q = deferredSkillQuery.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter((sk) => `${sk.name} ${sk.description} ${sk.source}`.toLowerCase().includes(q));
  }, [skills, deferredSkillQuery]);

  const trySkillInChat = async (sk: SkillItem) => {
    try {
      const proj = await api.createProject({ title: `技能体验 · ${sk.name.slice(0, 14)}` });
      await api.updateRequirements(proj.id, stripSkillFrontmatter(sk.source).body.slice(0, 4000));
      await refreshProjects();
      notify({ tone: 'success', title: `已为新项目挂载「${sk.name}」技能规范` });
      navigate({ page: 'studio', projectId: proj.id, studio: 'chat' });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    }
  };

  return (
    <div className="ms-page">
      <div className="ms-page-head">
        <div className="ms-page-title-lockup">
          <InlineOrbAvatar size={68} elevated initialAction="magic" clickAction="cool" openQuickChat label="能力扩展 AI 顾问" />
          <div>
            <h1>创作技能与扩展</h1>
            <p>一键为小果冻装上不同场景的专业技能包，或接入更多外部工具扩展能力。</p>
          </div>
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="secondary" onClick={() => setPluginModal(true)}>
              <Plug size={15} /> 添加外部扩展
            </Button>
            <Button variant="primary" onClick={() => setSkillModal(true)}>
              <Plus size={15} /> 新建创作技能
            </Button>
          </div>
        )}
      </div>

      <SegmentedTabs
        ariaLabel="切换技能与扩展视图"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'skills', label: '创作技能包', count: skills.length, icon: <Sparkles size={14} /> },
          { value: 'plugins', label: '外部工具扩展', count: plugins.length, icon: <Plug size={14} /> },
        ]}
      />

      {tab === 'skills' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 420 }}>
              <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }} />
              <input
                className="ms-input"
                style={{ paddingLeft: 34 }}
                value={skillQuery}
                onChange={(e) => setSkillQuery(e.target.value)}
                placeholder="搜索技能名称或用途…"
                aria-label="搜索技能"
              />
            </div>
            <span className="ms-hint ms-tabular">共 {filteredSkills.length} / {skills.length} 项技能</span>
          </div>
        {loading ? (
          <div className="ms-card ms-card-pad" style={{ textAlign: 'center' }}>
            <span className="ms-hint">正在加载技能与扩展能力…</span>
          </div>
        ) : filteredSkills.length === 0 ? (
          <EmptyState icon={<Blocks size={32} />} title="暂无匹配的技能" description="尝试清空搜索词，或由管理员创建新技能指令供团队调用。" />
        ) : (
          <div className="gd-library-results gd-skills" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 310px), 1fr))', gap: 16 }}>
            {filteredSkills.map((sk) => {
              const parsed = stripSkillFrontmatter(sk.source);
              return (
              <article key={sk.id} data-removing={pendingDeleteSkill?.id === sk.id || undefined}
                className="ms-card ms-cv-card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <h2 style={{ margin: 0, fontSize: '1.02rem', lineHeight: 1.35 }}>{sk.name}</h2>
                  {isAdmin && (
                    <RowActionMenu
                      ariaLabel={`技能操作：${sk.name}`}
                      actions={[
                        {
                          id: 'try',
                          label: '在对话中试用',
                          icon: <MessageSquare size={14} />,
                          onSelect: () => trySkillInChat(sk),
                        },
                        {
                          id: 'delete',
                          label: '删除技能',
                          icon: <Trash2 size={14} />,
                          danger: true,
                          dividerBefore: true,
                          onSelect: () => setPendingDeleteSkill(sk),
                        },
                      ]}
                    />
                  )}
                </div>
                <p className="ms-hint" style={{ margin: 0, lineHeight: 1.55, flex: 1 }}>
                  {sk.description || parsed.summary || '在对话中挂载后可自动引导小果冻遵循该专业流程。'}
                </p>
                <details style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 600, userSelect: 'none' }}>查看完整指令说明</summary>
                  <pre
                    tabIndex={0}
                    aria-label={`${sk.name} 技能指令正文`}
                    style={{ margin: '8px 0 0', padding: 10, borderRadius: 10, background: 'var(--bg-subtle)', fontSize: '0.76rem', maxHeight: 160, overflow: 'auto', whiteSpace: 'pre-wrap' }}
                  >
                    {parsed.body}
                  </pre>
                </details>
                <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 4 }}>
                  <Button size="sm" variant="secondary" onClick={() => trySkillInChat(sk)}>
                    <MessageSquare size={13} /> 在对话中试用
                  </Button>
                </div>
              </article>
              );
            })}
          </div>
        )}
        </div>
      ) : loading ? (
        <div className="ms-card ms-card-pad" style={{ textAlign: 'center' }}>
          <span className="ms-hint">正在加载扩展服务列表…</span>
        </div>
      ) : plugins.length === 0 ? (
        <EmptyState
          icon={<Blocks size={32} />}
          title="暂未接入外部工具服务"
          description="管理员可点击右上角新增外部扩展服务，接入后小果冻即可直接调用更多外部工具。"
        />
      ) : (
        <div className="gd-library-results gd-plugins" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {plugins.map((p) => {
            const tools = discoveredTools[p.id];
            return (
              <div key={p.id} className="ms-card ms-card-pad" aria-busy={probingId === p.id}
                data-removing={pendingDeletePlugin?.id === p.id || undefined}
                style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: '1rem' }}>{p.name}</strong>
                      <Badge tone={p.url.startsWith('builtin:') ? 'brand' : 'info'}>
                        {p.url.startsWith('builtin:') ? '内置核心' : 'MCP 服务'}
                      </Badge>
                      {p.hasKey && <Badge tone="success">已鉴权</Badge>}
                    </div>
                    <div className="ms-hint" style={{ marginTop: 4 }}>{p.url}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {isAdmin && (
                      <Button size="sm" variant="secondary" disabled={probingId === p.id} onClick={() => handleDiscover(p)}>
                        <RefreshCw size={14} /> {probingId === p.id ? '探测中…' : '在线探测 MCP 工具'}
                      </Button>
                    )}
                    {isAdmin && !p.url.startsWith('builtin:') && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setPendingDeletePlugin(p)}
                      >
                        删除
                      </Button>
                    )}
                  </div>
                </div>
                {tools && (
                  <div className="gd-discovered-tools" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 220px), 1fr))', gap: 8 }}>
                    {tools.map((tool) => (
                      <div key={tool.name} className="ms-card" style={{ padding: 10, background: 'var(--bg-subtle)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.84rem' }}>
                          <Terminal size={13} style={{ color: 'var(--brand)' }} /> {tool.name}
                        </div>
                        <div className="ms-hint" style={{ marginTop: 4 }}>{tool.description || '无描述'}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Skill Studio Modal */}
      <Modal open={skillModal} onOpenChange={setSkillModal} title="Skill Studio · 编写新技能" wide>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.createSkill({ name: skillName, description: skillDesc, source: skillSource });
              setSkillModal(false);
              setSkillName('');
              setSkillDesc('');
              setSkillSource('');
              notify({ tone: 'success', title: '技能已发布到工作台' });
              load();
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div className="ms-field">
            <label className="ms-label" htmlFor="sk-name">技能名称</label>
            <input id="sk-name" className="ms-input" required value={skillName} onChange={(e) => setSkillName(e.target.value)} placeholder="例如：商业海报文案专家" />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="sk-desc">简要说明</label>
            <input id="sk-desc" className="ms-input" value={skillDesc} onChange={(e) => setSkillDesc(e.target.value)} />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="sk-src">Markdown 技能指令正文</label>
            <textarea id="sk-src" className="ms-textarea" style={{ minBlockSize: 180, fontFamily: 'var(--font-mono)' }} required value={skillSource} onChange={(e) => setSkillSource(e.target.value)} placeholder="# 目标&#10;输出符合品牌调性的多版本主视觉标语与画面建议…" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setSkillModal(false)}>取消</Button>
            <Button type="submit" variant="primary">保存并启用技能</Button>
          </div>
        </form>
      </Modal>

      {/* Add MCP Plugin Modal */}
      <Modal open={pluginModal} onOpenChange={setPluginModal} title="接入外部 MCP 服务">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.createPlugin({ name: plugName, url: plugUrl, apiKey: plugKey || undefined });
              setPluginModal(false);
              setPlugName('');
              setPlugUrl('');
              setPlugKey('');
              notify({ tone: 'success', title: 'MCP 插件已接入' });
              load();
            } catch (err) {
              notify({ tone: 'error', title: (err as Error).message });
            }
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div className="ms-field">
            <label className="ms-label" htmlFor="pl-name">插件显示名称</label>
            <input id="pl-name" className="ms-input" required value={plugName} onChange={(e) => setPlugName(e.target.value)} placeholder="例如：企业知识库检索" />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="pl-url">MCP HTTP/SSE 端点地址</label>
            <input id="pl-url" className="ms-input" required value={plugUrl} onChange={(e) => setPlugUrl(e.target.value)} placeholder="https://mcp.example.com/sse" />
          </div>
          <div className="ms-field">
            <label className="ms-label" htmlFor="pl-key">鉴权 Token（选填，将 AES-256 加密存储）</label>
            <input id="pl-key" className="ms-input" type="password" value={plugKey} onChange={(e) => setPlugKey(e.target.value)} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setPluginModal(false)}>取消</Button>
            <Button type="submit" variant="primary">接入并保存</Button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={Boolean(pendingDeleteSkill)}
        onOpenChange={(v) => { if (!v) setPendingDeleteSkill(null); }}
        title="确认移除技能"
        description={`确定删除技能「${pendingDeleteSkill?.name || ''}」吗？删除后团队成员将无法在对话中选择该技能。`}
        confirmLabel="确认删除"
        danger
        onConfirm={async () => {
          if (!pendingDeleteSkill) return;
          await api.deleteSkill(pendingDeleteSkill.id);
          notify({ tone: 'success', title: '技能已移除' });
          setPendingDeleteSkill(null);
          await load();
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDeletePlugin)}
        onOpenChange={(v) => { if (!v) setPendingDeletePlugin(null); }}
        title="确认断开 MCP 插件"
        description={`确定移除插件「${pendingDeletePlugin?.name || ''}」并清除其加密鉴权信息吗？`}
        confirmLabel="断开并删除"
        danger
        onConfirm={async () => {
          if (!pendingDeletePlugin) return;
          await api.deletePlugin(pendingDeletePlugin.id);
          notify({ tone: 'success', title: '插件已断开' });
          setPendingDeletePlugin(null);
          await load();
        }}
      />
    </div>
  );
}
