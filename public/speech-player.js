const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const preferencesKey = 'moshu:preferences:v1';
let config = {}, player, audio, waveform, waveModule, audioContext, analyser, source, frame;
let generation = 0, pollTimer, controller, currentTask, playbackUrl = '', panelExpanded = false, inlinePlayback = false;
let queuedReading = null, queuedTracks = [], sequenceTotal = 0;
let state = { state: 'stopped', level: 0, currentTime: 0, duration: 0, title: '', taskId: '', projectId: '' };
const listeners = new Set();
const activeStates = new Set(['queued', 'running']);
const icon = (name) => config.icon?.(name) || `<svg class="icon" aria-hidden="true"><use href="/vendor/lucide/icons.svg#${name}"></use></svg>`;

export function cleanSpeechText(value) {
  return String(value ?? '')
    .replace(/<think\b[^>]*>[\s\S]*?<\/think>/gi, '')
    .replace(/```[\s\S]*?```/g, '\n')
    .replace(/~~~[\s\S]*?~~~/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/^\s*(?:正在调用|工具已完成|工具返回错误|tool[_ ]?(?:call|result)|\[tool\]).*$/gim, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^\s*[#>]+\s*/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/[`*_~]/g, '')
    .replace(/\|/g, '，')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
export function splitSpeechText(value, limit = 5000) {
  const chunks=[];let rest=String(value||'').trim();
  while(rest.length>limit){const slice=rest.slice(0,limit);let cut=Math.max(slice.lastIndexOf('\n'),slice.lastIndexOf('。'),slice.lastIndexOf('！'),slice.lastIndexOf('？'),slice.lastIndexOf('. '));if(cut<limit/2)cut=limit;else cut++;chunks.push(rest.slice(0,cut).trim());rest=rest.slice(cut).trim();}
  if(rest)chunks.push(rest);return chunks;
}

export function getPreferences() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(preferencesKey) || '{}'); } catch {}
  return {
    motion: ['system', 'reduced', 'full'].includes(saved.motion) ? saved.motion : 'system',
    characterIntensity: ['subtle', 'balanced', 'expressive'].includes(saved.characterIntensity) ? saved.characterIntensity : 'balanced',
    characterScale: Number.isFinite(saved.characterScale) ? Math.max(0.75, Math.min(1.6, saved.characterScale)) : 1,
    characterAutonomy: ['quiet', 'normal', 'lively'].includes(saved.characterAutonomy) ? saved.characterAutonomy : 'normal',
    characterAlign: ['center', 'left', 'right'].includes(saved.characterAlign) ? saved.characterAlign : 'center',
    characterCaption: saved.characterCaption !== false,
    characterVisible: saved.characterVisible !== false,
    voiceAutoRead: saved.voiceAutoRead === true,
    voiceAnnounceTasks: saved.voiceAnnounceTasks === true,
    voiceId: typeof saved.voiceId === 'string' ? saved.voiceId.slice(0,200) : '',
    voiceVolume: Number.isFinite(saved.voiceVolume) ? Math.max(0, Math.min(1, saved.voiceVolume)) : .85,
  };
}

export function applyCharacterPreferences(prefs = getPreferences()) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.characterIntensity = prefs.characterIntensity;
  root.dataset.characterAutonomy = prefs.characterAutonomy;
  root.dataset.characterAlign = prefs.characterAlign;
  root.dataset.characterCaption = String(prefs.characterCaption);
  root.dataset.characterVisible = String(prefs.characterVisible);
  root.style.setProperty('--character-scale', String(prefs.characterScale));
}

export function savePreferences(value) {
  const next = { ...getPreferences(), ...value };
  try { localStorage.setItem(preferencesKey, JSON.stringify(next)); } catch {}
  applyCharacterPreferences(next);
  if (audio) audio.volume = next.voiceVolume;
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('moshu-preferences-change', { detail: next }));
  return next;
}

export function configureSpeechPlayer(options) {
  config = { ...config, ...options };
  applyCharacterPreferences(getPreferences());
}
export function getSpeechState() { return { ...state }; }
export function onSpeechState(listener) { listeners.add(listener); listener(getSpeechState()); return () => listeners.delete(listener); }
const seenReplies = new Map();
const seenTasks = new Map();
export function maybeAutoRead(project) {
  const replies = (project.messages || []).filter(m => m.role === 'assistant');
  const previous = seenReplies.get(project.id);
  seenReplies.set(project.id, new Set(replies.map(m => m.id)));
  const oldTasks = seenTasks.get(project.id), tasks = project.tasks || [];
  seenTasks.set(project.id, new Map(tasks.map(t=>[t.id,t.state])));
  const prefs=getPreferences();
  if(prefs.voiceAnnounceTasks && oldTasks && !['playing','buffering','preparing','paused'].includes(state.state)) {
    const completed=tasks.find(t=>t.state==='done' && ['running','queued'].includes(oldTasks.get(t.id)) && t.requestedMode!=='chat' && !t.speechTask);
    if(completed){readAloud({text:'任务已完成，作品已经准备好了。',projectId:project.id,title:'小枢 · 任务完成'}).catch(error=>config.toast?.(error.message));return;}
  }
  if (!previous || !prefs.voiceAutoRead) return;
  const newest = replies.filter(m => !previous.has(m.id)).at(-1);
  if(newest&&tasks.find(t=>t.id===newest.taskId)?.speechTask)return;
  if (newest && !['playing','buffering','preparing','paused'].includes(state.state))
    readAloud({text:newest.content,projectId:project.id}).catch(error => config.toast?.(error.message));
}

function emit(next) {
  state = { ...state, ...next };
  for (const listener of listeners) listener(getSpeechState());
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('moshu-speech', { detail: getSpeechState() }));
  paint();
}
const clock = (value) => Number.isFinite(value) ? `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}` : '0:00';

function setup() {
  if (player?.isConnected) return;
  audio = new Audio(); audio.preload = 'auto'; audio.volume = getPreferences().voiceVolume;
  player = document.createElement('section');
  player.className = 'speech-player'; player.hidden = true;
  player.setAttribute('aria-label', '全站语音播放器');
  player.innerHTML = `<div class="sp-main"><span class="sp-avatar">${icon('audio-lines')}</span><div class="sp-copy"><strong data-sp-title></strong><span data-sp-status role="status"></span></div><button type="button" class="icon-button" data-sp="play" aria-label="暂停">${icon('pause')}</button><button type="button" class="icon-button" data-sp="replay" aria-label="从头播放" title="从头播放">${icon('rotate-ccw')}</button><span class="sp-time" data-sp-time></span><button type="button" class="icon-button" data-sp="expand" aria-label="展开播放控制" aria-expanded="false">${icon('chevron-up')}</button><a class="icon-button" data-sp-download download aria-label="下载音频" title="下载音频">${icon('download')}</a><button type="button" class="icon-button" data-sp="stop" aria-label="停止并关闭" title="停止并关闭">${icon('x')}</button></div><div class="sp-detail" hidden><div class="sp-wave" data-sp-wave></div><label class="sp-seek">播放位置<input type="range" min="0" max="100" value="0" step=".1" aria-label="播放位置" data-sp-seek></label><label class="sp-volume">音量<input type="range" min="0" max="1" step=".05" value="${getPreferences().voiceVolume}" aria-label="播放音量" data-sp-volume></label></div>`;
  document.body.append(player);
  new ResizeObserver(()=>document.body.style.setProperty('--speech-height',player.hidden?'0px':(player.getBoundingClientRect().height+36)+'px')).observe(player);
  player.addEventListener('click', event => {
    const button = event.target.closest('[data-sp]'); if (!button) return;
    const action = button.dataset.sp;
    if (action === 'stop') stopSpeech();
    if (action === 'play') audio.paused ? resumeSpeech() : pauseSpeech();
    if (action === 'replay') replaySpeech();
    if (action === 'expand') {
      panelExpanded = !panelExpanded;
      player.querySelector('.sp-detail').hidden = !panelExpanded;
      button.setAttribute('aria-expanded', String(panelExpanded));
      button.setAttribute('aria-label', panelExpanded ? '收起播放控制' : '展开播放控制');
      if (panelExpanded && currentTask?.state === 'done') loadWave();
    }
  });
  player.querySelector('[data-sp-seek]').addEventListener('input', event => {
    if (Number.isFinite(audio.duration)) audio.currentTime = Number(event.target.value);
  });
  player.querySelector('[data-sp-volume]').addEventListener('input', event => savePreferences({ voiceVolume: Number(event.target.value) }));
  audio.addEventListener('playing', () => { emit({ state: 'playing', error: '' }); monitorAudio(); });
  audio.addEventListener('pause', () => { if (!['stopped', 'ended', 'error', 'preparing'].includes(state.state)) emit({ state: 'paused', level: 0 }); });
  audio.addEventListener('waiting', () => { if (!audio.paused) emit({ state: 'buffering', level: 0 }); });
  audio.addEventListener('ended', () => {
    emit({ state: 'ended', level: 0 });
    if(queuedTracks.length){playNextTrack().catch(error=>config.toast?.(error.message));return;}
    const next=queuedReading;queuedReading=null;if(next)readAloud(next).catch(error=>config.toast?.(error.message));
  });
  audio.addEventListener('timeupdate', () => emit({ currentTime: audio.currentTime, duration: Number.isFinite(audio.duration) ? audio.duration : 0 }));
  audio.addEventListener('error', () => {
    if (!playbackUrl || state.state === 'stopped') return;
    emit({ state: 'error', level: 0, error: '音频暂时无法播放，请等待生成完成后重试。' });
    if (inlinePlayback) config.toast?.(state.error);
  });
}

function paint() {
  if (!player) return;
  player.hidden = inlinePlayback || state.state === 'stopped';
  document.body.classList.toggle('has-speech-player', !player.hidden);
  if(player.hidden)document.body.style.setProperty('--speech-height','0px');
  const statuses = { preparing: '正在准备语音…', buffering: '正在缓冲…', playing: '正在播放', paused: '已暂停', ended: '播放完毕', error: state.error || '播放失败' };
  player.querySelector('[data-sp-title]').textContent = state.title || '小枢的语音';
  player.querySelector('[data-sp-status]').textContent = statuses[state.state] || '';
  const play = player.querySelector('[data-sp="play"]');
  const playing = ['playing', 'buffering'].includes(state.state);
  play.innerHTML = icon(playing ? 'pause' : 'play');
  play.setAttribute('aria-label', playing ? '暂停' : '继续播放');
  play.disabled = state.state === 'preparing';
  player.querySelector('[data-sp="replay"]').disabled = !playbackUrl;
  player.querySelector('[data-sp-time]').textContent = `${clock(state.currentTime)} / ${state.duration ? clock(state.duration) : '—'}`;
  const seek = player.querySelector('[data-sp-seek]');
  seek.disabled = !state.duration; seek.max = String(state.duration || 100); seek.value = String(state.currentTime || 0);
  const download = player.querySelector('[data-sp-download]');
  download.hidden = currentTask?.state !== 'done';
  if (playbackUrl && currentTask?.state === 'done') download.href = playbackUrl;
}

function monitorAudio() {
  try {
    if (!audioContext) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      audioContext = new Context(); analyser = audioContext.createAnalyser(); analyser.fftSize = 256;
      source = audioContext.createMediaElementSource(audio); source.connect(analyser); analyser.connect(audioContext.destination);
    }
    audioContext.resume().catch(() => {});
    cancelAnimationFrame(frame);
    const buffer = new Uint8Array(analyser.fftSize); let last = 0;
    const loop = timestamp => {
      if (audio.paused || audio.ended) return;
      if (timestamp - last > 80) {
        analyser.getByteTimeDomainData(buffer);
        const rms = Math.sqrt(buffer.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / buffer.length);
        emit({ level: Math.min(1, rms * 4) }); last = timestamp;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
  } catch { /* Playback stays available when the browser cannot expose audio analysis. */ }
}

function sameOriginAudio(url) {
  const parsed = new URL(url, location.origin);
  if (parsed.origin !== location.origin || !/^\/api\/projects\//.test(parsed.pathname)) throw new Error('音频地址无效');
  return parsed.href;
}

async function loadWave() {
  if (inlinePlayback || !panelExpanded || !playbackUrl || currentTask?.state !== 'done') return;
  const expected = playbackUrl;
  try {
    waveModule ||= import('/vendor/wavesurfer.js');
    const { default: WaveSurfer } = await waveModule;
    if (playbackUrl !== expected || !player?.isConnected) return;
    const container = player.querySelector('[data-sp-wave]');
    if (waveform && container.dataset.audio === expected) return;
    waveform?.destroy();
    container.hidden = false; container.dataset.audio = expected;
    const dark = document.documentElement.dataset.theme === 'dark';
    waveform = WaveSurfer.create({ container, media: audio, height: 46, waveColor: dark ? '#475569' : '#cbd5e1', progressColor: dark ? '#14b8a6' : '#0f766e', cursorColor: dark ? '#2dd4bf' : '#0d645d', barWidth: 2, barGap: 2, normalize: true, interact: true });
    const instance = waveform;
    waveform.on('error', () => { if (waveform === instance) container.hidden = true; });
    // An external media element with src starts WaveSurfer's load automatically.
    // Calling load again here races that initial load and hides a valid waveform.
  } catch { if (player) player.querySelector('[data-sp-wave]').hidden = true; }
}

export async function playSpeechTask(task, { title, restart = false, preserveQueue = false, inline = false } = {}) {
  if(task.state==='missing'||task.assetAvailable===false&&task.state==='done')throw Error('这段音频已删除，请先重新生成。');
  if(!preserveQueue){queuedTracks=[];sequenceTotal=0;}
  setup();
  const url = sameOriginAudio(task.audioUrl || `/api/projects/${encodeURIComponent(task.projectId)}/speech/${encodeURIComponent(task.id)}/audio`);
  if (currentTask?.id !== task.id) {
    await stopSpeech({preserveQueue});
    audio.pause(); waveform?.destroy(); waveform = null;
    audio.src = url; playbackUrl = url;
  } else if (restart || state.state === 'error') { audio.src = url; }
  playbackUrl = url;
  currentTask = task;
  inlinePlayback = inline;
  if (restart) audio.currentTime = 0;
  emit({ state: 'buffering', title: title || task.text?.slice(0, 42) || '项目配音', taskId: task.id, projectId: task.projectId, currentTime: audio.currentTime, error: '' });
  try { await audio.play(); } catch (error) {
    if (error.name === 'NotAllowedError') emit({ state: 'paused', error: '', level: 0 });
    else { emit({ state: 'error', error: '播放失败，请稍后重试。', level: 0 }); if (inlinePlayback) config.toast?.(state.error); }
  }
  if (task.state === 'done') loadWave();
}

export async function playSpeechSequence(tasks, { title = '整篇试听' } = {}) {
  if(!Array.isArray(tasks)||!tasks.length)throw Error('还没有可顺序播放的音频。');
  if(tasks.some(task=>task.state!=='done'||task.assetAvailable===false))throw Error('请先补齐所有段落，再顺序试听整篇。');
  await stopSpeech();
  queuedTracks=tasks.map((task,index)=>({task,title:`${title} · ${index+1}/${tasks.length}`}));sequenceTotal=tasks.length;
  await playNextTrack();
}
async function playNextTrack() {
  const next=queuedTracks.shift();if(!next)return;
  await playSpeechTask(next.task,{title:next.title,restart:true,preserveQueue:true});
}
export function syncSpeechAvailability(projectId,tasks) {
  const unavailable=new Set((tasks||[]).filter(task=>task.state==='missing'||task.assetAvailable===false&&task.state==='done').map(task=>task.id));
  if(currentTask?.projectId===projectId&&unavailable.has(currentTask.id)) {
    stopSpeech({cancel:false});config.toast?.('正在播放的音频已删除，播放已停止。');
  } else if(queuedTracks.some(item=>item.task.projectId===projectId&&unavailable.has(item.task.id))) {
    queuedTracks=[];sequenceTotal=0;config.toast?.('后续音频已删除，顺序试听已取消。');
  }
}
export function invalidateSpeechAsset(projectId,assetId) {
  if(currentTask?.projectId===projectId&&currentTask.assetId===assetId){stopSpeech({cancel:false});config.toast?.('音频已删除，播放已停止。');}
  if(queuedTracks.some(item=>item.task.projectId===projectId&&item.task.assetId===assetId)){queuedTracks=[];sequenceTotal=0;}
}

export function pauseSpeech() { audio?.pause(); }
export async function resumeSpeech() {
  if (!audio || !playbackUrl) return;
  if (state.state === 'error' || audio.ended) { audio.src = playbackUrl; audio.currentTime = 0; }
  try { await audio.play(); } catch { emit({ state: 'error', error: '浏览器无法播放音频，请重试。', level: 0 }); }
}
export function replaySpeech() { if (audio) { audio.currentTime = 0; return resumeSpeech(); } }

export async function stopSpeech({ cancel = true, preserveQueue = false } = {}) {
  if(!preserveQueue){queuedTracks=[];sequenceTotal=0;}
  queuedReading = null;
  generation++; clearTimeout(pollTimer); controller?.abort(); controller = null;
  const task = currentTask; currentTask = null; playbackUrl = '';
  emit({ state: 'stopped', level: 0, currentTime: 0, duration: 0 });
  audio?.pause(); if (audio) { audio.removeAttribute('src'); audio.load(); }
  if (typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(frame);
  waveform?.destroy(); waveform = null;
  if (cancel && task && activeStates.has(task.state) && config.api) {
    try { await config.api(`/api/projects/${encodeURIComponent(task.projectId)}/speech/${encodeURIComponent(task.id)}/stop`, { method: 'POST' }); }
    catch (error) { config.toast?.('播放已停止；服务端任务未能取消：' + error.message); }
  }
}

export async function readAloud({ text, projectId, providerId, modelId, model, voiceId, title = '小枢的回复' }) {
  if (!config.api) throw new Error('语音服务尚未初始化');
  const cleaned = cleanSpeechText(text);
  if (!cleaned) throw new Error('这条回复没有可朗读的正文');
  if (!projectId) throw new Error('请先进入一个项目再朗读');
  await stopSpeech(); setup();
  inlinePlayback = false;
  const chunks=splitSpeechText(cleaned);
  if(chunks.length>1)queuedReading={text:chunks.slice(1).join('\n'),projectId,providerId,modelId,model,voiceId,title};
  const token = ++generation; controller = new AbortController();
  emit({ state: 'preparing', title, projectId, taskId: '', error: '' });
  try {
    const task = await config.api(`/api/projects/${encodeURIComponent(projectId)}/speech`, {
      // Keep the submission response so a late acknowledgement can still be cancelled by task ID.
      method: 'POST',
      body: { text: chunks[0], voiceId: voiceId || getPreferences().voiceId || undefined, purpose: 'read-aloud', requestId: crypto.randomUUID(), ...(providerId ? { modelSelection: { providerId, modelId: modelId || model } } : {}) },
    });
    if (token !== generation) {
      if (activeStates.has(task.state)) config.api(`/api/projects/${encodeURIComponent(projectId)}/speech/${encodeURIComponent(task.id)}/stop`, { method: 'POST' }).catch(() => {});
      return;
    }
    currentTask = { ...task, projectId }; emit({ taskId: task.id });
    let attempts = 0, streamed = false;
    const check = async () => {
      if (token !== generation) return;
      try {
        const next = await config.api(`/api/projects/${encodeURIComponent(projectId)}/speech/${encodeURIComponent(task.id)}`, { signal: controller.signal });
        if (token !== generation) return;
        currentTask = { ...next, projectId }; attempts = 0;
        if (next.state === 'done') {
          paint();
          if(!streamed || state.state==='error') await playSpeechTask(currentTask, { title, restart:true });
          else loadWave();
          return;
        }
        if(next.phase==='streaming' && !streamed && audio.canPlayType('audio/mpeg')) {
          streamed=true;
          playbackUrl=sameOriginAudio(next.audioUrl);
          audio.src=playbackUrl;
          emit({state:'buffering'});
          audio.play().catch(error=>{if(token===generation)emit({state:error.name==='NotAllowedError'?'paused':'error',error:'点击播放以收听语音',level:0});});
        }
        if (next.state === 'failed' || next.state === 'stopped') throw new Error(next.error || next.message || '语音生成未完成');
        pollTimer = setTimeout(check, 700);
      } catch (error) {
        if (token !== generation) return;
        if (activeStates.has(currentTask?.state) && ++attempts < 4) { pollTimer = setTimeout(check, 1500); return; }
        emit({ state: 'error', error: error.message, level: 0 }); config.toast?.(error.message);
      }
    };
    check();
    return task;
  } catch (error) {
    if (token === generation) { emit({ state: 'error', error: error.message, level: 0 }); throw error; }
  }
}
