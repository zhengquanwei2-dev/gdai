// Shared by the React entry and standalone public topic pages.
(() => {
  if (typeof window === 'undefined' || window.gdaiShowcaseMetrics || !window.crypto?.randomUUID) return;
  const publicPages = ['home', 'discover', 'produce', 'download', 'topics', 'tools', 'tutorials', 'pricing', 'support'];
  const device = () => window.innerWidth <= 820 ? 'phone' : 'desktop';
  function storage(area, key, value) {
    try {
      const target = window[area];
      if (value === undefined) return target.getItem('gdai:showcase:' + key);
      target.setItem('gdai:showcase:' + key, value);
    } catch {
      // Storage may be disabled. In-memory identifiers last for this document.
    }
  }

  function attribution() {
    const query = new URLSearchParams(location.search);
    const utm = query.get('utm_source')?.toLowerCase();
    const medium = query.get('utm_medium')?.toLowerCase();
    const code = query.get('utm_campaign')?.toLowerCase() || '';
    const referrer = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : '';
    const external = referrer && referrer !== location.hostname;
    const search = /(^|\.)(baidu\.com|bing\.com|sogou\.com|so\.com|google\.(com|com\.hk|cn|co\.uk)|duckduckgo\.com|sm\.cn|yahoo\.com|yandex\.ru)$/;
    if (!utm && !medium && !code && !external && storage('sessionStorage', 'source')) {
      return {
        source: storage('sessionStorage', 'source'),
        campaign: storage('sessionStorage', 'campaign') || '',
      };
    }
    const campaign = /^[a-z][a-z0-9_-]{0,31}$/.test(code) ? code : '';
    let source = 'direct';
    if (medium === 'organic' || ['search', 'organic', 'seo'].includes(utm)) source = 'search';
    else if (['wechat', 'xiaohongshu', 'douyin', 'share', 'direct'].includes(utm)) source = utm;
    else if (utm || medium || code) source = 'campaign';
    else if (external && search.test(referrer)) source = 'search';
    else if (external && /(^|\.)weixin\.qq\.com$/.test(referrer)) source = 'wechat';
    else if (external && /(^|\.)xiaohongshu\.com$/.test(referrer)) source = 'xiaohongshu';
    else if (external && /(^|\.)douyin\.com$/.test(referrer)) source = 'douyin';
    else if (external) source = 'other';
    storage('sessionStorage', 'source', source);
    storage('sessionStorage', 'campaign', campaign);
    return { source, campaign };
  }

  function post(endpoint, payload) {
    return fetch('/api/public/showcase/' + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      referrerPolicy: 'no-referrer',
      keepalive: true,
    }).catch(() => {});
  }

  function monitorVitals(page) {
    if (!window.PerformanceObserver || document.visibilityState !== 'visible') return;
    const supported = PerformanceObserver.supportedEntryTypes || [];
    const values = { id: crypto.randomUUID(), page, device: device() };
    const observers = [];
    function observe(type, accept, options = {}) {
      if (!supported.includes(type)) return;
      const observer = new PerformanceObserver((list) => list.getEntries().forEach(accept));
      observer.observe({ type, buffered: true, ...options });
      observers.push({ observer, accept });
    }
    observe('largest-contentful-paint', (entry) => {
      values.lcp = Math.round(entry.startTime);
    });

    let start = 0;
    let previous = 0;
    let shift = 0;
    if (supported.includes('layout-shift')) values.cls = 0;
    observe('layout-shift', (entry) => {
      if (entry.hadRecentInput) return;
      if (entry.startTime - previous >= 1000 || entry.startTime - start >= 5000 || !shift) {
        start = entry.startTime;
        shift = 0;
      }
      previous = entry.startTime;
      shift += entry.value;
      values.cls = Math.max(values.cls, Number(shift.toFixed(4)));
    });

    // Keep only the slowest interactions. One interaction can include several DOM events.
    const slow = new Map();
    let minId = Infinity;
    let maxId = 0;
    observe('event', (entry) => {
      if (!entry.interactionId) return;
      const id = entry.interactionId;
      minId = Math.min(minId, id);
      maxId = Math.max(maxId, id);
      slow.set(id, Math.max(entry.duration, slow.get(id) || 0));
      if (slow.size > 10) slow.delete([...slow.entries()].sort((a, b) => a[1] - b[1])[0][0]);
    }, { durationThreshold: 16 });

    let lastReport;
    function report() {
      for (const { observer, accept } of observers) observer.takeRecords().forEach(accept);
      if (slow.size) {
        const durations = [...slow.values()].sort((a, b) => b - a);
        const count = performance.interactionCount || (maxId - minId) / 7 + 1;
        values.inp = durations[Math.min(Math.floor(count / 50), durations.length - 1)];
      }
      if (values.lcp == null && values.inp == null && values.cls == null) return;
      const snapshot = JSON.stringify(values);
      if (snapshot === lastReport) return;
      lastReport = snapshot;
      post('vitals', { ...values, elapsed: Math.round(performance.now()) });
    }
    setTimeout(report, 10000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') report();
    });
    window.addEventListener('pagehide', report);
  }

  let visitor;
  let sessionId;
  let origin;
  let account;
  let initialized = false;
  let landed = false;
  let quickEvents = Promise.resolve();
  function track(event, templateId, trialId) {
    if (!visitor) {
      visitor = storage('localStorage', 'visitor') || crypto.randomUUID();
      sessionId = storage('sessionStorage', 'session') || crypto.randomUUID();
      storage('localStorage', 'visitor', visitor);
      storage('sessionStorage', 'session', sessionId);
      origin = attribution();
    }
    const payload = {
      eventId: crypto.randomUUID(), event, templateId, trialId, visitor, sessionId, device: device(), ...origin,
    };
    // A local preview can render before the start request reaches the server.
    if (event.startsWith('quick_')) {
      quickEvents = quickEvents.then(() => post('event', payload));
    } else {
      post('event', payload);
    }
  }
  function enter(page, userId) {
    if (account && account !== userId) {
      visitor = undefined;
      landed = false;
      storage('localStorage', 'visitor', crypto.randomUUID());
      storage('sessionStorage', 'session', crypto.randomUUID());
      storage('sessionStorage', 'source', 'direct');
      storage('sessionStorage', 'campaign', '');
    }
    account = userId;
    if (!initialized) {
      initialized = true;
      if (publicPages.includes(page)) monitorVitals(page);
    }
    if (publicPages.includes(page) && !landed) {
      landed = true;
      track('landing');
      if (!userId) storage('sessionStorage', 'pending', '1');
    }
    if (userId && storage('sessionStorage', 'pending') === '1') {
      storage('sessionStorage', 'pending', '');
      track('login');
    }
  }
  window.gdaiShowcaseMetrics = { enter, track };
  const route = location.pathname.split('/')[1];
  if (['topics', 'tools', 'tutorials', 'pricing'].includes(route)) enter(route);
})();
