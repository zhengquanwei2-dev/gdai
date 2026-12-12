import { catalog, withImageSettings } from '../integrations/images/engine.mjs';
const cache = new Map();
function probe(config) {
  return withImageSettings({ comfyUrl: config.baseUrl, proxyUrl: config.proxyUrl }, () =>
    catalog(AbortSignal.timeout(2200), { refresh: true }),
  );
}
export async function checkRender(config, loader = probe) {
  if (!config?.baseUrl) return { state: 'unconfigured' };
  const key = JSON.stringify([config.baseUrl, config.proxyUrl]);
  const old = cache.get(key);
  if (old?.until > Date.now()) return old.promise;
  const promise = Promise.resolve()
    .then(() => loader(config))
    .then((info) => ({
      state: info?.checkpoint && info.nodeTypes?.length && !info.templateError ? 'ready' : 'incomplete',
      checkedAt: new Date().toISOString(),
    }))
    .catch(() => ({ state: 'unavailable', checkedAt: new Date().toISOString() }));
  if (cache.size >= 120) cache.delete(cache.keys().next().value);
  cache.set(key, { until: Date.now() + 60000, promise });
  return promise;
}
