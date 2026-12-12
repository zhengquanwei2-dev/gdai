import { openImageViewer, syncImageViewers } from './fusion/fusion.js';
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const icon = name => `<svg class="icon" aria-hidden="true"><use href="/vendor/lucide/icons.svg#${name}"></use></svg>`;
function createDialog(title, className, content) {
  const trigger = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'asset-dialog ' + className;
  const label = 'asset-dialog-' + crypto.randomUUID();
  dialog.setAttribute('aria-labelledby', label);
  dialog.innerHTML = `<div class="dialog-head"><h2 id="${label}">${escape(title)}</h2><button type="button" class="icon-button" data-asset-close aria-label="关闭">${icon('x')}</button></div>${content}`;
  dialog.querySelector('[data-asset-close]').onclick = () => dialog.close();
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  }, { once: true });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export const openAssetImage = openImageViewer;
export const syncAssetViewers = syncImageViewers;

export function confirmDeleteAsset(asset, api) {
  if (!asset) return Promise.resolve(false);
  return new Promise(resolve => {
    let deleting = false, deleted = false;
    const dialog = createDialog('删除' + (asset.mime?.startsWith('image/') ? '图片' : '文件'), 'asset-delete-dialog', `<div class="dialog-body"><p>删除「${escape(asset.name)}」？</p><p class="muted">将移入回收站，可在项目页的“备份与回收站”恢复。正在执行的任务引用的素材暂不可删除。</p><p class="asset-delete-error" role="alert" hidden></p><div class="dialog-actions"><button type="button" class="button" data-asset-cancel>取消</button><button type="button" class="button danger" data-asset-delete>确认删除</button></div></div>`);
    dialog.addEventListener('cancel', event => { if (deleting) event.preventDefault(); });
    dialog.addEventListener('close', () => resolve(deleted), { once: true });
    dialog.querySelector('[data-asset-cancel]').onclick = () => dialog.close();
    dialog.querySelector('[data-asset-cancel]').focus();
    dialog.querySelector('[data-asset-delete]').onclick = async () => {
      if (deleting) return;
      deleting = true;
      const controls = [...dialog.querySelectorAll('button')];
      controls.forEach(button => { button.disabled = true; });
      const submit = dialog.querySelector('[data-asset-delete]');
      submit.textContent = '正在删除…';
      try {
        await api('/api/projects/' + encodeURIComponent(asset.projectId) + '/assets/' + encodeURIComponent(asset.id), { method: 'DELETE' });
        deleted = true;
        dialog.close();
      } catch (error) {
        const message = dialog.querySelector('.asset-delete-error');
        message.hidden = false;
        message.textContent = error.message || '删除失败，请重试。';
        controls.forEach(button => { button.disabled = false; });
        submit.textContent = '重试删除';
        submit.focus();
      } finally { deleting = false; }
    };
  });
}
