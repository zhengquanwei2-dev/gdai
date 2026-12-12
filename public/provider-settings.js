import { getMotion, setMotion, renderMascot } from './mascot.js';
import { getPreferences, savePreferences, applyCharacterPreferences } from './speech-player.js';
import { getUserAvatarSrc } from './user-avatar.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const modelRoles = { chat: '对话', coding: '编程', image: '生图', speech: '语音合成' };
export function normalizeModelList(value, capabilities = []) {
  const rows = Array.isArray(value) ? value : String(value || '').split(/[\n,，]+/);
  const seen = new Set();
  return rows.map(item => typeof item === 'string' ? { id: item.trim(), name: item.trim(), capabilities, source: 'manual' } : item)
    .filter(item => item?.id && !seen.has(item.id) && seen.add(item.id));
}
export function modelChoices(providers, role) {
  return providers.filter(p => p.enabled !== false).flatMap(p => (p.models || []).filter(m => (m.capabilities || p.capabilities || []).includes(role)).map(m => ({ providerId: p.id, modelId: m.id, label: `${p.name} · ${m.name || m.id}` })));
}
const selectionKey = value => value ? JSON.stringify([value.providerId, value.modelId]) : '';
const readSelection = value => { if (!value) return null; const [providerId, modelId] = JSON.parse(value); return { providerId, modelId }; };

export function mountSettings(root, { api, icon, toast = () => {}, signal, returnHref = '#/', onSettingsChanged = () => {} }) {
  const controller = new AbortController(), localSignal = controller.signal;
  signal?.addEventListener('abort', () => controller.abort(), { once: true });
  let providers = [], defaults = {}, legacy = {}, activeTab = 'providers', selectedId = '', busy = false, removed = false, version = 0;
  let result = '', draft, voices = [], voiceSearch = '', voicePage = 1, voiceMore = false;
  const formDrafts = new Map();
  const sectionDrafts = new Map();
  let modelSearch = '', leavingDialog, leavePromise;
  const connectionChecks = new Map();
  const ico = name => icon?.(name) || '';
  const tabNames = { providers: ['服务商与模型', 'boxes'], defaults: ['默认模型', 'sliders-horizontal'], comfy: ['ComfyUI', 'workflow'], appearance: ['形象与声音', 'audio-lines'] };
  const status = (message, error = false) => { const el = root.querySelector('[data-settings-status]'); if (el) { el.textContent = message; el.classList.toggle('is-error', error); } };
  const emptyDraft = () => ({ name: '', adapter: 'openai-compatible', baseUrl: '', proxyUrl: '', enabled: true, models: [], capabilities: ['chat'], hasKey: false });
  const selected = () => providers.find(p => p.id === selectedId);
  const dirtyLabels = () => [...formDrafts.keys()].map(id => providers.find(p => p.id === id)?.name || '新服务商').concat([...sectionDrafts.keys()].map(id => tabNames[id][0]));
  function dirtyNotice() {
    const labels = dirtyLabels();
    return `<div class="ps-draft-bar" data-settings-dirty ${labels.length ? '' : 'hidden'} role="status"><span>${esc(labels.length ? '未保存：' + labels.join('、') : '')}</span><button type="button" class="text-btn" data-settings-action="save-all">保存全部修改</button><button type="button" class="text-btn" data-settings-action="discard-current">放弃当前页修改</button></div>`;
  }
  function updateDirtyNotice() {
    const current = root.querySelector('[data-settings-dirty]');
    if (current) current.outerHTML = dirtyNotice();
    for (const button of root.querySelectorAll('[data-settings-tab]')) {
      const dirty = button.dataset.settingsTab === 'providers' ? !!formDrafts.size : sectionDrafts.has(button.dataset.settingsTab);
      button.dataset.dirty = String(dirty);
    }
  }
  function isProviderChanged(id, value) {
    if (!value) return false;
    if (value.apiKey || value.clearKey) return true;
    const base = providers.find(p => p.id === id) || emptyDraft();
    if (!id) {
      return !!(String(value.name || '').trim() || String(value.baseUrl || '').trim() || String(value.proxyUrl || '').trim() || (value.models || []).length);
    }
    const norm = item => JSON.stringify({
      name: String(item.name || '').trim(),
      adapter: item.adapter || 'openai-compatible',
      baseUrl: String(item.baseUrl || '').trim(),
      proxyUrl: String(item.proxyUrl || '').trim(),
      enabled: item.enabled !== false,
      capabilities: [...(item.capabilities || [])].sort(),
      models: (item.models || []).map(m => ({ id: m.id, capabilities: [...(m.capabilities || item.capabilities || [])].sort() })),
    });
    return norm(value) !== norm(base);
  }
  function captureSection() {
    if (activeTab === 'providers') {
      const value = capture();
      if (value && isProviderChanged(selectedId, value)) formDrafts.set(selectedId, value);
      else { formDrafts.delete(selectedId); if (!selectedId) draft = null; }
    } else {
      const form = root.querySelector('form'); if (!form) return;
      const values = new FormData(form);
      const value = Object.fromEntries(values);
      for (const input of form.querySelectorAll('input[type="checkbox"]')) value[input.name] = input.checked;
      sectionDrafts.set(activeTab, value);
    }
    updateDirtyNotice();
  }
  function restoreSection() {
    const value = sectionDrafts.get(activeTab), form = root.querySelector('form');
    if (!value || !form) return;
    for (const [key, item] of Object.entries(value)) {
      const field = form.elements.namedItem(key); if (!field) continue;
      if (field.type === 'checkbox') field.checked = !!item; else field.value = item;
    }
  }
  async function saveAll() {
    for (const [id, body] of [...formDrafts]) {
      if (!String(body.name || '').trim() || !String(body.baseUrl || '').trim()) throw Error('请补全服务商名称和 API 地址后再保存。');
      const saved = await api('/api/providers' + (id ? '/' + encodeURIComponent(id) : ''), {method: id ? 'PATCH' : 'POST', body});
      formDrafts.delete(id); if (selectedId === id) { selectedId = saved.id || saved.provider?.id || id; draft = null; }
    }
    if (sectionDrafts.has('defaults')) {
      const values = sectionDrafts.get('defaults');
      defaults = await api('/api/model-defaults', {method:'PUT', body:Object.fromEntries(Object.keys(modelRoles).map(role => [role, readSelection(values[role])]))});
      sectionDrafts.delete('defaults');
    }
    if (sectionDrafts.has('comfy')) { await api('/api/settings', {method:'PUT', body:{comfy:sectionDrafts.get('comfy')}}); sectionDrafts.delete('comfy'); }
    if (sectionDrafts.has('appearance')) {
      const value = sectionDrafts.get('appearance'); setMotion(value.motion);
      savePreferences({...value,characterScale:Number(value.characterScale)||1,voiceVolume:Number(value.voiceVolume)}); sectionDrafts.delete('appearance');
    }
    result = '全部修改已保存。'; await reload(); onSettingsChanged();
  }
  function beforeLeave() {
    if (busy) { status('设置正在保存或检查，请稍后再离开。'); return Promise.resolve(false); }
    if (!dirtyLabels().length) return Promise.resolve(true);
    if (leavePromise) return leavePromise;
    leavePromise = new Promise(resolve => {
      const dialog = document.createElement('dialog'); leavingDialog = dialog;
      dialog.className = 'ps-leave-dialog'; dialog.setAttribute('aria-labelledby','ps-leave-title');
      dialog.innerHTML = `<div class="ps-leave-body"><h2 id="ps-leave-title">还有设置没有保存</h2><div class="ps-leave-tags">${dirtyLabels().map(label => `<span>${esc(label)}</span>`).join('')}</div><p class="ps-leave-desc">继续编辑会保留当前输入；如果保存失败，已填写的内容也不会丢失。</p><p class="ps-leave-error" data-leave-error role="alert"></p><div class="ps-leave-actions"><button type="button" class="button" data-leave="stay">继续编辑</button><button type="button" class="button ps-danger" data-leave="discard">放弃修改并离开</button><button type="button" class="button primary" data-leave="save">保存全部并离开</button></div></div>`;
      document.body.append(dialog); let approved = false;
      dialog.addEventListener('close', () => { dialog.remove(); leavingDialog = null; leavePromise = null; resolve(approved); }, {once:true});
      dialog.addEventListener('click', async event => {
        const button = event.target.closest('[data-leave]'); if (!button) return;
        if (button.dataset.leave === 'stay') { dialog.close(); return; }
        if (button.dataset.leave === 'save') {
          dialog.querySelectorAll('button').forEach(b => b.disabled = true);
          try { await saveAll(); } catch (error) { dialog.querySelector('[data-leave-error]').textContent = error.message; dialog.querySelectorAll('button').forEach(b => b.disabled = false); updateDirtyNotice(); return; }
        } else { formDrafts.clear(); sectionDrafts.clear(); draft = null; applyCharacterPreferences(); }
        approved = true; dialog.close();
      });
      dialog.showModal(); dialog.querySelector('[data-leave="stay"]').focus();
    });
    return leavePromise;
  }
  window.addEventListener('beforeunload', event => { if (dirtyLabels().length) { event.preventDefault(); event.returnValue = ''; } }, {signal:localSignal});
  function render() {
    if (localSignal.aborted) return;
    root.innerHTML = `<section class="provider-workspace"><header class="ps-heading"><div><span class="ps-eyebrow">工作台设置</span><h1>模型、服务与偏好</h1><p>管理模型服务商、默认用途、ComfyUI 与主题声音。</p></div><a class="button" href="${esc(returnHref.startsWith('#/project/') ? returnHref : '#/')}">${ico('arrow-left')}返回工作台</a></header><div class="ps-layout"><nav class="ps-nav" aria-label="设置分类">${Object.entries(tabNames).map(([id, [label, name]]) => `<button type="button" data-settings-tab="${id}" aria-current="${activeTab === id ? 'page' : 'false'}">${ico(name)}${label}</button>`).join('')}<a href="/third-party.txt" target="_blank" rel="noopener">${ico('book-open')}开源组件与许可</a></nav><div class="ps-main">${activeTab === 'providers' ? providersMarkup() : activeTab === 'defaults' ? defaultsMarkup() : activeTab === 'comfy' ? comfyMarkup() : appearanceMarkup()}<p class="ps-status" role="status" aria-live="polite" data-settings-status>${esc(result)}</p></div></div></section>`;
    const keyInput = root.querySelector('[name="apiKey"]'); if (keyInput && draft?.apiKey) keyInput.value = draft.apiKey;
    root.querySelector('.ps-main').insertAdjacentHTML('afterbegin', dirtyNotice());
    const listTitle = root.querySelector('.ps-list-heading h2'); if (listTitle) listTitle.textContent = '已配置服务';
    const form = root.querySelector('[data-provider-form]');
    if (form) {
      form.insertAdjacentHTML('afterbegin', providerProgressMarkup(draft || selected() || emptyDraft()));
      const detail = root.querySelector('.ps-model-roles');
      if (detail) { detail.querySelector('summary').insertAdjacentHTML('afterend', `<label class="ps-model-search">搜索模型<input type="search" data-model-search placeholder="按模型 ID 查找" value="${esc(modelSearch)}"></label>`); filterModels(); }
    }
    const defaultsForm = root.querySelector('[data-defaults-form]');
    if (defaultsForm) {
      defaultsForm.insertAdjacentHTML('afterbegin', '<p class="ps-priority-note">使用顺序：本次任务选择 → 项目默认 → 全局默认。旧任务重试会沿用原配置。</p>');
      for (const select of defaultsForm.querySelectorAll('select')) select.insertAdjacentHTML('beforebegin', `<input type="search" data-default-search="${esc(select.name)}" aria-label="搜索${esc(modelRoles[select.name])}模型" placeholder="搜索服务商或模型">`);
    }
    restoreSection(); updateDirtyNotice();
    root.querySelector('.ps-nav [aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (busy) root.querySelectorAll('.ps-main button').forEach(button => button.disabled = true);
  }
  function providerProgressMarkup(p) {
    const saved = selected(), check = connectionChecks.get(selectedId);
    const verified = (saved?.models || []).flatMap(m => Object.entries(m.validation || {}).filter(([,v]) => v.state === 'verified').map(([role,v]) => ({model:m.id,role,...v})));
    const date = value => value ? new Date(value).toLocaleString('zh-CN') : '尚未检查';
    const steps = [
      ['接口与密钥', saved ? saved.hasKey ? '已配置' : '地址已保存 · 未填密钥' : '待添加', saved?.hasKey ? 'done' : 'pending'],
      ['连接检查', check ? (check.ok ? '连接通过' : '未通过') : saved?.modelStatus?.state === 'ready' ? '目录接口可用' : '未单独检查', check ? (check.ok ? 'done' : 'error') : saved?.modelStatus?.state === 'ready' ? 'done' : 'pending'],
      ['模型目录', saved?.modelStatus?.state === 'ready' ? '已获取目录' : saved?.models?.length ? '已手动配置' : '待获取或填写', saved?.modelStatus?.state === 'ready' || saved?.models?.length ? 'done' : 'pending'],
      ['能力实测', verified.length ? verified.length + ' 项已验证' : '尚未实测', verified.length ? 'done' : 'pending'],
    ];
    const meta = [
      check ? `连接检查 ${date(check.checkedAt)}` : '',
      saved?.modelStatus?.checkedAt ? `目录检查 ${date(saved.modelStatus.checkedAt)}` : '',
      verified.length ? `能力实测 ${date(verified.map(v => v.checkedAt).sort().at(-1))}` : '',
    ].filter(Boolean);
    return `<section class="ps-setup-progress" aria-label="接口接入进度"><ol>${steps.map(([label,value,state],index) => `<li data-step-state="${state}"><span class="ps-step-badge">${state === 'done' ? '✓' : state === 'error' ? '!' : index + 1}</span><div><span>${label}</span><strong>${esc(value)}</strong></div></li>`).join('')}</ol><div class="ps-progress-meta"><p>先配置接口与密钥，再获取模型并按需验证，最后在“默认模型”中启用。</p>${meta.length ? `<small>${esc(meta.join(' · '))}</small>` : ''}</div></section>`;
  }
  function filterModels() {
    const query = modelSearch.trim().toLocaleLowerCase();
    for (const row of root.querySelectorAll('.ps-model-role-row')) row.hidden = !row.querySelector('strong').textContent.toLocaleLowerCase().includes(query);
  }
  function providersMarkup() {
    const p = draft || selected() || emptyDraft();
    const form = `<form class="ps-provider-form" data-provider-form>
      <section class="ps-card-group">
        <div class="ps-section-heading">
          <div><h2>${selectedId ? '基础连接与鉴权' : '添加服务商'}</h2><p>同一服务商可承载多个模型与用途，修改后点击底部保存生效。</p></div>
          <label class="ps-switch"><input name="enabled" type="checkbox" ${p.enabled !== false ? 'checked' : ''}><span>启用服务</span></label>
        </div>
        <div class="ps-fields">
          <label>显示名称<input name="name" required maxlength="80" value="${esc(p.name)}" placeholder="例如 我的对话服务"></label>
          <label>接口协议<select name="adapter" ${selectedId ? 'disabled title="已保存服务的协议固定；更换协议请添加新服务。"' : ''}><option value="openai-compatible" ${p.adapter === 'openai-compatible' ? 'selected' : ''}>OpenAI 兼容</option><option value="fish-audio" ${p.adapter === 'fish-audio' ? 'selected' : ''}>Fish Audio</option></select></label>
          <label>API 地址<input name="baseUrl" type="url" required value="${esc(p.baseUrl)}" placeholder="${p.adapter === 'fish-audio' ? 'https://api.fish.audio' : 'https://example.com/v1'}"></label>
          <label>网络代理（可选）<input name="proxyUrl" type="url" value="${esc(p.proxyUrl || '')}" placeholder="http://127.0.0.1:7897"><small class="ps-field-hint">留空直连；需要本地代理时填 HTTP(S) 地址。</small></label>
          <label class="ps-wide">API Key<div class="ps-key-input"><input name="apiKey" type="password" autocomplete="new-password" placeholder="${p.hasKey ? '密钥已保存；留空保留' : '输入服务商提供的密钥'}"><button type="button" class="icon-button" data-settings-action="show-key" aria-label="显示密钥">${ico('eye')}</button></div></label>
          ${p.hasKey ? '<label class="ps-check ps-wide ps-clear-key"><input type="checkbox" name="clearKey">清除已保存的密钥（保存后生效）</label>' : ''}
        </div>
      </section>
      <section class="ps-card-group">
        <div class="ps-section-heading ps-model-heading">
          <div><label for="provider-models">模型目录与用途</label><p>${p.adapter === 'fish-audio' ? '填写合成引擎（如 s3-pro），音色在下方单独获取。' : '支持自动获取或每行手动填写一个模型 ID。'}</p></div>
          <button type="button" class="button" data-settings-action="discover" ${!selectedId ? 'disabled' : ''}>${ico('refresh-cw')}保存并获取目录</button>
        </div>
        <fieldset class="ps-capabilities"><legend>新增模型的默认用途</legend>${Object.entries(modelRoles).map(([id, label]) => `<label class="ps-role-chip"><input name="capability" type="checkbox" value="${id}" ${(p.capabilities || []).includes(id) ? 'checked' : ''}><span>${label}</span></label>`).join('')}</fieldset>
        <textarea id="provider-models" name="models" rows="4" placeholder="每行填写一个模型 ID，例如 gpt-4.1">${esc((p.models || []).map(m => m.id).join('\n'))}</textarea>
        ${modelCapabilitiesMarkup(p)}
        ${p.modelStatus?.error ? `<p class="ps-inline-warning">${esc(p.modelStatus.error)}</p>` : ''}
      </section>
      <div class="ps-form-actions">
        <button type="submit" class="button primary">${ico('check')}${selectedId ? '保存修改' : '添加服务商'}</button>
        <button type="button" class="button" data-settings-action="check" ${!selectedId ? 'disabled' : ''}>${ico('plug')}保存并检查连接</button>
        ${selectedId ? `<button type="button" class="text-btn ps-danger" data-settings-action="delete">删除服务商</button>` : ''}
      </div>
      ${removed ? `<div class="ps-delete-confirm" role="alert"><p>确认删除「${esc(p.name)}」？它将从可选模型和默认配置中移除。</p><button type="button" class="button ps-danger" data-settings-action="confirm-delete">确认删除</button><button type="button" class="button" data-settings-action="cancel-delete">保留</button></div>` : ''}
    </form>`;
    return `<div class="ps-provider-layout"><aside class="ps-provider-list"><div class="ps-list-heading"><h2>已连接服务</h2><button type="button" class="icon-button" data-settings-action="new" aria-label="添加服务商">${ico('plus')}</button></div>${providers.length ? providers.map(provider => `<button type="button" class="ps-provider-card" data-provider-id="${esc(provider.id)}" aria-pressed="${selectedId === provider.id}"><span class="ps-provider-symbol">${ico(provider.adapter === 'fish-audio' ? 'audio-lines' : 'boxes')}</span><span><strong>${esc(provider.name)}</strong><small>${provider.models?.length || 0} 个模型 · ${provider.enabled === false ? '已停用' : provider.hasKey ? '密钥已保存' : '未填密钥'}</small></span></button>`).join('') : '<p class="ps-empty">添加第一个服务商，开始连接你的模型。</p>'}</aside><div class="ps-provider-detail">${form}${selectedId ? testMarkup(p) : ''}${selectedId && p.adapter === 'fish-audio' ? voiceMarkup() : ''}</div></div>`;
  }
  function testMarkup(p) {
    return `<section class="ps-test"><h3>能力验证</h3><p>验证前会保存当前设置。对话和编程会发送真实测试请求，可能计费；生图和语音需在对应工作台完成生成验证。</p><div class="ps-test-controls"><label>模型<select data-test-model>${(p.models || []).map(m => `<option value="${esc(m.id)}">${esc(m.name || m.id)}</option>`).join('')}</select></label><label>用途<select data-test-capability>${Object.entries(modelRoles).map(([id, label]) => `<option value="${id}" ${id === (p.models?.[0]?.capabilities?.[0] || p.capabilities?.[0]) ? 'selected' : ''}>${label}</option>`).join('')}</select></label><button type="button" class="button" data-settings-action="test" ${!p.models?.length ? 'disabled' : ''}>${ico('flask-conical')}保存并验证能力</button></div></section>`;
  }
  function modelCapabilitiesMarkup(p) {
    if (!p.models?.length) return '';
    return `<details class="ps-model-roles"><summary>分别设置每个模型的用途 <span>${p.models.length} 个模型</span></summary><div class="ps-model-role-list">${p.models.map(model => `<div class="ps-model-role-row"><strong>${esc(model.id)}</strong><div>${Object.entries(modelRoles).map(([role, label]) => `<label class="ps-check"><input type="checkbox" data-model-role data-model-id="${esc(model.id)}" value="${role}" ${(model.capabilities || p.capabilities || []).includes(role) ? 'checked' : ''}>${label}</label>`).join('')}</div>${model.validation ? `<small>${Object.entries(model.validation).map(([role, check]) => `${modelRoles[role] || role}：${check.state === 'verified' ? '已验证' : '未验证'}${check.message ? ' · ' + check.message : ''}`).map(esc).join('<br>')}</small>` : ''}</div>`).join('')}</div></details>`;
  }
  function voiceMarkup() {
    return `<section class="ps-voice-section"><div class="ps-section-heading"><div><h3>音色目录</h3><p>从服务商获取可用音色，复制音色 ID 用于配音。</p></div></div><div class="ps-voice-search"><input data-voice-search aria-label="搜索音色" placeholder="搜索音色名称" value="${esc(voiceSearch)}"><button type="button" class="button" data-settings-action="voices">${ico('search')}获取音色</button></div><div class="ps-voice-grid">${voices.map(v => `<article><strong>${esc(v.name)}</strong><small>${esc(v.description || v.id)}</small><button type="button" class="text-btn" data-copy-voice="${esc(v.id)}">复制音色 ID</button></article>`).join('')}</div>${voiceMore ? '<button type="button" class="text-btn" data-settings-action="more-voices">加载更多音色</button>' : ''}</section>`;
  }
  function defaultsMarkup() {
    return `<form data-defaults-form class="ps-defaults"><h2>默认模型分配</h2><p>作为新任务的默认选择，仍可在项目内单独切换。</p>${Object.entries(modelRoles).map(([role, label]) => { const options = modelChoices(providers, role), current = defaults[role], missing = current && !options.some(v => selectionKey(v) === selectionKey(current)); return `<label class="ps-default-row"><span><strong>${label}</strong><small>${{ chat: '日常交流、理解需求和工具调用', coding: '编写代码、调试和复杂任务', image: '文生图与图像编辑', speech: '朗读回复与项目配音' }[role]}</small></span><select name="${role}" aria-label="默认${label}模型"><option value="">未指定</option>${missing ? `<option value="${esc(selectionKey(current))}" selected>当前配置不可用，请重新选择</option>` : ''}${options.map(v => `<option value="${esc(selectionKey(v))}" ${selectionKey(v) === selectionKey(current) ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label>`; }).join('')}<button class="button primary" type="submit">${ico('check')}保存默认模型</button></form>`;
  }
  function comfyMarkup() {
    return `<form data-comfy-form class="ps-comfy"><h2>连接 ComfyUI</h2><p>工作流继续在当前网站运行，保留节点、模型与运行进度。</p><label>服务地址<input type="url" name="baseUrl" required value="${esc(legacy.comfy?.baseUrl || '')}" placeholder="http://127.0.0.1:8188"></label><label>HTTP 代理地址<input type="url" name="proxyUrl" value="${esc(legacy.comfy?.proxyUrl || '')}" placeholder="http://127.0.0.1:7897"></label><div class="ps-form-actions"><button class="button primary" type="submit">${ico('check')}保存设置</button><button class="button" type="button" data-settings-action="check-comfy">${ico('plug')}测试连接</button></div></form>`;
  }
  function appearanceMarkup() {
    const p = getPreferences();
    const themePref = window.__moshuTheme?.get?.() || 'system';
    const scalePct = Math.round((p.characterScale || 1) * 100);
    return `<form data-preferences-form class="ps-appearance">
      <h2>外观、形象与声音</h2>
      <p>自定义个人头像、小枢形象与停靠位置，以及界面主题和朗读偏好。</p>
      <div class="ps-avatar-card">
        <span class="ps-avatar-thumb" data-user-avatar-slot><img src="${esc(getUserAvatarSrc())}" alt="我的头像"></span>
        <div class="ps-avatar-copy">
          <strong>个人头像</strong>
          <small>同步展示在侧栏左下角与全部对话气泡中（纯前端保存）</small>
        </div>
        <button type="button" class="button" data-action="change-avatar">${ico('pencil')}更换头像</button>
      </div>
      <div class="ps-character-stage" data-ps-preview>
        <div class="ps-character-preview-art">${renderMascot(120)}</div>
        <div class="ps-character-preview-tools">
          <strong data-ps-preview-caption>实时预览 · 当前缩放 ${scalePct}%</strong>
          <div class="ps-skit-pills">
            <button type="button" class="button" data-preview-skit="smug">墨镜战神</button>
            <button type="button" class="button" data-preview-skit="backflip">空中 360°</button>
            <button type="button" class="button" data-preview-skit="moonwalk">太空步</button>
            <button type="button" class="button" data-preview-skit="soulout">灵魂出窍</button>
            <button type="button" class="button" data-preview-skit="sneeze">打喷嚏</button>
          </div>
        </div>
      </div>
      <label class="ps-default-row"><span><strong>显示 AI 形象</strong><small>在首页与对话输入框上方展示小枢陪伴形象。</small></span><input name="characterVisible" type="checkbox" ${p.characterVisible ? 'checked' : ''}></label>
      <label class="ps-default-row"><span><strong>AI 形象大小</strong><small>拖动滑块即时调节首页与对话中小枢的尺寸比例（75% – 160%）。</small></span><div class="ps-scale-wrap"><input name="characterScale" type="range" min="0.75" max="1.6" step="0.05" value="${p.characterScale}" aria-label="AI 形象大小"><span data-scale-readout>${scalePct}%</span></div></label>
      <label class="ps-default-row"><span><strong>主动整活频率</strong><small>控制小枢待命时自己演太空步、墨镜、摸鱼等小剧场的频率。</small></span><select name="characterAutonomy">${[['quiet', '安静乖巧（不主动整活）'], ['normal', '偶尔整活（推荐）'], ['lively', '戏精高频（停不下来）']].map(([id, label]) => `<option value="${id}" ${p.characterAutonomy === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label class="ps-default-row"><span><strong>停靠位置</strong><small>选择小枢在输入框上方的停靠对齐方式。</small></span><select name="characterAlign">${[['center', '居中'], ['left', '靠左'], ['right', '靠右']].map(([id, label]) => `<option value="${id}" ${p.characterAlign === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label class="ps-default-row"><span><strong>显示气泡台词</strong><small>在小枢头顶显示状态与搞笑互动台词。</small></span><input name="characterCaption" type="checkbox" ${p.characterCaption ? 'checked' : ''}></label>
      <label class="ps-default-row"><span><strong>界面主题</strong><small>切换浅色雅瓷或深色黑曜外观，也可随时点击侧栏底部图标切换。</small></span><select name="theme">${[['system', '跟随系统'], ['light', '浅色模式'], ['dark', '深色模式']].map(([id, label]) => `<option value="${id}" ${themePref === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label class="ps-default-row"><span><strong>界面与角色动画</strong><small>减少动态会保留必要的工作状态提示。</small></span><select name="motion">${[['system', '跟随系统'], ['full', '完整动效'], ['reduced', '减少动态']].map(([id, label]) => `<option value="${id}" ${getMotion() === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label class="ps-default-row"><span><strong>角色表现</strong><small>选择适合你的表情和动作强度。</small></span><select name="characterIntensity">${[['subtle', '克制'], ['balanced', '自然'], ['expressive', '活泼']].map(([id, label]) => `<option value="${id}" ${p.characterIntensity === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
      <label class="ps-default-row"><span><strong>自动朗读新回复</strong><small>开启后，新完成的对话回复将使用默认语音模型。会产生语音用量。</small></span><input name="voiceAutoRead" type="checkbox" ${p.voiceAutoRead ? 'checked' : ''}></label>
      <label class="ps-default-row"><span><strong>任务完成时语音提醒</strong><small>仅播报本次新完成的任务，不朗读代码或工具日志。会产生语音用量。</small></span><input name="voiceAnnounceTasks" type="checkbox" ${p.voiceAnnounceTasks ? 'checked' : ''}></label>
      <label class="ps-default-row"><span><strong>默认回复音色</strong><small>填写所选语音服务支持的音色 ID；留空使用服务默认值。</small></span><input name="voiceId" maxlength="200" value="${esc(p.voiceId || '')}" placeholder="默认音色 / 音色 ID"></label>
      <label class="ps-default-row"><span><strong>默认播放音量</strong><small>同时影响回复朗读与配音试听。</small></span><input name="voiceVolume" type="range" min="0" max="1" step=".05" value="${p.voiceVolume}" aria-label="默认播放音量"></label>
      <button class="button primary" type="submit">${ico('check')}保存偏好</button>
    </form>`;
  }
  function capture() {
    const form = root.querySelector('[data-provider-form]'); if (!form) return;
    const values = new FormData(form), capabilities = values.getAll('capability');
    draft = { ...(selected() || emptyDraft()), name: values.get('name'), adapter: values.get('adapter') || selected()?.adapter || 'openai-compatible', baseUrl: values.get('baseUrl'), proxyUrl: String(values.get('proxyUrl') || '').trim(), enabled: values.has('enabled'), capabilities, models: normalizeModelList(values.get('models'), capabilities) };
    for (const model of draft.models) { const boxes = [...form.querySelectorAll('[data-model-role]')].filter(box => box.dataset.modelId === model.id); if (boxes.length) model.capabilities = boxes.filter(box => box.checked).map(box => box.value); }
    draft = { ...draft, ...(values.get('apiKey') ? { apiKey: values.get('apiKey') } : {}), ...(values.has('clearKey') ? { clearKey: true } : {}) };
    return draft;
  }
  async function action(message, fn) {
    if (busy) return; busy = true; status(message); root.querySelectorAll('.ps-main button').forEach(b => b.disabled = true);
    try { await fn(); } catch (error) { result = error.message; status(result, true); }
    finally { busy = false; root.querySelectorAll('.ps-main button').forEach(b => b.disabled = false); root.querySelectorAll('[data-settings-action="discover"],[data-settings-action="check"]').forEach(b => b.disabled = !selectedId); const test = root.querySelector('[data-settings-action="test"]'); if (test) test.disabled = !root.querySelector('[data-test-model]')?.value; }
  }
  async function reload() {
    const token = ++version;
    const [p, d, s] = await Promise.all([api('/api/providers', { signal: localSignal }), api('/api/model-defaults', { signal: localSignal }), api('/api/settings', { signal: localSignal })]);
    if (token !== version || localSignal.aborted) return;
    providers = p.providers || []; defaults = d; legacy = s.settings || s;
    if (selectedId && !selected()) selectedId = '';
    if (!draft && !selectedId) selectedId = providers[0]?.id || '';
    render();
  }
  root.addEventListener('submit', event => {
    event.preventDefault(); const form = event.target;
    if (form.matches('[data-provider-form]')) action('正在保存服务商…', async () => {
      const body = capture(); connectionChecks.delete(selectedId);
      const saved = await api('/api/providers' + (selectedId ? '/' + encodeURIComponent(selectedId) : ''), { method: selectedId ? 'PATCH' : 'POST', body });
      formDrafts.delete(selectedId); selectedId = saved.id || saved.provider?.id || selectedId; draft = null; result = '服务商已保存。'; await reload(); onSettingsChanged();
    });
    if (form.matches('[data-defaults-form]')) action('正在保存默认模型…', async () => {
      const body = Object.fromEntries(Object.keys(modelRoles).map(role => [role, readSelection(form.elements[role].value)]));
      defaults = await api('/api/model-defaults', { method: 'PUT', body }); sectionDrafts.delete('defaults'); result = '默认模型已保存。'; render(); onSettingsChanged();
    });
    if (form.matches('[data-comfy-form]')) action('正在保存 ComfyUI 设置…', async () => {
      await api('/api/settings', { method: 'PUT', body: { comfy: Object.fromEntries(new FormData(form)) } }); sectionDrafts.delete('comfy'); result = 'ComfyUI 设置已保存。'; await reload(); onSettingsChanged();
    });
    if (form.matches('[data-preferences-form]')) {
      const data = new FormData(form);
      if (data.get('theme')) window.__moshuTheme?.set?.(data.get('theme'));
      setMotion(data.get('motion'));
      savePreferences({
        motion: data.get('motion'),
        characterIntensity: data.get('characterIntensity'),
        characterScale: Number(data.get('characterScale')) || 1,
        characterAutonomy: data.get('characterAutonomy') || 'normal',
        characterAlign: data.get('characterAlign') || 'center',
        characterCaption: data.has('characterCaption'),
        characterVisible: data.has('characterVisible'),
        voiceAutoRead: data.has('voiceAutoRead'),
        voiceAnnounceTasks: data.has('voiceAnnounceTasks'),
        voiceId: String(data.get('voiceId') || '').trim(),
        voiceVolume: Number(data.get('voiceVolume')),
      });
      sectionDrafts.delete('appearance'); updateDirtyNotice(); result = '外观、形象与声音偏好已保存。'; status(result); toast(result);
    }
  }, { signal: localSignal });
  root.addEventListener('input', event => {
    if (event.target.matches('[data-model-search]')) { modelSearch = event.target.value; filterModels(); return; }
    if (event.target.dataset.defaultSearch) {
      const select = event.target.closest('form').elements[event.target.dataset.defaultSearch], query = event.target.value.trim().toLocaleLowerCase();
      for (const option of select.options) option.hidden = !!option.value && !option.selected && !option.text.toLocaleLowerCase().includes(query);
      return;
    }
    if (event.target.name === 'theme') {
      window.__moshuTheme?.set?.(event.target.value);
      return;
    }
    if (event.target.name === 'characterScale') {
      const scale = Number(event.target.value) || 1;
      const pct = Math.round(scale * 100);
      document.documentElement.style.setProperty('--character-scale', String(scale));
      const readout = root.querySelector('[data-scale-readout]');
      if (readout) readout.textContent = pct + '%';
      const cap = root.querySelector('[data-ps-preview-caption]');
      if (cap) cap.textContent = '实时预览 · 当前缩放 ' + pct + '%';
    }
    if (['characterAutonomy', 'characterAlign', 'characterCaption', 'characterVisible'].includes(event.target.name)) {
      const form = event.target.closest('form');
      if (form) {
        const data = new FormData(form);
        applyCharacterPreferences({
          ...getPreferences(),
          characterScale: Number(data.get('characterScale')) || 1,
          characterAutonomy: data.get('characterAutonomy') || 'normal',
          characterAlign: data.get('characterAlign') || 'center',
          characterCaption: data.has('characterCaption'),
          characterVisible: data.has('characterVisible'),
        });
      }
    }
    if (event.target.closest('form') && (event.target.name || event.target.hasAttribute('data-model-role'))) captureSection();
  }, { signal: localSignal });
  root.addEventListener('change', event => {
    if (event.target.name === 'theme') {
      window.__moshuTheme?.set?.(event.target.value);
      return;
    }
    if (event.target.name === 'characterScale') {
      const scale = Number(event.target.value) || 1;
      const pct = Math.round(scale * 100);
      document.documentElement.style.setProperty('--character-scale', String(scale));
      const readout = root.querySelector('[data-scale-readout]');
      if (readout) readout.textContent = pct + '%';
      const cap = root.querySelector('[data-ps-preview-caption]');
      if (cap) cap.textContent = '实时预览 · 当前缩放 ' + pct + '%';
    }
    if (['characterAutonomy', 'characterAlign', 'characterCaption', 'characterVisible'].includes(event.target.name)) {
      const form = event.target.closest('form');
      if (form) {
        const data = new FormData(form);
        applyCharacterPreferences({
          ...getPreferences(),
          characterScale: Number(data.get('characterScale')) || 1,
          characterAutonomy: data.get('characterAutonomy') || 'normal',
          characterAlign: data.get('characterAlign') || 'center',
          characterCaption: data.has('characterCaption'),
          characterVisible: data.has('characterVisible'),
        });
      }
    }
    if (event.target.closest('form') && (event.target.name || event.target.hasAttribute('data-model-role'))) captureSection();
    if (event.target.matches('[data-test-model]')) { const model = (draft || selected())?.models?.find(m => m.id === event.target.value); const capability = root.querySelector('[data-test-capability]'); if (capability && model?.capabilities?.length) capability.value = model.capabilities[0]; }
    if (event.target.name === 'adapter') {
      const values = capture();
      draft = { ...values, baseUrl: values.adapter === 'fish-audio' ? 'https://api.fish.audio' : '', capabilities: values.adapter === 'fish-audio' ? ['speech'] : ['chat'], models: values.adapter === 'fish-audio' ? [{ id: 's3-pro', name: 's3-pro', source: 'manual', capabilities: ['speech'] }] : [] };
      formDrafts.set(selectedId, draft);
      render(); const key = root.querySelector('[name="apiKey"]'); if (key) key.value = values.apiKey || '';
    }
  }, { signal: localSignal });
  root.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('[data-voice-search]')) {
      event.preventDefault(); root.querySelector('[data-settings-action="voices"]')?.click();
    }
  }, { signal: localSignal });
  root.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button || busy) return;
    if (button.dataset.previewSkit) {
      const preview = root.querySelector('[data-ps-preview]');
      window.__moshuPlaySkit?.(preview, button.dataset.previewSkit);
      return;
    }
    if (button.dataset.settingsTab) { activeTab = button.dataset.settingsTab; result = ''; removed = false; draft = formDrafts.get(selectedId); render(); return; }
    if (button.dataset.providerId) { selectedId = button.dataset.providerId; draft = formDrafts.get(selectedId); removed = false; voices = []; modelSearch = ''; result = ''; render(); return; }
    if (button.dataset.copyVoice) { navigator.clipboard.writeText(button.dataset.copyVoice).then(() => toast('已复制音色 ID'), () => status('无法复制，请手动选中音色 ID。', true)); return; }
    const name = button.dataset.settingsAction;
    if (name === 'save-all') { action('正在保存全部修改…', saveAll); return; }
    if (name === 'discard-current') { if (activeTab === 'providers') {formDrafts.delete(selectedId); draft = null;} else sectionDrafts.delete(activeTab); if(activeTab === 'appearance')applyCharacterPreferences(); result = '当前页已恢复为保存的设置。'; render(); return; }
    if (name === 'new') { selectedId = ''; draft = formDrafts.get('') || emptyDraft(); voices = []; result = ''; render(); root.querySelector('[name="name"]').focus(); }
    if (name === 'show-key') { const input = root.querySelector('[name="apiKey"]'); input.type = input.type === 'password' ? 'text' : 'password'; button.setAttribute('aria-label', input.type === 'password' ? '显示密钥' : '隐藏密钥'); }
    if (name === 'delete' || name === 'cancel-delete') { capture(); removed = name === 'delete'; render(); }
    if (name === 'confirm-delete') action('正在删除…', async () => { await api('/api/providers/' + encodeURIComponent(selectedId), { method: 'DELETE' }); formDrafts.delete(selectedId); selectedId = ''; draft = null; removed = false; result = '服务商已删除。'; await reload(); onSettingsChanged(); });
    if (name === 'discover' || name === 'check' || name === 'test') action(name === 'test' ? '正在保存设置并验证能力…' : '正在保存设置并连接服务商…', async () => {
      const form = root.querySelector('[data-provider-form]');
      if (!form.reportValidity()) return;
      const current = capture();
      connectionChecks.delete(selectedId);
      await api('/api/providers/' + encodeURIComponent(selectedId), { method: 'PATCH', body: current });
      const keyInput = form.querySelector('[name="apiKey"]'); if (keyInput) keyInput.value = '';
      formDrafts.delete(selectedId); draft = null;
      const endpoint = name === 'discover' ? 'discover-models' : name;
      const body = name === 'test' ? { modelId: root.querySelector('[data-test-model]').value, capability: root.querySelector('[data-test-capability]').value } : {};
      const response = await api(`/api/providers/${encodeURIComponent(selectedId)}/${endpoint}`, { method: 'POST', body });
      if (name === 'check') connectionChecks.set(selectedId,{ok:response.ok !== false, checkedAt:response.checkedAt || new Date().toISOString()});
      result = '设置已保存。' + (response.message || response.error || (name === 'discover' ? `获取到 ${response.models?.length || 0} 个模型。` : response.ok ? '检查通过。' : '检查未通过。'));
      await reload(); onSettingsChanged(); status(result, response.ok === false || response.state === 'unavailable');
    });
    if (name === 'voices' || name === 'more-voices') action('正在获取音色…', async () => {
      voiceSearch = root.querySelector('[data-voice-search]').value.trim(); voicePage = name === 'more-voices' ? voicePage + 1 : 1;
      const data = await api(`/api/providers/${encodeURIComponent(selectedId)}/voices?${new URLSearchParams({ page: voicePage, search: voiceSearch, pageSize: '18' })}`);
      voices = name === 'more-voices' ? [...voices, ...(data.voices || [])] : data.voices || []; voiceMore = !!data.hasMore;
      result = voices.length ? `已获取 ${voices.length} 个音色。` : '没有找到音色，可尝试其他关键词。'; capture(); render();
    });
    if (name === 'check-comfy') action('正在测试 ComfyUI…', async () => {
      const form = root.querySelector('[data-comfy-form]'); if (!form.reportValidity()) return;
      const data = await api('/api/test/comfy', { method: 'POST', body: { comfy: Object.fromEntries(new FormData(form)) } }); status((data.message || (data.ok ? '连接成功。' : '连接失败。')) + ' 当前填写内容尚未保存。', !data.ok);
    });
  }, { signal: localSignal });
  root.innerHTML = '<div class="ps-loading" role="status">正在读取工作台设置…</div>';
  reload().catch(error => { if (!localSignal.aborted) { result = error.message; render(); } });
  return { reload, beforeLeave, hasUnsavedChanges: () => !!dirtyLabels().length, destroy() { controller.abort(); version++; leavingDialog?.close(); formDrafts.clear(); sectionDrafts.clear(); draft = null; applyCharacterPreferences(); root.replaceChildren(); } };
}
