import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Download,
  FileText,
  History,
  ImagePlus,
  Link2,
  Play,
  Pause,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { api, request } from '../core/api';
import { useRouter } from '../core/router';
import { copyText } from '../core/clipboard';
import { shareLicenseLabels } from '../ui/ProjectShareDialog';
import { useAudioControl, useAuth, useBilling, useCapabilities, useProjects, useTheme } from '../core/store';
import { CreditQuote, CreditReceipt, useCreditQuote } from '../core/billing';
import { playChime } from '../core/sound';
import type { StudioKind } from '../core/types';
import { SpeechTimeline } from '../studios/speech/SpeechTimeline';
import { DeliverySubmission } from '../ui/SubmissionDialog';
import { ReuseFeedback } from '../showcase/ReuseFeedback';
import { loadShowcaseMedia } from '../showcase/media';
import { migrateGuestDraft } from './quickDraft';
import { startRefinement } from './refinement';
import { scenes } from './scenes';
import { running, useProductionJobs, type Job } from './useProductionJobs';
import {
  basic,
  extractFacts,
  filled,
  oldFacts,
  revise,
  restoreBrief,
  reuse,
  formats,
  imagePath,
  init,
  loadImg,
  names,
  pageSource,
  paint,
  reduced,
  subtitle,
  type Brief,
  type Ratio,
} from './art';
import { trackShowcase, getShowcaseCase, showcaseCases } from '../showcase/catalog';
import './production.css';

type Style = Pick<Brief, 'color' | 'tone' | 'font' | 'voiceId'>;
type Brand = Style & Pick<Brief, 'brand' | 'avoid' | 'logo' | 'audience'> & {
  id: string;
  version: number;
};
type Result = { id: string; name: string; mime: string };
type Version = {
  revision: number;
  createdAt: string;
  brief: Brief;
  outputs: Record<string, Result>;
  stale: string[];
  failed: string[];
  refined?: string;
};
type HistoryItem = Pick<Version, 'revision' | 'createdAt' | 'refined'>;
type Library = {
  brands: Brand[];
  style?: Style | null;
  projects: { id: string; title: string; revision: number }[];
};
type Rights = { canEdit: boolean; canSpend: boolean; dependencies: Record<string, (keyof Brief)[]> };
type Run = Version & Rights & { adopted: boolean; history: HistoryItem[]; jobs: Job[] };
const roles: Record<string, string> = {
  strategy: '策划建议',
  copy: '写主文案',
  social: '写社交文案',
  image: '绘制主图',
  script: '写口播稿',
  voice: '合成配音',
  code: '开发独立网页',
  review: '核对内容',
};
const endpoint = (id: string) => '/api/production/' + id;
const post = <T,>(url: string, body: unknown) => request<T>(url, { method: 'POST', body });
const ratios = Object.keys(formats) as Ratio[];
const mode = (role: string) => {
  if (role === 'voice') return 'speech';
  return role === 'image' || role === 'code' ? role : 'chat';
};
type SaveOptions = { restore?: number; voice?: string; srt?: string };
function cached(key: string) {
  try {
    return JSON.parse(sessionStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
function initial(key: string): Brief {
  const seed = cached(key);
  return seed?.brief ? restoreBrief(seed.brief) : init(seed || {});
}
function FilePreview({ url, name, html }: { url: string; name: string; html: boolean }) {
  const [content, setContent] = useState<string>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw Error();
        return response.text();
      })
      .then(setContent)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [url]);
  if (error) return <p>文件暂时无法读取，请重新打开预览。</p>;
  if (content === undefined) return <p>正在读取文件…</p>;
  return html ? <iframe title={name} sandbox="allow-scripts" data-case-audio="true" srcDoc={content} /> : <p>{content}</p>;
}
function VoicePlayer({ src, title }: { src: string; title: string }) {
  const { playTrack, track, playing, togglePlay } = useAudioControl();
  const active = track?.src === src;
  return (
    <button className="pr-listen" onClick={() => active ? togglePlay() : playTrack({ id: src, src, title })}>
      {active && playing ? <Pause size={15} /> : <Play size={15} />}
      {active && playing ? '暂停配音' : '试听配音'}
    </button>
  );
}
function RoleResult({
  job,
  pid,
  apply,
  stop,
  retry,
  openCode,
}: {
  job: Job;
  pid: string;
  apply: () => void;
  stop: () => void;
  retry: () => void;
  openCode: () => void;
}) {
  const url = job.assetId ? imagePath(pid, job.assetId) : '';
  return (
    <div className="pr-job">
      <div className="pr-row">
        <strong>
          {roles[job.role]} · 第 {job.revision} 版
        </strong>
        <small key={job.state} data-running={running(job)}>{job.message}</small>
      </div>
      <small><CreditReceipt taskId={job.taskId} state={job.state} /></small>
      {running(job) ? (
        <button onClick={stop}>停止任务</button>
      ) : job.state === 'uncertain' ? (
        <p>任务结果待核对，请先查看积分账单和工坊记录。</p>
      ) : job.state !== 'done' ? (
        <button onClick={retry}>重新确认费用并重试</button>
      ) : (
        <>
          {job.role === 'voice' && url && <VoicePlayer src={url} title={`第 ${job.revision} 版配音`} />}
          {job.role === 'image' && url && <img alt="AI 主图" src={url} />}
          {job.text && <p className="pr-result">{job.text}</p>}
          {job.role === 'code' ? (
            <button onClick={openCode}>
              打开网页工坊
            </button>
          ) : (
            ['copy', 'social', 'script', 'image', 'voice'].includes(job.role) && (
              <button onClick={apply}>{job.role === 'voice' ? '加入交付并生成字幕' : '采用此结果'}</button>
            )
          )}
        </>
      )}
    </div>
  );
}

export default function Production({ projectId }: { projectId?: string }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const { refreshProjects } = useProjects();
  const { refreshBilling } = useBilling();
  const { capabilitiesHealth } = useCapabilities();
  const seedKey = 'gdai:production' + (projectId ? ':' + projectId : '');
  const scratchKey = 'gdai:work:' + user?.id + ':' + (projectId || 'new');
  const [brief, setBrief] = useState<Brief>(() => initial(seedKey));
  const [library, setLibrary] = useState<Library>({ brands: [], projects: [] });
  const [adopted, setAdopted] = useState(false);
  const [version, setVersion] = useState<Version>();
  const [{ canEdit, canSpend, dependencies }, setRights] = useState<Rights>({
    canEdit: !projectId,
    canSpend: !projectId,
    dependencies: {},
  });
  const [confirmedFacts, setConfirmedFacts] = useState(false);
  const [shares, setShares] = useState<Awaited<ReturnType<typeof api.listProjectShares>>['shares']>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [ratio, setRatio] = useState<Ratio>('feed');
  const [showPage, setShowPage] = useState(false);
  const [brandKey, setBrandKey] = useState('');
  const [busy, setBusy] = useState('正在读取创作单…');
  const [bootError, setBootError] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [dirty, setDirty] = useState(false);
  const [link, setLink] = useState('');
  const [passcode, setPasscode] = useState('');
  const [license, setLicense] = useState<keyof typeof shareLicenseLabels>('assets');
  const [hero, setHero] = useState<HTMLImageElement>();
  const [media, setMedia] = useState<Awaited<ReturnType<typeof loadShowcaseMedia>>>();
  const mediaRequest = useRef<ReturnType<typeof loadShowcaseMedia> | null>(null);
  const [logo, setLogo] = useState<HTMLImageElement>();
  const [files, setFiles] = useState<{ id: string; name: string; mime: string }[]>([]);
  const [role, setRole] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const { jobs, setJobs, submitJob, stopJob, syncJobs, reconnecting } = useProductionJobs(projectId || '', online);
  const quote = useCreditQuote(mode(role));
  const confirmation = useRef<HTMLDivElement>(null);
  const lastSave = useRef<{ key: string; id: string } | null>(null);
  const [authorizedHero, setAuthorizedHero] = useState('');
  const [previewDelivery, setPreviewDelivery] = useState(false);
  const reuseId = useRef(crypto.randomUUID());
  const pid = useRef(projectId || '');
  const createId = useRef(crypto.randomUUID());
  const canvas = useRef<HTMLCanvasElement>(null);
  const delivery = useRef<HTMLElement>(null);
  const versionNumber = version?.revision || 0;
  const selectable = version ? Object.keys(version.outputs).filter((k) => !version.stale.includes(k)) : [];
  const available = selected.filter((k) => selectable.includes(k));
  const failed = version?.failed || [];
  const retryable = failed.filter((key) => key !== 'srt' || (!dirty && selectable.includes('voice')));
  const caseItem = getShowcaseCase(brief.templateId);
  const scene = scenes[brief.scene] || scenes.campaign;
  const targets = brief.targets || scene.targets;
  const heroUrl = brief.hero ? imagePath(pid.current, brief.hero) : caseItem?.cover || '';
  const { motionPref } = useTheme();
  const pagePreview = useMemo(
    () => showPage ? pageSource(filled(brief), hero, media, motionPref === 'reduced') : '',
    [showPage, brief, hero, media, motionPref],
  );
  const update = (patch: Partial<Brief>) => {
    if (!canEdit) return;
    if ('hero' in patch) setAuthorizedHero('');
    setPreviewDelivery(false);
    setBrief((b) => revise(b, patch));
    setDirty(true);
    setConfirmedFacts(false);
    setLink('');
    setRole('');
    setError('');
    setMessage('');
  };
  const impact =
    version && dirty
      ? Object.keys(version.outputs).filter(
          (key) =>
            dependencies[key]?.some((field) => version.brief[field] !== brief[field]) ||
            (key === 'page' &&
              (brief.templateId === 'opening-invite' || brief.scene === 'story') &&
              version.brief.script !== brief.script),
        )
      : [];
  const conflicts = version && dirty ? oldFacts(version.brief, brief) : [];
  function chooseScene(key: string) {
    if (brief.scene === key) return;
    const preset = scenes[key];
    const patch: Partial<Brief> = {
      scene: key, kind: preset.kind, templateId: '', targets: [...preset.targets],
      authored: brief.authored || [],
    };
    if (!brief.authored?.includes('action')) patch.action = preset.action;
    if (!brief.authored?.includes('items') && caseItem) patch.items = '';
    if (!brief.authored?.includes('copy') && brief.copy === caseItem?.description) patch.copy = '';
    if (!brief.authored?.includes('script') && brief.script === caseItem?.copy.join('\n')) patch.script = '';
    if (brief.color === scene.color && !library.style) patch.color = preset.color;
    if (key === 'game') {
      const sample = showcaseCases.find((item) => item.kind === 'game');
      if (sample) {
        patch.templateId = sample.id;
        if (!brief.authored?.includes('items')) patch.items = sample.copy.join('\n');
        if (!brief.authored?.includes('action')) patch.action = sample.action;
      }
    }
    update(patch);
    setShowPage(['game', 'site'].includes(key));
  }
  function chooseTemplate(id: string) {
    const sample = getShowcaseCase(id);
    if (!sample) {
      update({ templateId: '', items: brief.authored?.includes('items') ? brief.items : '',
        action: brief.authored?.includes('action') ? brief.action : scene.action, authored: brief.authored || [] });
      return;
    }
    const seed = init({ ...sample.seed, items: [...sample.copy] });
    const patch: Partial<Brief> = { templateId: id, kind: seed.kind, authored: brief.authored || [] };
    if (!brief.authored?.includes('items')) patch.items = seed.items;
    if (!brief.authored?.includes('action')) patch.action = seed.action;
    if (!brief.title || brief.title === caseItem?.title) patch.title = seed.title;
    if (!brief.authored?.includes('copy') && (!brief.copy || brief.copy === caseItem?.description)) patch.copy = seed.copy;
    if (!brief.script && sample.kind === 'audio') patch.script = seed.script;
    if (!brief.brand && !library.style && brief.color === scene.color) patch.color = seed.color;
    update(patch);
    setShowPage(true);
  }
  async function refreshShares(id: string) {
    const result = await api.listProjectShares(id);
    setShares(
      result.shares.filter(
        (s) =>
          s.scope === 'delivery' && !s.revokedAt && (!s.expiresAt || Date.parse(s.expiresAt) > Date.now()),
      ),
    );
  }
  const setCurrent = (v: Version) => {
    setAdopted(false);
    setRole('');
    setConfirmedFacts(false);
    setAuthorizedHero('');
    setPreviewDelivery(false);
    const normalized = restoreBrief(v.brief);
    setVersion({ ...v, brief: normalized });
    setBrief(normalized);
    setDirty(false);
    setLink('');
    setSelected(Object.keys(v.outputs).filter((k) => !v.stale.includes(k)));
    try {
      sessionStorage.removeItem(scratchKey);
      sessionStorage.removeItem(seedKey);
    } catch { /* The saved version is already on the server. */ }
  };
  useEffect(() => {
    let live = true;
    async function boot() {
      if (!projectId && user) {
        const imported = await migrateGuestDraft(user.id);
        if (!live) return;
        if (imported) {
          void refreshProjects().catch(() => {});
          navigate(`/produce/${imported}?delivery=1`, { replace: true });
          return;
        }
      }
      const [lib, doc, project] = await Promise.all([
        request<Library>('/api/production'),
        projectId ? request<Run>(endpoint(projectId)) : undefined,
        projectId ? api.getProject(projectId, { messageLimit: 1 }) : undefined,
      ]);
      if (!live) return;
      setLibrary(lib);
      const local = cached(scratchKey);
      const seed = cached(seedKey);
      if (!doc?.revision && !seed?.brief && !seed?.templateId && lib.style)
        setBrief((b) => ({ ...b, ...lib.style }));
      if (project) setFiles(project.assets);
      if (!project && getShowcaseCase(seed?.templateId)) trackShowcase(seed.templateId, 'continue');
      if (doc) {
        setRights({ canEdit: doc.canEdit, canSpend: doc.canSpend, dependencies: doc.dependencies });
        if (projectId && doc.canSpend)
          void refreshShares(projectId).catch(() => {
            if (live) setMessage('暂时无法读取分享记录。');
          });
      }
      if (doc?.revision) {
        setCurrent(doc);
        setAdopted(doc.adopted);
        setJobs(doc.jobs);
        setHistory(doc.history);
        const revision = new URLSearchParams(location.search).get('delivery');
        if (revision === String(doc.revision)) {
          setMessage(doc.refined ? `已将${names[doc.refined]}加入第 ${doc.revision} 版交付清单。` : '已保存创作单和成品。');
          requestAnimationFrame(() => delivery.current?.scrollIntoView({ block: 'start' }));
        }
      } else if (project && !seed) setBrief((b) => ({ ...b, title: project.title }));
      else if (project && seed?.attachments) {
        const img = project.assets.find(
          (a) => seed.attachments.includes(a.id) && a.mime.startsWith('image/'),
        );
        if (img) setBrief((b) => ({ ...b, hero: img.id }));
      }
      if (local && doc?.canEdit !== false && !seed && local.revision === (doc?.revision || 0)) {
        setBrief(restoreBrief(local.brief));
        setDirty(true);
        setMessage('已恢复本页未保存的编辑。');
        if (!projectId && local.pid) pid.current = local.pid;
        if (!projectId && local.createId) createId.current = local.createId;
      }
      const loaded = local && !seed && local.revision === (doc?.revision || 0) ? local.brief : doc?.brief;
      const stored = loaded ? restoreBrief(loaded) : initial(seedKey);
      setShowPage(Boolean(stored.templateId) || ['game', 'site'].includes(stored.scene));
    }
    boot()
      .catch((e) => {
        if (live) setBootError(e.message || '暂时无法载入创作单。');
      })
      .finally(() => {
        if (live) setBusy('');
      });
    return () => {
      live = false;
    };
  }, [projectId]);
  useEffect(() => {
    const onChange = () => setOnline(navigator.onLine);
    window.addEventListener('online', onChange);
    window.addEventListener('offline', onChange);
    return () => {
      window.removeEventListener('online', onChange);
      window.removeEventListener('offline', onChange);
    };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    try {
      sessionStorage.setItem(
        scratchKey,
        JSON.stringify({ revision: versionNumber, brief, pid: pid.current, createId: createId.current }),
      );
      sessionStorage.removeItem(seedKey);
    } catch {
      setError('浏览器空间不足，请保存创作单。');
    }
  }, [dirty, brief, versionNumber, scratchKey, seedKey]);
  useEffect(() => {
    setMedia(undefined);
    mediaRequest.current = null;
    if (!caseItem) return;
    const controller = new AbortController();
    const loading = loadShowcaseMedia(caseItem, controller.signal);
    mediaRequest.current = loading;
    void loading.then((value) => {
      if (!controller.signal.aborted) setMedia(value);
    }).catch(() => {
      if (!controller.signal.aborted) setError('模板素材暂时无法载入，请重新选择模板或刷新。');
    });
    return () => controller.abort();
  }, [caseItem]);
  useEffect(() => {
    let live = true;
    setHero(undefined);
    setLogo(undefined);
    if (heroUrl)
      loadImg(heroUrl)
        .then((i) => {
          if (live) setHero(i);
        })
        .catch(() => {
          if (live) setError('主图无法读取，请更换图片。');
        });
    if (brief.logo)
      loadImg(brief.logo)
        .then((i) => {
          if (live) setLogo(i);
        })
        .catch(() => {
          if (live) setError('请重新上传标志。');
        });
    return () => {
      live = false;
    };
  }, [heroUrl, brief.logo]);
  useEffect(() => {
    if (canvas.current) paint(canvas.current, brief, ratio, hero, logo);
  }, [brief, ratio, hero, logo, showPage]);
  async function work(label: string, fn: () => Promise<void>) {
    if (busy) return;
    setBusy(label);
    setError('');
    setMessage('');
    try {
      await fn();
    } catch (e) {
      playChime('error');
      setError((e as Error).message || '暂时无法完成，请再试一次。');
    } finally {
      setBusy('');
    }
  }
  async function ensureProject() {
    if (!pid.current) {
      const created = await api.createProject({
        title: brief.title.trim() || '超级创作',
        category: '全套出品',
        requestId: createId.current,
      });
      pid.current = created.id;
    }
    return pid.current;
  }
  const urlFor = (key: string) =>
    version?.outputs[key] ? imagePath(pid.current, version.outputs[key].id) : '';
  async function reuseBrief() {
    const next = reuse(brief);
    if (!brief.hero || authorizedHero !== brief.hero) {
      sessionStorage.removeItem('gdai:production');
      sessionStorage.setItem('gdai:work:' + user?.id + ':new', JSON.stringify({ brief: next, revision: 0 }));
      navigate({ page: 'produce' });
      return;
    }
    const requestId = reuseId.current;
    const target = await api.createProject({
      title: next.title || '新作品',
      category: '全套出品',
      requestId,
    });
    const image = await api.copyResourceToProject(brief.hero, target.id, `cp-${requestId}-${brief.hero}`);
    await post<Version>(endpoint(target.id), {
      brief: { ...next, title: next.title || target.title, hero: image.id },
      expected: 0,
      requestId,
    });
    void refreshProjects().catch(() => {});
    navigate({ page: 'produce', projectId: target.id });
  }
  const flaggedWords = brief.avoid
    .split(/[,，、\s]+/)
    .filter(
      (w) =>
        w && [brief.title, brief.copy, brief.social, brief.script, brief.items].some((t) => t.includes(w)),
    );
  async function save(keys: string[] = [], option?: SaveOptions) {
    if (!option?.restore && conflicts.length && !confirmedFacts)
      throw Error('文案里还有旧信息，请核对后再保存。');
    if (!option?.restore && !brief.title.trim()) throw Error('请先写下作品标题。');
    if (keys.length && flaggedWords.length)
      throw Error('请先处理禁用词「' + flaggedWords.join('、') + '」。');
    const id = await ensureProject();
    const next = keys.some((key) => basic.includes(key)) ? filled(brief) : brief;
    const outputs: Record<string, boolean | string> = {};
    const missed: string[] = [];
    // A user can submit immediately after choosing a template, before the preview has decoded its images.
    const visuals = keys.some((key) => key in formats || key === 'page')
      ? Promise.all([heroUrl && !hero ? loadImg(heroUrl) : hero, brief.logo && !logo ? loadImg(brief.logo) : logo])
      : null;
    async function render(key: string) {
      if (visuals && (key in formats || key === 'page')) {
        const [picture, mark] = await visuals;
        if (key === 'page') {
          const assets = media || (await mediaRequest.current);
          outputs.page = pageSource(next, picture, assets || undefined);
        } else {
          const sheet = document.createElement('canvas');
          paint(sheet, next, key as Ratio, picture, mark);
          const png = sheet.toDataURL('image/png');
          if (!png.startsWith('data:image/png;base64,') || png.length > 8 * 1024 * 1024 + 22)
            throw Error('无法导出海报，请换用较小的主图。');
          outputs[key] = png;
        }
      } else if (key === 'voice' && option?.voice) outputs.voice = option.voice;
      else if (key === 'srt')
        outputs.srt = option?.srt ?? await subtitle(
          option?.voice ? imagePath(id, option.voice) : urlFor('voice'),
          next.script,
        );
      else outputs[key] = true;
    }
    for (const key of keys) {
      try {
        await render(key);
        if (key === 'page' && String(outputs.page).length > 3500000) throw Error('网页过大');
        if (key === 'srt' && !outputs.srt) throw Error('字幕为空');
      } catch {
        delete outputs[key];
        missed.push(key);
      }
    }
    if (missed.length && !Object.keys(outputs).length)
      throw Error(missed.map((k) => names[k]).join('、') + '生成失败，请检查素材后重试。');
    const key = JSON.stringify([id, versionNumber, next, keys, missed, option]);
    if (lastSave.current?.key !== key) lastSave.current = { key, id: crypto.randomUUID() };
    const v = await post<Version>(endpoint(id), {
      brief: next,
      outputs,
      failed: missed,
      restore: option?.restore,
      expected: versionNumber,
      requestId: lastSave.current.id,
    });
    lastSave.current = null;
    setCurrent(v);
    if (jobs.length) syncJobs();
    playChime(keys.length ? 'complete' : 'create');
    setHistory((list) => [{ revision: v.revision, createdAt: v.createdAt }, ...list].slice(0, 60));
    setMessage(
      '已保存第 ' + v.revision + ' 版' + (missed.length ? `，还有 ${missed.length} 项待补做。` : ''),
    );
    void refreshProjects().catch(() => {});
    if (!projectId) {
      navigate({ page: 'produce', projectId: id }, { replace: true });
      return;
    }
    if (keys.length)
      setTimeout(() => {
        const animate = document.documentElement.dataset.motion !== 'reduced' &&
          window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches;
        delivery.current?.scrollIntoView({ behavior: animate ? 'smooth' : 'instant', block: 'nearest' });
      }, 100);
  }
  async function saveSubtitles(srt: string) {
    if (dirty || busy || !online) throw Error('请先保存创作单，联网后再更新字幕。');
    setBusy('正在保存字幕…');
    setError('');
    try {
      await save(['srt'], { srt });
    } finally {
      setBusy('');
    }
  }
  async function upload(file: File, asLogo: boolean) {
    const src = URL.createObjectURL(file);
    try {
      const image = await loadImg(src);
      if (asLogo) update({ logo: reduced(image, 180, true) });
      else {
        const id = await ensureProject();
        const asset = await api.uploadAsset(id, file);
        setFiles((old) => [asset, ...old]);
        update({ hero: asset.id });
      }
    } finally {
      URL.revokeObjectURL(src);
    }
  }
  const brand = library.brands.find((item) => item.id === brandKey);
  async function saveBrand(remove = false) {
    const { brand: name, color, tone, avoid, logo, audience, font, voiceId } = brief;
    const saved = await post<Brand>('/api/production/brands', {
      brand: name,
      font,
      voiceId,
      color,
      tone,
      avoid,
      logo,
      audience,
      id: brand?.id,
      version: brand?.version,
      remove,
    });
    const rest = library.brands.filter((b) => b.id !== brandKey);
    setLibrary({ ...library, brands: remove ? rest : [saved, ...rest] });
    setBrandKey(remove ? '' : saved.id);
    setMessage(remove ? '已移除品牌' : '已保存品牌，下次可直接套用。');
  }
  async function saveStyle(remove = false) {
    const { color, tone, font, voiceId } = brief;
    const style = await post<Style | null>('/api/production/style', { remove, color, tone, font, voiceId });
    setLibrary((previous) => ({ ...previous, style }));
    setMessage(style ? '已保存默认配色、字体、语气和声音。' : '已清除默认风格。');
  }
  function refine(studio: StudioKind) {
    if (!version || dirty) {
      setError('请先保存创作单，再进入工坊精修。');
      return;
    }
    const image = brief.hero || (selectable.includes('image') ? version.outputs.image.id : undefined);
    navigate(startRefinement(pid.current, versionNumber, studio, version.brief, image));
  }
  const ready = (r: string) =>
    ({
      chat: capabilitiesHealth?.chatReady,
      image: capabilitiesHealth?.imageReady,
      code: capabilitiesHealth?.codingReady,
      speech: capabilitiesHealth?.speechReady,
    })[mode(r)];
  function selectRole(key: string) {
    if (dirty || !versionNumber) return setError('请先保存创作单。');
    if (!ready(key)) return setError('此项 AI 能力暂不可用，请稍后再试。');
    if (key === 'voice' && !brief.script.trim()) return setError('请先填写口播稿并保存。');
    if (jobs.some((job) => job.role === key && running(job))) return setError('此项任务正在处理。');
    setError('');
    setMessage('');
    setRole(key);
    void refreshBilling();
    requestAnimationFrame(() => confirmation.current?.scrollIntoView({ block: 'nearest' }));
  }
  async function submitRole() {
    if (quote.total === null || quote.insufficient || quote.dailyExceeded) throw Error('请核对积分和今日额度。');
    setRole('');
    await submitJob(role, versionNumber, quote.total);
    playChime('create');
    setMessage('已提交，可离开本页，回来后查看进度。');
  }
  function apply(job: Job) {
    if (job.role === 'voice') {
      if (!job.assetId) return setError('配音文件暂时不可用，请同步任务后重试。');
      if (dirty || (job.revision !== versionNumber && !job.matchesScript)) {
        setError('请在原稿对应的版本加入配音，或使用当前口播稿重新合成。');
        return;
      }
      void work('正在匹配字幕…', () => save(['voice', 'srt'], { voice: job.assetId }));
    } else if (job.role === 'image') {
      if (!job.assetId) return setError('主图文件暂时不可用，请同步任务后重试。');
      update({ hero: job.assetId });
      setShowPage(false);
    } else if (job.text) update({ [job.role]: job.text.slice(0, 4000) });
  }
  async function share() {
    const result = await api.createProjectShare(pid.current, {
      title: version!.brief.title,
      scope: 'delivery',
      license,
      assetIds: available.map((k) => version!.outputs[k].id),
      expiresInDays: 7,
      passcode: passcode.trim() || undefined,
    });
    setLink(new URL(result.share.url || '/share/' + result.share.slug, location.origin).href);
    playChime('delivery');
    setShares((list) => [result.share, ...list]);
  }
  const field = (
    key: Exclude<keyof Brief, 'attachments' | 'authored' | 'targets'>,
    label: string,
    max = 60,
    placeholder = '',
    rows = 0,
  ) => {
    const props = {
      'aria-label': label,
      value: brief[key],
      maxLength: max,
      placeholder,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        update({ [key]: e.target.value }),
    };
    return (
      <label className="pr-field">
        {label}
        {rows ? <textarea {...props} rows={rows} /> : <input {...props} />}
      </label>
    );
  };
  const runButton = (label: ReactNode, keys: string[], className = '') => (
    <button className={className} disabled={!keys.length || !online} onClick={() => work('正在排版…', () => save(keys))}>
      {label}
    </button>
  );
  const fileInput = (asLogo: boolean) => (
    <label className="pr-upload">
      <ImagePlus size={16} />
      {asLogo ? '品牌标志' : '上传主图'}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void work('正在载入图片…', () => upload(f, asLogo));
          e.target.value = '';
        }}
      />
    </label>
  );
  return (
    <main className="gd-produce">
      <header className="pr-nav">
        <button onClick={() => navigate({ page: 'home' })}>
          <ArrowLeft size={16} />
          工作台
        </button>
        <b>果冻 AI / 超级创作</b>
        <button onClick={() => navigate({ page: 'discover' })}>案例库</button>
      </header>
      <div className="pr-wrap">
        <div className="pr-title">
          <div>
            <h1>{versionNumber ? '继续创作' : '从一个想法开始'}</h1>
            <p>
              {caseItem
                ? '正在改编「' + caseItem.title + '」'
                : `按${scene.label}场景创作，已选 ${targets.length} 项成品。`}
            </p>
          </div>
          <select
            aria-label="继续最近作品"
            value={projectId || ''}
            onChange={(e) => {
              if (!e.target.value) sessionStorage.removeItem('gdai:production');
              navigate({ page: 'produce', projectId: e.target.value || undefined });
            }}
          >
            <option value="">新建作品</option>
            {library.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} · 第 {p.revision} 版
              </option>
            ))}
          </select>
        </div>
        {bootError && (
          <div className="pr-note bad pr-row" role="alert">
            {bootError}
            <button onClick={() => location.reload()}>重新载入</button>
          </div>
        )}
        {(busy || error || message || !online) && (
          <div className={'pr-note' + (error ? ' bad' : '')} role="status" data-running={online && !!busy}>
            {!online ? '网络已断开，编辑暂存在当前标签页。' : busy || error || message}
          </div>
        )}
        {!busy && !bootError && !canEdit && <div className="pr-note">当前为只读，可查看和下载已完成的作品。</div>}
        <fieldset disabled={!!busy || !!bootError || !canEdit} className="pr-layout">
          <div className="pr-column">
            <section>
              <div className="pr-row">
                <h2>创作单</h2>
                <small>
                  {dirty
                    ? '有未保存的编辑'
                    : versionNumber
                      ? '已保存 · 第 ' + versionNumber + ' 版'
                      : '免费排版'}
                </small>
              </div>
              <div className="pr-options">
                {Object.entries(scenes).map(([key, preset]) => (
                  <button key={key} aria-pressed={brief.scene === key} onClick={() => chooseScene(key)}>
                    {preset.label}
                  </button>
                ))}
              </div>
              <label className="pr-field">
                选择互动模板
                <select
                  aria-label="选择互动模板"
                  value={brief.templateId}
                  onChange={(e) => chooseTemplate(e.target.value)}
                >
                  <option value="">基础网页</option>
                  {showcaseCases
                    .filter((s) => s.kind === brief.kind)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} · {s.action}
                      </option>
                    ))}
                </select>
              </label>
              {field('title', '作品标题', 100, '例如，' + scene.example)}
              {field('prompt', '创作要求（仅作内部参考）', 4000, '给谁看，想让他们记住什么？', 2)}
              {brief.prompt && Object.keys(extractFacts(brief.prompt)).length > 0 && (
                <button
                  onClick={() => {
                    update(extractFacts(brief.prompt));
                    setMessage('已填入要求中明确写出的内容，请核对后保存。');
                  }}
                >
                  从要求中提取活动信息
                </button>
              )}
              <div className="pr-pair">
                {field('brand', '品牌', 60, '品牌或作者')}
                {field('audience', '目标人群', 120, '例如，周末出游的家庭')}
                {field('person', '人物', 80, '作者、主角或嘉宾')}
                {field('place', '地点', 100, '城市或活动地址')}
                {field('price', '价格', 60, '可留空')}
                {field('date', '日期', 80, '可留空')}
              </div>
              <details>
                <summary>品牌与风格</summary>
                <select
                  aria-label="我的品牌"
                  value={brandKey}
                  onChange={(e) => {
                    setBrandKey(e.target.value);
                    const b = library.brands.find((b) => b.id === e.target.value);
                    if (b)
                      update({
                        brand: b.brand,
                        tone: b.tone,
                        color: b.color || brief.color,
                        font: b.font || brief.font,
                        voiceId: b.voiceId ?? brief.voiceId,
                        logo: b.logo,
                        avoid: b.avoid,
                        audience: b.audience,
                      });
                  }}
                >
                  <option value="">新品牌</option>
                  {library.brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.brand}
                    </option>
                  ))}
                </select>
                <div className="pr-pair">
                  {field('tone', '语气', 100)}
                  <label className="pr-field">
                    字体
                    <select aria-label="字体" value={brief.font} onChange={(e) => update({ font: e.target.value })}>
                      <option value="sans">黑体</option>
                      <option value="serif">宋体</option>
                      <option value="kai">楷体</option>
                    </select>
                  </label>
                </div>
                {field('voiceId', '声音编号', 200, '留空使用默认声音')}
                <div className="pr-row">
                  <button onClick={() => work('正在保存风格…', () => saveStyle())}>设为默认风格</button>
                  {library.style && (
                    <>
                      <button onClick={() => update(library.style!)}>套用默认风格</button>
                      <button onClick={() => work('正在清除风格…', () => saveStyle(true))}>清除默认风格</button>
                    </>
                  )}
                </div>
                {field('avoid', '禁用词', 300, '用逗号分隔')}
                <div className="pr-row">
                  {fileInput(true)}
                  {brief.logo && <button onClick={() => update({ logo: '' })}>移除标志</button>}
                  <button onClick={() => work('正在保存品牌…', () => saveBrand())}>
                    <Bookmark size={15} />
                    {brand ? '更新品牌' : '保存品牌'}
                  </button>
                  {brand && (
                    <button onClick={() => work('正在移除…', () => saveBrand(true))}>移除品牌</button>
                  )}
                </div>
              </details>
              <details open={!!caseItem}>
                <summary>文案与网页</summary>
                {field('copy', '主文案', 4000, '留空时使用基础排版文案', 3)}
                {brief.copy && (
                  <button
                    onClick={() =>
                      work('正在复制…', async () => {
                        const copied = await copyText(
                          [brief.brand, brief.title, brief.person, brief.place, brief.date, brief.price, brief.copy]
                            .filter(Boolean)
                            .join('\n'),
                        );
                        if (!copied) throw Error('无法访问剪贴板，请手动复制。');
                        setMessage('已复制主文案和作品信息。');
                      })
                    }
                  >
                    复制宣传文案
                  </button>
                )}
                {field('social', '社交平台', 4000, '朋友圈、小红书和短视频', 3)}
                {field('script', '口播稿', 4000, '使用 AI 配音前可逐字修改', 3)}
                {field('action', '行动引导', 80)}
                {field('items', caseItem ? '互动选项（每行一项）' : '网页详情（每行一项）', 1200, '', 3)}
              </details>
              {impact.length > 0 && (
                <div className="pr-confirm">
                  本次修改会影响 {impact.map((key) => names[key]).join('、')}。保存后可一起更新。
                </div>
              )}
              {conflicts.length > 0 && (
                <label className="pr-warning">
                  文案或互动选项里仍有「{conflicts.join('、')}」。请修改，或确认保留。
                  <br />
                  <input
                    type="checkbox"
                    checked={confirmedFacts}
                    onChange={(e) => setConfirmedFacts(e.target.checked)}
                  />{' '}
                  确认保留原文字
                </label>
              )}
              {flaggedWords.length > 0 && (
                <p className="pr-warning">请检查禁用词 {flaggedWords.join('、')}</p>
              )}
              <details>
                <summary>选择要生成的成品（{targets.length} / {basic.length}）</summary>
                <div className="pr-options">
                  {basic.map((key) => (
                    <button
                      key={key}
                      aria-pressed={targets.includes(key)}
                      onClick={() => update({
                        targets: targets.includes(key) ? targets.filter((item) => item !== key) : [...targets, key],
                      })}
                    >
                      {names[key]}
                    </button>
                  ))}
                </div>
                <div className="pr-row">
                  <button onClick={() => update({ targets: [...scene.targets] })}>恢复场景推荐</button>
                  <button onClick={() => update({ targets: [...basic] })}>全选</button>
                </div>
              </details>
              <div className="pr-row">
                <button disabled={!online} onClick={() => work('正在保存…', () => save())}>
                  <FileText size={16} />
                  保存创作单
                </button>
                {runButton(
                  <>
                    <Wand2 size={17} />
                    {targets.length === basic.length ? '生成整套作品' : '生成所选作品'}
                  </>,
                  targets,
                  'primary',
                )}
              </div>
              <small>{targets.length ? `免费生成 ${targets.length} 个文件，空白文案使用场景模板。` : '请至少选择一项成品。'}</small>
            </section>
            {!canSpend && canEdit && (
              <section>可编辑和免费排版。请项目所有者确认 AI 费用或创建对外分享。</section>
            )}
            {canSpend && (
              <section>
                <div className="pr-row">
                  <h2>请 AI 帮忙</h2>
                  <Sparkles size={19} />
                </div>
                <p>
                  {versionNumber && !dirty
                    ? '选一项查看费用和影响范围，确认后再提交。'
                    : '先保存创作单，再让 AI 按这一版内容工作。'}
                </p>
                <div className="pr-roles">
                  {Object.entries(roles).map(([key, title]) => (
                    <button
                      key={key}
                      aria-pressed={role === key}
                      disabled={
                        !versionNumber ||
                        dirty ||
                        !ready(key) ||
                        !online ||
                        jobs.some((job) => job.role === key && running(job)) ||
                        (key === 'voice' && !brief.script)
                      }
                      onClick={() => selectRole(key)}
                    >
                      {title}
                      <small>
                        {!ready(key)
                          ? '暂不可用'
                          : key === 'voice' && !brief.script
                            ? '先写口播稿'
                            : <CreditQuote kind={mode(key)} compact />}
                      </small>
                    </button>
                  ))}
                </div>
                {role && (
                  <div className="pr-confirm" key={role} ref={confirmation}>
                    <strong>
                      {roles[role]} · 第 {versionNumber} 版
                    </strong>
                    <p>
                      {role === 'code'
                        ? '将在网页工坊创建代码版本。'
                        : role === 'voice'
                          ? '按当前口播稿直接朗读。'
                          : '结果先供预览，采用后再更新作品。'}
                    </p>
                    <p><CreditQuote kind={mode(role)} /> · 按本次报价预占积分，结算见任务账单。</p>
                    <div className="pr-row">
                      <button onClick={() => setRole('')}>取消</button>
                      <button
                        className="primary"
                        disabled={dirty || !online || !ready(role) || quote.total === null || quote.insufficient ||
                          quote.dailyExceeded || jobs.some((job) => job.role === role && running(job))}
                        onClick={() => work('正在提交…', submitRole)}
                      >
                        {quote.total === null ? '等待报价' : `确认使用 ${quote.total} 积分`}
                      </button>
                    </div>
                  </div>
                )}
                {!!versionNumber && (
                  <div className="pr-row">
                    <small role="status">
                      {reconnecting ? '任务同步延迟，正在重新连接…' : `创作任务 · ${jobs.length} 项`}
                    </small>
                    <button disabled={!online} onClick={syncJobs}>同步任务</button>
                  </div>
                )}
                {jobs.map((j) => (
                  <RoleResult
                    key={j.taskId}
                    job={j}
                    pid={pid.current}
                    apply={() => apply(j)}
                    stop={() => work('正在停止…', () => stopJob(j.taskId))}
                    retry={() => selectRole(j.role)}
                    openCode={() => refine('code')}
                  />
                ))}
              </section>
            )}
            {!!versionNumber && (
              <section>
                <h2>继续精修</h2>
                <small>{dirty ? '先保存本次修改，再去工坊精修。' : `带着第 ${versionNumber} 版创作单进入工坊，回传结果会生成新版本。`}</small>
                <div className="pr-options">
                  {(['chat', 'image', 'canvas', 'speech', 'code', 'workflow'] as const).map((studio, i) => (
                    <button
                      key={studio}
                      disabled={dirty || !online}
                      onClick={() => refine(studio)}
                    >
                      {['对话', '生图', '画布', '配音', '网页', '工作流'][i]}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
          <div className="pr-column">
            <section className="pr-preview">
              <div className="pr-row">
                <h2>实时预览</h2>
                <label className="pr-color">
                  主题色
                  <input
                    aria-label="主题色"
                    type="color"
                    value={brief.color}
                    onChange={(e) => update({ color: e.target.value })}
                  />
                </label>
              </div>
              <div className="pr-options">
                {ratios.map((key, i) => (
                  <button
                    key={key}
                    aria-pressed={!showPage && ratio === key}
                    onClick={() => {
                      setShowPage(false);
                      setRatio(key);
                    }}
                  >
                    {['1:1', '4:5', '9:16', '16:9'][i]}
                  </button>
                ))}
                <button aria-pressed={showPage} onClick={() => setShowPage(true)}>
                  互动网页
                </button>
              </div>
              <div className="pr-art">
                {showPage ? (
                  <iframe key={brief.templateId} title="网页预览" sandbox="allow-scripts" data-case-audio="true" srcDoc={pagePreview} />
                ) : (
                  <canvas key={ratio} ref={canvas} aria-label={names[ratio] + '预览'} />
                )}
              </div>
              <div className="pr-row">
                {fileInput(false)}
                {brief.hero && (
                  <button onClick={() => update({ hero: '' })}>移除主图</button>
                )}
                <small>{showPage ? '可独立打开的 HTML 网页' : formats[ratio].join(' × ') + ' 像素'}</small>
              </div>
              {files.some((f) => f.mime.startsWith('image/')) && (
                <select
                  aria-label="从现有图片选择"
                  value={brief.hero}
                  onChange={(e) => update({ hero: e.target.value })}
                >
                  <option value="">选择项目图片</option>
                  {files
                    .filter((f) => f.mime.startsWith('image/'))
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                </select>
              )}
              {hero && !showPage && (
                <div className="pr-pair">
                  {(['cropX', 'cropY'] as const).map((k, i) => (
                    <label key={k} className="pr-field">
                      {i ? '上下取景' : '左右取景'}
                      <input
                        type="range"
                        value={brief[k]}
                        onChange={(e) => update({ [k]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
              )}
              {brief.attachments.length > 0 && (
                <p>随创作单附带 {brief.attachments.length} 份参考资料。主图会出现在海报和网页中。</p>
              )}
              {runButton(showPage ? '只生成网页' : '只生成这张海报', [showPage ? 'page' : ratio])}
            </section>
            {version && (Object.keys(version.outputs).length > 0 || failed.length > 0) && (
              <section ref={delivery}>
                <div className="pr-row">
                  <h2>交付清单</h2>
                  <small className="pr-selection" key={versionNumber + '-' + available.length}>
                    第 {versionNumber} 版 · 已选 {available.length} 项
                  </small>
                </div>
                {dirty && <p className="pr-warning">预览有变动，请保存并更新相关文件后再交付。</p>}
                {failed.length > 0 && (
                  <div className="pr-warning" role="alert">
                    <strong>待补做 · {failed.map((key) => names[key]).join('、')}</strong>
                    <div>已完成的文件可以先下载。请检查图片或配音能否正常载入。</div>
                    {retryable.length > 0 && runButton('只补做失败项', retryable)}
                    {failed.includes('srt') && !retryable.includes('srt') && (
                      <div>请先确认当前版本的配音。</div>
                    )}
                  </div>
                )}
                {version.stale.length > 0 && (
                  <div className="pr-confirm">
                    创作单有变化，标记的文件需要更新。
                    {version.stale.some((k) => basic.includes(k)) &&
                      runButton(
                        '更新受影响的图文',
                        version.stale.filter((k) => basic.includes(k)),
                      )}
                  </div>
                )}
                {Object.entries(version.outputs).map(([k, a]) => {
                  const stale = version.stale.includes(k);
                  return (
                    <div key={k} className="pr-item">
                      <label>
                        <input
                          type="checkbox"
                          disabled={stale}
                          checked={available.includes(k)}
                          onChange={() => {
                            setLink('');
                            setPreviewDelivery(false);
                            setSelected((list) =>
                              list.includes(k) ? list.filter((x) => x !== k) : [...list, k],
                            );
                          }}
                        />
                        {names[k]}
                      </label>
                      <small>{stale ? '待更新' : a.name}</small>
                      {basic.includes(k) ? (
                        runButton('单独更新', [k])
                      ) : stale && k === 'image' ? (
                        <button onClick={() => refine('image')}>重新精修</button>
                      ) : stale && k === 'srt' && selectable.includes('voice') ? (
                        runButton('更新字幕', ['srt'])
                      ) : stale ? (
                        <span>请重新配音</span>
                      ) : null}
                      {!stale && !dirty && (
                        <a href={urlFor(k)} download={a.name} aria-label={'下载' + names[k]}>
                          <Download size={15} />
                        </a>
                      )}
                    </div>
                  );
                })}
                {!dirty && selectable.includes('voice') && version.brief.script && (
                  <details>
                    <summary>校对配音与字幕</summary>
                    <SpeechTimeline
                      key={version.outputs.voice.id}
                      projectId={pid.current}
                      title={version.brief.title}
                      segments={[{
                        id: version.outputs.voice.id,
                        text: version.brief.script,
                        audioUrl: urlFor('voice'),
                      }]}
                      onSave={canEdit ? saveSubtitles : undefined}
                    />
                  </details>
                )}
                {available.length > 0 && !dirty && (
                  <>
                    <button
                      aria-expanded={previewDelivery}
                      onClick={() => setPreviewDelivery(!previewDelivery)}
                    >
                      {previewDelivery ? '收起交付预览' : '预览收件人可见内容'}
                    </button>
                    {previewDelivery && (
                      <div className="pr-confirm pr-delivery-preview">
                        {available.map((key) => {
                          const file = version.outputs[key];
                          return (
                            <div key={file.id}>
                              <strong>{file.name}</strong>
                              {file.mime.startsWith('image/') ? (
                                <img src={urlFor(key)} alt={names[key]} />
                              ) : file.mime.startsWith('audio/') ? (
                                <VoicePlayer src={urlFor(key)} title={version.brief.title + ' · 配音'} />
                              ) : (
                                <FilePreview url={urlFor(key)} name={file.name} html={key === 'page'} />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <a
                      className="pr-download"
                      download
                      href={
                        endpoint(pid.current) +
                        '/download?revision=' +
                        versionNumber +
                        '&items=' +
                        available.join(',')
                      }
                    >
                      <Download size={16} />
                      打包下载（{available.length}）
                    </a>
                    {canSpend && (
                      <details>
                        <summary>分享选中的成品</summary>
                        <p>
                          仅展示勾选的 {available.length} 份文件。链接有效期 7 天，后续编辑会保留为新版本。
                        </p>
                        <label className="pr-field">
                          分享权限
                          <select
                            aria-label="分享权限"
                            value={license}
                            onChange={(e) => {
                              setLicense(e.target.value as keyof typeof shareLicenseLabels);
                              setLink('');
                            }}
                          >
                            {Object.entries(shareLicenseLabels).map(([key, label]) => (
                              <option key={key} value={key}>{label}</option>
                            ))}
                          </select>
                        </label>
                        <label className="pr-field">
                          访问口令（可选）
                          <input
                            maxLength={128}
                            autoComplete="off"
                            value={passcode}
                            onChange={(e) => {
                              setPasscode(e.target.value);
                              setLink('');
                            }}
                          />
                        </label>
                        {link ? (
                          <>
                            <input
                              aria-label="分享链接"
                              readOnly
                              value={link}
                              onFocus={(e) => e.target.select()}
                            />
                            <button
                              onClick={() =>
                                work('正在复制…', async () => {
                                  if (!(await copyText(link))) throw Error('请选中链接手动复制。');
                                  setMessage('链接已复制');
                                })
                              }
                            >
                              <Check size={16} />
                              复制链接
                            </button>
                          </>
                        ) : (
                          <button disabled={!online} onClick={() => work('正在创建分享…', share)}>
                            <Link2 size={16} />
                            创建分享链接
                          </button>
                        )}
                      </details>
                    )}
                    {canSpend && (
                      <DeliverySubmission
                        key={`${versionNumber}:${available.join(',')}`}
                        projectId={pid.current}
                        revision={versionNumber}
                        title={version.brief.title}
                        files={available.map((key) => version.outputs[key])}
                      />
                    )}
                  </>
                )}
                {canSpend && !dirty && selectable.length > 0 && (
                  <div className="pr-row">
                    <small>
                      {adopted ? '已记录这版有成品投入使用。' : '这版有成品用在实际宣传或交付中了吗？'}
                    </small>
                    <button
                      aria-pressed={adopted}
                      onClick={() =>
                        work('正在记录…', async () => {
                          const result = await post<{ adopted: boolean }>(
                            endpoint(pid.current) + '/adoption',
                            { revision: versionNumber, adopted: !adopted },
                          );
                          setAdopted(result.adopted);
                        })
                      }
                    >
                      {adopted ? '取消标记' : '已使用这版'}
                    </button>
                  </div>
                )}
                {canSpend && !dirty && selectable.length > 0 && <ReuseFeedback projectId={pid.current} />}
                {shares.length > 0 && (
                  <details>
                    <summary>管理有效分享（{shares.length}）</summary>
                    {shares.map((s) => (
                      <div key={s.id} className="pr-row">
                        <a target="_blank" rel="noreferrer" href={s.url || '/share/' + s.slug}>
                          {s.title} · {shareLicenseLabels[s.license || 'assets']} · {new Date(s.createdAt).toLocaleString('zh-CN')}
                        </a>
                        <button
                          onClick={() =>
                            work('正在撤回…', async () => {
                              await api.revokeProjectShare(pid.current, s.id);
                              setLink('');
                              setShares((list) => list.filter((x) => x.id !== s.id));
                              setMessage('已撤回，原链接已失效。');
                            })
                          }
                        >
                          撤回分享
                        </button>
                      </div>
                    ))}
                  </details>
                )}
              </section>
            )}
            {versionNumber > 0 && (
              <section>
                <div className="pr-row">
                  <h2>版本历史</h2>
                  <History size={18} />
                </div>
                {history.map((v) => (
                  <div className="pr-row" key={v.revision}>
                    <span>第 {v.revision} 版{v.refined && ` · 精修${names[v.refined]}`}</span>
                    <small>{new Date(v.createdAt).toLocaleString('zh-CN')}</small>
                    {v.revision === versionNumber ? (
                      <strong>当前</strong>
                    ) : (
                      <button
                        disabled={dirty}
                        onClick={() => work('正在恢复…', () => save([], { restore: v.revision }))}
                      >
                        恢复为新版
                      </button>
                    )}
                  </div>
                ))}
                {brief.hero && (
                  <label>
                    <input
                      type="checkbox"
                      checked={authorizedHero === brief.hero}
                      onChange={(e) => setAuthorizedHero(e.target.checked ? brief.hero : '')}
                    />
                    我有权复用这张主图，复制到新作品
                  </label>
                )}
                <button onClick={() => work('正在新建作品…', reuseBrief)}>用这份创作单新建作品</button>
                <small>沿用品牌和版式，清空价格、日期和参考附件。请检查文案后再发布。</small>
              </section>
            )}
          </div>
        </fieldset>
      </div>
    </main>
  );
}
