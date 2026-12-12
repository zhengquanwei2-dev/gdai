// 小枢's shell, eyes, limbs and expressions are original vector artwork.
// Its antenna motion adapts the spring in BoopFace v0.8.0 (MIT, CX ArtLab).
import { pettingDetector } from './character-petting.js';
const labels = Object.freeze({
  idle: '待命',
  typing: '正在输入',
  waiting: '等候响应',
  working: '正在执行',
  success: '已完成',
  review: '待核对',
  failure: '未完成',
});
const scenes = Object.freeze({
  idle: '待命', typing: '等你发送', queued: '排队中', thinking: '思考中',
  speaking: '正在回复', tool: '正在使用工具', coding: '正在编程',
  painting: '正在画图', wiring: '正在搭建工作流', working: '正在执行',
  success: '已完成', review: '待核对', failure: '未完成', stopped: '已停止',
});

export function mascotState({ state, task, typing } = {}) {
  if (Object.hasOwn(labels, state)) return state;
  if (task?.state === 'uncertain') return 'review';
  if (task?.state === 'queued') return 'waiting';
  if (task?.state === 'running') {
    if (
      task.step === 'planning' ||
      task.step === 'plan' ||
      task.step === 'queued'
    )
      return 'waiting';
    return 'working';
  }
  if (typing) return 'typing';
  if (task?.state === 'done') return 'success';
  if (task?.state === 'failed') return 'failure';
  return 'idle';
}

const motionKey = 'moshu:motion:v1';
const modes = ['system', 'reduced', 'full'];
const isBrowser = typeof document !== 'undefined';
const media = isBrowser
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;
const active = new Set();
const seen = new Map();
let speech = { state: 'stopped', level: 0 };
export function mascotAction({ action, scene, task } = {}) {
  const allowed = new Set(['rest', 'listen', 'read', 'write', 'test', 'save', 'connect', 'draw', 'reply']);
  if (allowed.has(action)) return action;
  const label = typeof task?.message === 'string' ? task.message : task?.steps?.at(-1)?.label || '';
  if (scene === 'coding' || task?.step === 'code') {
    if (/^(读取文件|列出项目文件)/.test(label)) return 'read';
    if (/^运行 JavaScript 断言/.test(label)) return 'test';
    if (/^正在保存项目文件/.test(label)) return 'save';
    return 'write';
  }
  return ({ typing: 'listen', thinking: 'read', queued: 'rest', wiring: 'connect', tool: 'connect', painting: 'draw', speaking: 'reply' })[scene] || 'rest';
}
function readMotion() {
  try {
    return localStorage.getItem(motionKey);
  } catch {
    return null;
  }
}
const initial = isBrowser && readMotion();
let preference = modes.includes(initial) ? initial : 'system';
export const getMotion = () => preference;
function effectiveMotion() {
  return preference === 'system'
    ? media?.matches
      ? 'reduced'
      : 'full'
    : preference;
}
function applyMotion() {
  document.documentElement.dataset.motion = effectiveMotion();
  for (const face of active) { face.applyVisibility(); face.applySpeech(speech); }
  window.dispatchEvent(
    new CustomEvent('moshu-motion-change', { detail: getMotion() }),
  );
}
export function setMotion(mode) {
  if (!modes.includes(mode)) throw new TypeError('未知动效选项');
  preference = mode;
  try {
    localStorage.setItem(motionKey, mode);
  } catch {}
  applyMotion();
}

const smiles = {
  idle: '<path d="M99 91q5 4 10-1"/>',
  typing: '<path d="M102 92h7"/>',
  waiting: '<path d="M99 92q3-3 6 0t6 0"/>',
  working: '<path d="M101 91l7-1"/>',
  review: '<path d="M99 93q4-4 9-2"/>',
  success: '<path d="M96 89q8 10 16-2"/>',
  failure: '<path d="M98 94q6-6 12-1"/>',
  // 抽象搞笑表情库
  smug: '<path d="M98 93q9 2 14-5"/>',
  derp: '<path d="M100 92q4 6 9 0"/><path d="M104 95v5" stroke="#f4978e" stroke-width="3.2"/>',
  deadpan: '<path d="M97 92h14"/>',
  sparkle: '<ellipse cx="104" cy="92" rx="4.5" ry="5.2" fill="#e7f6b7" stroke="none"/>',
  sleepy: '<circle cx="105" cy="92" r="3.2" fill="#ccddaa" stroke="none"/>',
  dizzy: '<path d="M97 92q3-4 6 0t6 0t5-2"/>',
  shy: '<path d="M100 91q2 3 4 0t4 0"/>',
  soulout: '<path d="M99 94q5-3 10 0"/>',
  yawn: '<ellipse cx="105" cy="91" rx="6.5" ry="7.2" fill="#e7f6b7" stroke="none"/>',
  vibe: '<path d="M96 90q8 9 16-2"/>',
  peek: '<path d="M101 92h7"/>',
  drool: '<path d="M99 91q5 5 10-1"/><path d="M106 94q2 5 0 9" stroke="#7dd3fc" stroke-width="2.6"/>',
  wink: '<path d="M98 92q7 5 13-3"/>',
  shock: '<ellipse cx="104" cy="92" rx="5.2" ry="6.2" fill="none" stroke-width="2.6"/>',
  squint: '<path d="M99 93q4-2 9 0"/>',
  hungry: '<path d="M96 90q8 11 17-1z" fill="#e7f6b7" stroke="none"/>',
};
const eyes = {
  idle: '<path d="M78 75v7m46-12v7"/>',
  typing: '<path d="M79 78v6m44-10v6"/>',
  waiting: '<path d="M76 73v8m47-14v8"/>',
  working: '<path d="M76 75l8-1m35-4l8-1"/>',
  review:
    '<path d="M76 75v8m45-13l7 1"/><path class="ms-brow" d="M72 65q5-4 10-2"/>',
  success: '<path d="M73 81q5-10 11-2m32-4q5-10 12-2"/>',
  failure: '<path d="M73 78l10 4m35-6l9-5"/>',
  // 抽象搞笑表情库
  smug: '<path d="M73 77l11-2m31-5q6-6 12-1"/><path class="ms-brow" d="M113 62q7-5 13-2"/>',
  derp: '<circle cx="84" cy="79" r="3.4" fill="#e7f6b7" stroke="none"/><circle cx="116" cy="73" r="3.4" fill="#e7f6b7" stroke="none"/><circle cx="79" cy="77" r="7" stroke-width="2.6"/><circle cx="122" cy="71" r="7" stroke-width="2.6"/>',
  deadpan: '<path d="M72 78h14m30-5h14"/><path class="ms-brow" d="M72 72h14m30-5h14" stroke-width="2.2"/>',
  sparkle: '<path d="M79 69l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fde68a" stroke="none"/><path d="M123 63l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fde68a" stroke="none"/>',
  sleepy: '<path d="M73 79q6 5 12-1m31-4q6 5 12-1"/>',
  dizzy: '<path d="M74 79a6 6 0 1 1 8 2a3.5 3.5 0 1 1-4-2" stroke-width="2.6"/><path d="M118 73a6 6 0 1 1 8 2a3.5 3.5 0 1 1-4-2" stroke-width="2.6"/>',
  shy: '<path d="M74 73l9 5-9 5m53-15l-9 5 9 5" stroke-width="4.2"/>',
  soulout: '<path d="M74 74l10 8m0-8l-10 8m44-14l10 8m0-8l-10 8" stroke-width="4.2"/>',
  yawn: '<path d="M73 79q6-5 12 0m31-5q6-5 12 0" stroke-width="4"/>',
  vibe: '<path d="M73 79q6-8 12-1m31-4q6-8 12-1" stroke-width="4.5"/>',
  peek: '<circle cx="85" cy="77" r="3.8" fill="#e7f6b7" stroke="none"/><circle cx="128" cy="71" r="3.8" fill="#e7f6b7" stroke="none"/>',
  drool: '<path d="M74 76q5 6 11-1m31-4q5 6 11-1"/>',
  wink: '<path d="M78 75v7"/><path d="M115 71l11-2-10 6" stroke-width="4"/>',
  shock: '<circle cx="79" cy="77" r="6.5" stroke-width="2.8"/><circle cx="122" cy="71" r="6.5" stroke-width="2.8"/><circle cx="79" cy="77" r="2.2" fill="#e7f6b7" stroke="none"/><circle cx="122" cy="71" r="2.2" fill="#e7f6b7" stroke="none"/>',
  squint: '<path d="M73 74l10 4-10 3m54-13l-10 4 10 3" stroke-width="3.6"/>',
  hungry: '<path d="M79 69l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fde68a" stroke="none"/><path d="M123 63l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#fde68a" stroke="none"/>',
};

const skitCombos = [
  { skit: 'happy', expr: 'success', text: '嘿嘿被发现啦~', duration: 2200 },
  { skit: 'shy', expr: 'shy', text: '别戳啦会秃叶子的！', duration: 2400 },
  { skit: 'smug', expr: 'smug', text: '墨镜一戴，谁也不爱', duration: 2800 },
  { skit: 'dizzy', expr: 'dizzy', text: '救命转晕了 @_@', duration: 2600 },
  { skit: 'soulout', expr: 'soulout', text: '已老实，灵魂出窍中…', duration: 3000 },
  { skit: 'hustle', expr: 'sparkle', text: '好好好我马上去干活！！', duration: 2600 },
];

const idleSkits = [
  { skit: 'wave', expr: 'success', text: '嗨！今天想一起做什么？', duration: 2400 },
  { skit: 'smug', expr: 'smug', text: '墨镜戴好，随时开工', duration: 2800 },
  { skit: 'moonwalk', expr: 'wink', text: '看我来一段丝滑太空步~', duration: 2800 },
  { skit: 'backflip', expr: 'sparkle', text: '看好了，空中转体 360°！', duration: 2200, sparkle: true },
  { skit: 'headbang', expr: 'vibe', text: '动次打次！脑内演唱会 ♪', duration: 2800 },
  { skit: 'sneeze', expr: 'shock', text: '阿…阿嚏！是谁在想我？', duration: 2400 },
  { skit: 'flex', expr: 'smug', text: '今天状态拉满，放马过来！', duration: 2500 },
  { skit: 'tiptoe', expr: 'peek', text: '踮脚偷看你在想什么~', duration: 2600 },
  { skit: 'juggle', expr: 'sparkle', text: '颠一下我的小嫩芽~', duration: 2300 },
  { skit: 'derp', expr: 'derp', text: '放空发呆中…', duration: 2600 },
  { skit: 'deadpan', expr: 'deadpan', text: '盯——还不派活吗', duration: 2600 },
  { skit: 'sleepy', expr: 'sleepy', text: '偷偷摸会鱼 Zzz', duration: 3000 },
  { skit: 'yawn', expr: 'yawn', text: '哈啊——稍微伸个懒腰', duration: 2700 },
  { skit: 'vibe', expr: 'vibe', text: '摇摆摇摆，灵感快出来 ♪', duration: 2800 },
  { skit: 'peek', expr: 'peek', text: '左看右看…没人发现吧', duration: 2600 },
  { skit: 'drool', expr: 'drool', text: '好想吃一份新需求…', duration: 2600 },
  { skit: 'wink', expr: 'wink', text: '今天也要帅气出图！', duration: 2300 },
  { skit: 'shock', expr: 'shock', text: '咦！刚刚闪过去什么？', duration: 2100 },
  { skit: 'soulout', expr: 'soulout', text: '短暂灵魂出窍 3 秒…', duration: 2800 },
];

function buildOrbArt() {
  return `<svg class="ms-figure" viewBox="0 0 200 150" aria-hidden="true" focusable="false">
<g class="ms-body">
  <g fill="#204c45" stroke="#193d37" stroke-width="2.3" stroke-linejoin="round">
    <path class="ms-foot-left" d="M67 123q-4 4-5 9-2 7 6 8l12-1q4-2 4-7l-1-6z"/>
    <path class="ms-foot-right" d="M109 124l2 10q1 4 7 4l10-2q4-2 0-7l-7-7z"/>
  </g>
  <path fill="#647c60" stroke="#234a3f" stroke-width="2" d="M61 109q10-9 29-9l32 1q7 2 7 12l-2 10q-2 9-14 11l-30 3q-16 1-21-9z"/>
  <path fill="#eee9ce" stroke="#234a3f" stroke-width="2" d="M67 111l42-8 15 3 1 14q-1 7-8 9l-30 5q-12 1-15-7z"/>
  <path fill="#d5cca2" d="M76 126l42-6-1 5-33 6q-5 0-8-5z"/>
  <path fill="#cc7845" stroke="#704a34" stroke-width="1.4" d="M99 116l13-2 1 6-13 2z"/>
  <path fill="#f4dfa8" d="M101 117l6-1v1l-6 1z"/>
  <g fill="#c6cfac" stroke="#234a3f" stroke-width="2.2">
    <path class="ms-arm-left" d="M63 109q-9-1-13 9l-2 6q1 7 7 6l8-8 4-8z"/>
    <path class="ms-arm-right" d="M130 103q8-4 12 3l5 6q1 6-4 8-5 1-8-5l-6-4z"/>
  </g>
  <g class="ms-head">
    <g class="ms-antenna" fill="none" stroke="#244a41" stroke-linecap="round">
      <path d="M111 43q-2-10 6-23" stroke-width="4"/>
      <path d="M113 31q-7 0-9-7" stroke-width="2.8"/>
      <path fill="#bcce73" stroke-width="2" d="M104 25q-9 0-11-9 10-2 13 5z"/>
      <path fill="#e7b667" stroke-width="2" d="M116 23q-2-11 13-15 2 14-13 15z"/>
      <path d="M118 20l6-6" stroke-width="1.2"/>
    </g>
    <path fill="#72907c" stroke="#23473e" stroke-width="2.7" d="M44 61q4-12 16-17l14-6q12-4 26-5l27-2q11 0 17 8l10 13q4 7 5 18l1 14q-1 16-16 22l-45 11q-16 4-29-2l-18-8q-9-4-10-13z"/>
    <path fill="#e9e5c9" stroke="#264b42" stroke-width="2.4" d="M51 56q3-10 16-13l32-7 26-2q9 0 15 8l9 14q3 5 3 13l1 16q0 12-11 16l-46 11q-13 3-22-1l-15-7q-7-4-8-12z"/>
    <path fill="#f7f1d8" d="M57 56q4-7 13-9l30-7 23-2q6-1 10 2l-54 9q-12 2-22 7z"/>
    <path fill="#e4b55c" d="M53 69l7-2v7l-7 2z"/>
    <path fill="#a4ad8c" d="M52 83l6-1v15l-4-3z"/>
    <path fill="#9ba98b" d="M68 102q8 6 19 6l44-9q-4 3-8 4l-32 7q-13 2-23-8z"/>
    <g class="ms-visor">
      <path fill="#426353" stroke="#315546" stroke-width="1.8" d="M68 57q4-4 13-5l47-8q8-1 12 7l6 13q2 5 2 11l1 8q0 8-9 11l-48 10q-11 2-18-3l-7-5q-5-3-5-10l-1-13q0-10 7-16z"/>
      <path fill="#203e37" d="M70 60q5-4 12-5l46-8q6-1 9 6l5 11q2 5 2 10l1 8q0 6-7 8l-47 10q-9 2-14-2l-7-5q-4-2-4-8l-1-12q0-9 5-13z"/>
      <path class="ms-visor-sheen" fill="#ffffff" opacity="0" d="M74 58l14-3-12 46-12 2z"/>
      <path fill="#567461" d="M72 61q4-3 11-4l40-7q3-1 6 0l-45 10q-6 1-12 6z"/>
      <path fill="#426154" d="M132 63l4-1v2l-4 1zm1 4 4-1v2l-4 1z"/>
      <g class="ms-features">
        <g class="ms-eyes-wrap"><g class="ms-eyes" fill="none" stroke="#e7f6b7" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"></g></g>
        <g class="ms-cheeks" fill="#f4978e" opacity="0">
          <ellipse cx="74" cy="88" rx="6.2" ry="3.2" transform="rotate(-10 74 88)"/>
          <ellipse cx="130" cy="80" rx="6.2" ry="3.2" transform="rotate(-10 130 80)"/>
        </g>
        <g class="ms-mouth" fill="none" stroke="#ccddaa" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"></g>
        <ellipse class="ms-voice-mouth" cx="105" cy="91" rx="5" ry="5" fill="#dcefb2"/>
        <path fill="#9db895" opacity=".7" d="M71 88l6-1v2l-6 1zm55-7 7-1v2l-7 1z"/>
      </g>
      <!-- 抽象墨镜 (Smug / Hacker) -->
      <g class="ms-shades" opacity="0">
        <path d="M66 70l28-4 2 13-22 3-7-4z" fill="#0d1218" stroke="#dfc07b" stroke-width="1.6"/>
        <path d="M107 64l28-4 1 13-22 3-7-4z" fill="#0d1218" stroke="#dfc07b" stroke-width="1.6"/>
        <path d="M94 68l13-2" stroke="#dfc07b" stroke-width="2.2"/>
        <path d="M71 72l7-1-3 7-5 1zM112 66l7-1-3 7-5 1z" fill="#ffffff" opacity="0.35"/>
      </g>
      <path class="ms-sweat" d="M138 56c3 5 4 8 2 11a4 4 0 0 1-7-1c-1-3 2-6 5-10z" fill="#7dd3fc" stroke="#0284c7" stroke-width="1.2" opacity="0"/>
    </g>
    <g class="ms-fine" fill="#8d9979">
      <circle cx="62" cy="58" r="1.2"/><circle cx="145" cy="92" r="1.1"/>
      <path d="M54 88l3-1v1l-3 1zm0 3 3-1v1l-3 1z"/>
    </g>
  </g>
</g>
<g class="ms-props" aria-hidden="true">
  <!-- 灵魂出窍小幽灵 -->
  <g class="ms-prop ms-prop-ghost" opacity="0">
    <path d="M150 26c0-9 16-9 16 0v14l-4-3-4 3-4-3-4 3z" fill="#f5fffb" stroke="#648c7b" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="155" cy="25" r="1.4" fill="#234a3f"/><circle cx="161" cy="25" r="1.4" fill="#234a3f"/>
    <ellipse cx="158" cy="29.5" rx="1.6" ry="2" fill="#234a3f"/>
  </g>
  <!-- 摸鱼打盹 Zzz -->
  <g class="ms-prop ms-prop-zzz" fill="none" stroke="#b0823b" stroke-linecap="round" stroke-linejoin="round" opacity="0">
    <path d="M148 34h8l-8 8h8" stroke-width="2.4"/>
    <path d="M161 23h6l-6 6h6" stroke-width="2"/>
    <path d="M171 15h4l-4 4h4" stroke-width="1.7"/>
  </g>
  <!-- 烧脑冒烟 Steam -->
  <g class="ms-prop ms-prop-steam" fill="none" stroke="#94a3b8" stroke-linecap="round" opacity="0">
    <path d="M74 34q-5-6 0-12t0-10" stroke-width="2.4"/>
    <path d="M132 30q5-6 0-12t0-10" stroke-width="2.4"/>
  </g>
  <g class="ms-prop ms-prop-thought" fill="none" stroke-linecap="round">
    <circle cx="45" cy="40" r="3.5" fill="#e6b760" stroke="#997344" stroke-width="1.5"/>
    <circle cx="34" cy="31" r="5.5" fill="#f1e6c7" stroke="#6e8e79" stroke-width="2"/>
    <path d="M18 42q-4-3-1-7 1-4 5-3 0-7 7-7 4-7 10-2 6-5 11 1 7-1 8 6 6 1 3 7-2 5-8 4z" fill="#fff9e8" stroke="#668778" stroke-width="2.5"/>
    <circle cx="26" cy="37" r="1.8" fill="#dba555" stroke="none"/><circle cx="35" cy="36" r="1.8" fill="#dba555" stroke="none"/><circle cx="44" cy="36" r="1.8" fill="#dba555" stroke="none"/>
  </g>
  <g class="ms-prop ms-prop-queue" fill="none" stroke-linejoin="round">
    <path d="M17 74h27q5 0 5 5v17q0 5-5 5H17l-7-8 7-8-7-7z" fill="#f8e8be" stroke="#9a794b" stroke-width="2.6"/>
    <path d="M23 82h13m-13 6h9" stroke="#527362" stroke-width="3" stroke-linecap="round"/><path d="M17 72v3m24-3v3" stroke="#bb8050" stroke-width="2.5"/>
  </g>
  <g class="ms-prop ms-prop-chat" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <path d="M154 38h29q5 0 5 5v13q0 5-5 5h-14l-8 7 1-7h-8q-5 0-5-5V43q0-5 5-5z" fill="#fff7df" stroke="#557b6b" stroke-width="2.6"/>
    <circle cx="164" cy="49" r="2" fill="#cf934d" stroke="none"/><circle cx="172" cy="49" r="2" fill="#cf934d" stroke="none"/><circle cx="180" cy="49" r="2" fill="#cf934d" stroke="none"/>
  </g>
  <g class="ms-prop ms-prop-tool" fill="none" stroke="#355c4f" stroke-linecap="round" stroke-linejoin="round">
    <path d="M165 75a8 8 0 0 0 10 10l10 12-6 6-11-12a8 8 0 0 0-10-10l5 5 5-5z" fill="#e3b25d" stroke-width="2.5"/><circle cx="184" cy="99" r="2.1" fill="#fff1c9" stroke-width="1.4"/>
  </g>
  <g class="ms-prop ms-prop-code" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <rect x="12" y="108" width="38" height="27" rx="5" fill="#244d43" stroke="#183c36" stroke-width="2.5"/>
    <path d="M20 117l-4 4 4 4m9-8 4 4-4 4m12-9-3 10" stroke="#f1cb72" stroke-width="2.7"/><path d="M19 138h25m-18-3v4m12-4v4" stroke="#bdc9a2" stroke-width="2.5"/>
  </g>
  <g class="ms-prop ms-prop-paint" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M157 108q1-13 13-13 15-2 18 11 3 10-8 12-5 1-7-3-2-4-6-2-8 5-10-5z" fill="#f1d49c" stroke="#987b51" stroke-width="2.5"/>
    <circle cx="166" cy="103" r="2.3" fill="#6f9480" stroke="none"/><circle cx="175" cy="100" r="2.3" fill="#dd8755" stroke="none"/><circle cx="182" cy="106" r="2.3" fill="#7795b3" stroke="none"/>
    <path d="M166 88l20-17m-4-4 7 7m-23-3-4-5m4 5 5-3" stroke="#416554" stroke-width="3"/><path d="M180 69l4-5" stroke="#d78c58" stroke-width="4"/>
  </g>
  <g class="ms-prop ms-prop-wire" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M13 61c11 11 22 10 32-4s15-17 25-8" stroke="#d19054" stroke-width="3.5" stroke-dasharray="4 4"/>
    <circle cx="13" cy="61" r="5.5" fill="#e6bb6a" stroke="#8f7145" stroke-width="2"/><circle cx="70" cy="49" r="5.5" fill="#88aa91" stroke="#446b59" stroke-width="2"/>
  </g>
  <g class="ms-prop ms-prop-win" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M171 26l3-8 4 7 8 1-6 5 1 8-7-4-7 4 2-8-6-5z" fill="#f0c66d" stroke="#9b7847" stroke-width="2"/>
    <path d="M158 22v-5m-3 2h6m17 37v-5m-3 2h6" stroke="#72937b" stroke-width="2.5"/>
  </g>
  <g class="ms-prop ms-prop-review" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="177" cy="79" r="11" fill="#fff7df" stroke="#547766" stroke-width="3"/><path d="M185 88l9 10" stroke="#547766" stroke-width="4"/>
    <path d="M177 73q1-5 5-2 3 3-2 6l-3 3m0 4v1" stroke="#c88849" stroke-width="2.7"/>
  </g>
  <g class="ms-prop ms-prop-oops" fill="none" stroke-linecap="round">
    <path d="M171 96l4 6m0-6-4 6m17 4 4 6m0-6-4 6M16 98l4 5m0-5-4 5" stroke="#cf7957" stroke-width="2.6"/>
  </g>
  <g class="ms-prop ms-prop-love" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M164 34c-2-5-9-5-10 1-1 5 5 9 10 13 5-4 11-8 10-13-1-6-8-6-10-1z" fill="#fb7185" stroke="#be123c" stroke-width="1.6"/>
    <path d="M148 22l2-5 2 5 5 2-5 2-2 5-2-5-5-2z" fill="#fbbf24" stroke="none"/>
    <circle cx="179" cy="23" r="2.2" fill="#34d399" stroke="none"/>
  </g>
</g>
</svg>`;
}
function attr(text) {
  return String(text).replace(
    /[&<>"']/g,
    (ch) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        ch
      ],
  );
}
export function renderMascot(size = 64, cls = '') {
  const width = Number(size);
  return (
    '<moshu-mascot class="' +
    attr(cls) +
    '" size="' +
    (Number.isFinite(width) && width > 0 ? width : 64) +
    '"></moshu-mascot>'
  );
}

// Sample BoopFace's damped antenna spring once. Browser-native transform keyframes
// then run on our independently drawn leaf stem without a JavaScript frame loop.
function antennaSpring() {
  const frames = [];
  const dt = 1 / 60;
  let angle = -9,
    velocity = 0;
  for (let i = 0; i <= 60; i++) {
    if (i % 3 === 0)
      frames.push({
        transform: 'rotate(' + angle.toFixed(2) + 'deg)',
        offset: i / 60,
      });
    velocity += (-angle * 180 - velocity * 5.6) * dt;
    angle += velocity * dt;
  }
  frames.at(-1).transform = 'rotate(0deg)';
  return frames;
}
const springFrames = antennaSpring();
const visibility =
  typeof IntersectionObserver === 'function' &&
  new IntersectionObserver((entries) => {
    for (const entry of entries) {
      entry.target.inView = entry.isIntersecting;
      entry.target.applyVisibility();
    }
  });

class MoshuMascot extends (isBrowser ? HTMLElement : class {}) {
  connectedCallback() {
    if (!this.querySelector('.ms-figure')) {
      this.innerHTML = buildOrbArt();
      this.setAttribute('role', 'img');
      this.style.setProperty(
        '--mascot-size',
        Math.max(16, Math.min(420, Number(this.getAttribute('size')) || 64)) +
          'px',
      );
      this.setAttribute(
        'data-scale',
        Number(this.getAttribute('size')) < 56 ? 'small' : 'large',
      );
      this.pose('idle');
    }
    this.inView = !visibility;
    active.add(this);
    this.applySpeech(speech);
    this.applyVisibility();
    visibility && visibility.observe(this);
    this.petEvents?.abort(); this.petEvents = new AbortController();
    const detector = pettingDetector();
    this.addEventListener('pointermove', event => {
      const bounds = this.getBoundingClientRect();
      const enabled = this.dataset.scene === 'idle' && effectiveMotion() === 'full' && !document.hidden && !event.buttons && !document.activeElement?.matches('input,textarea,[contenteditable=true]');
      if(detector.move((event.clientX-bounds.left)/bounds.width,(event.clientY-bounds.top)/bounds.height,performance.now(),enabled)) {
        this.dataset.petting = 'true';
        this.boopAntenna();
        clearTimeout(this.petTimer);
        this.petTimer = setTimeout(()=>delete this.dataset.petting,2200);
      }
    },{signal:this.petEvents.signal});
    this.addEventListener('pointerenter', () => {
      if (effectiveMotion() === 'full' && this.inView && !document.hidden) this.boopAntenna();
    }, { signal: this.petEvents.signal });
    this.pokeCount = 0;
    this.addEventListener('click', () => {
      if (effectiveMotion() !== 'full') return;
      this.boopAntenna();
      const rect = this.getBoundingClientRect?.();
      if (rect && rect.width > 0) {
        window.__moshuFx?.sparkle?.(rect.left + rect.width / 2, rect.top + rect.height / 2, 12);
      }
      const combo = skitCombos[this.pokeCount % skitCombos.length];
      this.pokeCount++;
      clearTimeout(this.pokeResetTimer);
      this.pokeResetTimer = setTimeout(() => { this.pokeCount = 0; }, 9000);
      this.playSkit(combo);
    }, { signal: this.petEvents.signal });
    this.addEventListener('pointerleave',()=>detector.reset(),{signal:this.petEvents.signal});
    this.scheduleBlink();
    this.scheduleIdleSkit();
  }
  disconnectedCallback() {
    active.delete(this);
    visibility && visibility.unobserve(this);
    this.spring?.cancel();
    this.spring = null;
    clearTimeout(this.celebrationTimer);
    clearTimeout(this.blinkTimer);
    clearTimeout(this.clickTimer);
    clearTimeout(this.skitTimer);
    clearTimeout(this.idleSkitTimer);
    clearTimeout(this.pokeResetTimer);
    delete this.dataset.celebrate;
    delete this.dataset.clicked;
    delete this.dataset.skit;
    this.petEvents?.abort();clearTimeout(this.petTimer);delete this.dataset.petting;
  }
  playSkit(def) {
    if (!def || effectiveMotion() !== 'full') return;
    clearTimeout(this.skitTimer);
    this.dataset.skit = def.skit;
    this.dataset.clicked = 'true';
    const eyesEl = this.querySelector('.ms-eyes');
    const mouthEl = this.querySelector('.ms-mouth');
    if (eyesEl && eyes[def.expr]) eyesEl.innerHTML = eyes[def.expr];
    if (mouthEl && smiles[def.expr]) mouthEl.innerHTML = smiles[def.expr];
    if (def.sparkle || def.skit === 'juggle' || def.skit === 'sneeze') {
      this.boopAntenna();
    }
    if (def.sparkle) {
      const rect = this.getBoundingClientRect?.();
      if (rect && rect.width > 0) {
        window.__moshuFx?.sparkle?.(rect.left + rect.width / 2, rect.top + rect.height / 2, 10);
      }
    }
    this.dispatchEvent(new CustomEvent('moshu-skit', { bubbles: true, detail: def }));
    this.skitTimer = setTimeout(() => {
      delete this.dataset.skit;
      delete this.dataset.clicked;
      const st = this.dataset.state || 'idle';
      if (eyesEl && eyes[st]) eyesEl.innerHTML = eyes[st];
      if (mouthEl && smiles[st]) mouthEl.innerHTML = smiles[st];
    }, def.duration || 2400);
  }
  scheduleIdleSkit(initial = true) {
    clearTimeout(this.idleSkitTimer);
    if (this.getAttribute('data-scale') === 'small') return;
    const autonomy = document.documentElement.dataset.characterAutonomy || 'normal';
    const delay =
      autonomy === 'lively'
        ? initial ? 2200 + Math.random() * 1400 : 2800 + Math.random() * 2400
        : initial ? 3200 + Math.random() * 2200 : 5400 + Math.random() * 4000;
    this.idleSkitTimer = setTimeout(() => {
      if (!this.isConnected) return;
      const currentAutonomy = document.documentElement.dataset.characterAutonomy || 'normal';
      if (
        currentAutonomy !== 'quiet' &&
        this.inView &&
        !document.hidden &&
        effectiveMotion() === 'full' &&
        (this.dataset.scene || 'idle') === 'idle' &&
        !this.dataset.skit &&
        this.dataset.petting !== 'true' &&
        !this.closest('[data-rehearsal]')
      ) {
        if (!this._skitBag?.length) {
          this._skitBag = [...idleSkits].sort(() => Math.random() - 0.5);
        }
        const pick = this._skitBag.pop();
        this.playSkit(pick);
      }
      this.scheduleIdleSkit(false);
    }, delay);
  }
  boopAntenna() {
    if (!this.inView || document.hidden || effectiveMotion() !== 'full') return;
    const antenna = this.querySelector('.ms-antenna');
    if (!antenna?.animate) return;
    this.spring?.cancel();
    this.spring = antenna.animate(springFrames, { duration: 760 });
  }
  scheduleBlink() {
    clearTimeout(this.blinkTimer);
    const delay = 2600 + Math.random() * 2800;
    this.blinkTimer = setTimeout(() => {
      if (!this.isConnected) return;
      if (this.inView && !document.hidden && effectiveMotion() === 'full' && this.dataset.state === 'idle' && this.dataset.petting !== 'true') {
        const eyesWrap = this.querySelector('.ms-eyes-wrap');
        if (eyesWrap) {
          eyesWrap.classList.remove('is-blinking', 'is-double-blinking');
          void eyesWrap.offsetWidth;
          const doubleBlink = Math.random() < 0.22;
          const cls = doubleBlink ? 'is-double-blinking' : 'is-blinking';
          eyesWrap.classList.add(cls);
          eyesWrap.addEventListener('animationend', () => eyesWrap.classList.remove(cls), { once: true });
        }
      }
      this.scheduleBlink();
    }, delay);
  }
  setGaze(clientX, clientY) {
    if (!this.inView || document.hidden || effectiveMotion() !== 'full' || !['idle', 'typing'].includes(this.dataset.state || 'idle')) {
      this.style.setProperty('--gaze-x', '0px');
      this.style.setProperty('--gaze-y', '0px');
      return;
    }
    const rect = this.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const strength = Math.min(1, dist / 260);
    const gx = ((dx / dist) * 4.2 * strength).toFixed(2);
    const gy = ((dy / dist) * 2.6 * strength).toFixed(2);
    this.style.setProperty('--gaze-x', gx + 'px');
    this.style.setProperty('--gaze-y', gy + 'px');
  }
  applyVisibility() {
    const visible = this.inView && !document.hidden;
    this.dataset.paused = String(!visible);
    if(!visible || effectiveMotion() !== 'full') { clearTimeout(this.petTimer);delete this.dataset.petting; }
    if (!this.spring || this.spring.playState === 'finished') return;
    if (effectiveMotion() !== 'full') {
      this.spring.cancel();
      this.spring = null;
    } else if (!visible) this.spring.pause();
    else this.spring.play();
  }
  pose(state, acknowledge = false) {
    const changed = this.dataset.state !== state;
    const scene = this.requestedScene || state;
    const sceneChanged = this.dataset.scene !== scene;
    this.setAttribute('aria-label', '小枢，' + (this.requestedLabel || scenes[scene] || labels[state]));
    if (!changed && !sceneChanged && !acknowledge) return;
    if (changed) {
      this.dataset.state = state;
      this.querySelector('.ms-eyes').innerHTML = eyes[state];
      this.querySelector('.ms-mouth').innerHTML = smiles[state];
      this.spring?.cancel();
      this.spring = null;
    }
    if (sceneChanged) this.dataset.scene = scene;
    if(scene !== 'idle') { clearTimeout(this.petTimer);delete this.dataset.petting; }
    if (scene !== 'success') {
      clearTimeout(this.celebrationTimer);
      delete this.dataset.celebrate;
    } else if (acknowledge || (sceneChanged && this.closest('[data-rehearsal]'))) {
      this.dataset.celebrate = 'true';
      const rect = this.getBoundingClientRect?.();
      if (rect && rect.width > 0) {
        window.__moshuFx?.sparkle?.(rect.left + rect.width / 2, rect.top + rect.height / 2, 12);
      }
      clearTimeout(this.celebrationTimer);
      this.celebrationTimer = setTimeout(() => { delete this.dataset.celebrate; }, 1500);
    }
    if (
      acknowledge &&
      this.inView &&
      !document.hidden &&
      effectiveMotion() === 'full'
    ) {
      this.spring = this.querySelector('.ms-antenna').animate(springFrames, {
        duration: 760,
      });
    }
  }
  applySpeech(detail) {
    if (this.closest('[data-rehearsal]')) return;
    const matching = !detail.projectId || !this.projectId || this.projectId === detail.projectId;
    const playing = matching && detail.state === 'playing';
    this.dataset.audio = playing ? 'playing' : 'silent';
    const amount = Number.isFinite(detail.level) ? Math.max(0, Math.min(1, detail.level)) : 0;
    // The mouth responds to audio samples, never to a fabricated talking timer.
    this.style.setProperty('--voice-open', String(playing && effectiveMotion() === 'full' ? .18 + amount * 1.3 : .18));
  }
}

export function updateMascot(root, options = {}) {
  const state = mascotState(options);
  const aliases = { image: 'painting', workflow: 'wiring', usingTool: 'tool' };
  const requested = aliases[options.scene] || options.scene;
  const scene = Object.hasOwn(scenes, requested) ? requested : options.task?.stopping
    ? 'stopped'
    : options.task?.state === 'queued' ? 'queued'
    : options.task?.state === 'running'
      ? options.task.step === 'planning' || options.task.step === 'plan' ? 'thinking'
      : ({ code: 'coding', image: 'painting', comfy: 'wiring', chat: options.task.partial ? 'speaking' : 'thinking' }[options.task.step] || 'working')
      : options.typing ? 'typing'
      : options.task?.state === 'uncertain' ? 'review'
      : options.task?.state === 'done' ? 'success'
      : options.task?.state === 'failed' ? 'failure'
      : options.task?.state === 'stopped' || options.task?.state === 'cancelled' ? 'stopped'
      : 'idle';
  const faces = root?.matches?.('moshu-mascot')
    ? [root]
    : Array.from((root || document).querySelectorAll('moshu-mascot'));
  if (!faces.length) return state;
  const key = options.projectId || 'home';
  const taskId = options.task?.id || '';
  const previous = seen.get(key);
  const acknowledge =
    !!previous &&
    previous.taskId === taskId &&
    previous.state !== state &&
    (previous.state === 'working' || previous.state === 'waiting') &&
    (state === 'success' || state === 'failure' || state === 'review');
  seen.set(key, { taskId, state });
  for (const face of faces) {
    face.projectId = options.projectId;
    face.dataset.action = mascotAction({ ...options, scene });
    face.requestedScene = scene;
    face.requestedLabel = options.label || (options.scene ? scenes[scene] : labels[state]);
    face.pose(state, acknowledge);
    face.applySpeech(speech);
  }
  return state;
}

const decoded = new WeakMap();
function reveal(img) {
  if (!img.complete || !img.naturalWidth) return;
  const src = img.currentSrc || img.src;
  if (decoded.get(img) === src) return;
  decoded.set(img, src);
  Promise.resolve(img.decode?.())
    .then(() => {
      if (!img.isConnected || (img.currentSrc || img.src) !== src) return;
      if (effectiveMotion() === 'full')
        img.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 160,
          easing: 'ease-out',
        });
    })
    .catch(() => {});
}
if (isBrowser) {
  customElements.define('moshu-mascot', MoshuMascot);
  applyMotion();
  media?.addEventListener('change', applyMotion);
  window.addEventListener('moshu-speech', (event) => {
    speech = event.detail || { state: 'stopped', level: 0 };
    for (const face of active) face.applySpeech(speech);
  });
  window.addEventListener('moshu-preferences-change', (event) => {
    const prefs = event.detail || {};
    if (modes.includes(prefs.motion) && prefs.motion !== getMotion()) setMotion(prefs.motion);
    if (['subtle', 'balanced', 'expressive'].includes(prefs.characterIntensity))
      document.documentElement.dataset.characterIntensity = prefs.characterIntensity;
    if (['quiet', 'normal', 'lively'].includes(prefs.characterAutonomy)) {
      document.documentElement.dataset.characterAutonomy = prefs.characterAutonomy;
      for (const face of active) face.scheduleIdleSkit(false);
    }
  });
  window.__moshuPlaySkit = (el, skitId) => {
    const target = el?.matches?.('moshu-mascot') ? el : el?.querySelector?.('moshu-mascot');
    const found = [...skitCombos, ...idleSkits].find(item => item.skit === skitId);
    if (target && found) { target.boopAntenna(); target.playSkit(found); }
  };
  const passiveCooldowns = new Map();
  function triggerPassive(key, def, cooldownMs = 5500, allowTyping = false) {
    if (effectiveMotion() !== 'full' || document.hidden) return;
    const now = performance.now();
    if (now - (passiveCooldowns.get(key) || 0) < cooldownMs) return;
    let fired = false;
    for (const face of active) {
      if (!face.inView || face.getAttribute('data-scale') === 'small' || face.closest('[data-rehearsal]')) continue;
      const sc = face.dataset.scene || 'idle';
      if (sc !== 'idle' && !(allowTyping && sc === 'typing')) continue;
      face.boopAntenna();
      face.playSkit(def);
      fired = true;
    }
    if (fired) passiveCooldowns.set(key, now);
  }

  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    for (const face of active) face.applyVisibility();
    if (document.hidden) {
      hiddenAt = Date.now();
    } else if (hiddenAt && Date.now() - hiddenAt > 8000) {
      hiddenAt = 0;
      setTimeout(() => triggerPassive('return', { skit: 'happy', expr: 'success', text: '你回来啦！刚才没偷懒哦~', duration: 2500 }, 12000), 320);
    }
  });

  // Mouse shake detector + Gaze tracking
  let gazeRaf = 0, lastPointer = null;
  let shakeLastX = 0, shakeDir = 0, shakeFlips = 0, shakeStart = 0;
  document.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch' || effectiveMotion() !== 'full' || document.hidden) return;
    lastPointer = { x: event.clientX, y: event.clientY };
    const dx = event.clientX - shakeLastX;
    shakeLastX = event.clientX;
    if (Math.abs(dx) > 16) {
      const dir = dx > 0 ? 1 : -1;
      const now = performance.now();
      if (now - shakeStart > 750) { shakeStart = now; shakeFlips = 0; }
      if (shakeDir && dir !== shakeDir) {
        shakeFlips++;
        if (shakeFlips >= 5) {
          shakeFlips = 0;
          triggerPassive('shake', { skit: 'dizzy', expr: 'dizzy', text: '别晃啦屏幕要散架了 @_@', duration: 2500 }, 7500);
        }
      }
      shakeDir = dir;
    }
    if (gazeRaf) return;
    gazeRaf = requestAnimationFrame(() => {
      gazeRaf = 0;
      if (!lastPointer) return;
      for (const face of active) face.setGaze(lastPointer.x, lastPointer.y);
    });
  }, { passive: true });

  // Theme switch reaction
  window.addEventListener('moshu:theme-change', (event) => {
    const theme = event.detail?.theme || document.documentElement.dataset.theme;
    if (theme === 'dark') {
      triggerPassive('theme', { skit: 'smug', expr: 'smug', text: '暗夜模式启动，酷毙了！', duration: 2500 }, 1500);
    } else {
      triggerPassive('theme', { skit: 'squint', expr: 'squint', text: '哇好亮！小枢眯会儿眼~', duration: 2200 }, 1500);
    }
  });

  // Fast typing & Backspace spree reaction
  let typeTimes = [], bsTimes = [];
  document.addEventListener('keydown', (event) => {
    if (!(event.target instanceof HTMLElement) || !event.target.matches('textarea, input[type="text"], input[type="search"]')) return;
    const now = performance.now();
    if (event.key === 'Backspace') {
      bsTimes = bsTimes.filter(t => now - t < 1800);
      bsTimes.push(now);
      if (bsTimes.length >= 7) {
        bsTimes = [];
        triggerPassive('backspace', { skit: 'derp', expr: 'review', text: '欸刚才那句挺好的呀…', duration: 2300 }, 9000, true);
      }
    } else if (event.key.length === 1) {
      typeTimes = typeTimes.filter(t => now - t < 1100);
      typeTimes.push(now);
      if (typeTimes.length >= 9) {
        typeTimes = [];
        triggerPassive('fasttype', { skit: 'hustle', expr: 'sparkle', text: '手速好快！灵感要起飞了！', duration: 2200 }, 10000, true);
      }
    }
  }, { passive: true });

  // File drag-over reaction
  document.addEventListener('dragenter', (event) => {
    if (event.dataTransfer?.types?.includes?.('Files')) {
      triggerPassive('drag', { skit: 'hungry', expr: 'hungry', text: '快投喂给我看看！', duration: 2400 }, 4500, true);
    }
  }, { passive: true });

  // Copy reaction
  document.addEventListener('copy', () => {
    triggerPassive('copy', { skit: 'wink', expr: 'wink', text: '已抄进小本本~', duration: 2000 }, 6000, true);
  }, { passive: true });

  // Primary CTA hover reaction
  document.addEventListener('pointerover', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const cta = target.closest('.new-chat, .send:not(:disabled), .im-submit:not(:disabled)');
    if (cta) {
      triggerPassive('cta', { skit: 'sparkle', expr: 'sparkle', text: '摩拳擦掌，准备开工！', duration: 1900 }, 11000, true);
    }
  }, { passive: true });
  document.addEventListener('pointerleave', () => {
    for (const face of active) {
      face.style.setProperty('--gaze-x', '0px');
      face.style.setProperty('--gaze-y', '0px');
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key === motionKey || event.key === null) {
      const value = readMotion();
      preference = modes.includes(value) ? value : 'system';
      applyMotion();
    }
  });
  document.addEventListener(
    'load',
    (event) => {
      if (event.target.matches?.('img[data-reveal="decoded"]'))
        reveal(event.target);
    },
    true,
  );
  document.querySelectorAll('img[data-reveal="decoded"]').forEach(reveal);
}
