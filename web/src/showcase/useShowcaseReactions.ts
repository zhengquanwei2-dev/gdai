import { useEffect, useState } from 'react';
import { request } from '../core/api';
import { playChime } from '../core/sound';
import { isBrandStorageKey, readBrandStorage, writeBrandStorage } from '../core/storage';

type Reactions = { favorite: string[]; like: string[] };

const endpoint = '/api/showcase/reactions';
const localKeys = ['showcase:favorites', 'fav-templates', 'showcase:likes'];

function storedIds(key: string): string[] {
  try {
    const value: unknown = JSON.parse(readBrandStorage(key) || '[]');
    return Array.isArray(value) ? value.filter((id) => typeof id === 'string' && id) : [];
  } catch {
    return [];
  }
}

function localReactions(): Reactions {
  return {
    favorite: [...new Set([...storedIds('showcase:favorites'), ...storedIds('fav-templates')])],
    like: [...new Set(storedIds('showcase:likes'))],
  };
}

async function loadAccount(signal: AbortSignal) {
  const pending = localReactions();
  if (!pending.favorite.length && !pending.like.length) return request<Reactions>(endpoint, { signal });
  const account = await request<Reactions>(`${endpoint}/merge`, { method: 'POST', body: pending, signal });
  // Another tab may have added a bookmark during the request.
  for (const key of localKeys) {
    const sent = key === 'showcase:likes' ? pending.like : pending.favorite;
    const remaining = storedIds(key).filter((id) => !sent.includes(id));
    writeBrandStorage(key, JSON.stringify(remaining));
  }
  return account;
}

export function useShowcaseReactions(userId?: string) {
  const [items, setItems] = useState(localReactions);
  const [busy, setBusy] = useState(Boolean(userId));
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setNotice('');
    setItems(localReactions());
    if (!userId) {
      setBusy(false);
      function refresh(event: StorageEvent) {
        if (!event.key || localKeys.some((key) => isBrandStorageKey(event.key, key))) setItems(localReactions());
      }
      window.addEventListener('storage', refresh);
      return () => window.removeEventListener('storage', refresh);
    }
    const controller = new AbortController();
    const { signal } = controller;
    setBusy(true);
    loadAccount(signal)
      .then((account) => {
        if (!signal.aborted) setItems(account);
      })
      .catch(() => {
        if (!signal.aborted) setNotice('账号收藏同步失败，暂时显示本机记录。');
      })
      .finally(() => {
        if (!signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [userId, attempt]);

  async function toggle(kind: keyof Reactions, templateId: string) {
    if (busy) return;
    const active = !items[kind].includes(templateId);
    if (!userId) {
      const next = active ? [templateId, ...items[kind]] : items[kind].filter((id) => id !== templateId);
      setItems({ ...items, [kind]: next });
      if (kind === 'favorite') {
        writeBrandStorage('showcase:favorites', JSON.stringify(next));
        writeBrandStorage('fav-templates', '[]');
        if (active) playChime('favorite');
      } else {
        writeBrandStorage('showcase:likes', JSON.stringify(next));
      }
      return;
    }
    setBusy(true);
    try {
      const updated = await request<Reactions>(endpoint, {
        method: 'POST',
        body: { templateId, kind, active },
      });
      setItems(updated);
      if (kind === 'favorite' && active) playChime('favorite');
      setNotice('');
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return {
    favorites: items.favorite,
    likes: items.like,
    busy,
    notice,
    reload: () => setAttempt((count) => count + 1),
    toggleFavorite: (id: string) => void toggle('favorite', id),
    toggleLike: (id: string) => void toggle('like', id),
  };
}
