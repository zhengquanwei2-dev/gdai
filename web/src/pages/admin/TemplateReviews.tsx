import { useState, useEffect } from 'react';
import { request } from '../../core/api';
import { Button } from '../../ui/Primitives';
import type { MarketplaceItem } from '../../core/types';
export function TemplateReviews() {
  const [items, setItems] = useState<MarketplaceItem[]>([]);
  const [message, setMessage] = useState('');
  const refresh = () =>
    request<{ items: MarketplaceItem[] }>('/api/admin/template-reviews')
      .then((r) => {
        setItems(r.items);
        setMessage('');
      })
      .catch((e) => setMessage(e.message));
  useEffect(() => {
    void refresh();
  }, []);
  async function review(id: string, decision: string) {
    try {
      await request('/api/admin/template-reviews', { method: 'POST', body: { id, decision } });
      await refresh();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  return (
    <details className="ms-card ms-card-pad" style={{ marginBottom: 16 }}>
      <summary style={{ cursor: 'pointer' }}>模板审核（{items.length}）</summary>
      {message && <p role="status">{message}</p>}
      {items.map((item) => (
        <article key={item.id} style={{ paddingBlock: 15, overflowWrap: 'anywhere' }}>
          <b>
            {item.title} · {item.authorName}
          </b>
          <p>{item.summary}</p>
          <p>作者已同意站内复刻和修改</p>
          <p style={{ whiteSpace: 'pre-wrap', maxHeight: 260, overflow: 'auto' }}>
            {String(item.payload?.prompt || '')}
          </p>
          <Button size="sm" onClick={() => review(item.id, 'approve')}>
            通过并公开
          </Button>{' '}
          <Button size="sm" onClick={() => review(item.id, 'reject')}>
            退回为私人模板
          </Button>
        </article>
      ))}
      <Button size="sm" onClick={refresh}>
        刷新列表
      </Button>
    </details>
  );
}
