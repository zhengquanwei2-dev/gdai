import { useCallback, useState, useEffect } from 'react';
import { request } from '../../core/api';
import { Button } from '../../ui/Primitives';
import { licenseNames, studioNames, SubmissionFiles, type Submission } from '../../ui/SubmissionDialog';

export function TemplateReviews({
  onReviewed,
  refreshVersion = 0,
}: {
  onReviewed?: () => void;
  refreshVersion?: number;
}) {
  const [items, setItems] = useState<Submission[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const refresh = useCallback(() =>
    request<{ items: Submission[] }>('/api/admin/template-reviews')
      .then((r) => {
        setItems(r.items);
        setMessage('');
      })
      .catch((e) => setMessage(e.message)), []);
  useEffect(() => {
    void refresh();
  }, [refresh, refreshVersion]);
  async function review({ id, reviewRevision }: Submission, decision: string) {
    if (busy) return;
    setBusy(true);
    try {
      await request('/api/admin/template-reviews', { method: 'POST', body: { id, reviewRevision, decision } });
      await refresh();
      onReviewed?.();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="ms-card ms-card-pad" style={{ marginBottom: 16 }}>
      <summary style={{ cursor: 'pointer' }}>投稿审核（{items.length}）</summary>
      {message && <p role="status">{message}</p>}
      {items.map((item) => (
        <article key={`${item.id}-${item.reviewRevision}`} style={{ paddingBlock: 15, overflowWrap: 'anywhere' }}>
          <b>
            {item.title} · {item.authorName} · 第 {item.reviewRevision} 版
          </b>
          <p>{item.summary}</p>
          <p>{[studioNames[item.kind], item.category, ...item.tags.map(tag => `#${tag}`)].join(' · ')}</p>
          <p>{licenseNames[item.license]} · {item.allowIndexing ? '允许搜索引擎收录' : '关闭搜索引擎收录'}</p>
          {item.publishPrompt && <p style={{ whiteSpace: 'pre-wrap', maxHeight: 260, overflow: 'auto' }}>
            {String(item.payload?.prompt || '')}
          </p>}
          <SubmissionFiles files={item.files} />
          <Button size="sm" disabled={busy} onClick={() => review(item, 'approve')}>
            通过并公开
          </Button>{' '}
          <Button size="sm" disabled={busy} onClick={() => review(item, 'reject')}>
            退回原稿
          </Button>
        </article>
      ))}
      <Button size="sm" disabled={busy} onClick={refresh}>
        刷新列表
      </Button>
    </details>
  );
}
