// Keep one connection per open project, including while switching tools.
export function projectFeed({ api, current, render, report, requestScope = () => '' }) {
  let key,
    stream,
    timer,
    revision = 0,
    pending,
    again = false;
  const watchers = new Set();
  const active = (t) => ['running', 'queued'].includes(t?.state);
  function publish(p) {
    if (key !== p?.id || current()?.id !== key) return;
    render(p);
    for (const listener of watchers) listener(p);
  }
  function refresh() {
    if (!key) return;
    if (pending) {
      again = true;
      return pending;
    }
    const id = key, scope = requestScope(),
      version = revision;
    const fetchDoc = api('/api/projects/' + id)
      .then((p) => {
        if (key !== id) return;
        if(scope!==requestScope()){again=true;return;}
        if (revision !== version) {
          // A task can first arrive over SSE while this older snapshot is in flight.
          const latest = new Map(current()?.tasks.map((t) => [t.id, t]));
          p.tasks = p.tasks.map((t) => {
            const live = latest.get(t.id);
            latest.delete(t.id);
            return live?.updatedAt >= t.updatedAt ? live : t;
          });
          p.tasks.push(...latest.values());
        }
        publish(p);
      })
      .catch((e) => {
        if (key === id) report(e.message);
      })
      .finally(() => {
        if (pending !== fetchDoc) return;
        pending = null;
        if (again) {
          again = false;
          void refresh();
        }
      });
    pending = fetchDoc;
    return pending;
  }
  function connect(id) {
    if (id === key) return;
    clearTimeout(timer);
    stream?.close();
    stream = null;
    key = id;
    revision++;
    pending = null;
    again = false;
    watchers.clear();
    if (!key) return;
    function fallback() {
      if (key !== id) return;
      void refresh();
      timer = setTimeout(fallback, current()?.tasks.some(active) ? 1500 : 6500);
    }
    if (!window.EventSource) {
      fallback();
      return;
    }
    stream = new EventSource('/api/projects/' + id + '/events');
    stream.onopen = () => clearTimeout(timer);
    stream.onerror = () => {
      clearTimeout(timer);
      timer = setTimeout(fallback, 1800);
    };
    stream.onmessage = (event) => {
      if (key !== id || current()?.id !== id) return;
      const { kind, task } = JSON.parse(event.data);
      if (kind === 'snapshot' || !task) {
        void refresh();
        return;
      }
      const p = current(),
        previous = p.tasks.find((t) => t.id === task.id);
      revision++;
      publish({
        ...p,
        tasks: previous
          ? p.tasks.map((t) => (t.id === task.id ? task : t))
          : [...p.tasks, task],
      });
      if (
        !previous ||
        !active(task) ||
        previous.assetIds?.length !== task.assetIds?.length
      )
        void refresh();
    };
  }
  return {
    connect,
    refresh,
    subscribe(fn) {
      watchers.add(fn);
      return () => watchers.delete(fn);
    },
  };
}
