import { useCallback, useState, useEffect } from 'react';
import { request } from '../../core/api';
import { getShowcaseCase } from '../../showcase/catalog';

const sources: Record<string, string> = {
  direct: '直接访问',
  wechat: '微信',
  xiaohongshu: '小红书',
  douyin: '抖音',
  share: '分享',
  search: '搜索引擎',
  campaign: '推广活动',
  other: '其他',
};
const pages: Record<string, string> = {
  home: '首页', discover: '发现', produce: '超级创作', download: '下载',
  topics: '专题', tools: '工具', tutorials: '教程', pricing: '价格', support: '帮助',
};
type Cohort = {
  eligible: number;
  responses: number;
  secondDemand: number;
  reusedWithin7Days: number;
  reuseRate: number | null;
};
type Vital = { page: string; device: string; metric: 'lcp' | 'inp' | 'cls'; samples: number; p75: number };
const measures = {
  lcp: { label: '主要内容显示', unit: '毫秒', limit: 2500 },
  inp: { label: '交互响应', unit: '毫秒', limit: 200 },
  cls: { label: '布局偏移', unit: '', limit: 0.1 },
};
type TrialMetric = { samples: number; converted: number; rate: number | null };
type Stats = {
  unique: Record<string, number>;
  quick: { minimumSamples: number; preview: TrialMetric; download: TrialMetric };
  adoption?: TrialMetric;
  reuse?: { current: Cohort; mature: Cohort };
  vitals?: Vital[];
  exporters: number;
  repeatExporters: number;
  adopted: number;
  channels: {
    source: string; campaign: string; device: string; reached: number; visitors: number;
    continued: number; quickResults: number; firstOutputs: number; exporters: number; adopters: number;
  }[];
  views: number;
  edits: number;
  starts: number;
  downloads: number;
  produced: number;
  shares: number;
  likes: number;
  favorites: number;
  top: { templateId: string; title?: string; views: number; starts: number }[];
};

function ReuseStats({ group, label }: { group: Cohort; label: string }) {
  return (
    <div>
      <div className="ms-hint">{label}</div>
      <strong style={{ fontSize: 24 }}>{group.reuseRate == null ? '暂无样本' : `${(100 * group.reuseRate).toFixed(1)}%`}</strong>
      <div className="ms-hint">首次导出 {group.eligible} 人，反馈 {group.responses} 人</div>
      <div className="ms-hint">有再次需求 {group.secondDemand} 人，确认复用 {group.reusedWithin7Days} 人</div>
    </div>
  );
}

function PageVitals({ rows }: { rows: Vital[] }) {
  const [page, setPage] = useState('home');
  const filtered = rows.filter((row) => row.page === page);
  return (
    <section aria-label="页面体验">
      <div className="admin-section-head">
        <h3>页面体验</h3>
        <select className="ms-select" style={{ width: 'auto' }} aria-label="选择统计页面"
          value={page} onChange={(event) => setPage(event.target.value)}>
          {Object.entries(pages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <p className="ms-hint">按设备分别计算，75% 的有效测量结果小于或等于表中数值。缺少测量的访问不计入对应指标。</p>
      {filtered.length ? (
        <div className="ms-table-wrap">
          <table className="ms-table ms-table-responsive" aria-label={pages[page] + '近七天页面体验'}>
            <thead><tr><th>设备</th><th>指标</th><th>实测</th><th>目标上限</th><th>样本</th></tr></thead>
            <tbody>{filtered.map(({ device, metric, p75, samples }) => {
              const info = measures[metric];
              return (
                <tr key={device + metric}>
                  <td data-label="设备">{device === 'phone' ? '手机' : '大屏'}</td>
                  <td data-label="指标">{info.label}</td>
                  <td data-label="实测">{p75}{info.unit}{p75 > info.limit && ' · 超出目标'}</td>
                  <td data-label="目标上限">{info.limit}{info.unit}</td>
                  <td data-label="样本">{samples}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : <p className="ms-hint">{pages[page]}暂无测量记录</p>}
    </section>
  );
}

function TrialRate({ label, metric }: { label: string; metric: TrialMetric }) {
  const { samples, converted, rate } = metric;
  return (
    <div>
      <div className="ms-hint">{label}</div>
      <strong style={{ fontSize: 24 }}>
        {rate === null ? (samples ? '样本不足' : '暂无样本') : `${(rate * 100).toFixed(1)}%`}
      </strong>
      <div className="ms-hint">完成 {converted} 人，共 {samples} 人</div>
    </div>
  );
}

export function ShowcaseStats({ refreshVersion }: { refreshVersion: number }) {
  const [stats, setStats] = useState<Stats>();
  const [error, setError] = useState('');
  const load = useCallback(() =>
    request<Stats>('/api/admin/showcase')
      .then((r) => {
        setStats(r);
        setError('');
      })
      .catch((e) => setError(e.message)), []);
  useEffect(() => {
    void load();
  }, [load, refreshVersion]);
  return (
    <section className="ms-card ms-card-pad" style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h2>近七天的作品创作</h2>
        <button className="ms-btn ms-btn-secondary" onClick={load}>
          刷新
        </button>
      </div>
      {error && <p role="status">{error}</p>}
      {stats && (
        <>
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', margin: '16px 0' }}>
            {Object.entries({
              打开案例: stats.views,
              更新预览: stats.edits,
              选择复刻: stats.starts,
              下载案例: stats.downloads,
              已出品项目: stats.produced,
              交付分享: stats.shares,
              打包下载账号: stats.exporters,
              导出多个项目的账号: stats.repeatExporters,
              确认使用的项目: stats.adopted,
            }).map(([label, num]) => (
              <div key={label}>
                <div className="ms-hint">{label}</div>
                <strong style={{ fontSize: 24 }}>{num}</strong>
              </div>
            ))}
          </div>
          <p className="ms-hint">
            案例操作按次数统计，已出品项目按项目去重。全站累计账号收藏 {stats.favorites} 次，点赞{' '}
            {stats.likes} 次。
          </p>
          {stats.quick && (
            <>
              <h3>近七天首次试做</h3>
              <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', margin: '12px 0' }}>
                <TrialRate label="5 分钟内生成预览" metric={stats.quick.preview} />
                <TrialRate label="15 分钟内预览后下载" metric={stats.quick.download} />
              </div>
              <p className="ms-hint">
                每位访客只计近七天内的首次试做。同一会话中从开始试做计时，再次试做前依次记录预览和下载。
                各项只统计已满相应观察时长的访客，少于 {stats.quick.minimumSamples} 人时不显示转化率。
              </p>
            </>
          )}
          {stats.adoption && <>
            <h3>七天内确认采用</h3>
            <TrialRate label="首次试做后标记已使用" metric={stats.adoption} />
            <p className="ms-hint">统计已满七天观察期的上一批试做访客。仅计入用户主动确认使用的作品。</p>
          </>}
          {stats.reuse && <>
            <h3>首次导出后的七日复用</h3>
            <div className="admin-reuse-grid">
              <ReuseStats label="前七天首次导出" group={stats.reuse.mature} />
              <ReuseStats label="近七天首次导出 · 观察中" group={stats.reuse.current} />
            </div>
            <p className="ms-hint">在反馈有再次创作需求的账号中，统计七天内导出另一项目并确认复用的比例。</p>
          </>}
          <h3>从案例到创作</h3>
          <p>
            打开 {stats.unique.view || 0}　编辑 {stats.unique.edit || 0}　选择复刻 {stats.unique.start || 0}
            　登录状态下进入创作 {stats.unique.continue || 0}
          </p>
          <p className="ms-hint">登录访客按账号去重，其余按浏览器去重。打包下载按账号统计，实际采用由项目所有者标记。</p>
          <h3>访问来源与创作结果</h3>
          {stats.channels.map((s) => (
            <details className="admin-channel" key={[s.source, s.device, s.campaign].join('/')}>
              <summary>{sources[s.source] || sources.other}{s.campaign && ' · ' + s.campaign} · {s.device === 'phone' ? '手机' : '大屏'}　访问 {s.reached}　试做成功 {s.quickResults}</summary>
              <p>查看案例 {s.visitors}　进入创作 {s.continued}　首次出品 {s.firstOutputs}　打包下载 {s.exporters}　确认采用 {s.adopters}</p>
            </details>
          ))}
          {!stats.channels.length && <p className="ms-hint">暂无访问记录</p>}
          {stats.vitals && <PageVitals rows={stats.vitals} />}
          <h3>近期热门案例</h3>
          {!stats.top.length && <p className="ms-hint">暂无案例操作记录</p>}
          {stats.top.map((row) => (
            <p key={row.templateId}>
              {row.title || getShowcaseCase(row.templateId)?.title || '公开作品'}　查看 {row.views} 次，选择复刻 {row.starts} 次
            </p>
          ))}
        </>
      )}
    </section>
  );
}
