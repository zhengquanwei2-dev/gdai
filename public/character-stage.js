import { renderMascot, updateMascot } from './mascot.js';

// Rehearsal is local artwork. Its choices never set a task or call a provider.
const repertoire = {
  idle: ['待命', 'idle'], typing: ['看你输入', 'typing'], queued: ['任务排队', 'waiting'],
  thinking: ['等待模型', 'waiting'], speaking: ['正在回复', 'working'],
  tool: ['调用工具', 'working'], coding: ['编写代码', 'working'], painting: ['生成图像', 'working'],
  wiring: ['搭建工作流', 'working'], success: ['任务完成', 'success'], review: ['需要核对', 'review'],
  failure: ['任务未完成', 'failure'], stopped: ['已停止', 'idle'],
};
const options = Object.entries(repertoire);
const seq = (code) => String(options.findIndex(([key]) => key === code) + 1).padStart(2, '0');
export const characterStatus = (size = 44) => '<div class="character-chip"><span class="character-chip-art" aria-hidden="true">'+renderMascot(size)+'</span><span class="character-chip-copy"><span id="current-work" data-character-label role="status">小枢待命</span></span></div>';
export function persistentCharacterStage() {
  return '<div class="persistent-character" data-character-stage data-mode="home" data-scene="idle"><div class="persistent-character-rover" data-character-rover><div class="persistent-character-copy"><span class="persistent-character-dot" aria-hidden="true"></span><span class="persistent-character-name">小枢</span><span data-character-label role="status" aria-live="polite">小枢待命</span></div><div class="persistent-character-art" aria-hidden="true">'+renderMascot(200)+'<span class="persistent-character-shadow"></span></div></div></div>';
}
const idleGreetings = ['随时待命', '有想法告诉我', 'Ctrl+K 快速跳转', '小枢待命'];
let greetingIndex = 0;

export function updateCharacterStage(root, { mode = 'home', description, task, projectId } = {}) {
  const node = root?.matches?.('[data-character-stage]') ? root : root?.querySelector('[data-character-stage]');
  if (!node) return;
  const prevScene = node.dataset.scene;
  node.dataset.mode = ['home', 'work', 'compact'].includes(mode) ? mode : 'work';
  if (description) {
    node.dataset.scene = description.scene;
    paintCharacter(node, description, task, projectId);
    if (prevScene && prevScene !== description.scene) {
      const copy = node.querySelector('.persistent-character-copy');
      if (copy) {
        copy.classList.remove('is-bumping');
        void copy.offsetWidth;
        copy.classList.add('is-bumping');
      }
    }
  }
  if (!node.dataset.clickBound) {
    node.dataset.clickBound = 'true';
    const art = node.querySelector('.persistent-character-art');
    const showCaption = (text, duration = 2600) => {
      const label = node.querySelector('[data-character-label]');
      const copy = node.querySelector('.persistent-character-copy');
      if (!label || !text) return;
      setText(label, text);
      if (copy) {
        copy.classList.remove('is-bumping');
        void copy.offsetWidth;
        copy.classList.add('is-bumping');
      }
      clearTimeout(node._greetTimer);
      node._greetTimer = setTimeout(() => {
        if ((node.dataset.scene || 'idle') === 'idle') setText(label, '小枢待命');
      }, duration);
    };
    node.addEventListener('moshu-skit', (ev) => {
      const sc = node.dataset.scene || 'idle';
      if ((sc === 'idle' || sc === 'typing') && ev.detail?.text) {
        showCaption(ev.detail.text, (ev.detail.duration || 2400) + 200);
      }
    });
    art?.addEventListener('click', () => {
      art.classList.remove('is-hopping');
      void art.offsetWidth;
      art.classList.add('is-hopping');
      art.addEventListener('animationend', () => art.classList.remove('is-hopping'), { once: true });
    });
  }
  node.dispatchEvent(new Event('character-state-change'));
}
const stage = (size) => '<div class="character-set"><span class="set-ground" aria-hidden="true"></span><div class="set-face" aria-hidden="true">'+renderMascot(size)+'</div></div>';
export function rehearsalPanel() {
  return '<section class="character-rehearsal" data-rehearsal><div class="rehearsal-heading"><b>动作试映</b><span>仅预览</span></div><div class="character-film"><div class="film-mark"><i></i><span>小枢放映室</span></div><span class="film-index" aria-hidden="true" data-film-index></span>'+stage(160)+'</div><label class="field">挑一个动作<select data-scene-picker>'+options.map(([key,[label]])=>'<option value="'+key+'">'+label+'</option>').join('')+'</select></label><p class="rehearsal-note">这里只试动作，不会发送消息或运行任务。</p></section>';
}
export function showRehearsal(container, scene = 'coding') {
  const panel = container.matches?.('[data-rehearsal]')
    ? container
    : container.querySelector('[data-rehearsal]');
  if (!panel || !Object.hasOwn(repertoire, scene)) return;
  const [label,state] = repertoire[scene];
  panel.querySelector('[data-scene-picker]').value = scene;
  panel.querySelector('[data-film-index]').textContent = seq(scene) + ' / ' + options.length;
  updateMascot(panel, {scene, state, label, projectId:'rehearsal'});
}
function setText(el, value) { if (el.textContent !== value) el.textContent = value; }
export function paintCharacter(main, description, task, projectId) {
  const {scene,state,label} = description;
  const opts = {scene,state,label,task,projectId};
  // The audition is a separate actor. Project events never overwrite its pose.
  for (const face of main.querySelectorAll('moshu-mascot'))
    if (!face.closest('[data-rehearsal]')) updateMascot(face, opts);
  for (const n of main.querySelectorAll('[data-character-label]')) setText(n,label);
}
