import { modelChoices } from './provider-settings.js';
import { configureSpeechPlayer, playSpeechTask, playSpeechSequence, syncSpeechAvailability, getSpeechState, onSpeechState, getPreferences } from './speech-player.js';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const activeTask = task => ['queued', 'running'].includes(task?.state);
const statuses = { queued: '排队中', running: '正在合成', done: '已完成', failed: '生成失败', stopped: '已停止', missing:'音频已删除' };
const phaseLabels={preparing:'正在理解演绎要求',receiving:'正在接收配音',finalizing:'正在优化轻声清晰度'};
const uid = () => crypto.randomUUID();
export function speechParagraph(text = '', overrides = {}) { return { id: uid(), speaker: '旁白', text, voiceId: '', speed: 1, volume: 0, inputMode: 'intent', ...overrides }; }
export function validateSpeechParagraph(paragraph) {
  if (paragraph.inputMode && !['intent','literal'].includes(paragraph.inputMode)) return '请选择智能演绎或直接朗读。';
  if (!paragraph.text?.trim()) return '请先填写配音文案。';
  if (paragraph.text.length > 12000) return '每段最多 12000 字，请分成多个段落。';
  if (!Number.isFinite(Number(paragraph.speed)) || Number(paragraph.speed) < .5 || Number(paragraph.speed) > 2) return '语速应在 0.5 到 2 倍之间。';
  if (!Number.isFinite(Number(paragraph.volume)) || Number(paragraph.volume) < -12 || Number(paragraph.volume) > 12) return '音量应在 -12 到 12 dB 之间。';
  return '';
}

export function mountSpeechStudio(root, { api, icon, toast = () => {}, signal, project, onProjectChanged = () => {} }) {
  const controller = new AbortController(), localSignal = controller.signal;
  signal?.addEventListener('abort', () => controller.abort(), { once: true });
  configureSpeechPlayer({ api, icon, toast });
  let currentProject = project, providers = [], defaults = {}, tasks = [], voices = [], voiceMore = false, voicePage = 1;
  let selection = '', paragraphs = [], focusedParagraph = '', notice = '', busy = false, loadingVoices = false, timer, draftTimer, runCancelled = false, runActive = false, destroyed = false;
  let editVersion = 0, selectedVoiceSearch = '', playback = getSpeechState(), draftRevision = 0, draftReady = false, draftSaving = false, draftDirty = false, localSavedAt = 0, draftConflict = false;
  const sessionTasks = new Set();
  const historyRenders = new WeakMap();
  let removedParagraph = null;
  let batches=[],presets=[],nextCursor=null,historyLoading=false,historyExpanded=false,refreshing=false,batchRequest=null,appliedPreset='';
  const projectId = project.id, path = `/api/projects/${encodeURIComponent(projectId)}/speech`, draftPath = `/api/projects/${encodeURIComponent(projectId)}/speech-draft`, draftKey = `moshu:speech-draft:${projectId}`;
  const batchPath=`/api/projects/${encodeURIComponent(projectId)}/speech-batches`;
  const ico = name => icon?.(name) || '';
  const selectionKey = value => value ? JSON.stringify([value.providerId, value.modelId]) : '';
  function selectedModel() { if (!selection) return null; try { const [providerId, modelId] = JSON.parse(selection); return { providerId, modelId }; } catch { return null; } }
  function provider() { return providers.find(p => p.id === selectedModel()?.providerId); }
  function currentBatch(){return batches[0];}
  function batchRunning(){return batches.some(batch=>batch.counts?.running||batch.counts?.queued);}
  function blockedReason(paragraph) {
    if (!selection) return '先选择语音模型，再开始生成。';
    if (paragraph.inputMode === 'intent' && !(currentProject.modelSelection?.chat || defaults.chat)) return '智能演绎需要默认对话模型，可前往设置添加，或选择直接朗读。';
    return validateSpeechParagraph(paragraph);
  }
  function updateGenerateControls() {
    root.querySelectorAll('[data-paragraph]').forEach(node => {
      const paragraph = paragraphs.find(p => p.id === node.dataset.paragraph);
      if (!paragraph) return;
      const reason = blockedReason(paragraph);
      node.querySelectorAll('[data-speech-action="generate"],[data-speech-action="preview"]').forEach(button => {
        button.disabled = runActive || !!reason; button.title = reason;
        button.setAttribute('aria-describedby', 'speech-hint-' + paragraph.id);
      });
      const hint = node.querySelector('[data-generation-hint]');
      if (hint) { hint.textContent = reason; hint.hidden = !reason || runActive; }
    });
    const badIndex = paragraphs.findIndex(p => blockedReason(p));
    const reason = badIndex < 0 ? '' : (paragraphs.length > 1 ? `第 ${badIndex + 1} 段：` : '') + blockedReason(paragraphs[badIndex]);
    const all = root.querySelector('[data-speech-action="generate-all"]');
    if (all) { all.disabled = runActive || batchRunning() || !!reason; all.title = batchRunning()?'当前整篇仍在生成，可在下方停止或等待完成。':reason; all.setAttribute('aria-describedby', 'speech-all-hint'); }
    const hint = root.querySelector('[data-generate-all-hint]');
    if (hint) { hint.textContent = reason; hint.hidden = !reason || runActive; }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey) || 'null');
    if (saved?.paragraphs?.length) paragraphs = saved.paragraphs.map(p => speechParagraph('', {inputMode:'literal',...p}));
    selection = saved?.selection || '';batchRequest=saved?.batchRequest||null;
    localSavedAt = saved?.savedAt || 0; draftConflict = !!saved?.conflict;
  } catch {}
  if (!paragraphs.length) paragraphs = [speechParagraph('', { voiceId: getPreferences().voiceId || '' })];
  focusedParagraph = paragraphs[0].id;
  function persist() {
    draftDirty = true; editVersion++; localSavedAt = Date.now();
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      saveLocalDraft();
      saveServerDraft();
    }, 250);
  }
  function saveLocalDraft() {
    try { localStorage.setItem(draftKey, JSON.stringify({ paragraphs, selection, savedAt: localSavedAt, conflict: draftConflict, batchRequest })); }
    catch { setNotice('浏览器存储空间不足，文案草稿未能保存。', true); }
  }
  async function saveServerDraft() {
    if (!draftReady || draftSaving || !draftDirty || draftConflict) return;
    draftSaving = true; draftDirty = false;
    const revision = editVersion;
    try {
      const saved = await api(draftPath, { method: 'PUT', body: { paragraphs:paragraphs.map(p=>({...p,speed:Number(p.speed),volume:Number(p.volume)})), modelSelection: selectedModel(), baseRevision: draftRevision } });
      draftRevision = saved.revision || draftRevision;
      if (revision !== editVersion) draftDirty = true;
      else { localSavedAt = Date.parse(saved.updatedAt || '') || localSavedAt; saveLocalDraft(); }
    } catch (error) {
      draftDirty = true;
      if (error.status === 409) { draftConflict = true; saveLocalDraft(); }
      if (!destroyed) setNotice('文案已保留在本机，项目同步未完成：' + error.message, true);
      if (draftConflict && !destroyed) render();
    } finally { draftSaving = false; }
    if (draftDirty && revision !== editVersion && !destroyed) saveServerDraft();
  }
  function setNotice(message, error = false) {
    notice = message;
    const node = root.querySelector('[data-speech-notice]');
    if (node) { node.textContent = message; node.classList.toggle('is-error', error); }
  }
  function render() {
    if (localSignal.aborted || destroyed) return;
    const options = modelChoices(providers, 'speech');
    const previousSlot=root.querySelector('[data-character-slot]');
    root.innerHTML = `<section class="speech-studio"><header class="ss-heading"><div><span class="ss-eyebrow">项目配音</span><h1>让文字，有自己的声音</h1><p>用自己的话描述台词和演绎方式，小枢整理后配音。文案和音频自动保留。</p></div><a class="button" href="#/settings">${ico('settings')}语音模型设置</a></header>${draftConflict ? '<div class="ss-draft-conflict" role="alert"><strong>项目文案在其他页面发生了修改</strong><p>本机内容已保留。选择要继续使用的版本：</p><button type="button" class="button" data-speech-action="keep-local-draft">使用本机文案</button><button type="button" class="button" data-speech-action="use-server-draft">读取项目文案</button></div>' : ''}<div class="ss-layout"><div class="ss-script"><div class="ss-toolbar"><label>合成引擎<select data-speech-model aria-label="选择语音合成模型"><option value="">选择语音模型</option>${options.map(item => `<option value="${esc(selectionKey(item))}" ${selectionKey(item) === selection ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}</select></label><span class="ss-count" data-character-count>${paragraphs.reduce((n, p) => n + p.text.length, 0)} 字 · ${paragraphs.length} 段</span></div>${!options.length ? '<div class="ss-empty-setup">还没有可用的语音模型。前往设置添加 Fish Audio 或支持语音合成的兼容服务，再选择默认模型。<a href="#/settings">添加语音服务 →</a></div>' : ''}<div class="ss-paragraphs">${paragraphs.map(paragraphMarkup).join('')}</div><div class="ss-add-row"><button type="button" class="text-btn" data-speech-action="add">${ico('plus')}添加角色 / 段落</button>${removedParagraph ? '<button type="button" class="text-btn" data-speech-action="undo-remove">撤销删除段落</button>' : '<span>每段独立生成，可以分别调整和重试</span>'}</div><p class="ss-generation-hint" id="speech-all-hint" data-generate-all-hint hidden></p><div class="ss-generate-bar"><span data-speech-notice role="status" aria-live="polite">${esc(notice)}</span>${runActive ? `<button type="button" class="button" data-speech-action="stop-all">${ico('square')}停止生成</button>` : `<button type="button" class="button primary" data-speech-action="generate-all" ${!selection ? 'disabled' : ''}>${ico('audio-lines')}生成全部配音</button>`}</div><section class="ss-history"><div class="ss-section-title"><h2>项目音频</h2><button type="button" class="text-btn" data-speech-action="refresh">${ico('refresh-cw')}刷新</button></div><div data-speech-history>${historyMarkup()}</div></section></div><aside class="ss-voices"><div class="ss-section-title"><div><h2>为角色选个声音</h2><p>选中一个段落，再选择音色。</p></div>${ico('mic')}</div><div class="ss-voice-search"><input type="search" data-voice-search placeholder="搜索音色名称" aria-label="搜索音色" value="${esc(selectedVoiceSearch)}"><button type="button" class="icon-button" data-speech-action="load-voices" aria-label="搜索音色" ${!selection || loadingVoices ? 'disabled' : ''}>${ico('search')}</button></div><p class="ss-voice-target" data-voice-target>应用到：${esc(paragraphs.find(p => p.id === focusedParagraph)?.speaker || '当前段落')}</p><div class="ss-voice-list" data-voice-list>${voicesMarkup()}</div>${voiceMore ? '<button type="button" class="text-btn" data-speech-action="more-voices">加载更多</button>' : ''}<div class="ss-voice-note">${provider()?.adapter === 'fish-audio' ? 'Fish 音色与合成引擎是独立选择。也可在段落中直接填写已知音色 ID。' : '可获取服务商提供的音色目录，也可以在段落中手动填写支持的音色名称。'}</div></aside></div></section>`;
    if (runActive) root.querySelectorAll('[data-speech-model],.ss-paragraph input,.ss-paragraph select,.ss-paragraph textarea,[data-speech-action="add"],[data-speech-action="remove"],[data-speech-action="move-up"],[data-speech-action="generate"],[data-speech-action="preview"],[data-voice-id]').forEach(el => el.disabled = true);
    const slot=previousSlot||document.createElement('div');slot.dataset.characterSlot='';slot.className='ss-character-slot';
    const headingTools = document.createElement('div'); headingTools.className = 'ss-heading-tools';
    const settingsLink = root.querySelector('.ss-heading > a.button');
    if (settingsLink) { settingsLink.before(headingTools); headingTools.append(slot, settingsLink); }
    else root.querySelector('.ss-heading')?.append(slot);
    const toolbar=document.createElement('div');toolbar.className='ss-preset-toolbar';toolbar.innerHTML=presetMarkup();
    root.querySelector('.ss-paragraphs')?.before(toolbar);
    const batchSection=document.createElement('section');batchSection.className='ss-batches';batchSection.dataset.speechBatches='';batchSection.innerHTML=batchMarkup();
    root.querySelector('.ss-history')?.before(batchSection);
    root.querySelector('[data-speech-history]')?.insertAdjacentHTML('afterend',`<button type="button" class="text-btn ss-load-more" data-speech-action="more-history" ${nextCursor?'':'hidden'} ${historyLoading?'disabled':''}>加载更早的音频</button>`);
    root.dispatchEvent(new CustomEvent('moshu-character-slot-ready',{bubbles:true}));
    updateGenerateControls(); paintPlayback();
  }
  function presetMarkup(){return `<label>角色预设<select data-speech-preset aria-label="应用角色预设"><option value="">选择已保存的角色</option>${presets.map(p=>`<option value="${esc(p.id)}" ${appliedPreset===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label><button type="button" class="button" data-speech-action="save-preset">保存当前角色</button><button type="button" class="button" data-speech-action="delete-preset" ${appliedPreset?'':'disabled'}>删除预设</button><span>音色、语速和模型一并保存</span>`;}
  function batchMarkup(){
    if(!batches.length)return '';
    return `<div class="ss-section-title"><h2>整篇配音</h2><span>提交后切页也会继续生成</span></div>${batches.slice(0,5).map(batch=>{
      const c=batch.counts||{},active=!!(c.running||c.queued),complete=c.done===c.total;
      return `<article class="ss-batch" data-batch="${esc(batch.id)}"><header><strong>文案版本 ${batch.version}</strong><span>${c.done||0} / ${c.total||0} 段完成${c.failed?' · '+c.failed+' 段失败':''}${c.missing?' · '+c.missing+' 段已删除':''}</span></header><progress max="${c.total||1}" value="${c.done||0}" aria-label="整篇配音完成进度"></progress><div class="ss-batch-actions">${active?`<button type="button" class="button" data-speech-action="stop-batch" data-batch-id="${esc(batch.id)}">停止本批次</button>`:c.failed||c.stopped?`<button type="button" class="button" data-speech-action="retry-batch" data-batch-id="${esc(batch.id)}">重试失败 / 停止段</button>`:''}<button type="button" class="text-btn" data-speech-action="play-batch" data-batch-id="${esc(batch.id)}" ${complete?'':'disabled'}>顺序试听</button>${complete?`<a class="button" href="${esc(batch.exportUrl)}" download>导出整篇音频包</a>`:'<span>音频齐全后可试听和导出</span>'}<button type="button" class="text-btn" data-speech-action="restore-batch" data-batch-id="${esc(batch.id)}">载入此版文案</button></div><small>音频包包含按顺序编号的原音频、文案和播放列表。</small></article>`;
    }).join('')}`;
  }
  function paragraphMarkup(p, index) {
    const task = tasks.find(t => t.id === p.taskId), active = activeTask(task), selected = p.id === focusedParagraph;
    return `<article class="ss-paragraph ${selected ? 'is-selected' : ''}" data-paragraph="${esc(p.id)}"><header><span class="ss-index">${String(index + 1).padStart(2, '0')}</span><label>角色<input name="speaker" value="${esc(p.speaker)}" maxlength="40" aria-label="第 ${index + 1} 段角色名"></label><span class="ss-paragraph-status" data-paragraph-status>${esc(paragraphStatus(p,task))}</span><button type="button" class="icon-button" data-speech-action="move-up" aria-label="上移第 ${index + 1} 段" ${index === 0 || active ? 'disabled' : ''}>${ico('arrow-up')}</button><button type="button" class="icon-button" data-speech-action="remove" aria-label="删除第 ${index + 1} 段" ${paragraphs.length === 1 || active ? 'disabled' : ''}>${ico('trash-2')}</button></header><div class="ss-intent-mode"><label>输入方式<select name="inputMode" aria-label="第 ${index + 1} 段输入方式" ${active ? 'disabled' : ''}><option value="intent" ${p.inputMode === 'intent' ? 'selected' : ''}>智能演绎</option><option value="literal" ${p.inputMode !== 'intent' ? 'selected' : ''}>直接朗读</option></select></label><p>${p.inputMode === 'intent' ? '可以写“先大声说我爱你，再小声说我恨你”。自动整理台词、情绪与停顿，生成后可查看演绎稿。' : '按照文本原样交给语音模型，不自动改写。请只填写要读的台词或模型支持的演绎标签。'}</p></div><textarea name="text" rows="6" placeholder="${p.inputMode === 'intent' ? '写下要说的话，以及你希望怎么说…' : '写下需要原样朗读的台词…'}" aria-label="第 ${index + 1} 段配音文案" ${active ? 'readonly' : ''}>${esc(p.text)}</textarea><div class="ss-paragraph-options"><label class="ss-voice-id">音色<input name="voiceId" value="${esc(p.voiceId)}" placeholder="默认音色 / 音色 ID" aria-label="第 ${index + 1} 段音色"></label><label>语速<select name="speed" aria-label="第 ${index + 1} 段语速">${[...new Set([.5, .75, 1, 1.25, 1.5, 2, Number(p.speed)])].sort((a,b)=>a-b).map(speed => `<option value="${speed}" ${Number(p.speed) === speed ? 'selected' : ''}>${speed}×${speed === 1 ? ' 标准' : ''}</option>`).join('')}</select></label><label>音量<select name="volume" aria-label="第 ${index + 1} 段音量" ${provider()?.adapter !== 'fish-audio' ? 'disabled title="此接口使用 0 dB；播放音量可在播放器调节。"' : ''}>${[...new Set([-12, -6, 0, 6, 12, Number(p.volume)])].sort((a,b)=>a-b).map(volume => `<option value="${volume}" ${Number(p.volume) === volume ? 'selected' : ''}>${volume > 0 ? '+' : ''}${volume} dB</option>`).join('')}</select></label></div><div data-preparation>${preparationMarkup(task)}</div><p class="ss-generation-hint" id="speech-hint-${esc(p.id)}" data-generation-hint hidden></p><footer><span data-paragraph-message>${esc(task?.message || '')}</span><div>${active ? `<button type="button" class="button" data-speech-action="stop" data-task-id="${esc(task.id)}">${ico('square')}停止</button>` : `<button type="button" class="text-btn" data-speech-action="preview" ${!selection ? 'disabled' : ''}>${ico('play')}试听前 60 字</button><button type="button" class="button" data-speech-action="generate" ${!selection ? 'disabled' : ''}>${ico('audio-lines')}${task?.state === 'done' ? '重新生成' : '生成本段'}</button>`}</div></footer></article>`;
  }
  function preparationMarkup(task) {
    if (!task?.preparation) return task?.audioProcessing ? '<p class="ss-audio-note">已优化轻声清晰度，保留大小声对比。</p>' : '';
    const result = task.preparation;
    return `<details class="ss-preparation"><summary>查看演绎稿与理解结果</summary><p>${esc(result.summary)}</p><pre>${esc(result.text)}</pre><small>语速 ${esc(result.speed)}× · 整体音量设置 ${esc(result.volume)} dB${task.preview ? ' · 此音频仅试听前 60 字' : ''}</small>${task.audioProcessing?'<p class="ss-audio-note">已优化轻声清晰度，保留大小声对比。</p>':''}${(result.warnings || []).map(value => `<p class="ss-preparation-warning">${esc(value)}</p>`).join('')}<button type="button" class="text-btn" data-speech-action="use-prepared" data-task-id="${esc(task.id)}" ${activeTask(task) || runActive ? 'disabled' : ''}>载入演绎稿继续调整</button></details>`;
  }
  function historyMarkup() {
    if (!tasks.some(task => task.purpose !== 'read-aloud')) return '<div class="ss-history-empty">生成完成后，可以在这里播放、下载和重试。</div>';
    return [...tasks].filter(task => task.purpose !== 'read-aloud').sort((a,b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).map(task => `<article class="ss-audio-item" data-audio-task="${esc(task.id)}"><span class="ss-audio-icon">${ico(task.state === 'failed' ? 'circle-alert' : 'audio-lines')}</span><div class="ss-audio-copy"><strong>${esc(task.text?.slice(0, 44) || '项目配音')}</strong><small>${esc(phaseLabels[task.phase]||statuses[task.state] || task.state)} · ${esc(task.model?.modelId || '语音')} ${task.voiceId ? '· ' + esc(task.voiceId) : ''}</small>${['failed','missing'].includes(task.state) ? `<p class="ss-task-error">${esc(task.error || task.message || '生成未完成，请重试。')}</p>` : ''}${preparationMarkup(task)}</div><div class="ss-audio-actions">${task.state === 'done' ? `<button type="button" class="icon-button" data-speech-action="play" data-task-id="${esc(task.id)}" aria-label="播放配音">${ico('play')}</button><a class="icon-button" href="${esc(audioUrl(task))}" download aria-label="下载配音">${ico('download')}</a>` : activeTask(task) ? `<button type="button" class="text-btn" data-speech-action="stop" data-task-id="${esc(task.id)}">停止</button>` : `<button type="button" class="text-btn" data-speech-action="copy-script" data-task-id="${esc(task.id)}" title="复制为新段落，使用当前模型和接口重新生成">复制文案</button>${task.state==='missing'?'':`<button type="button" class="text-btn" data-speech-action="retry" data-task-id="${esc(task.id)}" title="使用原任务的模型和接口重试；若配置已修改，请复制文案重新生成">${ico('rotate-ccw')}重试</button>`}`}</div></article>`).join('');
  }
  function voicesMarkup() {
    if (loadingVoices) return '<p class="ss-voices-empty" role="status">正在读取音色…</p>';
    if (!voices.length) return '<p class="ss-voices-empty">点击搜索获取音色目录，或在段落中手动填写音色。</p>';
    const selected = paragraphs.find(p => p.id === focusedParagraph)?.voiceId;
    return voices.map(voice => `<button type="button" class="ss-voice" data-voice-id="${esc(voice.id)}" aria-pressed="${selected === voice.id}"><span class="ss-voice-avatar">${ico('mic')}</span><span><strong>${esc(voice.name || voice.id)}</strong><small>${esc(voice.description || voice.id)}</small></span>${selected === voice.id ? ico('check') : ''}</button>`).join('');
  }
  function audioUrl(task) { return task.audioUrl || `${path}/${encodeURIComponent(task.id)}/audio`; }
  function paintPlayback() {
    root.querySelectorAll('[data-speech-action="play"]').forEach(button => {
      const playing = button.dataset.taskId === playback.taskId && ['playing', 'buffering'].includes(playback.state);
      button.setAttribute('aria-label', playing ? '正在播放此配音' : '播放配音'); button.classList.toggle('is-playing', playing);
    });
  }
  function updateHistory() {
    const history = root.querySelector('[data-speech-history]');
    if (history) {
      const markup = historyMarkup();
      if (historyRenders.get(history) !== markup) { history.innerHTML = markup; historyRenders.set(history, markup); }
    }
    const batchSection=root.querySelector('[data-speech-batches]');
    if(batchSection){const markup=batchMarkup();if(historyRenders.get(batchSection)!==markup){batchSection.innerHTML=markup;historyRenders.set(batchSection,markup);}}
    const more=root.querySelector('[data-speech-action="more-history"]');if(more){more.hidden=!nextCursor;more.disabled=historyLoading;}
    root.querySelectorAll('[data-paragraph]').forEach(node => {
      const p = paragraphs.find(item => item.id === node.dataset.paragraph), task = tasks.find(t => t.id === p?.taskId);
      const expected = !!activeTask(task), textarea = node.querySelector('textarea');
      if (textarea.readOnly !== expected) {
        const index = paragraphs.indexOf(p); node.outerHTML = paragraphMarkup(p, index); return;
      }
      node.querySelector('[data-paragraph-status]').textContent = paragraphStatus(p,task);
      node.querySelector('[data-paragraph-message]').textContent = task?.message || '';
      const prepared = node.querySelector('[data-preparation]'), markup = preparationMarkup(task);
      if (prepared && historyRenders.get(prepared) !== markup) { const open=prepared.querySelector('details')?.open;prepared.innerHTML = markup;if(open&&prepared.querySelector('details'))prepared.querySelector('details').open=true;historyRenders.set(prepared, markup); }
    }); updateGenerateControls(); paintPlayback();
  }
  function paragraphStatus(p,task){
    if(!task)return '待生成';
    if(task.state==='done'&&(p.text.trim()!==task.text||p.voiceId!==(task.voiceId||'')||Number(p.speed)!==Number(task.speed)||Number(p.volume)!==Number(task.volume)||(p.inputMode||'literal')!==(task.inputMode||'literal')||Boolean(p.clarity||p.inputMode==='intent')!==Boolean(task.clarity)))return '文案或声音已修改';
    return phaseLabels[task.phase]||statuses[task.state]||task.state;
  }
  function mergeTask(task) {
    const item = { ...task, projectId: task.projectId || projectId };
    const existing = tasks.findIndex(t => t.id === item.id); if (existing >= 0) tasks[existing] = item; else tasks.push(item);
    updateHistory(); return item;
  }
  async function refreshTasks(more=false) {
    if (localSignal.aborted||refreshing) return;
    if(more&&(!nextCursor||historyLoading))return;
    refreshing=true;
    try {
    if(more){historyLoading=true;updateHistory();}
    const query=new URLSearchParams({limit:'40',purpose:'voiceover',...(more?{cursor:nextCursor}:{})});
    const data = await api(path+'?'+query, { signal: localSignal });
    if (localSignal.aborted) return;
    const seen=new Map(tasks.map(task=>[task.id,task]));for(const task of data.tasks||[])seen.set(task.id,task);tasks=[...seen.values()];
    if(more||!historyExpanded)nextCursor=data.nextCursor||null;if(more)historyExpanded=true;historyLoading=false;
    if(!more){const data=await api(batchPath,{signal:localSignal});batches=data.batches||[];for(const batch of batches)for(const item of batch.items||[]) {const index=tasks.findIndex(task=>task.id===item.task.id);if(index<0)tasks.push(item.task);else tasks[index]=item.task;}}
    syncSpeechAvailability(projectId,tasks);updateHistory();
    return tasks;
    } finally {refreshing=false;historyLoading=false;}
  }
  function scheduleRefresh() {
    clearTimeout(timer);
    if (destroyed || localSignal.aborted) return;
    timer = setTimeout(async () => {
      try { await refreshTasks(); } catch (error) { if (!localSignal.aborted) setNotice('音频状态同步失败：' + error.message, true); }
      scheduleRefresh();
    }, tasks.some(activeTask) ? 1200 : 8000);
  }
  async function loadVoices(more = false) {
    const p = provider(); if (!p || loadingVoices) return;
    const requestedProvider = p.id;
    selectedVoiceSearch = root.querySelector('[data-voice-search]')?.value.trim() || ''; voicePage = more ? voicePage + 1 : 1;
    loadingVoices = true; const list = root.querySelector('[data-voice-list]'); if (list) list.innerHTML = voicesMarkup();
    try {
      const data = await api(`/api/providers/${encodeURIComponent(p.id)}/voices?${new URLSearchParams({ search: selectedVoiceSearch, page: voicePage, pageSize: '24' })}`, { signal: localSignal });
      if (provider()?.id !== requestedProvider) return;
      voices = more ? [...voices, ...(data.voices || [])] : data.voices || []; voiceMore = !!data.hasMore;
      setNotice(voices.length ? '选择音色即可应用到当前段落。' : '未找到音色，可手动填写或换个关键词。');
    } catch (error) { if (!localSignal.aborted) setNotice('音色目录暂不可用：' + error.message, true); }
    finally { loadingVoices = false; if (!localSignal.aborted) render(); }
  }
  async function waitForTask(taskId) {
    while (!localSignal.aborted && !runCancelled) {
      const task = mergeTask(await api(`${path}/${encodeURIComponent(taskId)}`, { signal: localSignal }));
      if (!activeTask(task)) return task;
      await new Promise(resolve => {
        const done = () => { clearTimeout(handle); localSignal.removeEventListener('abort', done); resolve(); };
        const handle = setTimeout(done, 800); localSignal.addEventListener('abort', done, { once: true });
      });
    }
    return tasks.find(t => t.id === taskId);
  }
  async function generate(paragraph, preview = false) {
    const error = validateSpeechParagraph(paragraph); if (error) throw new Error(error);
    const model = selectedModel(); if (!model) throw new Error('请先选择语音模型。');
    const task = mergeTask(await api(path, { method: 'POST', signal: localSignal, body: { text: paragraph.text.trim(), preview, inputMode: paragraph.inputMode || 'literal', clarity: paragraph.clarity===true, modelSelection: model, voiceId: paragraph.voiceId.trim() || undefined, speed: Number(paragraph.speed), volume: provider()?.adapter === 'fish-audio' ? Number(paragraph.volume) : 0, purpose: 'voiceover', requestId: uid() } }));
    sessionTasks.add(task.id);
    if (runCancelled) { await api(`${path}/${encodeURIComponent(task.id)}/stop`, { method: 'POST' }); return task; }
    if (!preview) { paragraph.taskId = task.id; const original = paragraphs.find(p => p.id === paragraph.id); if (original) original.taskId = task.id; } editVersion++;
    persist(); render(); scheduleRefresh();
    const completed = await waitForTask(task.id);
    if (completed?.state === 'failed') throw new Error(completed.error || completed.message || '语音生成失败');
    if (completed?.state === 'done') {
      onProjectChanged();
      if (preview && !localSignal.aborted) await playSpeechTask(completed, { title: `${paragraph.speaker} · 试听` });
    }
    return completed;
  }
  async function run(fn) {
    if (busy) return; busy = true; runActive = true; runCancelled = false; render();
    try { await fn(); } catch (error) { if (!localSignal.aborted) { notice = error.message; toast(error.message); } }
    finally { busy = false; runActive = false; render(); }
  }
  async function cancelAll() {
    runCancelled = true;
    const running = tasks.filter(task => activeTask(task) && sessionTasks.has(task.id));
    const results = await Promise.allSettled(running.map(task => api(`${path}/${encodeURIComponent(task.id)}/stop`, { method: 'POST' })));
    results.forEach(result => { if (result.status === 'fulfilled') mergeTask(result.value); });
    const failed = results.find(result => result.status === 'rejected');
    if (failed) setNotice('部分任务未能停止：' + failed.reason.message, true);
    else setNotice('已停止生成，完成的音频会保留。');
    render();
  }
  async function submitBatch() {
    for(const paragraph of paragraphs){const error=validateSpeechParagraph(paragraph);if(error)throw Error(`${paragraph.speaker}：${error}`);}
    if(!selectedModel())throw Error('请先选择语音模型。');
    const body={paragraphs:paragraphs.map(p=>({...p,speed:Number(p.speed),volume:provider()?.adapter==='fish-audio'?Number(p.volume):0})),modelSelection:selectedModel(),title:currentProject.title||'配音文案'};
    const signature=JSON.stringify(body);
    if(batchRequest?.signature!==signature)batchRequest={signature,id:uid()};
    saveLocalDraft();
    // Do not abort a committed submission when the user switches pages. The
    // complete batch is server-owned, with a reusable request ID on retry.
    const batch=await api(batchPath,{method:'POST',body:{...body,requestId:batchRequest.id}});
    batches=[batch,...batches.filter(item=>item.id!==batch.id)];
    for(const item of batch.items||[]){const p=paragraphs.find(p=>p.id===item.paragraphId);if(p)p.taskId=item.task.id;mergeTask(item.task);}
    batchRequest=null;persist();saveLocalDraft();await saveServerDraft();
    notice=`已保存文案版本 ${batch.version}，${batch.counts.total} 段将在后台生成，切页不会中断。`;
    scheduleRefresh();
  }
  async function batchAction(batchId,action) {
    const batch=batches.find(item=>item.id===batchId);if(!batch)return;
    if(action==='play-batch'){await playSpeechSequence(batch.items.map(item=>item.task),{title:`文案版本 ${batch.version}`});return;}
    if(action==='restore-batch') {
      if(batchRunning())throw Error('请先等待或停止当前批次，再载入文案。');
      if(paragraphs.some(p=>p.text.trim())&&!window.confirm('将当前编辑区替换为此版本文案？已提交的配音版本会保留。'))return;
      paragraphs=batch.items.map(item=>speechParagraph(item.task.text,{id:item.paragraphId,speaker:item.speaker,inputMode:item.task.inputMode||'literal',clarity:item.task.clarity===true,voiceId:item.task.voiceId||'',speed:item.task.speed,volume:item.task.volume,taskId:item.task.id}));
      const model=batch.items[0]?.task.model;if(model)selection=selectionKey({providerId:model.providerId,modelId:model.modelId});
      focusedParagraph=paragraphs[0]?.id;persist();notice='此版文案已载入，已完成且内容相同的音频会复用。';render();return;
    }
    await api(`${batchPath}/${encodeURIComponent(batchId)}/${action==='stop-batch'?'stop':'retry'}`,{method:'POST'});
    await refreshTasks();scheduleRefresh();setNotice(action==='stop-batch'?'正在停止本批次，已完成段落保留。':'只重试失败和停止段，成功段不会重复生成。');
  }
  root.addEventListener('input', event => {
    const node = event.target.closest('[data-paragraph]'), p = paragraphs.find(item => item.id === node?.dataset.paragraph);
    if (p && ['text', 'speaker', 'voiceId', 'speed', 'volume', 'inputMode'].includes(event.target.name)) {
      p[event.target.name] = event.target.value; editVersion++; persist();
      const count = root.querySelector('[data-character-count]'); if (count) count.textContent = `${paragraphs.reduce((n, item) => n + item.text.length, 0)} 字 · ${paragraphs.length} 段`;
      updateHistory();
    }
  }, { signal: localSignal });
  root.addEventListener('focusin', event => {
    const node = event.target.closest('[data-paragraph]'); if (!node) return;
    focusedParagraph = node.dataset.paragraph;
    const targetLabel = root.querySelector('[data-voice-target]'); if (targetLabel) targetLabel.textContent = '应用到：' + (paragraphs.find(p => p.id === focusedParagraph)?.speaker || '当前段落');
    root.querySelectorAll('[data-paragraph]').forEach(item => item.classList.toggle('is-selected', item === node));
    const list = root.querySelector('[data-voice-list]'); if (list) list.innerHTML = voicesMarkup();
  }, { signal: localSignal });
  root.addEventListener('change', event => {
    if(event.target.name==='inputMode') { const paragraph=paragraphs.find(p=>p.id===event.target.closest('[data-paragraph]')?.dataset.paragraph);if(paragraph){paragraph.inputMode=event.target.value;paragraph.clarity=paragraph.inputMode==='intent';persist();render();} }
    if (event.target.matches('[data-speech-model]')) { selection = event.target.value; voices = []; voiceMore = false; if (provider()?.adapter !== 'fish-audio') for (const paragraph of paragraphs) paragraph.volume = 0; persist(); render(); }
    if(event.target.matches('[data-speech-preset]')) {
      const preset=presets.find(p=>p.id===event.target.value),paragraph=paragraphs.find(p=>p.id===focusedParagraph);if(!preset||!paragraph)return;
      const key=selectionKey(preset.modelSelection);if(!modelChoices(providers,'speech').some(item=>selectionKey(item)===key)){setNotice('此角色原模型已不可用，请先在设置恢复接口。',true);return;}
      appliedPreset=preset.id;selection=key;Object.assign(paragraph,{speaker:preset.name,voiceId:preset.voiceId,speed:preset.speed,volume:preset.volume});persist();render();
    }
  }, { signal: localSignal });
  root.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('[data-voice-search]')) { event.preventDefault(); loadVoices(); }
  }, { signal: localSignal });
  root.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button) return;
    const p = paragraphs.find(item => item.id === button.closest('[data-paragraph]')?.dataset.paragraph);
    if (button.dataset.voiceId) {
      if (runActive) return;
      const target = paragraphs.find(item => item.id === focusedParagraph); if (target) { target.voiceId = button.dataset.voiceId; persist(); render(); } return;
    }
    const action = button.dataset.speechAction, taskId = button.dataset.taskId;
    if(['play-batch','stop-batch','retry-batch','restore-batch'].includes(action)){batchAction(button.dataset.batchId,action).catch(error=>setNotice(error.message,true));return;}
    if(action==='delete-preset') {
      const preset=presets.find(p=>p.id===appliedPreset);if(!preset||!window.confirm(`删除角色预设“${preset.name}”？现有文案和音频会保留。`))return;
      api('/api/speech-voice-presets/'+encodeURIComponent(preset.id),{method:'DELETE'}).then(()=>{presets=presets.filter(p=>p.id!==preset.id);appliedPreset='';notice='角色预设已删除。';render();},error=>setNotice(error.message,true));return;
    }
    if(action==='save-preset') {
      const target=paragraphs.find(p=>p.id===focusedParagraph);if(!target||!selection){setNotice('先选择角色和语音模型。',true);return;}
      api('/api/speech-voice-presets',{method:'POST',body:{projectId,name:target.speaker||'旁白',voiceId:target.voiceId,speed:Number(target.speed),volume:Number(target.volume),modelSelection:selectedModel()}}).then(preset=>{presets.unshift(preset);notice='角色预设已保存，可在其他项目使用。';render();},error=>setNotice(error.message,true));return;
    }
    if(action==='more-history'){refreshTasks(true).catch(error=>{historyLoading=false;setNotice(error.message,true);updateHistory();});return;}
    if (busy && ['add','remove','move-up','undo-remove','load-voices','more-voices','copy-script','use-prepared'].includes(action)) return;
    if (action === 'use-prepared') {
      const task=tasks.find(item=>item.id===taskId);if(!task?.preparation)return;
      const result=task.preparation, paragraph=speechParagraph(result.text,{inputMode:'literal',clarity:task.clarity===true,voiceId:task.voiceId||'',speed:result.speed,volume:provider()?.adapter==='fish-audio'?result.volume:0});
      if(p){Object.assign(p,{text:paragraph.text,inputMode:'literal',clarity:paragraph.clarity,speed:paragraph.speed,volume:paragraph.volume});delete p.taskId;focusedParagraph=p.id;}
      else {paragraphs.push(paragraph);focusedParagraph=paragraph.id;}
      notice='演绎稿已载入，原需求仍保留在音频记录中。现在可直接调整台词和标签再生成。';persist();render();return;
    }
    if (action === 'copy-script') {
      const task = tasks.find(item => item.id === taskId);
      if (task?.text) {
        const paragraph = speechParagraph(task.text, {speaker:'旁白',inputMode:task.inputMode||'literal',clarity:task.clarity===true,voiceId:task.voiceId || '',speed:task.speed || 1,volume:provider()?.adapter === 'fish-audio' ? task.volume || 0 : 0});
        if (paragraphs.length === 1 && !paragraphs[0].text.trim()) paragraphs = [paragraph]; else paragraphs.push(paragraph);
        focusedParagraph = paragraph.id; notice = '文案已载入。确认当前模型后，点击生成本段即可使用最新接口设置。';
        persist(); render(); root.querySelector(`[data-paragraph="${paragraph.id}"] textarea`)?.focus();
      }
    }
    if (action === 'keep-local-draft' || action === 'use-server-draft') {
      api(draftPath).then(saved => {
        draftRevision = saved.revision || 0; draftConflict = false;
        if (action === 'use-server-draft') { paragraphs = saved.paragraphs?.length ? saved.paragraphs.map(p => speechParagraph('', {inputMode:'literal',...p})) : [speechParagraph()]; selection = selectionKey(saved.modelSelection); focusedParagraph = paragraphs[0].id; draftDirty = false; localSavedAt = Date.parse(saved.updatedAt || '') || Date.now(); saveLocalDraft(); notice = '已读取项目文案。'; }
        else { persist(); notice = '正在将本机文案同步到项目…'; }
        render();
      }).catch(error => setNotice(error.message, true)); return;
    }
    if (action === 'add') { const last = paragraphs.at(-1); const next = speechParagraph('', { speaker: '角色 ' + (paragraphs.length + 1), voiceId: last.voiceId }); paragraphs.push(next); focusedParagraph = next.id; persist(); render(); root.querySelector(`[data-paragraph="${next.id}"] textarea`).focus(); }
    if (action === 'remove' && p && paragraphs.length > 1) { const index = paragraphs.indexOf(p); removedParagraph = { paragraph: p, index }; paragraphs = paragraphs.filter(item => item !== p); focusedParagraph = paragraphs[Math.min(index, paragraphs.length - 1)].id; persist(); render(); }
    if (action === 'undo-remove' && removedParagraph) { paragraphs.splice(Math.min(removedParagraph.index, paragraphs.length), 0, removedParagraph.paragraph); focusedParagraph = removedParagraph.paragraph.id; removedParagraph = null; persist(); render(); }
    if (action === 'move-up' && p) { const index = paragraphs.indexOf(p); if (index > 0) [paragraphs[index - 1], paragraphs[index]] = [paragraphs[index], paragraphs[index - 1]]; persist(); render(); }
    if (action === 'load-voices' || action === 'more-voices') loadVoices(action === 'more-voices');
    if (action === 'refresh') refreshTasks().then(() => setNotice('音频列表已更新。'), error => setNotice(error.message, true));
    if (action === 'generate' || action === 'preview') run(async () => { notice = p.inputMode==='intent'?'正在理解完整需求，随后生成'+(action==='preview'?'前 60 字试听。':'演绎配音。'):action === 'preview' ? '正在合成前 60 字试听，使用真实模型。' : '正在生成本段配音…'; const done = await generate(p, action === 'preview'); notice = done?.state === 'done' ? action === 'preview' ? '试听已就绪。' : '本段配音已保存到项目。' : '生成已停止。'; });
    if (action === 'generate-all') run(submitBatch);
    if (action === 'stop-all') cancelAll().catch(error => setNotice(error.message, true));
    if (action === 'stop') api(`${path}/${encodeURIComponent(taskId)}/stop`, { method: 'POST' }).then(task => { mergeTask(task); render(); }, error => setNotice(error.message, true));
    if (action === 'play') { const task = tasks.find(t => t.id === taskId); if (task) playSpeechTask(task, { title: task.text?.slice(0, 42) }).catch(error => setNotice(error.message, true)); }
    if (action === 'retry') run(async () => { const task = mergeTask(await api(`${path}/${encodeURIComponent(taskId)}/retry`, { method: 'POST' })); sessionTasks.add(task.id); render(); const done = await waitForTask(task.id); notice = done?.state === 'done' ? '重试成功，音频已保存。' : done?.message || '重试未完成。'; onProjectChanged(); });
  }, { signal: localSignal });
  const offPlayback = onSpeechState(value => { playback = value; paintPlayback(); });
  root.innerHTML = '<div class="ss-loading" role="status">正在准备配音工作台…</div>';
  Promise.all([api('/api/providers', { signal: localSignal }), api('/api/model-defaults', { signal: localSignal }), api(path+'?limit=40&purpose=voiceover', { signal: localSignal }), api(draftPath, { signal: localSignal }),api(batchPath,{signal:localSignal}),api('/api/speech-voice-presets',{signal:localSignal})]).then(([p, d, history, savedDraft,batchData,presetData]) => {
    if (localSignal.aborted) return;
    providers = p.providers || []; defaults = d; tasks = history.tasks || currentProject.speechTasks || [];nextCursor=history.nextCursor||null;batches=batchData.batches||[];presets=presetData.presets||[];
    draftRevision = savedDraft.revision || 0; draftReady = true;
    if (savedDraft.paragraphs?.length && editVersion === 0) {
      let local; try { local = JSON.parse(localStorage.getItem(draftKey) || 'null'); } catch {}
      if (!local?.savedAt || Date.parse(savedDraft.updatedAt || '') >= local.savedAt) {
        paragraphs = savedDraft.paragraphs.map(p => speechParagraph('', {inputMode:'literal',...p})); selection = selectionKey(savedDraft.modelSelection); focusedParagraph = paragraphs[0].id;
        localSavedAt = Date.parse(savedDraft.updatedAt || '') || 0;
      }
    }
    const options = modelChoices(providers, 'speech');
    if (!options.some(item => selectionKey(item) === selection)) selection = selectionKey(project.modelSelection?.speech || defaults.speech || options[0]);
    if (!options.some(item => selectionKey(item) === selection)) selection = options[0] ? selectionKey(options[0]) : '';
    for(const item of currentBatch()?.items||[]) {
      const index=tasks.findIndex(task=>task.id===item.task.id);if(index<0)tasks.push(item.task);else tasks[index]=item.task;
      const paragraph=paragraphs.find(p=>p.id===item.paragraphId&&p.text.trim()===item.task.text);
      if(paragraph&&!paragraph.taskId)paragraph.taskId=item.task.id;
    }
    render(); scheduleRefresh();
    if (!savedDraft.paragraphs?.length || localSavedAt > (Date.parse(savedDraft.updatedAt || '') || 0)) { draftDirty = true; saveServerDraft(); }
  }).catch(error => { if (!localSignal.aborted) { notice = error.message; render(); } });
  return {
    updateProject(next) { currentProject = next; if (Array.isArray(next.speechTasks)) { refreshTasks().catch(()=>{}); } },
    destroy() { destroyed = true; clearTimeout(timer); clearTimeout(draftTimer); saveLocalDraft(); saveServerDraft(); controller.abort(); offPlayback(); root.replaceChildren(); },
  };
}
