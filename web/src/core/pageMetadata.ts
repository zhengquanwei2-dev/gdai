let currentLoad: AbortController | undefined;

/** First loads reuse the server-rendered head. SPA transitions use the same public document. */
export function syncPageMetadata(path: string, fallbackTitle: string) {
  currentLoad?.abort();
  const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  const publicRoute = /^(?:\/|\/discover(?:\/[\w-]+)?|\/download|\/support)$/.test(path);
  const isPrivate = !publicRoute || new URLSearchParams(location.search).has('invite');
  if (!isPrivate && canonical && new URL(canonical.href).pathname === path) {
    document.title = document.head.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content || fallbackTitle;
    return;
  }

  const pageTags = 'link[rel="canonical"],meta[name="robots"],meta[name="description"],meta[property^="og:"],meta[name^="twitter:"],script[data-page-schema]';
  document.head.querySelectorAll(pageTags).forEach((node) => node.remove());
  document.title = fallbackTitle;
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex, nofollow';
  document.head.append(robots);
  if (isPrivate) return;

  const controller = new AbortController();
  currentLoad = controller;
  void fetch(path, { signal: controller.signal, headers: { Accept: 'text/html' } })
    .then(async (response) => {
      if (!response.ok) return;
      const html = await response.text();
      if (controller.signal.aborted) return;
      const next = new DOMParser().parseFromString(html.split('</head>', 1)[0] + '</head>', 'text/html');
      if (!next.head.querySelector('link[rel="canonical"]')) return;
      document.head.querySelectorAll(pageTags).forEach((node) => node.remove());
      document.head.append(...next.head.querySelectorAll(pageTags));
      document.title = next.title;
    })
    .catch(() => {
      // Navigation and offline editing still work with the local route title.
    });
}
