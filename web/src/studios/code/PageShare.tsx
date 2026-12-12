import React, { useState } from 'react';
import { Copy, ExternalLink, Share2 } from 'lucide-react';
import { api } from '../../core/api';
import { copyText } from '../../core/clipboard';
import { useToast } from '../../core/store';
import type { ProjectShare, ProjectVersion } from '../../core/types';
import { Modal } from '../../ui/Modal';
import { Button } from '../../ui/Primitives';
import { shareLicenseLabels } from '../../ui/ProjectShareDialog';

export function PageShare({ project, entry, version, hasDraft, build, close, manage, onRefresh }: {
  project: { id: string; title: string };
  entry: string;
  version?: ProjectVersion;
  hasDraft: boolean;
  build: () => Promise<string>;
  close: () => void;
  manage: () => void;
  onRefresh: () => Promise<void>;
}) {
  const { notify } = useToast();
  const [days, setDays] = useState('7');
  const [license, setLicense] = useState<keyof typeof shareLicenseLabels>('display');
  const [passcode, setPasscode] = useState('');
  const [result, setResult] = useState<ProjectShare | null>(null);
  const [uploaded, setUploaded] = useState<{ html: string; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const link = result ? new URL(result.url || `/share/${result.slug}`, location.origin).href : '';

  const publish = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const assetIds: string[] = [];
      if (!version) {
        const html = await build();
        if (uploaded?.html === html) assetIds.push(uploaded.id);
        else {
          const file = new File([html], `${project.title}.html`, { type: 'text/html' });
          const asset = await api.uploadAsset(project.id, file);
          setUploaded({ id: asset.id, html });
          assetIds.push(asset.id);
          void onRefresh().catch(() => {});
        }
      }
      const { share } = await api.createProjectShare(project.id, {
        scope: 'delivery', license, assetIds, versionId: version?.id,
        title: version ? `${project.title} v${version.number}` : project.title,
        passcode: passcode.trim() || undefined, expiresInDays: Number(days),
      });
      setResult(share);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onOpenChange={(open) => { if (!open && !busy) close(); }} title={result ? '网页分享链接已生成' : '分享网页成品'}>
      <div className="gd-page-share">
        <strong>{project.title}</strong>
        <p className="ms-hint">{version ? `历史版本 v${version.number} · ${version.entry}` : `${entry} · ${hasDraft ? '含未保存的草稿' : '已保存的网页'}`}</p>
        {result ? <>
          <label>分享链接<input className="ms-input" readOnly value={link} onFocus={(e) => e.target.select()} /></label>
          <p className="ms-hint">{shareLicenseLabels[license]} · {result.expiresAt ? `${new Date(result.expiresAt).toLocaleDateString('zh-CN')} 到期` : `${days} 天有效`}{passcode.trim() ? ' · 已设置口令' : ''}</p>
          <div className="gd-version-actions">
            <a className="ms-btn ms-btn-secondary" href={link} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} />查看成品</a>
            <Button variant="primary" onClick={async () => {
              const copied = await copyText(link);
              notify({ tone: copied ? 'success' : 'info', title: copied ? '分享链接已复制' : '请选中链接手动复制' });
            }}><Copy size={15} />复制分享链接</Button>
          </div>
        </> : (
          <form onSubmit={(event) => { event.preventDefault(); void publish(); }}>
            {!version && <p className="ms-hint">生成链接时，项目资产会保存一份含关联样式与脚本的单页 HTML。多页站点可从版本对比中分享历史版本。</p>}
            <label>访问权限<select className="ms-input" disabled={busy} value={license} onChange={(e) => setLicense(e.target.value as keyof typeof shareLicenseLabels)}>
              {Object.entries(shareLicenseLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
            <div className="gd-version-pickers">
              <label>访问口令（选填）<input className="ms-input" disabled={busy} maxLength={128} value={passcode} onChange={(e) => setPasscode(e.target.value)} /></label>
              <label>有效天数<input className="ms-input" type="number" min={1} max={365} required disabled={busy} value={days} onChange={(e) => setDays(e.target.value)} /></label>
            </div>
            {error && <p role="alert" className="gd-page-warning">{error}</p>}
            <Button type="submit" variant="primary" disabled={busy}><Share2 size={15} />{busy ? '正在生成…' : '生成分享链接'}</Button>
          </form>
        )}
        <Button variant="ghost" size="sm" disabled={busy} onClick={manage}>分享其他文件或管理链接</Button>
      </div>
    </Modal>
  );
}
