export function installResize(shell, signal) {
  const handle = shell.querySelector('.panel-size');
  const set = (width) => {
    const max = Math.max(260, shell.clientWidth - 320);
    width = Math.round(Math.min(max, Math.max(260, width)));
    shell.style.setProperty('--works-width', width + 'px');
    handle.setAttribute('aria-valuenow', width);
    handle.setAttribute('aria-valuemin', '260');
    handle.setAttribute('aria-valuemax', max);
    return width;
  };
  let preferred = Number(localStorage.getItem('moshu:preview-width'));
  const fit = () => {
    if (preferred) set(preferred);
    else {
      handle.setAttribute(
        'aria-valuenow',
        shell.querySelector('.inspector').offsetWidth,
      );
      handle.setAttribute('aria-valuemin', '260');
      handle.setAttribute(
        'aria-valuemax',
        Math.max(260, shell.clientWidth - 320),
      );
    }
  };
  fit();
  const observer = new ResizeObserver(fit);
  observer.observe(shell);
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  const changed = (w) => {
    preferred = set(w);
    localStorage.setItem('moshu:preview-width', preferred);
  };
  handle.addEventListener(
    'pointerdown',
    (e) => {
      handle.setPointerCapture(e.pointerId);
      shell.classList.add('resizing');
    },
    { signal },
  );
  handle.addEventListener(
    'pointermove',
    (e) => {
      if (handle.hasPointerCapture(e.pointerId))
        set(shell.getBoundingClientRect().right - e.clientX);
    },
    { signal },
  );
  handle.addEventListener(
    'lostpointercapture',
    () => {
      shell.classList.remove('resizing');
      changed(shell.querySelector('.inspector').offsetWidth);
    },
    { signal },
  );
  handle.addEventListener(
    'keydown',
    (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      changed(
        shell.querySelector('.inspector').offsetWidth +
          (e.key === 'ArrowLeft' ? 32 : -32),
      );
    },
    { signal },
  );
}
const rowButton = (label, fn) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'text-btn';
  b.textContent = label;
  b.addEventListener('click', fn);
  return b;
};
export async function showVersions(
  area,
  { api, path, select, source, restore, stamp },
) {
  if (area.dataset.versions === stamp) return;
  area.dataset.versions = stamp;
  area.textContent = '正在读取版本…';
  try {
    const { versions } = await api(path + '/versions');
    if (!area.isConnected || area.dataset.versions !== stamp) return;
    area.replaceChildren();
    if (!versions.length) {
      area.textContent = '完成第一次编程交付后，可在这里查看和恢复版本。';
      return;
    }
    for (const v of versions) {
      const card = document.createElement('article');
      card.className = 'version-card';
      const h = document.createElement('strong');
      h.textContent = '版本 ' + v.number + ' · ' + v.title;
      const time = document.createElement('small');
      time.textContent = new Date(v.createdAt).toLocaleString('zh-CN');
      const changes = document.createElement('p');
      changes.textContent =
        v.changedFiles?.slice(0, 6).join('、') || v.summary || '';
      const buttons = document.createElement('div');
      buttons.className = 'task-actions';
      if (v.previewUrl) buttons.append(rowButton('预览', () => select(v)));
      if (source) buttons.append(rowButton('查看源码', () => source(v)));
      const download = document.createElement('a');
      download.href = v.downloadUrl;
      download.textContent = '下载源码';
      download.className = 'text-btn';
      buttons.append(download);
      buttons.append(rowButton('从这版继续', () => restore(v)));
      card.append(h, time, changes, buttons);
      area.append(card);
    }
  } catch (e) {
    if (area.dataset.versions === stamp) {
      area.textContent = e.message;
      delete area.dataset.versions;
    }
  }
}
export async function loadPluginTools(
  container,
  { api, id, selected, choose, manage = false },
) {
  container.replaceChildren();
  const msg = document.createElement('p');
  msg.className = 'muted';
  msg.textContent = '正在测试连接…';
  container.append(msg);
  try {
    const { tools } = await api(
      '/api/plugins/' + encodeURIComponent(id) + '/discover',
      { method: 'POST', body: {} },
    );
    if (!container.isConnected) return;
    msg.textContent = '已连接 · ' + tools.length + ' 个工具';
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = '搜索工具';
    search.setAttribute('aria-label', '搜索工具');
    const list = document.createElement('div');
    list.className = 'plugin-tool-list';
    const enabled = new Set(
      Array.isArray(selected) ? selected : tools.map((t) => t.name),
    );
    for (const tool of tools) {
      const row = document.createElement('label');
      row.className = 'plugin-tool';
      if (!manage) {
        const ck = document.createElement('input');
        ck.type = 'checkbox';
        ck.checked = enabled.has(tool.name);
        ck.onchange = () => {
          if (ck.checked) enabled.add(tool.name);
          else enabled.delete(tool.name);
          choose([...enabled]);
        };
        row.append(ck);
      }
      const title = document.createElement('strong');
      title.textContent = tool.title || tool.name;
      const descr = document.createElement('small');
      descr.textContent = tool.description || tool.name;
      row.append(title, descr);
      list.append(row);
    }
    search.oninput = () => {
      for (const row of list.children)
        row.hidden = !row.textContent
          .toLowerCase()
          .includes(search.value.toLowerCase());
    };
    container.append(search, list);
  } catch (e) {
    msg.textContent = '插件暂时不可用。' + e.message;
  }
}
