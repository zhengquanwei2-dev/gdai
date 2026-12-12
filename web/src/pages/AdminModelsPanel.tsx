import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Code2,
  Edit3,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  Plus,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import { api } from '../core/api';
import { useAuth, useNotifications, useToast } from '../core/store';
import { useUnsavedGuard } from '../core/useUnsavedGuard';
import type { ModelRole, ProjectModelSelection, ProviderConfig } from '../core/types';
import { Badge, Button, EmptyState, SegmentedTabs, Switch, formatRelativeTime } from '../ui/Primitives';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';

const ALL_ROLES: ModelRole[] = ['chat', 'coding', 'image', 'speech'];

const CAP_LABELS: Record<ModelRole, string> = {
  chat: '对话',
  coding: '编程',
  image: '生图',
  speech: '配音',
};

const ROLE_META: Array<{
  role: ModelRole;
  title: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    role: 'chat',
    title: '对话默认模型',
    desc: '用于「深度对话工坊」、悬浮 AI 快捷对话窗与工作流智能助手。',
    icon: <MessageSquare size={17} />,
  },
  {
    role: 'coding',
    title: '编程 IDE 默认模型',
    desc: '用于「网页编程 IDE」的前端代码生成、重构与实时预览修复。',
    icon: <Code2 size={17} />,
  },
  {
    role: 'image',
    title: '生图默认模型',
    desc: '用于「图像暗房」的文生图、风格配方与智能遮罩重绘。',
    icon: <ImageIcon size={17} />,
  },
  {
    role: 'speech',
    title: '配音默认模型',
    desc: '用于「多轨配音台」的角色语音合成与情绪配音生成。',
    icon: <Mic size={17} />,
  },
];

const UPSTREAM_PRESETS: Array<{
  name: string;
  adapter: 'openai-compatible' | 'fish-audio';
  baseUrl: string;
  models: string[];
  capabilities: ModelRole[];
}> = [
  {
    name: '通用 AI 中转站 (OneAPI / NewAPI)',
    adapter: 'openai-compatible',
    baseUrl: 'https://your-relay.example.com/v1',
    models: ['gpt-4.1', 'claude-sonnet-4-20250514', 'gpt-image-1'],
    capabilities: ['chat', 'coding', 'image'],
  },
  {
    name: 'OpenAI 官方',
    adapter: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4.1', 'gpt-4o-mini', 'gpt-image-1'],
    capabilities: ['chat', 'coding', 'image'],
  },
  {
    name: 'DeepSeek',
    adapter: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    capabilities: ['chat', 'coding'],
  },
  {
    name: '硅基流动 SiliconFlow',
    adapter: 'openai-compatible',
    baseUrl: 'https://api.siliconflow.cn/v1',
    models: ['Qwen/Qwen2.5-72B-Instruct', 'black-forest-labs/FLUX.1-schnell'],
    capabilities: ['chat', 'coding', 'image'],
  },
  {
    name: 'OpenRouter',
    adapter: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: ['anthropic/claude-3.7-sonnet', 'openai/gpt-4.1'],
    capabilities: ['chat', 'coding'],
  },
  {
    name: 'Fish Audio 语音',
    adapter: 'fish-audio',
    baseUrl: 'https://api.fish.audio',
    models: ['s3-pro'],
    capabilities: ['speech'],
  },
];

export function AdminModelsPanel({
  providers,
  modelDefaults,
  onReload,
}: {
  providers: ProviderConfig[];
  modelDefaults: ProjectModelSelection;
  onReload: () => Promise<void>;
}) {
  const { refreshAll } = useAuth();
  const { refreshNotifications } = useNotifications();
  const { notify } = useToast();

  const [subTab, setSubTab] = useState<'upstream' | 'routing'>('upstream');

  // Scheduled Model Patrol State
  const [patrol, setPatrol] = useState<{
    config: { enabled: boolean; intervalMinutes: number };
    running: boolean;
    lastRunAt: string;
    items: Array<{
      role: ModelRole;
      roleLabel: string;
      status: 'healthy' | 'unhealthy' | 'pending' | 'unconfigured';
      providerId: string;
      providerName: string;
      modelId: string;
      latencyMs: number;
      error: string;
      checkedAt: string;
    }>;
  } | null>(null);
  const [patrolBusy, setPatrolBusy] = useState(false);

  const loadPatrol = async () => {
    try {
      const res = await api.getModelPatrol();
      setPatrol(res);
    } catch {}
  };

  useEffect(() => {
    void loadPatrol();
  }, [providers.length, modelDefaults]);

  const patrolByRole = useMemo(() => {
    const map = new Map<ModelRole, NonNullable<typeof patrol>['items'][number]>();
    for (const item of patrol?.items || []) map.set(item.role, item);
    return map;
  }, [patrol]);

  const unhealthyCount = useMemo(
    () => (patrol?.items || []).filter((i) => i.status === 'unhealthy').length,
    [patrol],
  );

  // Upstream Provider Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  useUnsavedGuard(modalOpen, '上游中转站配置弹窗仍处于编辑状态，确定放弃并离开吗？');
  const [editingProvider, setEditingProvider] = useState<ProviderConfig | null>(null);
  const [provName, setProvName] = useState('');
  const [provAdapter, setProvAdapter] = useState<'openai-compatible' | 'fish-audio'>('openai-compatible');
  const [provBaseUrl, setProvBaseUrl] = useState('');
  const [provProxyUrl, setProvProxyUrl] = useState('');
  const [provKey, setProvKey] = useState('');
  const [clearKey, setClearKey] = useState(false);
  const [provCaps, setProvCaps] = useState<ModelRole[]>(['chat', 'coding']);
  const [provModelsText, setProvModelsText] = useState('');
  const [savingProv, setSavingProv] = useState(false);

  const [busyProvId, setBusyProvId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProviderConfig | null>(null);

  // Web Routing Draft State
  const [draft, setDraft] = useState<ProjectModelSelection>({});
  const [roleSearch, setRoleSearch] = useState<Record<ModelRole, string>>({
    chat: '',
    coding: '',
    image: '',
    speech: '',
  });
  const [savingRouting, setSavingRouting] = useState(false);

  useEffect(() => {
    setDraft({
      chat: modelDefaults.chat || null,
      coding: modelDefaults.coding || null,
      image: modelDefaults.image || null,
      speech: modelDefaults.speech || null,
    });
  }, [modelDefaults]);

  const enabledProviders = useMemo(
    () => providers.filter((p) => p.enabled !== false),
    [providers],
  );

  const configuredRoleCount = useMemo(
    () => ALL_ROLES.filter((r) => Boolean(modelDefaults[r]?.providerId && modelDefaults[r]?.modelId)).length,
    [modelDefaults],
  );

  const boundRolesByProvider = useMemo(() => {
    const map = new Map<string, Array<{ role: ModelRole; modelId: string }>>();
    for (const r of ALL_ROLES) {
      const sel = modelDefaults[r];
      if (!sel?.providerId || !sel.modelId) continue;
      const list = map.get(sel.providerId) || [];
      list.push({ role: r, modelId: sel.modelId });
      map.set(sel.providerId, list);
    }
    return map;
  }, [modelDefaults]);

  const isRoutingDirty = useMemo(() => {
    return ALL_ROLES.some((r) => {
      const a = modelDefaults[r] || null;
      const b = draft[r] || null;
      return (a?.providerId || '') !== (b?.providerId || '') || (a?.modelId || '') !== (b?.modelId || '');
    });
  }, [modelDefaults, draft]);

  const openCreateModal = (preset?: (typeof UPSTREAM_PRESETS)[number]) => {
    setEditingProvider(null);
    setProvName(preset?.name || '');
    setProvAdapter(preset?.adapter || 'openai-compatible');
    setProvBaseUrl(preset?.baseUrl || '');
    setProvProxyUrl('');
    setProvKey('');
    setClearKey(false);
    setProvCaps(preset?.capabilities ? [...preset.capabilities] : ['chat', 'coding']);
    setProvModelsText(preset?.models ? preset.models.join('\n') : '');
    setModalOpen(true);
  };

  const openEditModal = (p: ProviderConfig) => {
    setEditingProvider(p);
    setProvName(p.name);
    setProvAdapter(p.adapter);
    setProvBaseUrl(p.baseUrl);
    setProvProxyUrl(p.proxyUrl || '');
    setProvKey('');
    setClearKey(false);
    setProvCaps(p.capabilities?.length ? [...p.capabilities] : ['chat']);
    setProvModelsText((p.models || []).map((m) => m.id).join('\n'));
    setModalOpen(true);
  };

  const toggleProvCap = (role: ModelRole) => {
    setProvCaps((prev) => {
      if (prev.includes(role)) {
        const next = prev.filter((r) => r !== role);
        return next.length > 0 ? next : prev;
      }
      return [...prev, role];
    });
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProv) return;
    setSavingProv(true);
    try {
      const parsedModelIds = provModelsText
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);

      if (editingProvider) {
        const prevMap = new Map(editingProvider.models.map((m) => [m.id, m]));
        const modelsPayload = parsedModelIds.map((id) => {
          const existing = prevMap.get(id);
          const mergedCaps = Array.from(new Set([...(existing?.capabilities || []), ...provCaps]));
          return { id, name: existing?.name || id, capabilities: mergedCaps };
        });
        const patch: Record<string, unknown> = {
          name: provName.trim(),
          baseUrl: provBaseUrl.trim(),
          proxyUrl: provProxyUrl.trim(),
          capabilities: provCaps,
          models: modelsPayload,
        };
        if (clearKey) patch.clearKey = true;
        else if (provKey.trim()) patch.apiKey = provKey.trim();

        await api.updateProvider(editingProvider.id, patch);
        notify({ tone: 'success', title: `上游中转站「${provName.trim()}」已更新` });
      } else {
        await api.createProvider({
          name: provName.trim(),
          adapter: provAdapter,
          baseUrl: provBaseUrl.trim(),
          proxyUrl: provProxyUrl.trim(),
          apiKey: provKey.trim(),
          capabilities: provCaps,
          models: parsedModelIds,
        });
        notify({ tone: 'success', title: `上游中转站「${provName.trim()}」已接入` });
      }

      setModalOpen(false);
      await onReload();
      await refreshAll();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setSavingProv(false);
    }
  };

  const handleToggleEnabled = async (p: ProviderConfig, nextEnabled: boolean) => {
    setBusyProvId(p.id);
    try {
      await api.updateProvider(p.id, { enabled: nextEnabled });
      notify({ tone: 'info', title: nextEnabled ? `已启用「${p.name}」` : `已停用「${p.name}」` });
      await onReload();
      await refreshAll();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setBusyProvId(null);
    }
  };

  const handleDiscover = async (p: ProviderConfig) => {
    setBusyProvId(p.id);
    try {
      const res = await api.discoverProviderModels(p.id);
      if (res.state === 'ready') {
        notify({ tone: 'success', title: `已从「${p.name}」拉取 ${res.models?.length || 0} 个可用模型` });
      } else {
        notify({ tone: 'warning', title: res.error || '未能自动拉取模型目录，可在编辑中手动填写模型 ID' });
      }
      await onReload();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setBusyProvId(null);
    }
  };

  const handleCheck = async (p: ProviderConfig) => {
    setBusyProvId(p.id);
    try {
      const r = await api.checkProvider(p.id);
      notify({ tone: r.ok ? 'success' : 'warning', title: r.message });
      await onReload();
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setBusyProvId(null);
    }
  };

  const ensureModelSupportsRole = async (providerId: string, modelId: string, role: ModelRole) => {
    const prov = providers.find((p) => p.id === providerId);
    if (!prov) return;
    const targetModel = prov.models.find((m) => m.id === modelId);
    if (targetModel && targetModel.capabilities.includes(role)) return;

    const nextProvCaps = prov.capabilities.includes(role) ? prov.capabilities : [...prov.capabilities, role];
    const nextModels = targetModel
      ? prov.models.map((m) =>
          m.id === modelId ? { id: m.id, name: m.name, capabilities: Array.from(new Set([...m.capabilities, role])) } : { id: m.id, name: m.name, capabilities: m.capabilities },
        )
      : [...prov.models.map((m) => ({ id: m.id, name: m.name, capabilities: m.capabilities })), { id: modelId, name: modelId, capabilities: [role] }];

    await api.updateProvider(prov.id, {
      capabilities: nextProvCaps,
      models: nextModels,
    });
  };

  const saveRoutingRoles = async (rolesToSave: ModelRole[]) => {
    if (savingRouting) return;
    setSavingRouting(true);
    try {
      const patch: ProjectModelSelection = {};
      for (const r of rolesToSave) {
        const sel = draft[r] || null;
        if (sel && sel.providerId && sel.modelId) {
          await ensureModelSupportsRole(sel.providerId, sel.modelId, r);
          patch[r] = { providerId: sel.providerId, modelId: sel.modelId };
        } else {
          patch[r] = null;
        }
      }
      await api.updateModelDefaults(patch);
      await onReload();
      await refreshAll();
      notify({
        tone: 'success',
        title: rolesToSave.length === 1 ? `已更新${CAP_LABELS[rolesToSave[0]]}默认模型` : '全站网页模型调用配置已保存生效',
      });
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setSavingRouting(false);
    }
  };

  const updateDraftProvider = (role: ModelRole, nextProviderId: string) => {
    if (!nextProviderId) {
      setDraft((prev) => ({ ...prev, [role]: null }));
      return;
    }
    const prov = enabledProviders.find((p) => p.id === nextProviderId);
    const matching = prov?.models.find((m) => m.capabilities.includes(role)) || prov?.models[0];
    setDraft((prev) => ({
      ...prev,
      [role]: matching ? { providerId: nextProviderId, modelId: matching.id } : { providerId: nextProviderId, modelId: '' },
    }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Two-Panel Overview Bar */}
      <div
        className="ms-card"
        style={{
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <SegmentedTabs
          ariaLabel="切换模型配置板块"
          value={subTab}
          onChange={setSubTab}
          options={[
            { value: 'upstream', label: '上游模型配置（AI 中转站）', icon: <Server size={14} />, count: providers.length },
            { value: 'routing', label: '网页内模型调用配置', icon: <Sliders size={14} />, count: configuredRoleCount },
          ]}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Badge tone={enabledProviders.length > 0 ? 'success' : 'warning'}>
            已启用中转站 {enabledProviders.length}/{providers.length}
          </Badge>
          <Badge tone={configuredRoleCount === 4 ? 'success' : 'brand'}>
            默认调用 {configuredRoleCount}/4
          </Badge>
          {patrol && (
            <Badge tone={unhealthyCount > 0 ? 'danger' : 'success'}>
              {unhealthyCount > 0 ? `巡查异常 ${unhealthyCount} 项` : '定时巡查正常'}
            </Badge>
          )}
        </div>
      </div>

      {/* PANEL 1: UPSTREAM AI RELAYS / PROVIDERS */}
      {subTab === 'upstream' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, flex: '1 1 320px' }}>
              <span className="ms-hint">
                统一接入各类 AI 中转站（OneAPI / NewAPI / 硅基流动 / OpenRouter 等）与语音接口；接入后即可在「网页内模型调用配置」中按工坊分配默认模型。
              </span>
              <div className="ms-chip-rail">
                {UPSTREAM_PRESETS.map((pr) => (
                  <button
                    key={pr.name}
                    type="button"
                    className="ms-chip"
                    onClick={() => openCreateModal(pr)}
                  >
                    + {pr.name}
                  </button>
                ))}
              </div>
            </div>
            <Button variant="primary" onClick={() => openCreateModal()}>
              <Plus size={15} /> 接入上游中转站
            </Button>
          </div>

          {providers.length === 0 ? (
            <EmptyState
              icon={<Server size={32} />}
              title="尚未接入任何上游 AI 中转站"
              description="点击上方快捷预设或「接入上游中转站」，填写 Base URL 与 API Key 后即可拉取模型列表。"
              action={
                <Button variant="primary" onClick={() => openCreateModal(UPSTREAM_PRESETS[0])}>
                  <Plus size={15} /> 接入第一个中转站
                </Button>
              }
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', gap: 14 }}>
              {providers.map((p) => {
                const boundRoles = boundRolesByProvider.get(p.id) || [];
                const isBusy = busyProvId === p.id;
                return (
                  <article
                    key={p.id}
                    className="ms-card ms-card-pad admin-model-card"
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                      opacity: p.enabled === false ? 0.68 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ fontSize: '0.98rem', display: 'block', overflowWrap: 'anywhere' }}>
                          {p.name}
                        </strong>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                          <Badge tone={p.hasKey ? 'success' : 'warning'}>{p.hasKey ? '已配密钥' : '未配密钥'}</Badge>
                          <Badge>{p.adapter === 'fish-audio' ? 'Fish Audio' : 'OpenAI 兼容'}</Badge>
                          <Badge>{p.models.length} 个模型</Badge>
                        </div>
                      </div>
                      <div style={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
                        <Switch
                          label="启用"
                          checked={p.enabled !== false}
                          disabled={isBusy}
                          onCheckedChange={(v) => handleToggleEnabled(p, v)}
                        />
                      </div>
                    </div>

                    <div className="ms-hint" style={{ wordBreak: 'break-all', fontSize: '0.78rem' }}>
                      {p.baseUrl}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {p.capabilities.map((c) => (
                        <Badge key={c} tone="brand">
                          {CAP_LABELS[c] || c}
                        </Badge>
                      ))}
                      {boundRoles.map((b) => (
                        <Badge key={`${b.role}-${b.modelId}`} tone="success">
                          <CheckCircle2 size={11} /> {CAP_LABELS[b.role]}默认
                        </Badge>
                      ))}
                    </div>

                    {p.models.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {p.models.slice(0, 5).map((m) => (
                          <span
                            key={m.id}
                            style={{
                              fontSize: '0.72rem',
                              padding: '2px 7px',
                              borderRadius: 6,
                              background: 'var(--bg-subtle)',
                              color: 'var(--ink-secondary)',
                              fontFamily: 'var(--font-mono)',
                            }}
                          >
                            {m.id}
                          </span>
                        ))}
                        {p.models.length > 5 && (
                          <span className="ms-hint" style={{ fontSize: '0.72rem', alignSelf: 'center' }}>
                            +{p.models.length - 5}
                          </span>
                        )}
                      </div>
                    )}

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap', alignItems: 'center', marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border-hairline)' }}>
                      <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => openEditModal(p)}>
                        <Edit3 size={13} /> 编辑
                      </Button>
                      <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => handleDiscover(p)}>
                        <RefreshCw size={13} /> 拉取
                      </Button>
                      <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => handleCheck(p)}>
                        <Activity size={13} /> 探测
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        style={{ marginInlineStart: 'auto' }}
                        disabled={isBusy}
                        onClick={() => setPendingDelete(p)}
                      >
                        <Trash2 size={13} /> 删除
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* PANEL 2: WEB STUDIO DEFAULT MODEL ROUTING */}
      {subTab === 'routing' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Scheduled Model Health Patrol Strip */}
          {patrol && (
            <div
              className="ms-card"
              style={{
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
                background: unhealthyCount > 0 ? 'var(--danger-soft)' : 'var(--bg-subtle)',
                borderColor: unhealthyCount > 0 ? 'var(--danger)' : 'var(--border-hairline)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 280px' }}>
                {unhealthyCount > 0 ? (
                  <AlertTriangle size={18} style={{ color: 'var(--danger)', flexShrink: 0 }} />
                ) : (
                  <ShieldCheck size={18} style={{ color: 'var(--brand)', flexShrink: 0 }} />
                )}
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: '0.88rem', display: 'block' }}>
                    模型定时巡查与异常站内信提醒
                    {unhealthyCount > 0 && `（当前 ${unhealthyCount} 项异常，已推送站内信）`}
                  </strong>
                  <span className="ms-hint" style={{ fontSize: '0.76rem' }}>
                    自动检测各默认模型连通性，发生 502/超时/鉴权异常时立刻站内信提醒用户，恢复后自动通知。
                    {patrol.lastRunAt ? ` 最近巡查：${formatRelativeTime(patrol.lastRunAt)}` : ''}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <Switch
                  label="定时巡查"
                  checked={patrol.config.enabled}
                  disabled={patrolBusy}
                  onCheckedChange={async (enabled) => {
                    setPatrolBusy(true);
                    try {
                      const next = await api.updateModelPatrol({ enabled });
                      setPatrol(next);
                      notify({ tone: 'info', title: enabled ? '已开启模型定时巡查' : '已暂停模型定时巡查' });
                    } catch (err) {
                      notify({ tone: 'error', title: (err as Error).message });
                    } finally {
                      setPatrolBusy(false);
                    }
                  }}
                />
                <select
                  className="ms-select"
                  aria-label="定时巡查间隔"
                  style={{ width: 'auto', minWidth: 112 }}
                  disabled={patrolBusy || !patrol.config.enabled}
                  value={patrol.config.intervalMinutes}
                  onChange={async (e) => {
                    const intervalMinutes = Number(e.target.value);
                    setPatrolBusy(true);
                    try {
                      const next = await api.updateModelPatrol({ intervalMinutes });
                      setPatrol(next);
                      notify({ tone: 'success', title: `巡查周期已调整为每 ${intervalMinutes} 分钟` });
                    } catch (err) {
                      notify({ tone: 'error', title: (err as Error).message });
                    } finally {
                      setPatrolBusy(false);
                    }
                  }}
                >
                  <option value={5}>每 5 分钟</option>
                  <option value={10}>每 10 分钟</option>
                  <option value={30}>每 30 分钟</option>
                  <option value={60}>每 60 分钟</option>
                </select>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={patrolBusy || patrol.running}
                  onClick={async () => {
                    setPatrolBusy(true);
                    try {
                      const next = await api.runModelPatrol();
                      setPatrol(next);
                      await refreshNotifications();
                      const bad = next.items.filter((i) => i.status === 'unhealthy').length;
                      notify({
                        tone: bad > 0 ? 'warning' : 'success',
                        title: bad > 0 ? `巡查完成：发现 ${bad} 项模型异常，已发送站内信提醒` : '巡查完成：所有已配置默认模型均健康可用',
                      });
                    } catch (err) {
                      notify({ tone: 'error', title: (err as Error).message });
                    } finally {
                      setPatrolBusy(false);
                    }
                  }}
                >
                  <RefreshCw size={13} /> {patrolBusy || patrol.running ? '巡查中…' : '立即巡查'}
                </Button>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span className="ms-hint">
              为不同创作场景指定全站默认调用的上游中转站与模型（保存后立即对新建项目与默认请求生效；用户开启个人 BYOK 时优先走个人密钥）。
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button variant="secondary" onClick={() => setSubTab('upstream')}>
                <Server size={14} /> 管理上游中转站
              </Button>
              <Button
                variant="primary"
                disabled={savingRouting || !isRoutingDirty}
                onClick={() => saveRoutingRoles(ALL_ROLES)}
              >
                <Save size={14} /> {savingRouting ? '保存中…' : '保存全部调用配置'}
              </Button>
            </div>
          </div>

          {enabledProviders.length === 0 ? (
            <EmptyState
              icon={<Sliders size={32} />}
              title="请先在「上游模型配置」中接入并启用至少一个中转站"
              description="只有处于启用状态的上游中转站才会出现在此处的模型路由选项中。"
              action={
                <Button variant="primary" onClick={() => setSubTab('upstream')}>
                  前往上游模型配置
                </Button>
              }
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: 14 }}>
              {ROLE_META.map(({ role, title, desc, icon }) => {
                const currentSel = draft[role] || null;
                const savedSel = modelDefaults[role] || null;
                const selectedProv = enabledProviders.find((p) => p.id === currentSel?.providerId) || null;
                const q = roleSearch[role].trim().toLowerCase();
                const allModels = selectedProv?.models || [];
                const filteredModels = q
                  ? allModels.filter((m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
                  : allModels;
                const matchingModels = filteredModels.filter((m) => m.capabilities.includes(role));
                const otherModels = filteredModels.filter((m) => !m.capabilities.includes(role));
                const isSlotDirty =
                  (savedSel?.providerId || '') !== (currentSel?.providerId || '') ||
                  (savedSel?.modelId || '') !== (currentSel?.modelId || '');
                const isConfigured = Boolean(savedSel?.providerId && savedSel?.modelId);
                const patrolItem = patrolByRole.get(role);

                return (
                  <section
                    key={role}
                    className="ms-card ms-card-pad admin-model-card"
                    aria-label={title}
                    style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            background: 'var(--brand-soft)',
                            color: 'var(--brand)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          {icon}
                        </span>
                        <div>
                          <strong style={{ fontSize: '0.96rem', display: 'block' }}>{title}</strong>
                          <span className="ms-hint" style={{ fontSize: '0.76rem' }}>{desc}</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
                        <Badge tone={isConfigured ? 'success' : 'warning'}>
                          {isConfigured ? '已配置' : '未配置'}
                        </Badge>
                        {patrolItem?.status === 'healthy' && (
                          <Badge tone="success">巡查正常 · {patrolItem.latencyMs}ms</Badge>
                        )}
                        {patrolItem?.status === 'unhealthy' && (
                          <Badge tone="danger">巡查异常</Badge>
                        )}
                      </div>
                    </div>

                    {patrolItem?.status === 'unhealthy' && patrolItem.error && (
                      <div
                        role="alert"
                        style={{
                          padding: '8px 10px',
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--danger-soft)',
                          color: 'var(--danger)',
                          fontSize: '0.78rem',
                          lineHeight: 1.45,
                        }}
                      >
                        巡查异常：{patrolItem.error}
                      </div>
                    )}

                    <div className="ms-field">
                      <label className="ms-label" htmlFor={`route-prov-${role}`}>
                        上游中转站 / 服务商
                      </label>
                      <select
                        id={`route-prov-${role}`}
                        className="ms-select"
                        value={currentSel?.providerId || ''}
                        onChange={(e) => updateDraftProvider(role, e.target.value)}
                      >
                        <option value="">— 不设置默认（留空）—</option>
                        {enabledProviders.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}（{p.models.length} 个模型{p.hasKey ? '' : ' · 未配密钥'}）
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedProv && (
                      <div className="ms-field">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <label className="ms-label" htmlFor={`route-model-${role}`} style={{ margin: 0 }}>
                            具体调用模型
                          </label>
                          {allModels.length > 12 && (
                            <input
                              className="ms-input"
                              style={{ width: 170, height: 28, fontSize: '0.76rem', padding: '0 8px' }}
                              placeholder="筛选模型 ID…"
                              aria-label={`筛选${title}的模型`}
                              value={roleSearch[role]}
                              onChange={(e) => setRoleSearch((prev) => ({ ...prev, [role]: e.target.value }))}
                            />
                          )}
                        </div>

                        {allModels.length === 0 ? (
                          <div className="ms-hint" style={{ fontSize: '0.8rem', padding: '8px 0' }}>
                            该中转站暂无已登记模型，请先前往「上游模型配置」点击「拉取模型」或手动填写模型 ID。
                          </div>
                        ) : (
                          <select
                            id={`route-model-${role}`}
                            className="ms-select"
                            value={currentSel?.modelId || ''}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                [role]: e.target.value ? { providerId: selectedProv.id, modelId: e.target.value } : null,
                              }))
                            }
                          >
                            <option value="">请选择调用模型…</option>
                            {matchingModels.length > 0 && (
                              <optgroup label={`已启用「${CAP_LABELS[role]}」用途`}>
                                {matchingModels.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.id}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            {otherModels.length > 0 && (
                              <optgroup label="其他模型（保存时自动启用此用途）">
                                {otherModels.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.id}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                        )}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        marginTop: 'auto',
                        paddingTop: 8,
                        borderTop: '1px solid var(--border-hairline)',
                      }}
                    >
                      <span className="ms-hint" style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {savedSel?.modelId ? `当前生效：${savedSel.modelId}` : '当前未指定默认模型'}
                      </span>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                        {currentSel && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={savingRouting}
                            onClick={() => setDraft((prev) => ({ ...prev, [role]: null }))}
                          >
                            清空
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant={isSlotDirty ? 'primary' : 'secondary'}
                          disabled={savingRouting || !isSlotDirty || (Boolean(currentSel?.providerId) && !currentSel?.modelId)}
                          onClick={() => saveRoutingRoles([role])}
                        >
                          <Save size={13} /> 保存
                        </Button>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Upstream Provider Modal */}
      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingProvider ? `编辑上游中转站 · ${editingProvider.name}` : '接入上游 AI 中转站'}
        description="API Key 将通过 AES-256 加密落盘；支持任何 OpenAI 兼容中转站或 Fish Audio 语音接口。"
      >
        <form onSubmit={handleSaveProvider} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="ms-field">
            <label className="ms-label" htmlFor="up-name">中转站 / 服务商名称</label>
            <input
              id="up-name"
              className="ms-input"
              required
              value={provName}
              onChange={(e) => setProvName(e.target.value)}
              placeholder="例如：自建 NewAPI 中转站"
            />
          </div>

          <div className="ms-field">
            <label className="ms-label" htmlFor="up-adapter">接口协议</label>
            <select
              id="up-adapter"
              className="ms-select"
              disabled={Boolean(editingProvider)}
              value={provAdapter}
              onChange={(e) => {
                const next = e.target.value as 'openai-compatible' | 'fish-audio';
                setProvAdapter(next);
                if (next === 'fish-audio') setProvCaps(['speech']);
              }}
            >
              <option value="openai-compatible">OpenAI 兼容（对话 / 编程 / 生图通用中转）</option>
              <option value="fish-audio">Fish Audio 语音合成</option>
            </select>
          </div>

          <div className="ms-field">
            <label className="ms-label" htmlFor="up-url">上游 API 地址（Base URL）</label>
            <input
              id="up-url"
              className="ms-input"
              type="url"
              autoComplete="off"
              spellCheck={false}
              required
              value={provBaseUrl}
              onChange={(e) => setProvBaseUrl(e.target.value)}
              placeholder="https://api.example.com/v1"
            />
          </div>

          <div className="ms-field">
            <label className="ms-label" htmlFor="up-key">
              API Key {editingProvider?.hasKey ? '（留空保持已加密的原密钥不变）' : '（AES-256 加密存储）'}
            </label>
            <input
              id="up-key"
              className="ms-input"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={provKey}
              onChange={(e) => {
                setProvKey(e.target.value);
                if (e.target.value) setClearKey(false);
              }}
              placeholder={editingProvider?.hasKey ? '已配置密钥；如需更换请填写新 Key' : 'sk-…'}
            />
            {editingProvider?.hasKey && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--ink-secondary)', cursor: 'pointer', marginTop: 4 }}>
                <input type="checkbox" checked={clearKey} onChange={(e) => setClearKey(e.target.checked)} />
                清空已保存的密钥
              </label>
            )}
          </div>

          <div className="ms-field">
            <label className="ms-label" htmlFor="up-proxy">出站代理地址（可选）</label>
            <input
              id="up-proxy"
              className="ms-input"
              autoComplete="off"
              spellCheck={false}
              value={provProxyUrl}
              onChange={(e) => setProvProxyUrl(e.target.value)}
              placeholder="留空直连，例如 http://127.0.0.1:7890"
            />
          </div>

          <div className="ms-field">
            <span className="ms-label">支持创作用途（可多选）</span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {ALL_ROLES.map((role) => {
                const active = provCaps.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    className={`ms-chip ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => toggleProvCap(role)}
                  >
                    {CAP_LABELS[role]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ms-field">
            <label className="ms-label" htmlFor="up-models">模型 ID 列表（每行一个，保存后也可点「拉取模型」自动同步）</label>
            <textarea
              id="up-models"
              className="ms-textarea"
              rows={4}
              value={provModelsText}
              onChange={(e) => setProvModelsText(e.target.value)}
              placeholder={'gpt-4.1\nclaude-sonnet-4-20250514\ngpt-image-1'}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>取消</Button>
            <Button type="submit" variant="primary" disabled={savingProv}>
              {savingProv ? '保存中…' : editingProvider ? '保存修改' : '确认接入'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(v) => {
          if (!v) setPendingDelete(null);
        }}
        title="确认删除上游模型服务商"
        description={`确定移除上游中转站「${pendingDelete?.name || ''}」及其加密 API 密钥吗？绑定到该服务商的默认模型会被清空。`}
        confirmLabel="确认删除"
        danger
        onConfirm={async () => {
          if (!pendingDelete) return;
          await api.deleteProvider(pendingDelete.id);
          notify({ tone: 'success', title: '上游服务商已删除' });
          setPendingDelete(null);
          await onReload();
          await refreshAll();
        }}
      />
    </div>
  );
}
