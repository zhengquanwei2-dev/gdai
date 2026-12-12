import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Download,
  FileText,
  History,
  ImagePlus,
  Link2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { api, request } from '../core/api';
import { useRouter } from '../core/router';
import { useAuth, useCapabilities, useProjects } from '../core/store';
import {
  basic,
  extractFacts,
  filled,
  oldFacts,
  revise,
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
import { trackShowcase, getShowcaseCase, showcaseCases, showcaseCategories } from '../showcase/catalog';
import teaPhoto from '../showcase/guyu-campaign.webp';
import openingPhoto from '../showcase/opening.webp';
import './production.css';

type Brand = Pick<Brief, 'brand' | 'color' | 'tone' | 'avoid' | 'logo' | 'audience'> & {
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
};
type Job = {
  taskId: string;
  role: string;
  state: string;
  message: string;
  text: string;
  assetId?: string;
  revision: number;
  matchesScript?: boolean;
};
type Library = {
  brands: Brand[];
  projects: { id: string; title: string; revision: number }[];
  costs: Record<string, number>;
};
type Rights = { canEdit: boolean; canSpend: boolean; dependencies: Record<string, (keyof Brief)[]> };
type Run = Version &
  Rights & { adopted: boolean; history: Pick<Version, 'revision' | 'createdAt'>[]; jobs: Job[] };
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
const running = (j: Job) => ['running', 'queued'].includes(j.state);
function cached(key: string) {
  try {
    return JSON.parse(sessionStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
function initial(key: string): Brief {
  const seed = cached(key);
  return seed?.brief || init(seed || {});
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
  return html ? <iframe title={name} sandbox="allow-scripts" srcDoc={content} /> : <p>{content}</p>;
}
function RoleResult({
  job,
  pid,
  apply,
  stop,
  retry,
}: {
  job: Job;
  pid: string;
  apply: () => void;
  stop: () => void;
  retry: () => void;
}) {
  const url = job.assetId ? imagePath(pid, job.assetId) : '';
  const { navigate } = useRouter();
  return (
    <div className="pr-job">
      <div className="pr-row">
        <strong>
          {roles[job.role]} · 第 {job.revision} 版
        </strong>
        <small>{job.message}</small>
      </div>
      {running(job) ? (
        <button onClick={stop}>停止任务</button>
      ) : job.state !== 'done' ? (
        <button onClick={retry}>重新确认费用并重试</button>
      ) : (
        <>
          {job.role === 'voice' && url && <audio controls src={url} />}
          {job.role === 'image' && url && <img alt="AI 主图" src={url} />}
          {job.text && <p className="pr-result">{job.text}</p>}
          {job.role === 'code' ? (
            <button onClick={() => navigate({ page: 'studio', projectId: pid, studio: 'code' })}>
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
  const { capabilitiesHealth } = useCapabilities();
  const seedKey = 'gdai:production' + (projectId ? ':' + projectId : '');
  const scratchKey = 'gdai:work:' + user?.id + ':' + (projectId || 'new');
  const [brief, setBrief] = useState<Brief>(() => initial(seedKey));
  const [library, setLibrary] = useState<Library>({ brands: [], projects: [], costs: {} });
  const [adopted, setAdopted] = useState(false);
  const [version, setVersion] = useState<Version>();
  const [{ canEdit, canSpend, dependencies }, setRights] = useState<Rights>({
    canEdit: !projectId,
    canSpend: !projectId,
    dependencies: {},
  });
  const [confirmedFacts, setConfirmedFacts] = useState(false);
  const [shares, setShares] = useState<Awaited<ReturnType<typeof api.listProjectShares>>['shares']>([]);
  const [history, setHistory] = useState<Pick<Version, 'revision' | 'createdAt'>[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [ratio, setRatio] = useState<Ratio>('feed');
  const [showPage, setShowPage] = useState(false);
  const [brandKey, setBrandKey] = useState('');
  const [busy, setBusy] = useState('正在读取创作单…');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [dirty, setDirty] = useState(false);
  const [link, setLink] = useState('');
  const [passcode, setPasscode] = useState('');
  const [hero, setHero] = useState<HTMLImageElement>();
  const [logo, setLogo] = useState<HTMLImageElement>();
  const [files, setFiles] = useState<{ id: string; name: string; mime: string }[]>([]);
  const [role, setRole] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const [authorizedHero, setAuthorizedHero] = useState('');
  const [previewDelivery, setPreviewDelivery] = useState(false);
  const reuseId = useRef(crypto.randomUUID());
  const pid = useRef(projectId || '');
  const createId = useRef(crypto.randomUUID());
  const requestIds = useRef(new Map<string, string>());
  const canvas = useRef<HTMLCanvasElement>(null);
  const delivery = useRef<HTMLElement>(null);
  const versionNumber = version?.revision || 0;
  const selectable = version ? Object.keys(version.outputs).filter((k) => !version.stale.includes(k)) : [];
  const available = selected.filter((k) => selectable.includes(k));
  const failed = version?.failed || [];
  const retryable = failed.filter((key) => key !== 'srt' || (!dirty && selectable.includes('voice')));
  const caseItem = getShowcaseCase(brief.templateId);
  const heroUrl = brief.hero
    ? imagePath(pid.current, brief.hero)
    : brief.templateId === 'guyu-tea'
      ? teaPhoto
      : brief.templateId === 'opening-invite'
        ? openingPhoto
        : '';
  const update = (patch: Partial<Brief>) => {
    if (!canEdit) return;
    if ('hero' in patch) setAuthorizedHero('');
    setPreviewDelivery(false);
    setBrief((b) => revise(b, patch));
    setDirty(true);
    setConfirmedFacts(false);
    setLink('');
    setRole('');
    setMessage('');
  };
  const impact =
    version && dirty
      ? Object.keys(version.outputs).filter(
          (key) =>
            dependencies[key]?.some((field) => version.brief[field] !== brief[field]) ||
            (key === 'page' &&
              brief.templateId === 'opening-invite' &&
              version.brief.script !== brief.script),
        )
      : [];
  const conflicts = version && dirty ? oldFacts(version.brief, brief) : [];
  function chooseTemplate(id: string) {
    const sample = getShowcaseCase(id);
    if (!sample) {
      update({ templateId: '', items: '', action: '查看详情' });
      return;
    }
    const seed = init({ ...sample.seed, items: [...sample.copy] });
    const patch: Partial<Brief> = { templateId: id, items: seed.items, action: seed.action, kind: seed.kind };
    if (!brief.title || brief.title === caseItem?.title) patch.title = seed.title;
    if (!brief.copy || brief.copy === caseItem?.description) patch.copy = seed.copy;
    if (!brief.script && sample.kind === 'audio') patch.script = seed.script;
    if (!brief.brand) patch.color = seed.color;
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
    setAuthorizedHero('');
    setPreviewDelivery(false);
    setVersion(v);
    setBrief(v.brief);
    setDirty(false);
    setLink('');
    setSelected(Object.keys(v.outputs).filter((k) => !v.stale.includes(k)));
    sessionStorage.removeItem(scratchKey);
    sessionStorage.removeItem(seedKey);
  };
  useEffect(() => {
    let live = true;
    async function boot() {
      const [lib, doc, project] = await Promise.all([
        request<Library>('/api/production'),
        projectId ? request<Run>(endpoint(projectId)) : undefined,
        projectId ? api.getProject(projectId, { messageLimit: 1 }) : undefined,
      ]);
      if (!live) return;
      setLibrary(lib);
      const local = cached(scratchKey);
      const seed = cached(seedKey);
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
      } else if (project && !seed) setBrief((b) => ({ ...b, title: project.title }));
      else if (project && seed?.attachments) {
        const img = project.assets.find(
          (a) => seed.attachments.includes(a.id) && a.mime.startsWith('image/'),
        );
        if (img) setBrief((b) => ({ ...b, hero: img.id }));
      }
      if (local && doc?.canEdit !== false && !seed && local.revision === (doc?.revision || 0)) {
        setBrief(local.brief);
        setDirty(true);
        setMessage('已恢复本页未保存的编辑。');
        if (!projectId && local.pid) pid.current = local.pid;
      }
    }
    boot()
      .catch((e) => {
        if (live) setError(e.message);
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
        JSON.stringify({ revision: versionNumber, brief, pid: pid.current }),
      );
      sessionStorage.removeItem(seedKey);
    } catch {
      setError('浏览器空间不足，请保存创作单。');
    }
  }, [dirty, brief]);
  useEffect(() => {
    if (!jobs.some(running) || !online || busy) return;
    let live = true;
    const timer = setInterval(() => {
      request<Job[]>(endpoint(pid.current) + '/jobs')
        .then((list) => {
          if (live) setJobs(list);
        })
        .catch(() => {
          if (live) setMessage('正在重新连接任务，已提交的工作会保留。');
        });
    }, 3000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [jobs, busy, online]);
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
      title: next.title || '新一期活动',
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
  async function save(keys: string[] = [], option?: { restore?: number; voice?: string }) {
    if (!option?.restore && conflicts.length && !confirmedFacts)
      throw Error('文案里还有旧信息，请核对后再保存。');
    if (!option?.restore && !brief.title.trim()) throw Error('请先写下作品标题。');
    if (keys.length && flaggedWords.length)
      throw Error('请先处理禁用词「' + flaggedWords.join('、') + '」。');
    const id = await ensureProject();
    const next = keys.length ? filled(brief) : brief;
    const outputs: Record<string, boolean | string> = {};
    const missed: string[] = [];
    async function render(key: string) {
      if (key in formats || key === 'page') {
        if ((heroUrl && !hero) || (brief.logo && !logo)) throw Error('图片尚未载入，请稍后再试。');
        if (key === 'page') outputs.page = pageSource(next, hero);
        else {
          const sheet = document.createElement('canvas');
          paint(sheet, next, key as Ratio, hero, logo);
          const png = sheet.toDataURL('image/png');
          if (!png.startsWith('data:image/png;base64,') || png.length > 8 * 1024 * 1024 + 22)
            throw Error('无法导出海报，请换用较小的主图。');
          outputs[key] = png;
        }
      } else if (key === 'voice' && option?.voice) outputs.voice = option.voice;
      else if (key === 'srt')
        outputs.srt = await subtitle(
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
    const v = await post<Version>(endpoint(id), {
      brief: next,
      outputs,
      failed: missed,
      restore: option?.restore,
      expected: versionNumber,
      requestId: crypto.randomUUID(),
    });
    setCurrent(v);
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
      setTimeout(() => delivery.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 100);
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
    const { brand: name, color, tone, avoid, logo, audience } = brief;
    const saved = await post<Brand>('/api/production/brands', {
      brand: name,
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
  const mode = (r: string) => (r === 'voice' ? 'speech' : ['image', 'code'].includes(r) ? r : 'chat');
  const cost = (r: string) => library.costs[mode(r)];
  const ready = (r: string) =>
    ({
      chat: capabilitiesHealth?.chatReady,
      image: capabilitiesHealth?.imageReady,
      code: capabilitiesHealth?.codingReady,
      speech: capabilitiesHealth?.speechReady,
    })[mode(r)];
  async function submitRole() {
    const key = versionNumber + ':' + role;
    const requestId = requestIds.current.get(key) || crypto.randomUUID();
    requestIds.current.set(key, requestId);
    const list = await post<Job[]>(endpoint(pid.current) + '/jobs', {
      requestId,
      role,
      cost: cost(role),
      expected: versionNumber,
    });
    requestIds.current.delete(key);
    setJobs(list);
    setRole('');
    setMessage('已提交，可离开本页，回来后查看进度。');
  }
  function apply(job: Job) {
    if (job.role === 'voice') {
      if (dirty || (job.revision !== versionNumber && !job.matchesScript)) {
        setError('请在原稿对应的版本加入配音，或使用当前口播稿重新合成。');
        return;
      }
      void work('正在匹配字幕…', () => save(['voice', 'srt'], { voice: job.assetId }));
    } else if (job.role === 'image' && job.assetId) {
      update({ hero: job.assetId });
      setShowPage(false);
    } else if (job.text) update({ [job.role]: job.text.slice(0, 4000) });
  }
  async function share() {
    const result = await api.createProjectShare(pid.current, {
      title: version!.brief.title,
      scope: 'delivery',
      assetIds: available.map((k) => version!.outputs[k].id),
      expiresInDays: 7,
      passcode: passcode || undefined,
    });
    setLink(location.origin + (result.share.url || '/share/' + result.share.slug));
    setShares((list) => [result.share, ...list]);
  }
  const field = (
    key: Exclude<keyof Brief, 'attachments'>,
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
    <button className={className} onClick={() => work('正在排版…', () => save(keys))}>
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
                : '核对一次信息，排出四种海报、一份网页和三份文案。'}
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
        {(busy || error || message || !online) && (
          <div className={'pr-note' + (error ? ' bad' : '')} role="status">
            {!online ? '网络已断开，编辑暂存在当前标签页。' : busy || error || message}
          </div>
        )}
        {!busy && !canEdit && <div className="pr-note">当前为只读，可查看和下载已完成的作品。</div>}
        <fieldset disabled={!!busy || !canEdit} className="pr-layout">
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
                {showcaseCategories.map((c) => (
                  <button
                    key={c.id}
                    aria-pressed={brief.kind === c.id}
                    onClick={() => {
                      if (c.id !== brief.kind) {
                        chooseTemplate(showcaseCases.find((sample) => sample.kind === c.id)!.id);
                      }
                    }}
                  >
                    {c.label}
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
                  <option value="">基础活动页</option>
                  {showcaseCases
                    .filter((s) => s.kind === brief.kind)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} · {s.action}
                      </option>
                    ))}
                </select>
              </label>
              {field('title', '作品标题', 100, '例如，松林露天放映会')}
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
                        color: b.color,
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
                {field('tone', '语气', 100)}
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
                        await navigator.clipboard.writeText(
                          [brief.brand, brief.title, brief.date, brief.price, brief.copy]
                            .filter(Boolean)
                            .join('\n'),
                        );
                        setMessage('已复制主文案和活动信息。');
                      })
                    }
                  >
                    复制宣传文案
                  </button>
                )}
                {field('social', '社交平台', 4000, '朋友圈、小红书和短视频', 3)}
                {field('script', '口播稿', 4000, '使用 AI 配音前可逐字修改', 3)}
                {field('voiceId', '声音编号', 200, '留空使用默认声音')}
                {field('action', '行动引导', 80)}
                {caseItem && field('items', '互动选项（每行一项）', 1200, '', 3)}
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
              <div className="pr-row">
                <button onClick={() => work('正在保存…', () => save())}>
                  <FileText size={16} />
                  保存创作单
                </button>
                {runButton(
                  <>
                    <Wand2 size={17} />
                    生成整套作品
                  </>,
                  basic,
                  'primary',
                )}
              </div>
              <small>免费生成 8 个文件。保留已填的文案，空白处使用基础模板。</small>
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
                        !cost(key) ||
                        (key === 'voice' && !brief.script)
                      }
                      onClick={() => setRole(key)}
                    >
                      {title}
                      <small>
                        {!ready(key)
                          ? '暂不可用'
                          : key === 'voice' && !brief.script
                            ? '先写口播稿'
                            : cost(key) + ' 积分'}
                      </small>
                    </button>
                  ))}
                </div>
                {role && (
                  <div className="pr-confirm">
                    <strong>
                      {roles[role]} · 第 {versionNumber} 版
                    </strong>
                    <p>
                      {role === 'code'
                        ? '将在网页工坊创建代码版本。'
                        : role === 'voice'
                          ? '按当前口播稿直接朗读。'
                          : '结果先供预览，采用后再更新作品。'}
                      提交时预占 {cost(role)} 积分，失败后自动退回。
                    </p>
                    <div className="pr-row">
                      <button onClick={() => setRole('')}>取消</button>
                      <button
                        className="primary"
                        disabled={dirty || !ready(role)}
                        onClick={() => work('正在提交…', submitRole)}
                      >
                        确认使用 {cost(role)} 积分
                      </button>
                    </div>
                  </div>
                )}
                {jobs.map((j) => (
                  <RoleResult
                    key={j.taskId}
                    job={j}
                    pid={pid.current}
                    apply={() => apply(j)}
                    stop={() =>
                      work('正在停止…', async () =>
                        setJobs(await post<Job[]>(endpoint(pid.current) + '/stop', { taskId: j.taskId })),
                      )
                    }
                    retry={() => {
                      if (dirty) setError('请先保存创作单。');
                      else setRole(j.role);
                    }}
                  />
                ))}
              </section>
            )}
            {!!versionNumber && (
              <section>
                <h2>继续精修</h2>
                <div className="pr-options">
                  {(['chat', 'image', 'canvas', 'speech', 'code', 'workflow'] as const).map((studio, i) => (
                    <button
                      key={studio}
                      onClick={() => navigate({ page: 'studio', studio, projectId: pid.current })}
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
                  <iframe title="网页预览" sandbox="allow-scripts" srcDoc={pageSource(filled(brief), hero)} />
                ) : (
                  <canvas ref={canvas} aria-label={names[ratio] + '预览'} />
                )}
              </div>
              <div className="pr-row">
                {fileInput(false)}
                {hero && (
                  <button
                    onClick={() =>
                      update({
                        hero: '',
                        templateId: ['guyu-tea', 'opening-invite'].includes(brief.templateId)
                          ? ''
                          : brief.templateId,
                      })
                    }
                  >
                    移除主图
                  </button>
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
                  <small>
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
                                <audio controls src={urlFor(key)} />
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
                                  await navigator.clipboard.writeText(link);
                                  setMessage('链接已复制');
                                })
                              }
                            >
                              <Check size={16} />
                              复制链接
                            </button>
                          </>
                        ) : (
                          <button onClick={() => work('正在创建分享…', share)}>
                            <Link2 size={16} />
                            创建分享链接
                          </button>
                        )}
                      </details>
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
                {shares.length > 0 && (
                  <details>
                    <summary>管理有效分享（{shares.length}）</summary>
                    {shares.map((s) => (
                      <div key={s.id} className="pr-row">
                        <a target="_blank" rel="noreferrer" href={s.url || '/share/' + s.slug}>
                          {s.title} · {new Date(s.createdAt).toLocaleString('zh-CN')}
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
                    <span>第 {v.revision} 版</span>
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
