// Global Command Palette (Ctrl+K / Cmd+K) for instant navigation & workspace actions.
export function createCommandPalette({ getItems, icon, escapeText }) {
  const isMac = /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent || '');
  const modKey = isMac ? '⌘' : 'Ctrl';

  const dialog = document.createElement('dialog');
  dialog.id = 'cmd-palette';
  dialog.setAttribute('aria-label', '快速命令面板');
  dialog.innerHTML = `
    <div class="cmd-search-bar">
      ${icon('search')}
      <input type="search" id="cmd-input" autocomplete="off" spellcheck="false" placeholder="搜索项目、工作区或快捷操作…" aria-label="搜索命令或项目" />
      <button type="button" class="cmd-esc" data-cmd-close aria-label="关闭命令面板">ESC</button>
    </div>
    <div class="cmd-list" id="cmd-list" role="listbox" aria-label="匹配结果"></div>
    <footer class="cmd-foot">
      <div class="cmd-foot-keys">
        <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
        <span><kbd>Enter</kbd> 执行</span>
        <span><kbd>Esc</kbd> 关闭</span>
      </div>
      <span>${modKey}+K</span>
    </footer>
  `;
  document.body.append(dialog);

  const input = dialog.querySelector('#cmd-input');
  const list = dialog.querySelector('#cmd-list');
  let flatItems = [];
  let activeIndex = 0;
  let triggerEl = null;

  function render() {
    const query = input.value.trim().toLowerCase();
    const all = getItems(query) || [];
    const matched = query
      ? all.filter((item) => {
          const hay = [item.title, item.sub, item.group, item.keywords].filter(Boolean).join(' ').toLowerCase();
          return query.split(/\s+/).every((part) => hay.includes(part));
        })
      : all;

    flatItems = matched;
    if (activeIndex >= flatItems.length) activeIndex = 0;

    if (!flatItems.length) {
      list.innerHTML = '<div class="cmd-empty">没有匹配的项目或命令，试试换个关键词。</div>';
      return;
    }

    const groups = new Map();
    flatItems.forEach((item, idx) => {
      const g = item.group || '快捷操作';
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push({ ...item, _idx: idx });
    });

    const chunks = [];
    for (const [groupName, rows] of groups) {
      chunks.push(`<div class="cmd-group-label">${escapeText(groupName)}</div>`);
      for (const item of rows) {
        const selected = item._idx === activeIndex;
        chunks.push(
          `<button type="button" class="cmd-item" role="option" data-cmd-idx="${item._idx}" aria-selected="${selected}">` +
            icon(item.icon || 'arrow-up-right') +
            `<span class="cmd-item-main"><span class="cmd-item-title">${escapeText(item.title)}</span>` +
            (item.sub ? `<span class="cmd-item-sub">${escapeText(item.sub)}</span>` : '') +
            `</span>` +
            (item.shortcut ? `<kbd>${escapeText(item.shortcut.replace('MOD', modKey))}</kbd>` : '') +
            `</button>`,
        );
      }
    }
    list.innerHTML = chunks.join('');
    syncScroll();
  }

  function syncActive() {
    for (const el of list.querySelectorAll('.cmd-item')) {
      const selected = Number(el.dataset.cmdIdx) === activeIndex;
      el.setAttribute('aria-selected', String(selected));
    }
    syncScroll();
  }

  function syncScroll() {
    const active = list.querySelector('.cmd-item[aria-selected="true"]');
    active?.scrollIntoView({ block: 'nearest' });
  }

  function runSelected(idx = activeIndex) {
    const item = flatItems[idx];
    if (!item) return;
    close();
    try { item.run?.(); } catch {}
  }

  function open() {
    if (dialog.open) return;
    triggerEl = document.activeElement;
    input.value = '';
    activeIndex = 0;
    render();
    dialog.showModal();
    input.focus({ preventScroll: true });
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  input.addEventListener('input', () => {
    activeIndex = 0;
    render();
  });

  dialog.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      close();
      return;
    }
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (flatItems.length) {
        activeIndex = (activeIndex + 1) % flatItems.length;
        syncActive();
      }
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (flatItems.length) {
        activeIndex = (activeIndex - 1 + flatItems.length) % flatItems.length;
        syncActive();
      }
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      runSelected();
    }
  });

  list.addEventListener('mousemove', (ev) => {
    const item = ev.target.closest('.cmd-item');
    if (!item) return;
    const idx = Number(item.dataset.cmdIdx);
    if (idx !== activeIndex) {
      activeIndex = idx;
      syncActive();
    }
  });

  list.addEventListener('click', (ev) => {
    const item = ev.target.closest('.cmd-item');
    if (!item) return;
    runSelected(Number(item.dataset.cmdIdx));
  });

  dialog.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-cmd-close]')) {
      close();
      return;
    }
    if (ev.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) {
        close();
      }
    }
  });

  dialog.addEventListener('close', () => {
    if (triggerEl?.isConnected && triggerEl !== document.body) {
      triggerEl.focus({ preventScroll: true });
    }
    triggerEl = null;
  });

  return { open, close, isOpen: () => dialog.open, modKey };
}
