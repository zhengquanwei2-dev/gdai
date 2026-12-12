import { computePosition, offset, flip, shift, autoUpdate } from './vendor/floating.js';

let activeMenu = null;

export function closePopoverMenu() {
  if (!activeMenu) return;
  const { el, cleanup, ac, anchor, restoreFocus } = activeMenu;
  activeMenu = null;
  cleanup?.();
  ac.abort();
  el.remove();
  anchor?.setAttribute('aria-expanded', 'false');
  if (restoreFocus && anchor?.isConnected) anchor.focus({ preventScroll: true });
}

/**
 * Open a sleek Floating-UI anchored menu (context menu or custom select popover).
 * items: Array<{ type?: 'divider' | 'group' | 'item', label?: string, sub?: string, icon?: string, checked?: boolean, danger?: boolean, disabled?: boolean, onSelect?: () => void }>
 */
export function openPopoverMenu(anchor, items, { placement = 'bottom-start', minWidth = 188, maxWidth = 280, iconFn } = {}) {
  const wasSameAnchor = activeMenu?.anchor === anchor;
  closePopoverMenu();
  if (wasSameAnchor) return null;

  const ac = new AbortController();
  const { signal } = ac;
  const menu = document.createElement('div');
  menu.className = 'moshu-popover-menu';
  menu.setAttribute('role', 'menu');
  menu.style.minWidth = `${minWidth}px`;
  menu.style.maxWidth = `${maxWidth}px`;

  const renderIcon = (name) =>
    iconFn
      ? iconFn(name)
      : `<svg class="icon" aria-hidden="true"><use href="/vendor/lucide/icons.svg#${name}"></use></svg>`;

  const actionable = [];
  items.forEach((item) => {
    if (item.type === 'divider') {
      const hr = document.createElement('div');
      hr.className = 'moshu-popover-divider';
      hr.setAttribute('role', 'separator');
      menu.append(hr);
      return;
    }
    if (item.type === 'group') {
      const head = document.createElement('div');
      head.className = 'moshu-popover-group';
      head.textContent = item.label || '';
      menu.append(head);
      return;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'moshu-popover-item' + (item.danger ? ' is-danger' : '') + (item.checked ? ' is-checked' : '');
    btn.setAttribute('role', item.checked !== undefined ? 'menuitemradio' : 'menuitem');
    if (item.checked !== undefined) btn.setAttribute('aria-checked', String(!!item.checked));
    btn.disabled = !!item.disabled;

    if (item.icon) {
      btn.insertAdjacentHTML('beforeend', renderIcon(item.icon));
    }
    const copy = document.createElement('span');
    copy.className = 'moshu-popover-copy';
    const title = document.createElement('span');
    title.className = 'moshu-popover-label';
    title.textContent = item.label || '';
    copy.append(title);
    if (item.sub) {
      const sub = document.createElement('small');
      sub.className = 'moshu-popover-sub';
      sub.textContent = item.sub;
      copy.append(sub);
    }
    btn.append(copy);

    if (item.checked) {
      btn.insertAdjacentHTML('beforeend', `<span class="moshu-popover-check">${renderIcon('check')}</span>`);
    }

    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      closePopoverMenu();
      item.onSelect?.();
    });
    menu.append(btn);
    if (!btn.disabled) actionable.push(btn);
  });

  const dialogHost = anchor?.closest?.('dialog[open]');
  (dialogHost || document.body).append(menu);
  anchor?.setAttribute('aria-expanded', 'true');

  const cleanup = autoUpdate(anchor, menu, () => {
    const ar = anchor?.getBoundingClientRect?.();
    if (!anchor?.isConnected || !ar || (ar.width === 0 && ar.height === 0)) {
      closePopoverMenu();
      return;
    }
    computePosition(anchor, menu, {
      strategy: 'fixed',
      placement,
      middleware: [offset(6), flip({ padding: 8 }), shift({ padding: 8 })],
    }).then(({ x, y, placement: finalPlacement }) => {
      if (signal.aborted) return;
      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
      menu.dataset.side = finalPlacement.startsWith('top') ? 'top' : 'bottom';
      requestAnimationFrame(() => menu.classList.add('is-open'));
    });
  });

  let focusIdx = Math.max(0, actionable.findIndex((b) => b.classList.contains('is-checked')));
  requestAnimationFrame(() => actionable[focusIdx]?.focus({ preventScroll: true }));

  menu.addEventListener(
    'keydown',
    (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        if (activeMenu) activeMenu.restoreFocus = true;
        closePopoverMenu();
      } else if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        if (actionable.length) {
          focusIdx = (focusIdx + 1) % actionable.length;
          actionable[focusIdx].focus();
        }
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (actionable.length) {
          focusIdx = (focusIdx - 1 + actionable.length) % actionable.length;
          actionable[focusIdx].focus();
        }
      } else if (ev.key === 'Tab') {
        closePopoverMenu();
      }
    },
    { signal },
  );

  // Close on outside interaction (next tick so the opening click doesn't close it)
  setTimeout(() => {
    if (signal.aborted) return;
    const onOutside = (ev) => {
      if (!menu.contains(ev.target) && !anchor.contains(ev.target)) {
        closePopoverMenu();
      }
    };
    document.addEventListener('pointerdown', onOutside, { signal, capture: true });
    document.addEventListener('click', onOutside, { signal, capture: true });
    document.addEventListener(
      'keydown',
      (ev) => {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          if (activeMenu) activeMenu.restoreFocus = true;
          closePopoverMenu();
        }
      },
      { signal, capture: true },
    );
  }, 0);

  window.addEventListener('hashchange', closePopoverMenu, { signal });
  window.addEventListener('blur', closePopoverMenu, { signal });

  activeMenu = { el: menu, cleanup, ac, anchor, restoreFocus: false };
  return menu;
}

/**
 * Open a custom select popover synced with an underlying native <select>.
 */
export function openSelectPopover(selectEl, anchorEl, { placement = 'bottom-start', iconForOption, minWidth, maxWidth, iconFn } = {}) {
  if (!selectEl || selectEl.disabled) return null;
  const items = [];
  const currentValue = selectEl.value;
  const rect = anchorEl?.getBoundingClientRect?.();
  const resolvedMin = minWidth ?? Math.max(180, Math.round(rect?.width || 180));
  const resolvedMax = maxWidth ?? Math.max(320, Math.round((rect?.width || 240) + 80));

  const pushOption = (opt) => {
    if (opt.hidden) return;
    items.push({
      label: opt.textContent?.trim() || '',
      icon: iconForOption?.(opt.value, opt) || '',
      checked: opt.value === currentValue,
      disabled: opt.disabled,
      onSelect() {
        if (selectEl.value !== opt.value) {
          selectEl.value = opt.value;
          selectEl.dispatchEvent(new Event('input', { bubbles: true }));
          selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
      },
    });
  };

  for (const child of selectEl.children) {
    if (child.tagName === 'OPTGROUP') {
      const visibleOpts = [...child.children].filter((o) => !o.hidden);
      if (!visibleOpts.length) continue;
      if (items.length) items.push({ type: 'divider' });
      items.push({ type: 'group', label: child.label });
      visibleOpts.forEach(pushOption);
    } else if (child.tagName === 'OPTION') {
      pushOption(child);
    }
  }

  return openPopoverMenu(anchorEl, items, { placement, minWidth: resolvedMin, maxWidth: resolvedMax, iconFn });
}

let globalSelectInstalled = false;
export function installGlobalSelectPopovers() {
  if (globalSelectInstalled || typeof document === 'undefined') return;
  globalSelectInstalled = true;

  const isInterceptable = (el) =>
    el instanceof HTMLSelectElement &&
    !el.disabled &&
    !el.multiple &&
    (!el.size || el.size <= 1) &&
    !el.classList.contains('sr-only-select') &&
    !el.hasAttribute('data-native-select');

  document.addEventListener(
    'mousedown',
    (ev) => {
      if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const select = ev.target instanceof Element ? ev.target.closest('select') : null;
      if (!isInterceptable(select)) return;
      ev.preventDefault();
      select.focus({ preventScroll: true });
      openSelectPopover(select, select, { placement: 'bottom-start' });
    },
    true,
  );

  document.addEventListener(
    'keydown',
    (ev) => {
      if (![' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(ev.key)) return;
      const select = ev.target;
      if (!isInterceptable(select)) return;
      ev.preventDefault();
      openSelectPopover(select, select, { placement: 'bottom-start' });
    },
    true,
  );
}

installGlobalSelectPopovers();
