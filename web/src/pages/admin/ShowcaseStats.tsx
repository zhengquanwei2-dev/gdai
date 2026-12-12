import { useState, useEffect } from 'react';
import { request } from '../../core/api';
import { getShowcaseCase } from '../../showcase/catalog';

const sources: Record<string, string> = {
  direct: '直接访问',
  wechat: '微信',
  xiaohongshu: '小红书',
  douyin: '抖音',
  share: '分享',
  other: '其他',
};
type Stats = {
  unique: Record<string, number>;
  exporters: number;
  repeatExporters: number;
  adopted: number;
  channels: { source: string; device: string; visitors: number; continued: number }[];
  views: number;
  edits: number;
  starts: number;
  downloads: number;
  produced: number;
  shares: number;
  likes: number;
  favorites: number;
  top: { templateId: string; views: number; starts: number }[];
};
export function ShowcaseStats() {
  const [stats, setStats] = useState<Stats>();
  const [error, setError] = useState('');
  const load = () =>
    request<Stats>('/api/admin/showcase')
      .then((r) => {
        setStats(r);
        setError('');
      })
      .catch((e) => setError(e.message));
  useEffect(() => {
    void load();
  }, []);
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
          <h3>从案例到创作</h3>
          <p>
            打开 {stats.unique.view || 0}　编辑 {stats.unique.edit || 0}　选择复刻 {stats.unique.start || 0}
            　登录状态下进入创作 {stats.unique.continue || 0}
          </p>
          <p className="ms-hint">每一步按浏览器去重。打包下载按账号统计，实际采用由项目所有者标记。</p>
          {stats.channels.map((s) => (
            <p key={s.source + s.device}>
              {sources[s.source]} · {s.device === 'phone' ? '手机' : '大屏'}　查看 {s.visitors}　进入创作{' '}
              {s.continued}
            </p>
          ))}
          <h3>近期热门案例</h3>
          {stats.top.map((row) => (
            <p key={row.templateId}>
              {getShowcaseCase(row.templateId)?.title}　查看 {row.views} 次，选择复刻 {row.starts} 次
            </p>
          ))}
        </>
      )}
    </section>
  );
}
