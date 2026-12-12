import { getShowcaseCase, type ShowcaseSeed } from './catalog';
import type { ShowcaseMedia } from './media';

const safe = (value: string | undefined) =>
  (value || '').replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character]!,
  );

const style = String.raw`
*{box-sizing:border-box}
html{color-scheme:light}
body{margin:0;color:#192923;background:var(--paper);font:16px/1.6 system-ui,'Microsoft YaHei',sans-serif;overflow-wrap:anywhere}
main{width:min(720px,100%);margin:0 auto;padding:clamp(14px,4vw,36px)}
.poster{min-height:clamp(138px,35vw,245px);position:relative;display:grid;align-content:end;overflow:hidden;border-radius:17px;background:var(--ink);color:#fff;padding:clamp(15px,4vw,28px)}
.poster::after{content:attr(data-mark);font:clamp(90px,24vw,180px)/.9 Georgia,'SimSun',serif;position:absolute;right:14px;top:13px;color:#fff2;pointer-events:none}
.poster img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}
.poster:has(img)::after{content:'';inset:0;background:linear-gradient(180deg,#06150f00 14%,#06150fcc)}
.poster .copy,.card-back{position:relative;z-index:1;min-width:0}
.brand{margin:0;font-size:.85rem;font-weight:650;letter-spacing:.08em}
h1{font:650 clamp(25px,7vw,50px)/1.2 Georgia,'Noto Serif SC','SimSun',serif;margin:8px 0 0;text-wrap:balance}
.intro{margin:16px 0;white-space:pre-line}.intro:empty{display:none}
.controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.controls label{display:flex;align-items:center;gap:8px;flex:1 1 100%;min-width:0;font-weight:650;margin-top:5px}
.controls label input{flex:1;min-width:0}
button,input,select,textarea{font:inherit;min-width:0}
button,select,textarea,input[type=text],input[type=search]{border:1px solid #23332f59;border-radius:9px;padding:8px 12px;background:#fff;color:#172924;min-height:44px;max-width:100%}
button{cursor:pointer;font-size:.92rem;font-weight:660;touch-action:manipulation;overflow-wrap:anywhere}
button:hover{background:#f0f4ec}
button[aria-pressed=true],button.primary{background:var(--ink);color:#fff;border-color:transparent}
button:disabled{opacity:.64;cursor:default}
:focus-visible{outline:3px solid #ba6417;outline-offset:2px}
input[type=range]{max-width:100%;accent-color:var(--ink);min-height:32px}.position{flex-basis:100%}
.result{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;justify-items:start;min-height:82px;margin-top:16px;border-radius:14px;background:#fffc;padding:14px 16px}
.result p,.result ul,.result ol{margin:0}.result ul,.result ol{padding-left:1.35em}
.result input[type=checkbox]{accent-color:var(--ink);width:18px;height:18px;margin-right:8px;vertical-align:middle}
.result label{cursor:pointer;min-height:34px}.step{font-weight:750;color:var(--ink)}
.hint{font-size:.87rem;opacity:.85;margin:12px 0 0}
.demo-board{display:grid;place-items:center;max-width:100%;text-align:center;color:#fff;background:var(--ink);border-radius:8px;padding:12px;font-size:1.3rem}
.swatches{display:flex;flex-wrap:wrap;gap:7px}
.swatch{display:grid;place-content:end start;border-radius:7px;width:75px;aspect-ratio:1;color:#fff;padding:6px;font-size:.76rem}
.cover{padding:19px;width:140px;aspect-ratio:5/7;background:var(--ink);border-radius:3px;color:#fff;font-size:1.4rem;display:grid;align-content:center;overflow:auto;max-width:100%}
.game-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;width:min(100%,295px)}
.game-tiles button{min-height:52px}.timer{font-variant-numeric:tabular-nums;font-size:2rem;font-weight:740;letter-spacing:.04em}
.score{width:100%;height:8px;border:0;border-radius:99px;accent-color:var(--ink)}small{font-size:.82rem;opacity:.85}
[data-mode=diary] .controls{justify-content:space-between;font-variant-numeric:tabular-nums}
:is([data-mode=diary],[data-mode=arrange],[data-mode=itinerary]) .poster{touch-action:pan-y;min-height:clamp(180px,52vw,340px)}
.photo-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));width:100%;gap:6px}
.photo-strip button{display:flex;flex-direction:column;align-items:center;padding:3px;gap:4px;font-size:.82rem}
.photo-strip img{width:100%;aspect-ratio:5/4;object-fit:cover;border-radius:6px}
[data-mode=business-card] .poster{min-height:clamp(166px,54vw,340px);border-radius:5px}
.poster.reverse{align-content:center}.poster.reverse img,.poster.reverse::after{display:none}
.card-back strong{font:650 1.65rem/1.3 'Songti SC','SimSun',serif}.card-back p{margin:7px 0 0}
@media (prefers-reduced-motion:no-preference){
  :root:not([data-motion="reduced"]) .poster.reverse{animation:flip .32s ease-out}
  :root:not([data-motion="reduced"]) button:not(.drum){transition:background-color 140ms,color 140ms,scale 140ms ease-out}
  :root:not([data-motion="reduced"]) button:not(.drum):enabled:active{scale:.97}
  :root:not([data-motion="reduced"]) button[data-playing=true]::before{
    content:"";display:inline-block;margin-right:.55em;width:3px;height:.9em;border-radius:2px;
    background:currentColor;box-shadow:5px 0 currentColor,-5px 0 currentColor;animation:meter .7s ease-in-out infinite alternate
  }
  @keyframes flip{from{transform:perspective(900px) rotateY(-82deg)}}
  @keyframes meter{from{transform:scaleY(.4)}to{transform:scaleY(1)}}
}
.poll-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 8px;width:100%;font-size:.92rem}
.poll-row progress{grid-column:1/-1}
[data-mode=rhythm] .result{justify-items:center;text-align:center;gap:14px}
.beats{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;width:100%}
.beats span{background:var(--paper);padding:6px 0;border-radius:5px;font-weight:700;color:var(--ink)}
.beats .hit{background:var(--ink);color:#fff}.beats .current{outline:3px solid #b25220;outline-offset:1px}
button.drum{background:var(--ink);color:#fff;box-shadow:0 4px #50112e;border:0;width:100%;min-height:72px;font-size:1.25rem;user-select:none;touch-action:manipulation}
button.drum:active{transform:translateY(3px);box-shadow:0 1px #50112e}
@media(max-width:420px){
  .intro{font-size:.93rem;margin:12px 0}.result{padding:11px 12px;margin-top:12px;font-size:.94rem}
  button{font-size:.87rem;padding:8px 10px}.controls{gap:6px}
  [data-mode=rhythm] .poster,[data-mode=poll] .poster{min-height:100px}
  [data-mode=rhythm] .controls button:last-child{flex-grow:1}
  .swatch{width:66px;font-size:.7rem;padding:4px}
}
`;

const script = String.raw`
const demo = JSON.parse(document.getElementById('config').textContent);
const controls = document.getElementById('controls');
const output = document.getElementById('result');
const poster = document.querySelector('.poster');
const make = (tag, text, host = output) => {
  const node = document.createElement(tag);
  node.textContent = text;
  host.append(node);
  return node;
};
const note = (text) => {
  output.replaceChildren();
  return make('p', text);
};
const heading = (text) => {
  const node = make('strong', text);
  node.className = 'step';
  return node;
};
const btn = (text, act, host = controls) => {
  const node = make('button', text, host);
  node.type = 'button';
  node.addEventListener('click', act);
  return node;
};
const choices = (values, update) => {
  const nodes = values.map((value, index) => btn(value, () => select(index)));
  function select(index) {
    nodes.forEach((node, n) => node.setAttribute('aria-pressed', String(n === index)));
    update(index);
  }
  select(0);
};
const name = demo.title;
const photo = poster.querySelector('img');
const photos = [photo?.src, ...demo.slides];
function showPhoto(index) {
  if (!photos[index] && !photos[0]) return;
  let img = poster.querySelector('img');
  if (!img) {
    img = make('img', '', poster);
    img.draggable = false;
  }
  img.src = photos[index] || photos[0];
  img.alt = texts[index];
}
function onSwipe(step) {
  let origin;
  poster.addEventListener('pointerdown', (event) => {
    origin = [event.clientX, event.clientY];
    poster.setPointerCapture(event.pointerId);
  });
  poster.addEventListener('pointerup', (event) => {
    if (!origin) return;
    const dx = event.clientX - origin[0],
      dy = event.clientY - origin[1];
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
    origin = null;
  });
  poster.addEventListener('pointercancel', () => {
    origin = null;
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') step(1);
    if (event.key === 'ArrowLeft') step(-1);
  });
}
async function copyValue(value, host) {
  let copied = false;
  try {
    await navigator.clipboard.writeText(value);
    copied = true;
  } catch {}
  if (!copied) {
    const field = make('textarea', value, host);
    field.setAttribute('aria-label', '可复制的内容');
    field.focus();
    field.select();
    try {
      copied = document.execCommand('copy');
    } catch {}
    if (copied) field.remove();
  }
  make('small', copied ? '已复制' : '请长按选中的内容复制', host);
}
const texts = demo.copy;
// All sound sources share a single session, including spoken edits and game effects.
let playing;
function reportAudio(state) {
  if (parent === window) return;
  const track = playing?.track;
  const progress = track
    ? { currentTime: track.currentTime, duration: track.duration, playbackRate: track.playbackRate }
    : {};
  parent.postMessage({ type: 'gdai:case-audio', state, title: name, ...progress }, '*');
}
function stopAudio(state = 'stop') {
  if (!playing) return;
  const session = playing;
  reportAudio(state);
  playing = null;
  session.cleanup(state);
}
function startAudio(cleanup, track) {
  stopAudio();
  playing = { cleanup, track };
  reportAudio('play');
  return playing;
}
window.addEventListener('pagehide', () => stopAudio());
window.addEventListener('message', (event) => {
  if (parent === window || event.source !== parent || !playing) return;
  if (event.data?.type === 'gdai:case-stop') {
    stopAudio();
    return;
  }
  if (event.data?.type !== 'gdai:case-control') return;
  const track = playing.track;
  const { action, value } = event.data;
  if (!track) {
    if (action === 'pause') stopAudio();
    return;
  }
  if (action === 'pause') track.pause();
  if (action === 'play')
    void track.play().catch(() => {
      if (playing?.track === track) stopAudio();
    });
  if (action === 'seek' && Number.isFinite(value) && Number.isFinite(track.duration)) {
    track.currentTime = Math.max(0, Math.min(track.duration, value));
  }
  if (action === 'rate' && Number.isFinite(value)) track.playbackRate = Math.max(0.5, Math.min(3, value));
});
function playLine(index, text, rate, pitch, finish, update) {
  const track = document.querySelector('audio[data-track="' + index + '"]');
  function readAloud() {
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      make('small', '设备暂不能朗读，可查看台词。');
      finish();
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = rate;
    utter.pitch = pitch;
    const session = startAudio((state) => {
      if (state !== 'end') window.speechSynthesis.cancel();
      finish();
    });
    utter.onend = () => {
      if (playing === session) stopAudio('end');
    };
    utter.onerror = () => {
      if (playing !== session) return;
      make('small', '设备暂不能朗读，可查看台词。');
      stopAudio('end');
    };
    window.speechSynthesis.speak(utter);
  }
  if (!track) {
    readAloud();
    return;
  }
  track.playbackRate = rate;
  const session = startAudio(() => {
    track.onpause = track.onplay = track.onended = track.ontimeupdate = track.onratechange = null;
    track.pause();
    track.currentTime = 0;
    finish();
  }, track);
  track.onpause = () => {
    if (!track.ended) {
      reportAudio('pause');
      update(track);
    }
  };
  track.onplay = () => {
    reportAudio('play');
    update(track);
  };
  track.onended = () => stopAudio('end');
  track.ontimeupdate = track.onratechange = () => {
    reportAudio('time');
    update(track);
  };
  void track.play().catch(() => {
    if (playing !== session) return;
    stopAudio();
    readAloud();
  });
}
function instrument() {
  const AudioConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioConstructor) return;
  try {
    const context = new AudioConstructor();
    void context.resume().catch(() => {});
    return context;
  } catch {
    return;
  }
}
function sound(context, frequency, delay, duration, type = 'sine', endFrequency = frequency) {
  if (!context || context.state === 'closed') return;
  const oscillator = context.createOscillator(),
    gain = context.createGain();
  const start = context.currentTime + delay;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(0.16, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.01);
}
function playMotif(index, finish) {
  const context = instrument();
  if (!context) {
    make('small', '此浏览器暂不支持合成音。');
    finish?.();
    return;
  }
  const tunes = [
    [261.63, 329.63, 392],
    [392, 329.63, 293.66],
    [246.94, 369.99, 246.94],
  ];
  const end = window.setTimeout(() => stopAudio('end'), 880);
  startAudio(() => {
    window.clearTimeout(end);
    void context.close();
    finish?.();
  });
  tunes[index].forEach((frequency, i) =>
    sound(context, frequency, i * 0.21, 0.36, index === 2 ? 'sine' : 'triangle'),
  );
}
function pageButtons(label, paint) {
  let index = 0;
  function step(delta) {
    index = (index + delta + texts.length) % texts.length;
    paint(index);
  }
  btn('上一' + label, () => step(-1));
  btn('下一' + label, () => step(1));
  paint(index);
}
function previewInfo(summary, body) {
  output.replaceChildren();
  heading(summary);
  make('p', body);
}
const mode = demo.interaction;
switch (mode) {
  case 'tea': {
    let flavor = 0,
      amount = 1;
    function subtotal() {
      const price = Number(String(demo.price || '').replace(/[^\d.]/g, '')) || 0;
      previewInfo(
        texts[flavor] + ' × ' + amount,
        price ? '参考合计 ¥' + (price * amount).toFixed(2) + '。这是订单摘要演示。' : '这是订单摘要演示。',
      );
    }
    choices(texts, (index) => {
      flavor = index;
      subtotal();
    });
    const quantity = make('label', '瓶数', controls);
    const select = make('select', '', quantity);
    [1, 2, 3, 4, 6].forEach((n) => {
      make('option', String(n), select).value = n;
    });
    select.addEventListener('change', () => {
      amount = Number(select.value);
      subtotal();
    });
    break;
  }
  case 'bouquet': {
    const stages = ['选材', '组花', '包扎'];
    choices(stages, (index) =>
      previewInfo([demo.date, stages[index]].filter(Boolean).join(' · '), texts[index]),
    );
    break;
  }
  case 'lamp':
    choices(texts, (index) => {
      poster.style.background = ['#746144', '#6b4c2b', '#42382b'][index];
      if (photo) photo.style.filter = ['brightness(1.15)', 'sepia(.25)', 'sepia(.7) brightness(.6)'][index];
      poster.style.boxShadow = 'inset 0 0 62px ' + ['#cec093', '#ac8a52', '#67472b'][index];
      previewInfo(texts[index], ['处理清单和快速记录', '画图和看纸书', '灯留半盏，准备休息'][index]);
    });
    break;
  case 'coffee':
    choices(texts, (index) =>
      previewInfo(
        texts[index],
        ['搭清甜磅蛋糕，适合手冲', '搭盐味曲奇，适合手冲或冷萃', '搭黑巧克力，适合拿铁'][index],
      ),
    );
    break;
  case 'market': {
    let selected = 0;
    choices(texts, (index) => {
      selected = index;
      previewInfo(texts[index], ['入口签到，领取地图', '棚下长桌，材料现场领取', '码头灯塔旁集合'][index]);
    });
    btn('预览入场卡', () =>
      previewInfo('入场卡：' + texts[selected], (demo.date || '活动当天') + '，请提前十分钟抵达。'),
    );
    break;
  }
  case 'pack':
    choices(texts, (index) => {
      output.replaceChildren();
      heading(texts[index]);
      const list = make('ul', '');
      ['饮水及地图', '轻便雨衣和手电', '露营毯、备用电源和食物']
        .slice(0, index + 1)
        .forEach((item) => make('li', item, list));
    });
    break;
  case 'recipe':
    pageButtons('页', (index) => previewInfo(['01 食材', '02 火候', '03 上桌'][index], texts[index]));
    break;
  case 'voice':
    choices(['亲切口吻', '日记口吻', '专栏口吻'], (index) =>
      previewInfo(
        texts[index],
        [
          '如果你也刚刚开始，给自己留一点试错的余地。',
          '午饭很晚，笔记写了半页，终于记得用同一个文件名。',
          '允许自己看见惯例之外的东西，是持续成长的起点。',
        ][index],
      ),
    );
    break;
  case 'diary': {
    let index = 0;
    function step(delta) {
      stopAudio();
      index = (index + delta + texts.length) % texts.length;
      showPhoto(index);
      counter.textContent = index + 1 + ' / ' + texts.length;
      previewInfo(['清晨', '午后', '日落'][index], texts[index]);
    }
    btn('上一张', () => step(-1));
    const counter = make('span', '', controls);
    btn('下一张', () => step(1));
    const listen = btn('设备朗读', () => {
      if (playing) return stopAudio();
      listen.textContent = '停止朗读';
      playLine(index, texts[index], 1, 1, () => { listen.textContent = '设备朗读'; });
    });
    onSwipe(step);
    step(0);
    break;
  }
  case 'itinerary':
  case 'arrange': {
    let order = [0, 1, 2],
      current = 0;
    function show() {
      output.replaceChildren();
      heading(mode === 'itinerary' ? '发布顺序' : '展墙顺序');
      const strip = make('div', '');
      strip.className = 'photo-strip';
      order.forEach((index, position) => {
        const thumb = btn(
          '',
          () => {
            current = position;
            select();
          },
          strip,
        );
        if (photos[index]) {
          const img = make('img', '', thumb);
          img.src = photos[index];
          img.alt = '';
        }
        make('span', texts[index], thumb);
      });
      select();
    }
    function select() {
      showPhoto(order[current]);
      output
        .querySelectorAll('button')
        .forEach((thumb, i) => thumb.setAttribute('aria-pressed', String(i === current)));
    }
    btn(mode === 'itinerary' ? '首篇挪到最后' : '向左移动首张', () => {
      order.push(order.shift());
      current = 0;
      show();
    });
    btn(mode === 'itinerary' ? '倒序' : '交换两张边图', () => {
      order.reverse();
      current = 0;
      show();
    });
    btn('还原', () => {
      order = [0, 1, 2];
      current = 0;
      show();
    });
    onSwipe((delta) => {
      current = (current + delta + order.length) % order.length;
      select();
    });
    show();
    break;
  }
  case 'book':
    choices(['阅读感受', '标记笔记', '读书会'], (index) =>
      previewInfo(texts[index], ['#夜读 #一口气读完', '#读书笔记 #划线摘录', '#读书会 #共读提问'][index]),
    );
    break;
  case 'shot':
    pageButtons('镜', (index) =>
      previewInfo(
        ['固定近景，保留脚步声', '人物半身，环境声压低', '巷口远景，淡出字幕'][index],
        texts[index],
      ),
    );
    break;
  case 'ratio':
    choices(texts, (index) => {
      note(['1080 × 1350', '1080 × 1080', '1920 × 1080'][index]);
      const board = make('div', name);
      board.className = 'demo-board';
      board.style.width = ['126px', '150px', '220px'][index];
      board.style.aspectRatio = ['4/5', '1', '16/9'][index];
    });
    break;
  case 'palette':
    choices(texts, (index) => {
      const swatches = [
        ['#874737', '#b56855', '#f0dac4'],
        ['#32505b', '#637a83', '#d5e3e7'],
        ['#3e6543', '#779077', '#d7e3cc'],
      ][index];
      note('色板：' + swatches.join(' / '));
      const line = make('div', '');
      line.className = 'swatches';
      const feedback = make('div', '');
      swatches.forEach((color, n) => {
        const item = btn(
          color,
          () => {
            feedback.replaceChildren();
            void copyValue(color, feedback);
          },
          line,
        );
        item.className = 'swatch';
        item.style.background = color;
        item.setAttribute('aria-label', '复制色值 ' + color);
        if (n === 2) item.style.color = '#1c2623';
      });
    });
    break;
  case 'cover':
    choices(texts, (index) => {
      note(texts[index]);
      const book = make('div', name);
      book.className = 'cover';
      if (index === 0) book.style.writingMode = 'vertical-rl';
      if (index === 1) book.style.textAlign = 'center';
      if (index === 2) {
        book.style.fontSize = '1rem';
        book.style.alignContent = 'end';
      }
    });
    break;
  case 'label':
    choices(texts, (index) => {
      note('材质：' + texts[index]);
      const label = make('div', demo.brand + '  ' + name);
      label.className = 'demo-board';
      label.style.background = ['#faf2dc', '#ac8359', '#aebeb3'][index];
      label.style.color = '#2d271d';
      label.style.minWidth = '150px';
    });
    break;
  case 'business-card': {
    const front = poster.querySelector('.copy');
    const back = make('div', '', poster);
    back.className = 'card-back';
    make('strong', demo.brand || name, back);
    make('p', texts[1], back);
    make('p', texts[2], back);
    let reverse = false;
    const flip = btn('翻看背面', () => {
      reverse = !reverse;
      showCard();
    });
    const copy = btn('复制联系方式', () => {
      output.replaceChildren();
      const email = texts[2].match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
      const contact = email?.[0] || texts[2];
      heading(contact);
      void copyValue(contact, output);
    });
    function showCard() {
      front.hidden = reverse;
      back.hidden = !reverse;
      copy.hidden = !reverse;
      poster.classList.toggle('reverse', reverse);
      flip.textContent = reverse ? '翻回正面' : '翻看背面';
      if (reverse) previewInfo('预约拍摄', texts[2]);
      else previewInfo(texts[0], texts[1]);
    }
    showCard();
    break;
  }
  case 'welcome':
  case 'rain':
  case 'dialogue':
  case 'guide':
  case 'tempo':
  case 'tone': {
    let index = 0,
      rate = mode === 'tempo' ? 0.8 : 1;
    const labels = {
      rain: ['开场', '转折', '结尾'],
      dialogue: ['主持人开场', '嘉宾回答', '主持人收尾'],
      guide: ['旧仓库', '溪水石阶', '铜墙'],
      tempo: ['第一段', '第二段', '第三段'],
      tone: ['上行', '回落', '双音'],
    }[mode];
    const welcome = mode === 'welcome';
    const playText = welcome ? '播放欢迎词' : '播放试听';
    const line = () => (welcome ? texts.join('') : texts[index]);
    if (welcome) {
      if (demo.date) heading(demo.date);
      texts.filter(Boolean).forEach((text) => make('p', text));
      if (!line()) make('small', '填写欢迎词后即可播放。');
    } else {
      choices(labels, (n) => {
        stopAudio();
        index = n;
        previewInfo(labels[n], texts[n]);
      });
    }
    let speed, speedText;
    function setRate(value) {
      rate = value;
      if (speed) {
        speed.value = String(rate);
        speedText.textContent = rate + ' 倍';
      }
    }
    if (mode === 'tempo') {
      const label = make('label', '语速', controls);
      speed = make('input', '', label);
      speed.type = 'range';
      speed.min = '.5';
      speed.max = '2';
      speed.step = '.05';
      speedText = make('span', '', label);
      setRate(rate);
      speed.addEventListener('input', () => {
        setRate(Number(speed.value));
        if (playing?.track) playing.track.playbackRate = rate;
      });
    }
    const play = btn(playText, () => {
      const track = playing?.track;
      if (track) {
        if (track.paused) void track.play().catch(() => stopAudio());
        else track.pause();
        return;
      }
      play.disabled = true;
      play.dataset.playing = 'true';
      stop.disabled = false;
      if (mode === 'tone') playMotif(index, finish);
      else playLine(index, line(), rate, mode === 'dialogue' && index === 1 ? 0.82 : 1, finish, update);
    });
    const stop = btn('停止', () => stopAudio());
    const progress = make('input', '', controls);
    progress.className = 'position';
    progress.type = 'range';
    progress.min = 0;
    progress.step = '.05';
    progress.setAttribute('aria-label', '播放进度');
    progress.addEventListener('input', () => {
      if (playing?.track) playing.track.currentTime = Number(progress.value);
    });
    function update(track) {
      play.dataset.playing = String(!track.paused);
      play.textContent = track.paused ? '继续播放' : '暂停';
      play.disabled = false;
      stop.disabled = false;
      if (!Number.isFinite(track.duration)) return;
      progress.hidden = false;
      progress.max = track.duration;
      progress.value = track.currentTime;
      setRate(track.playbackRate);
    }
    function finish() {
      play.dataset.playing = 'false';
      play.textContent = playText;
      play.disabled = !line();
      stop.disabled = true;
      progress.hidden = true;
    }
    finish();
    break;
  }
  case 'poll': {
    const votes = texts.map(() => 0),
      ballots = [];
    let selected = -1;
    const options = texts.map((text, index) =>
      btn(text, () => {
        selected = index;
        renderVotes();
      }),
    );
    const vote = btn('投一票', () => {
      if (selected < 0) return;
      ballots.push(selected);
      votes[selected]++;
      selected = -1;
      renderVotes();
    });
    vote.className = 'primary';
    const undo = btn('撤回上一票', () => {
      if (ballots.length) votes[ballots.pop()]--;
      selected = -1;
      renderVotes();
    });
    const clear = btn('重新投票', () => {
      ballots.length = 0;
      votes.fill(0);
      selected = -1;
      renderVotes();
    });
    function renderVotes() {
      options.forEach((option, i) => option.setAttribute('aria-pressed', String(i === selected)));
      vote.disabled = selected === -1;
      undo.disabled = clear.disabled = !ballots.length;
      output.replaceChildren();
      const leaders = texts.filter((_, i) => votes[i] === Math.max(...votes));
      heading(
        ballots.length
          ? '共 ' +
              ballots.length +
              ' 票，' +
              (leaders.length > 1 ? '并列第一' : '暂时领先') +
              ' · ' +
              leaders.join('、')
          : '选一道菜，再投一票',
      );
      votes.forEach((count, index) => {
        const row = make('div', '');
        row.className = 'poll-row';
        make('span', texts[index], row);
        make('b', count + ' 票', row);
        const meter = make('progress', '', row);
        meter.className = 'score';
        meter.max = ballots.length || 1;
        meter.value = count;
        meter.setAttribute('aria-label', texts[index]);
      });
    }
    renderVotes();
    break;
  }
  case 'portfolio':
    choices(['全部', '视觉', '网页', '策划'], (index) => {
      output.replaceChildren();
      heading('作品列表');
      const list = make('ul', '');
      texts.filter((_, i) => index === 0 || i === index - 1).forEach((text) => make('li', text, list));
    });
    break;
  case 'focus': {
    let left = 1500,
      timerId = null;
    function pause() {
      window.clearInterval(timerId);
      timerId = null;
    }
    function display() {
      note(left ? '剩余时间' : '本轮完成');
      const node = make('span', Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'));
      node.className = 'timer';
    }
    choices(texts, (index) => {
      pause();
      left = [1500, 300, 15][index];
      display();
    });
    btn('开始计时', () => {
      if (timerId || left < 1) return;
      timerId = window.setInterval(() => {
        left--;
        display();
        if (left === 0) pause();
      }, 1000);
    });
    btn('暂停', pause);
    break;
  }
  case 'rsvp': {
    const label = make('label', '示例称呼', controls);
    const input = make('input', '', label);
    input.type = 'text';
    input.placeholder = '比如小野';
    input.maxLength = 35;
    const pick = make('select', '', controls);
    pick.setAttribute('aria-label', '参与方式');
    texts.forEach((text) => make('option', text, pick));
    btn('生成本地回执', () =>
      previewInfo(
        '给 ' + (input.value.trim() || '访客') + ' 的回执',
        (demo.date || '活动日') + ' · ' + pick.value + '。这份回执只显示在此预览。',
      ),
    );
    note('输入示例称呼后，可查看回执效果。');
    break;
  }
  case 'search': {
    const label = make('label', '查找种子', controls);
    const input = make('input', '', label);
    input.type = 'search';
    input.placeholder = '试试「罗勒」';
    function results() {
      const matches = texts.filter((text) => text.includes(input.value.trim()));
      note('找到 ' + matches.length + ' 项');
      const list = make('ul', '');
      matches.forEach((text) => make('li', text, list));
    }
    input.addEventListener('input', results);
    results();
    break;
  }
  case 'checklist': {
    output.replaceChildren();
    const count = heading('完成 0 / 3');
    const score = make('progress', '');
    score.className = 'score';
    score.max = texts.length;
    score.value = 0;
    score.setAttribute('aria-label', '清单完成度');
    texts.forEach((text) => {
      const label = make('label', '');
      const check = make('input', '', label);
      check.type = 'checkbox';
      label.append(text);
      check.addEventListener('change', () => {
        score.value = output.querySelectorAll(':checked').length;
        count.textContent = '完成 ' + score.value + ' / ' + texts.length;
      });
    });
    btn('清空清单', () => {
      output.querySelectorAll('input').forEach((check) => {
        check.checked = false;
      });
      score.value = 0;
      count.textContent = '完成 0 / 3';
    });
    break;
  }
  case 'rhythm': {
    const interval = 600,
      leadIn = 4,
      round = 8,
      tolerance = 180;
    let drum = 0,
      context,
      timer,
      startTime,
      running = false;
    let scores = [];
    choices(texts, (i) => {
      drum = i;
    });
    const start = btn('开始打节拍', () => {
      if (running) {
        stopAudio();
        return;
      }
      running = true;
      start.textContent = '结束挑战';
      scores = Array(round).fill(null);
      beats.forEach((beat) => {
        beat.className = '';
      });
      context = instrument();
      startAudio((state) => {
        clearTimeout(timer);
        running = false;
        if (context) void context.close();
        beats.forEach((beat) => beat.classList.remove('current'));
        start.textContent = '再来一次';
        pad.disabled = true;
        pad.textContent = '敲击';
        const hits = scores.filter((score) => score !== null);
        const points = Math.round(hits.reduce((sum, n) => sum + n, 0) / round);
        status.textContent =
          state === 'end'
            ? '命中 ' + hits.length + ' / ' + round + ' 拍，得分 ' + points + ' / 100'
            : '已结束，点「再来一次」重新开始';
      });
      startTime = performance.now() + leadIn * interval;
      tick(-leadIn);
    });
    const strip = make('div', '');
    strip.className = 'beats';
    const beats = Array.from({ length: round }, (_, i) => make('span', String(i + 1), strip));
    const pad = btn('敲击', tap, output);
    pad.className = 'drum';
    pad.disabled = true;
    const status = make('strong', '听四拍预备音，再点敲击或按空格键。');
    function tick(index) {
      if (index === round) {
        stopAudio('end');
        return;
      }
      if (index < 0) {
        pad.textContent = '预备 ' + -index;
        status.textContent = '跟着节拍，准备敲击';
      } else {
        pad.disabled = false;
        pad.textContent = '敲击';
        beats.forEach((beat, i) => beat.classList.toggle('current', i === index));
        if (index === 0) status.textContent = '开始！';
      }
      sound(context, index % 4 === 0 ? 1046 : 698, 0, 0.09);
      const next = startTime + (index + 1) * interval;
      timer = window.setTimeout(() => tick(index + 1), Math.max(0, next - performance.now()));
    }
    function tap() {
      if (!running || pad.disabled) return;
      const elapsed = performance.now() - startTime;
      const index = Math.round(elapsed / interval);
      if (index < 0 || index >= round || scores[index] !== null) return;
      const offset = elapsed - index * interval;
      const error = Math.abs(offset);
      if (error > tolerance) {
        status.textContent = offset < 0 ? '早了一点' : '晚了一点';
        return;
      }
      scores[index] = error <= 75 ? 100 : 70;
      beats[index].classList.add('hit');
      status.textContent = '第 ' + (index + 1) + ' 拍，' + (scores[index] === 100 ? '正中节拍！' : '命中');
      sound(
        context,
        [152, 630, 1340][drum],
        0,
        [0.22, 0.13, 0.32][drum],
        drum === 1 ? 'triangle' : 'sine',
        [42, 520, 1340][drum],
      );
    }
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Space' && running) {
        event.preventDefault();
        if (!event.repeat) tap();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && running) stopAudio();
    });
    break;
  }
  case 'sequence': {
    let turn = 0;
    const sequence = [0, 1, 2, 1];
    const directions = '依次点击 ' + sequence.map((n) => texts[n]).join(' → ');
    texts.forEach((text, index) =>
      btn(text, () => {
        if (turn === sequence.length) return;
        if (index !== sequence[turn]) {
          turn = 0;
          note('顺序有误。' + directions);
          return;
        }
        playMotif(index);
        turn++;
        note(
          turn === sequence.length ? '花园醒来，顺序挑战完成。' : '已奏响 ' + turn + ' / ' + sequence.length,
        );
      }),
    );
    btn('重新开始', () => {
      stopAudio();
      turn = 0;
      note(directions);
    });
    note(directions);
    break;
  }
  case 'route': {
    let turn = 0;
    const route = [1, 0, 2];
    const hints = demo.customLabels
      ? route.map((i, n) => '第 ' + (n + 1) + ' 站，寻找「' + texts[i] + '」。').concat('信已送达。')
      : ['先去名字里有红色的岛。', '再去有灯塔的岛。', '最后找有帆的岛。', '信已送达。'];
    texts.forEach((text, index) =>
      btn(text, () => {
        if (turn === 3) return;
        if (route[turn] === index) {
          turn++;
          note(hints[turn]);
        } else {
          note('还没找到。' + hints[turn]);
        }
      }),
    );
    btn('再次启航', () => {
      turn = 0;
      note(hints[0]);
    });
    note(hints[0]);
    break;
  }
  case 'pairs': {
    let sequence = [0, 1, 2, 1, 0, 2];
    let first = null,
      locked = false,
      pending;
    const grid = make('div', '', controls);
    grid.className = 'game-tiles';
    const cards = sequence.map((_, index) => btn('灯 ' + (index + 1), () => flip(index), grid));
    function flip(index) {
      if (locked || index === first || cards[index].disabled) return;
      cards[index].textContent = texts[sequence[index]];
      if (first === null) {
        first = index;
        return;
      }
      if (sequence[first] === sequence[index]) {
        cards[first].disabled = cards[index].disabled = true;
        first = null;
        const found = cards.filter((card) => card.disabled).length / 2;
        note(found === 3 ? '三对灯都点亮了。' : '已点亮 ' + found + ' / 3 对');
      } else {
        const previous = first;
        locked = true;
        pending = window.setTimeout(() => {
          cards[index].textContent = '灯 ' + (index + 1);
          cards[previous].textContent = '灯 ' + (previous + 1);
          first = null;
          locked = false;
        }, 700);
      }
    }
    btn('重新布灯', () => {
      window.clearTimeout(pending);
      first = null;
      locked = false;
      sequence = sequence.slice(1).concat(sequence[0]);
      cards.forEach((card, index) => {
        card.textContent = '灯 ' + (index + 1);
        card.disabled = false;
      });
      note('翻开两盏灯，找相同的店招。');
    });
    note('翻开两盏灯，找相同的店招。');
    break;
  }
  case 'budget': {
    const weights = [2, 3, 5],
      prices = [1, 3, 4];
    let total = 0,
      spent = 0;
    function status() {
      previewInfo(
        '承重 ' + total + ' / 9，预算 ' + spent + ' / 6',
        total === 9 && spent <= 6
          ? '桥建好了。'
          : total > 9 || spent > 6
            ? '超出限制，请重置。'
            : '选择材料，恰好填满承重且预算不超 6。',
      );
    }
    texts.forEach((text, index) =>
      btn(text + ' ' + weights[index] + ' / ¥' + prices[index], () => {
        if (total >= 9 || spent > 6) return;
        total += weights[index];
        spent += prices[index];
        status();
      }),
    );
    btn('清空材料', () => {
      total = spent = 0;
      status();
    });
    status();
    break;
  }
  case 'code': {
    const order = [2, 0, 1],
      entered = [];
    const clue = demo.customLabels
      ? '线索是 ' + order.map((i) => texts[i]).join(' → ')
      : '线索是夜空的光、弯弯的月、月引来的海潮。';
    texts.forEach((text, index) =>
      btn(text, () => {
        if (entered.length === order.length) return;
        entered.push(index);
        const answer = entered.map((i) => texts[i]).join(' ');
        const left = order.length - entered.length;
        const unlocked = entered.every((i, n) => i === order[n]);
        previewInfo(
          answer,
          left
            ? '还需输入 ' + left + ' 枚短语。'
            : unlocked
              ? '已解锁，春风将比邮差先到。'
              : '代码有误，重置后再试。',
        );
      }),
    );
    btn('重置电报', () => {
      entered.length = 0;
      note(clue);
    });
    note(clue);
    break;
  }
}
`;

export function buildShowcaseHtml(
  seed: ShowcaseSeed,
  options: ShowcaseMedia & { welcomeAudio?: string; reducedMotion?: boolean } = {},
) {
  const sample = getShowcaseCase(seed.templateId);
  if (!sample) return null;
  const copy = {
    title: seed.title?.trim() || sample.title,
    brand: seed.brand?.trim() ?? sample.seed.brand,
    price: seed.price ?? sample.seed.price,
    date: seed.date ?? sample.seed.date,
    copy:
      sample.interaction === 'welcome' && seed.items
        ? seed.items.map((line) => line.trim())
        : sample.copy.map((text, index) => seed.items?.[index]?.trim() || text),
    interaction: sample.interaction,
  };
  const validImage = (source?: string) =>
    source && /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+={0,2}$/i.test(source) ? source : '';
  const validAudio = (source?: string) =>
    source && /^data:audio\/mpeg;base64,[a-z0-9+/]+={0,2}$/i.test(source) ? source : '';
  const cover = validImage(options.imageDataUrl) || validImage(options.slides?.[0]);
  const image = cover ? `<img alt="" draggable="false" src="${cover}">` : '';
  const slides = ['diary', 'itinerary', 'arrange'].includes(sample.interaction)
    ? [validImage(options.slides?.[1]), validImage(options.slides?.[2])]
    : [];
  const welcome = sample.interaction === 'welcome' && copy.copy.join('') === sample.copy.join('');
  const tracks = welcome
    ? [validAudio(options.welcomeAudio)]
    : ['rain', 'dialogue', 'guide', 'tempo'].includes(sample.interaction)
      ? copy.copy.map((line, i) => (line === sample.copy[i] ? validAudio(options.audioTracks?.[i]) : ''))
      : [];
  const recording = tracks
    .map((track, i) => (track ? `<audio data-track="${i}" preload="metadata" src="${track}"></audio>` : ''))
    .join('');
  const [paper, fallback] = sample.palette;
  const ink = seed.brandColor && /^#[0-9a-f]{6}$/i.test(seed.brandColor) ? seed.brandColor : fallback;
  const price = copy.price && /^\d+(\.\d+)?$/.test(copy.price) ? '¥' + copy.price : copy.price;
  const event = ['bouquet', 'welcome'].includes(sample.interaction);
  const details = [price, !event && copy.date].filter(Boolean).join(' · ');
  const action = seed.cta === sample.action ? '' : seed.cta;
  const customLabels = copy.copy.some((text, index) => text !== sample.copy[index]);
  const config = JSON.stringify({ ...copy, slides, customLabels }).replace(/</g, '\\u003c');
  return (
    '<!doctype html><html lang="zh-CN"' + (options.reducedMotion ? ' data-motion="reduced"' : '') +
    '><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    safe(copy.title) +
    '</title><style>:root{--paper:' +
    paper +
    ';--ink:' +
    ink +
    '}' +
    style +
    '</style></head><body>' +
    '<main data-mode="' +
    sample.interaction +
    '"><div class="poster" data-mark="' +
    sample.motif +
    '">' +
    image +
    '<div class="copy"><p class="brand">' +
    safe(copy.brand) +
    '</p><h1>' +
    safe(copy.title) +
    '</h1></div></div>' +
    '<p class="intro">' +
    safe(seed.caseIntro ?? sample.description) +
    '</p>' +
    (action ? '<strong>' + safe(action) + '</strong>' : '') +
    recording +
    '<div id="controls" class="controls"></div>' +
    '<section id="result" class="result" aria-live="polite"></section>' +
    (details ? '<p class="hint">' + safe(details) + '</p>' : '') +
    '</main>' +
    '<script id="config" type="application/json">' +
    config +
    '</script><script>' +
    script +
    '</script></body></html>'
  );
}
