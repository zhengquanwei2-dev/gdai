import React, { useEffect, useState } from 'react';
import { Copy, Share2 } from 'lucide-react';
import { api } from '../core/api';
import { copyText } from '../core/clipboard';
import { useToast } from '../core/store';
import type { Asset, ProjectShare, ProjectVersion } from '../core/types';
import { Modal } from './Modal';
import { Button } from './Primitives';

const shareableType =
  /^(?:image\/(?:png|jpeg|gif|webp)|audio\/(?:mpeg|mp3|flac|wav|x-wav|ogg|mp4|webm)|video\/(?:mp4|webm|quicktime|ogg)|text\/(?:plain|markdown|html|vtt)|application\/(?:pdf|x-subrip))(?:;|$)/i;

export const shareLicenseLabels = {
  display: '仅查看',
  remix: '允许复刻',
  assets: '允许复刻和下载',
};

export function ProjectShareDialog({
  project,
  onClose,
}: {
  project: { id: string; title: string } | null;
  onClose: () => void;
}) {
  const { notify } = useToast();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [versions, setVersions] = useState<ProjectVersion[]>([]);
  const [versionId, setVersionId] = useState('');
  const [shares, setShares] = useState<ProjectShare[]>([]);
  const [passcode, setPasscode] = useState('');
  const [license, setLicense] = useState<keyof typeof shareLicenseLabels>('display');
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const projectId = project?.id;

  useEffect(() => {
    if (!projectId) return;
    let active = true;
    setLoading(true);
    setError('');
    setAssets([]);
    setVersions([]);
    setShares([]);
    setSelected([]);
    setVersionId('');
    setPasscode('');
    setLicense('display');
    setDays(7);
    void Promise.allSettled([
      api.getProject(projectId),
      api.listVersions(projectId),
      api.listProjectShares(projectId),
    ]).then(([detail, code, history]) => {
      if (!active) return;
      if (detail.status === 'fulfilled')
        setAssets(detail.value.assets.filter((asset) => shareableType.test(asset.mime || '')));
      else setError((detail.reason as Error).message);
      if (code.status === 'fulfilled')
        setVersions(code.value.versions.filter((version) => Boolean(version.entry)));
      if (history.status === 'fulfilled') setShares(history.value.shares);
      else setError((history.reason as Error).message);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [projectId]);

  const copy = async (share: ProjectShare) => {
    const url = new URL(share.url || '/share/' + share.slug, window.location.origin).href;
    const copied = await copyText(url);
    notify({
      tone: copied ? 'success' : 'info',
      title: copied ? '公开分享链接已复制' : '分享链接已生成',
      description: url,
    });
  };

  const publish = async () => {
    if (!project || busy || (!selected.length && !versionId)) return;
    setBusy(true);
    setError('');
    try {
      const { share } = await api.createProjectShare(project.id, {
        title: project.title,
        scope: 'delivery',
        license,
        assetIds: selected,
        versionId: versionId || undefined,
        passcode: passcode.trim() || undefined,
        expiresInDays: days,
      });
      setShares((previous) => [share, ...previous]);
      setPasscode('');
      await copy(share);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (shareId: string) => {
    if (!project) return;
    try {
      await api.revokeProjectShare(project.id, shareId);
      setShares((previous) =>
        previous.map((share) =>
          share.id === shareId ? { ...share, revokedAt: new Date().toISOString() } : share,
        ),
      );
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <Modal
      open={Boolean(project)}
      onOpenChange={(open) => !open && onClose()}
      title={`分享作品 · ${project?.title || ''}`}
      description="勾选可以公开的成品。访客只会看到这次选中的文件和网页版本。"
    >
      <div style={{ display: 'grid', gap: 14 }}>
        {loading && (
          <p role="status" className="ms-hint">
            正在读取可分享作品…
          </p>
        )}
        {error && (
          <p role="alert" className="ms-hint">
            {error}
          </p>
        )}
        {!loading && (
          <fieldset style={{ display: 'grid', gap: 6, minWidth: 0, maxHeight: '34dvh', overflowY: 'auto' }}>
            <legend>公开文件（已选 {selected.length} 项）</legend>
            {assets.length === 0 && <span className="ms-hint">项目暂无可分享的文件。</span>}
            {assets.map((asset) => (
              <label
                key={asset.id}
                style={{ display: 'flex', alignItems: 'center', gap: 8, overflowWrap: 'anywhere' }}
              >
                <input
                  type="checkbox"
                  checked={selected.includes(asset.id)}
                  disabled={busy || (selected.length >= 40 && !selected.includes(asset.id))}
                  onChange={(event) => {
                    const checked = event.target.checked;
                    setSelected((previous) =>
                      checked ? [...previous, asset.id] : previous.filter((id) => id !== asset.id),
                    );
                  }}
                />
                {asset.name}
              </label>
            ))}
          </fieldset>
        )}
        {versions.length > 0 && (
          <label className="ms-field">
            网页预览版本
            <select
              className="ms-input"
              value={versionId}
              onChange={(event) => setVersionId(event.target.value)}
            >
              <option value="">无</option>
              {versions.map((version) => (
                <option key={version.id} value={version.id}>
                  v{version.number} · {version.summary}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="ms-field">
          收件人权限
          <select
            className="ms-input"
            disabled={busy}
            value={license}
            onChange={(event) => setLicense(event.target.value as keyof typeof shareLicenseLabels)}
          >
            {Object.entries(shareLicenseLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <div className="ms-form-grid-2">
          <label className="ms-field">
            访问口令（选填）
            <input
              className="ms-input"
              maxLength={128}
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
            />
          </label>
          <label className="ms-field">
            有效天数
            <input
              className="ms-input"
              type="number"
              min={1}
              max={365}
              value={days || ''}
              onChange={(event) => setDays(Number(event.target.value))}
            />
          </label>
        </div>
        <Button
          variant="primary"
          disabled={busy || loading || (!selected.length && !versionId) || days < 1 || days > 365}
          onClick={publish}
        >
          <Share2 size={15} /> {busy ? '正在生成…' : '生成并复制分享链接'}
        </Button>
        {shares.map((share) => (
          <div
            key={share.id}
            className="ms-card ms-card-pad"
            style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}
          >
            <span>
              {share.title}{' '}
              <span className="ms-hint">
                {share.revokedAt
                  ? '已撤销'
                  : share.needsRepublish
                    ? '旧链接待重新分享'
                    : `${shareLicenseLabels[share.license ?? 'assets']} · 访问 ${share.viewCount} 次`}
              </span>
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {!share.revokedAt && !share.needsRepublish && (
                <Button size="sm" variant="secondary" onClick={() => copy(share)} aria-label="复制分享链接">
                  <Copy size={13} />
                </Button>
              )}
              {!share.revokedAt && (
                <Button size="sm" variant="danger" onClick={() => revoke(share.id)}>
                  撤销
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
