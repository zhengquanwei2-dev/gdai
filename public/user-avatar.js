const STORAGE_KEY = 'moshu:user-avatar:v1';
export const DEFAULT_AVATAR_URL = '/avatar-user.svg';

const svgDataUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

export const MONOGRAM_PALETTES = [
  { id: 'jade', label: '青瓷绿', bg1: '#0e7460', bg2: '#0a4f41', fg: '#f7f5ef', ring: '#c69a52' },
  { id: 'gold', label: '鎏金暖棕', bg1: '#b8863b', bg2: '#8a5f22', fg: '#fffaf0', ring: '#f0d8a8' },
  { id: 'terracotta', label: '陶土暖橘', bg1: '#b95d44', bg2: '#8f412c', fg: '#fdf7f2', ring: '#f0c4a8' },
  { id: 'indigo', label: '靛青暮蓝', bg1: '#3b4d8a', bg2: '#253263', fg: '#f3f5fc', ring: '#9fb4ec' },
  { id: 'plum', label: '黛紫松烟', bg1: '#6e456d', bg2: '#4d2c4d', fg: '#faf3fa', ring: '#d7b2d6' },
  { id: 'obsidian', label: '黑曜墨玉', bg1: '#232a35', bg2: '#13171e', fg: '#e9dfc9', ring: '#dfc07b' },
];

export const AVATAR_PRESETS = [
  {
    id: 'default',
    label: '青瓷默认',
    src: DEFAULT_AVATAR_URL,
  },
  {
    id: 'terracotta-creator',
    label: '暖瓷旅人',
    src: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#f3e3ce"/><path d="M10 64c2-14 10-20 22-20s20 6 22 20Z" fill="#a75d41"/><circle cx="32" cy="26" r="11.5" fill="#d9a17a"/><path d="M20 25c-1-9 4-14 12-14 8 0 13 5 13 12-6 1-10-1-13-4-3 4-7 6-12 6Z" fill="#4f3730"/><circle cx="28" cy="27.5" r="1.35" fill="#3b2620"/><circle cx="36" cy="27.5" r="1.35" fill="#3b2620"/><path d="M29 32.5q3 2 6 0" fill="none" stroke="#824c36" stroke-width="1.6" stroke-linecap="round"/></svg>',
    ),
  },
  {
    id: 'pine-scholar',
    label: '松烟墨客',
    src: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#173830"/><stop offset="100%" stop-color="#0d231e"/></linearGradient></defs><rect width="64" height="64" rx="32" fill="url(#g)"/><circle cx="48" cy="16" r="7" fill="#dfc07b" opacity="0.28"/><path d="M10 64c3-13 11-18 22-18s19 5 22 18Z" fill="#2c6354"/><circle cx="32" cy="27" r="11" fill="#f4d8bc"/><path d="M21 25c1-8 5-12 11-12s11 4 11 11c-4-2-7-3-11-3s-7 1-11 4Z" fill="#182723"/><rect x="24" y="25" width="6.5" height="4.6" rx="2.3" fill="none" stroke="#b0823b" stroke-width="1.3"/><rect x="33.5" y="25" width="6.5" height="4.6" rx="2.3" fill="none" stroke="#b0823b" stroke-width="1.3"/><line x1="30.5" y1="27.2" x2="33.5" y2="27.2" stroke="#b0823b" stroke-width="1.2"/></svg>',
    ),
  },
  {
    id: 'jade-moon',
    label: '青釉山月',
    src: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e8efe9"/><stop offset="100%" stop-color="#c9ded5"/></linearGradient></defs><rect width="64" height="64" rx="32" fill="url(#s)"/><circle cx="43" cy="21" r="8.5" fill="#e6be74"/><path d="M4 52c10-12 19-16 27-10 8 6 17-3 29 6v16H4Z" fill="#0f6b58" opacity="0.88"/><path d="M0 58c13-9 24-9 35-2 10 6 19 3 29-2v10H0Z" fill="#0b463a"/></svg>',
    ),
  },
  {
    id: 'gold-star',
    label: '金箔星芒',
    src: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="o" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1d242e"/><stop offset="100%" stop-color="#0f141a"/></linearGradient></defs><rect width="64" height="64" rx="32" fill="url(#o)"/><circle cx="32" cy="32" r="22" fill="none" stroke="#dfc07b" stroke-width="1.2" opacity="0.45"/><path d="M32 13l4.6 14.4L51 32l-14.4 4.6L32 51l-4.6-14.4L13 32l14.4-4.6Z" fill="#dfc07b"/><circle cx="32" cy="32" r="4" fill="#2fd4a8"/></svg>',
    ),
  },
  {
    id: 'bamboo-cat',
    label: '竹韵灵猫',
    src: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#e6efe0"/><path d="M18 33V19l10 8h8l10-8v14c0 9-6.2 15-14 15s-14-6-14-15Z" fill="#f7f4ec" stroke="#2c594b" stroke-width="2.2" stroke-linejoin="round"/><path d="M21 24l5 4h-5Z" fill="#e6b092"/><path d="M43 24l-5 4h5Z" fill="#e6b092"/><circle cx="26.5" cy="33.5" r="2" fill="#1e3c32"/><circle cx="37.5" cy="33.5" r="2" fill="#1e3c32"/><path d="M29.5 38.5q2.5 2.4 5 0" fill="none" stroke="#2c594b" stroke-width="1.6" stroke-linecap="round"/><circle cx="22" cy="37" r="2.2" fill="#e6a288" opacity="0.5"/><circle cx="42" cy="37" r="2.2" fill="#e6a288" opacity="0.5"/></svg>',
    ),
  },
  {
    id: 'indigo-wave',
    label: '靛青澄海',
    src: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3a518a"/><stop offset="100%" stop-color="#1d2f5e"/></linearGradient></defs><rect width="64" height="64" rx="32" fill="url(#w)"/><circle cx="24" cy="22" r="7" fill="#f5dfb3"/><path d="M2 43q15-9 30 0t30 0v21H2Z" fill="#5e87c9" opacity="0.55"/><path d="M2 51q16-7 32 0t30 0v13H2Z" fill="#9bc2eb" opacity="0.45"/></svg>',
    ),
  },
  {
    id: 'porcelain-m',
    label: '素白印章',
    src: svgDataUrl(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#f7f4ec"/><circle cx="32" cy="32" r="27" fill="none" stroke="#0c6b58" stroke-width="2" opacity="0.32"/><text x="32" y="40" text-anchor="middle" font-family="Georgia,serif" font-size="27" font-weight="700" fill="#0c6b58">M</text></svg>',
    ),
  },
];

export function buildMonogramSrc(rawText = 'M', paletteId = 'jade') {
  const clean = (String(rawText || 'M').trim() || 'M').slice(0, 2).toUpperCase();
  const safe = clean.replace(/[&<>"']/g, '');
  const pal = MONOGRAM_PALETTES.find((p) => p.id === paletteId) || MONOGRAM_PALETTES[0];
  const fontSize = safe.length > 1 ? 21 : 27;
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${pal.bg1}"/><stop offset="100%" stop-color="${pal.bg2}"/></linearGradient></defs><rect width="64" height="64" rx="32" fill="url(#m)"/><circle cx="32" cy="32" r="27" fill="none" stroke="${pal.ring}" stroke-width="1.6" opacity="0.55"/><text x="32" y="39.5" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="${fontSize}" font-weight="700" fill="${pal.fg}">${safe || 'M'}</text></svg>`,
  );
}

export function loadUserAvatarState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { kind: 'default', id: 'default' };
    const parsed = JSON.parse(raw);
    if (parsed?.kind === 'preset' && AVATAR_PRESETS.some((p) => p.id === parsed.id)) {
      return parsed.id === 'default'
        ? { kind: 'default', id: 'default' }
        : { kind: 'preset', id: parsed.id };
    }
    if (parsed?.kind === 'monogram' && typeof parsed.text === 'string') {
      return {
        kind: 'monogram',
        text: parsed.text.trim().slice(0, 2) || 'M',
        palette: MONOGRAM_PALETTES.some((p) => p.id === parsed.palette) ? parsed.palette : 'jade',
      };
    }
    if (parsed?.kind === 'upload' && typeof parsed.dataUrl === 'string' && parsed.dataUrl.startsWith('data:image/')) {
      return { kind: 'upload', dataUrl: parsed.dataUrl };
    }
  } catch {
    // Fall back to default avatar cleanly.
  }
  return { kind: 'default', id: 'default' };
}

export function resolveAvatarSrc(state = loadUserAvatarState()) {
  if (!state || state.kind === 'default') return DEFAULT_AVATAR_URL;
  if (state.kind === 'preset') {
    return AVATAR_PRESETS.find((p) => p.id === state.id)?.src || DEFAULT_AVATAR_URL;
  }
  if (state.kind === 'monogram') {
    return buildMonogramSrc(state.text, state.palette);
  }
  if (state.kind === 'upload' && state.dataUrl) {
    return state.dataUrl;
  }
  return DEFAULT_AVATAR_URL;
}

export function getUserAvatarSrc() {
  return resolveAvatarSrc(loadUserAvatarState());
}

export function saveUserAvatarState(state) {
  try {
    if (!state || state.kind === 'default' || (state.kind === 'preset' && state.id === 'default')) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    throw new Error('头像保存失败，图片可能超出浏览器本地存储空间，请换一张较小的图片。');
  }
  syncUserAvatars();
}

export function syncUserAvatars(root = document) {
  const src = getUserAvatarSrc();
  for (const slot of root.querySelectorAll('[data-user-avatar-slot]')) {
    let img = slot.querySelector('img');
    if (!img) {
      slot.textContent = '';
      img = document.createElement('img');
      img.alt = '我的头像';
      slot.append(img);
    }
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  }
  for (const img of root.querySelectorAll('.msg.mine .message-avatar')) {
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  }
}

export async function processAvatarUpload(file) {
  if (!file || !file.type?.startsWith('image/')) {
    throw new Error('请选择 PNG、JPG 或 WebP 格式的图片文件。');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('图片文件过大（上限 10 MB），请选择较小的图片。');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('无法读取该图片，请换一张试试。'));
      el.src = objectUrl;
    });
    const size = 160;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = Math.max(0, ((img.naturalWidth || img.width) - side) / 2);
    const sy = Math.max(0, ((img.naturalHeight || img.height) - side) / 2);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    let dataUrl = canvas.toDataURL('image/webp', 0.86);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function openAvatarPickerDialog({ openDialog, dialog, icon, toast, text, onSaved }) {
  let draft = loadUserAvatarState();
  const initialMonogramText = draft.kind === 'monogram' ? draft.text : 'M';
  const initialPalette = draft.kind === 'monogram' ? draft.palette : 'jade';

  const presetItems = AVATAR_PRESETS.map(
    (p) =>
      `<button type="button" class="avatar-preset-btn" data-avatar-preset="${text(p.id)}" aria-pressed="${(draft.kind === 'default' && p.id === 'default') || (draft.kind === 'preset' && draft.id === p.id)}"><img src="${text(p.src)}" alt=""><span>${text(p.label)}</span></button>`,
  ).join('');

  const paletteItems = MONOGRAM_PALETTES.map(
    (p) =>
      `<button type="button" class="avatar-pal-btn" data-avatar-palette="${p.id}" aria-pressed="${initialPalette === p.id}" title="${p.label}" style="--pal-bg:${p.bg1}"></button>`,
  ).join('');

  openDialog(
    '更换个人头像',
    `<div class="dialog-body avatar-dialog-body">
      <div class="avatar-preview-stage">
        <div class="avatar-preview-main">
          <img id="avatar-live-preview" src="${text(resolveAvatarSrc(draft))}" alt="当前头像预览">
          <div class="avatar-preview-copy">
            <strong>个人工作空间</strong>
            <small>将同步显示在侧栏左下角与全部对话消息中</small>
          </div>
        </div>
        <div class="avatar-preview-chat" aria-hidden="true">
          <span class="avatar-preview-bubble">你好，小枢！</span>
          <img id="avatar-chat-preview" src="${text(resolveAvatarSrc(draft))}" alt="">
        </div>
      </div>

      <div class="avatar-section">
        <div class="avatar-section-head">
          <span>精选头像</span>
          <small>新用户默认使用「青瓷默认」</small>
        </div>
        <div class="avatar-preset-grid">${presetItems}</div>
      </div>

      <div class="avatar-section">
        <div class="avatar-section-head">
          <span>文字印章</span>
          <small>输入 1-2 个字并选配色</small>
        </div>
        <div class="avatar-monogram-row">
          <input id="avatar-monogram-input" type="text" maxlength="2" value="${text(initialMonogramText)}" placeholder="如 M / 清" aria-label="印章文字">
          <div class="avatar-pal-row">${paletteItems}</div>
          <button type="button" class="button" id="avatar-apply-monogram">生成</button>
        </div>
      </div>

      <div class="avatar-section">
        <div class="avatar-section-head">
          <span>本地上传</span>
          <small>纯前端裁切保存，不上传服务器</small>
        </div>
        <label class="avatar-upload-drop">
          ${icon('upload')}
          <span>选择本地图片作为头像（JPG / PNG / WebP）</span>
          <input id="avatar-upload-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif">
        </label>
      </div>

      <div class="dialog-actions avatar-dialog-actions">
        <button type="button" class="text-btn" id="avatar-reset-btn">${icon('rotate-ccw')}恢复默认头像</button>
        <div class="avatar-dialog-right">
          <button type="button" class="button" data-action="close-dialog">取消</button>
          <button type="button" class="button primary" id="avatar-save-btn">${icon('check')}保存头像</button>
        </div>
      </div>
    </div>`,
    'avatar-dialog',
  );

  const root = dialog.querySelector('.avatar-dialog-body');
  if (!root) return;

  let currentPalette = initialPalette;

  const updatePreview = () => {
    const src = resolveAvatarSrc(draft);
    const live = root.querySelector('#avatar-live-preview');
    const chat = root.querySelector('#avatar-chat-preview');
    if (live) live.src = src;
    if (chat) chat.src = src;
    for (const btn of root.querySelectorAll('[data-avatar-preset]')) {
      const id = btn.dataset.avatarPreset;
      const selected =
        (draft.kind === 'default' && id === 'default') ||
        (draft.kind === 'preset' && draft.id === id);
      btn.setAttribute('aria-pressed', String(selected));
    }
    for (const btn of root.querySelectorAll('[data-avatar-palette]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.avatarPalette === currentPalette));
    }
  };

  root.addEventListener('click', (ev) => {
    const presetBtn = ev.target.closest('[data-avatar-preset]');
    if (presetBtn) {
      const id = presetBtn.dataset.avatarPreset;
      draft = id === 'default' ? { kind: 'default', id: 'default' } : { kind: 'preset', id };
      updatePreview();
      return;
    }
    const palBtn = ev.target.closest('[data-avatar-palette]');
    if (palBtn) {
      currentPalette = palBtn.dataset.avatarPalette;
      const val = root.querySelector('#avatar-monogram-input')?.value?.trim() || 'M';
      draft = { kind: 'monogram', text: val.slice(0, 2), palette: currentPalette };
      updatePreview();
      return;
    }
    if (ev.target.closest('#avatar-apply-monogram')) {
      const val = root.querySelector('#avatar-monogram-input')?.value?.trim() || 'M';
      draft = { kind: 'monogram', text: val.slice(0, 2), palette: currentPalette };
      updatePreview();
      return;
    }
    if (ev.target.closest('#avatar-reset-btn')) {
      draft = { kind: 'default', id: 'default' };
      updatePreview();
      return;
    }
    if (ev.target.closest('#avatar-save-btn')) {
      try {
        saveUserAvatarState(draft);
        dialog.close();
        onSaved?.();
        toast('已更新个人头像');
      } catch (err) {
        toast(err.message);
      }
    }
  });

  root.querySelector('#avatar-monogram-input')?.addEventListener('input', (ev) => {
    const val = ev.target.value.trim();
    if (val) {
      draft = { kind: 'monogram', text: val.slice(0, 2), palette: currentPalette };
      updatePreview();
    }
  });

  root.querySelector('#avatar-upload-input')?.addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await processAvatarUpload(file);
      draft = { kind: 'upload', dataUrl };
      updatePreview();
      toast('图片已裁切预览，点击「保存头像」即可生效');
    } catch (err) {
      toast(err.message);
    }
  });
}
