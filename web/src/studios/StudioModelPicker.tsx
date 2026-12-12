import React, { useEffect, useMemo, useState } from 'react';
import { Cpu } from 'lucide-react';
import { api } from '../core/api';
import { useCapabilities, useToast } from '../core/store';
import type { ProjectDetail, ProjectModelSelection, ProviderConfig } from '../core/types';

export type ModelRoleKey = 'chat' | 'coding' | 'image' | 'speech';

const ROLE_LABELS: Record<ModelRoleKey, string> = {
  chat: '对话模型',
  coding: '编程模型',
  image: '生图模型',
  speech: '配音模型',
};

const NON_TEXT_MODEL_RE = /(image|flux|dall-?e|midjourney|sdxl|stable-diffusion|imagen|ideogram|kolors|recraft|tts|speech|whisper|audio|embedding|rerank|moderation)/i;
const NON_IMAGE_MODEL_RE = /(tts|whisper|embedding|rerank|moderation|speech)/i;

function isModelCompatibleWithRole(role: ModelRoleKey, modelId: string, capabilities?: string[]): boolean {
  const hasExplicitCaps = Array.isArray(capabilities) && capabilities.length > 0;
  if (hasExplicitCaps && !capabilities.includes(role)) return false;
  if (role === 'chat' || role === 'coding') {
    if (NON_TEXT_MODEL_RE.test(modelId)) return false;
  } else if (role === 'image') {
    if (NON_IMAGE_MODEL_RE.test(modelId)) return false;
  }
  return true;
}

function cleanModelDisplayName(rawModelId: string): string {
  const base = rawModelId
    .split('/')
    .pop()!
    .replace(/-(url|flare|sunburst|preview|latest|exp|beta|alpha|online|free)$/gi, '')
    .replace(/^(models\/)/i, '')
    .trim();
  if (!base) return rawModelId;
  if (/gpt-?4o-?mini/i.test(base)) return '全能轻快版 (GPT-4o Mini)';
  if (/gpt-?4o/i.test(base)) return '全能旗舰版 (GPT-4o)';
  if (/gpt-?5/i.test(base)) return '旗舰推理版 (GPT-5)';
  if (/claude.*sonnet/i.test(base)) return '细腻写作与编程 (Claude Sonnet)';
  if (/claude.*haiku/i.test(base)) return '极速轻量 (Claude Haiku)';
  if (/claude.*opus/i.test(base)) return '顶级深度创作 (Claude Opus)';
  if (/deepseek.*(r1|reason)/i.test(base)) return '深度思考 (DeepSeek R1)';
  if (/deepseek/i.test(base)) return '中文全能 (DeepSeek)';
  if (/gemini.*pro/i.test(base)) return '长文多模态旗舰 (Gemini Pro)';
  if (/gemini.*flash/i.test(base)) return '极速响应 (Gemini Flash)';
  if (/qwen/i.test(base)) return '中文高性价比 (通义千问)';
  if (/flux/i.test(base)) return '商业大片精绘 (Flux)';
  if (/gpt-?image/i.test(base)) return '文字海报精准画 (GPT Image)';
  if (/imagen/i.test(base)) return '电影级光影画质 (Imagen)';
  if (/gemini.*image/i.test(rawModelId)) return '创意多图精绘 (Gemini Image)';
  if (/s3|fish/i.test(base)) return '高保真情感配音 (Fish)';
  return base;
}

function classifyModelGroup(role: ModelRoleKey, modelId: string): string {
  if (role === 'image') {
    if (/(pro|ultra|max|gpt-image|flux|imagen)/i.test(modelId)) return '旗舰商业出图';
    if (/(flash|fast|schnell|lite|mini|turbo)/i.test(modelId)) return '极速灵感出图';
    return '更多画风模型';
  }
  if (role === 'speech') {
    return '可用配音引擎';
  }
  if (/(r1|reason|think|o1|o3|o4|opus|pro|sonnet|gpt-5)/i.test(modelId)) return '深度思考与创作';
  if (/(flash|mini|haiku|lite|nano|turbo|fast|4o)/i.test(modelId)) return '日常快速响应';
  return '更多可用模型';
}

let providersCache: { at: number; items: ProviderConfig[] } | null = null;
let providersInFlight: Promise<ProviderConfig[]> | null = null;

export function invalidateProvidersCache() {
  providersCache = null;
}

export async function fetchCachedProviders(force = false): Promise<ProviderConfig[]> {
  if (!force && providersCache && Date.now() - providersCache.at < 30_000) {
    return providersCache.items;
  }
  if (!force && providersInFlight) return providersInFlight;
  providersInFlight = api
    .listProviders()
    .then((res) => {
      const items = res.providers || [];
      providersCache = { at: Date.now(), items };
      return items;
    })
    .catch(() => providersCache?.items || [])
    .finally(() => {
      providersInFlight = null;
    });
  return providersInFlight;
}

export interface ResolvedRoleModel {
  provider: ProviderConfig | null;
  providerId: string;
  modelId: string;
  adapter: string;
}

export function resolveRoleModel(
  role: ModelRoleKey,
  providers: ProviderConfig[],
  projectSelection?: ProjectModelSelection,
  defaults?: ProjectModelSelection,
): ResolvedRoleModel {
  const pref = projectSelection?.[role] || defaults?.[role] || null;
  const enabled = providers.filter((p) => p.enabled !== false);
  if (pref?.providerId) {
    const match = enabled.find((p) => p.id === pref.providerId);
    if (match) {
      const modelId = pref.modelId || match.models?.[0]?.id || '';
      return { provider: match, providerId: match.id, modelId, adapter: match.adapter };
    }
  }
  for (const p of enabled) {
    const m = (p.models || []).find((x) => x.capabilities?.includes(role));
    if (m) {
      return { provider: p, providerId: p.id, modelId: m.id, adapter: p.adapter };
    }
  }
  return { provider: null, providerId: '', modelId: '', adapter: '' };
}

export function useStudioProviders(
  role: ModelRoleKey,
  project: ProjectDetail,
): {
  providers: ProviderConfig[];
  options: Array<{ key: string; providerId: string; providerName: string; adapter: string; modelId: string; label: string; group: string }>;
  current: ResolvedRoleModel;
  loading: boolean;
} {
  const { modelDefaults } = useCapabilities();
  const [providers, setProviders] = useState<ProviderConfig[]>(() => providersCache?.items || []);
  const [loading, setLoading] = useState(!providersCache);

  useEffect(() => {
    let alive = true;
    fetchCachedProviders().then((items) => {
      if (!alive) return;
      setProviders(items);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [project.id]);

  const options = useMemo(() => {
    const raw: Array<{ key: string; providerId: string; providerName: string; adapter: string; modelId: string; baseLabel: string; group: string }> = [];
    for (const p of providers) {
      if (p.enabled === false) continue;
      const roleModels = (p.models || []).filter((m) => isModelCompatibleWithRole(role, m.id, m.capabilities));
      for (const m of roleModels) {
        raw.push({
          key: `${p.id}::${m.id}`,
          providerId: p.id,
          providerName: p.name,
          adapter: p.adapter,
          modelId: m.id,
          baseLabel: cleanModelDisplayName(m.id),
          group: classifyModelGroup(role, m.id),
        });
      }
    }
    const nameCounts = new Map<string, number>();
    return raw.map((item) => {
      const seen = (nameCounts.get(item.baseLabel) || 0) + 1;
      nameCounts.set(item.baseLabel, seen);
      return {
        key: item.key,
        providerId: item.providerId,
        providerName: item.providerName,
        adapter: item.adapter,
        modelId: item.modelId,
        label: seen > 1 ? `${item.baseLabel} · 线路${seen}` : item.baseLabel,
        group: item.group,
      };
    });
  }, [providers, role]);

  const current = useMemo(
    () => resolveRoleModel(role, providers, project.modelSelection, modelDefaults),
    [role, providers, project.modelSelection, modelDefaults],
  );

  return { providers, options, current, loading };
}

export function StudioModelPicker({
  role,
  project,
  onChanged,
  compact = false,
}: {
  role: ModelRoleKey;
  project: ProjectDetail;
  onChanged?: () => void | Promise<void>;
  compact?: boolean;
}) {
  const { notify } = useToast();
  const { modelDefaults } = useCapabilities();
  const { options, current } = useStudioProviders(role, project);
  const [saving, setSaving] = useState(false);

  const groupedOptions = useMemo(() => {
    const map = new Map<string, typeof options>();
    for (const opt of options) {
      const list = map.get(opt.group) || [];
      list.push(opt);
      map.set(opt.group, list);
    }
    return Array.from(map.entries());
  }, [options]);

  if (!options.length) return null;

  const hasCustomProjectSelection = Boolean(project.modelSelection?.[role]?.providerId);
  const currentKey =
    hasCustomProjectSelection && current.providerId && current.modelId
      ? `${current.providerId}::${current.modelId}`
      : '__auto__';

  const handleSelect = async (nextKey: string) => {
    if (saving) return;
    if (nextKey === '__auto__') {
      const fallback = modelDefaults?.[role];
      setSaving(true);
      try {
        await api.updateProjectModelSelection(project.id, {
          [role]: fallback?.providerId ? fallback : { providerId: '', modelId: '' },
        });
        notify({ tone: 'success', title: `${ROLE_LABELS[role]}已恢复为「智能推荐」` });
        await onChanged?.();
      } catch (err) {
        notify({ tone: 'error', title: '恢复智能推荐失败', description: (err as Error).message });
      } finally {
        setSaving(false);
      }
      return;
    }
    const picked = options.find((o) => o.key === nextKey);
    if (!picked) return;
    setSaving(true);
    try {
      await api.updateProjectModelSelection(project.id, {
        [role]: { providerId: picked.providerId, modelId: picked.modelId },
      });
      notify({ tone: 'success', title: `${ROLE_LABELS[role]}已切换为「${picked.label}」` });
      await onChanged?.();
    } catch (err) {
      notify({ tone: 'error', title: '切换模型失败', description: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const selectValue =
    currentKey === '__auto__' || options.some((o) => o.key === currentKey) ? currentKey : '__auto__';

  return (
    <label
      className="ms-model-picker"
      title={`当前项目${ROLE_LABELS[role]}（默认自动选用最合适的模型，也可按需手动切换）`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        maxWidth: compact ? 228 : 284,
        minWidth: 0,
      }}
    >
      <Cpu size={13} aria-hidden="true" style={{ color: 'var(--brand)', flexShrink: 0 }} />
      <select
        className="ms-select"
        aria-label={`选择本项目${ROLE_LABELS[role]}`}
        disabled={saving}
        value={selectValue}
        onChange={(e) => handleSelect(e.target.value)}
        style={{
          width: 'auto',
          maxWidth: compact ? 204 : 256,
          minBlockSize: 30,
          padding: '3px 26px 3px 10px',
          fontSize: '0.78rem',
          fontWeight: 600,
        }}
      >
        <option value="__auto__">✦ 智能推荐（自动选最优）</option>
        {groupedOptions.map(([groupName, groupItems]) => (
          <optgroup key={groupName} label={groupName}>
            {groupItems.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
