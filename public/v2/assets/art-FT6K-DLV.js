import{n as e}from"./rolldown-runtime-9C0vUP4u.js";import{l as t}from"./index-CnO3sOb5.js";import{i as n,t as r}from"./speechTiming-Dj7IYykE.js";var i=e=>(e||``).replace(/[&<>"']/g,e=>({"&":`&amp;`,"<":`&lt;`,">":`&gt;`,'"':`&quot;`,"'":`&#39;`})[e]),a=String.raw`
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
`,o=String.raw`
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
`;function s(e,n={}){let r=t(e.templateId);if(!r)return null;let s={title:e.title?.trim()||r.title,brand:e.brand?.trim()??r.seed.brand,price:e.price??r.seed.price,date:e.date??r.seed.date,copy:r.interaction===`welcome`&&e.items?e.items.map(e=>e.trim()):r.copy.map((t,n)=>e.items?.[n]?.trim()||t),interaction:r.interaction},c=e=>e&&/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+={0,2}$/i.test(e)?e:``,l=e=>e&&/^data:audio\/mpeg;base64,[a-z0-9+/]+={0,2}$/i.test(e)?e:``,u=c(n.imageDataUrl)||c(n.slides?.[0]),d=u?`<img alt="" draggable="false" src="${u}">`:``,f=[`diary`,`itinerary`,`arrange`].includes(r.interaction)?[c(n.slides?.[1]),c(n.slides?.[2])]:[],p=(r.interaction===`welcome`&&s.copy.join(``)===r.copy.join(``)?[l(n.welcomeAudio)]:[`rain`,`dialogue`,`guide`,`tempo`].includes(r.interaction)?s.copy.map((e,t)=>e===r.copy[t]?l(n.audioTracks?.[t]):``):[]).map((e,t)=>e?`<audio data-track="${t}" preload="metadata" src="${e}"></audio>`:``).join(``),[m,h]=r.palette,g=e.brandColor&&/^#[0-9a-f]{6}$/i.test(e.brandColor)?e.brandColor:h,_=[s.price&&/^\d+(\.\d+)?$/.test(s.price)?`¥`+s.price:s.price,![`bouquet`,`welcome`].includes(r.interaction)&&s.date].filter(Boolean).join(` · `),v=e.cta===r.action?``:e.cta,y=s.copy.some((e,t)=>e!==r.copy[t]),b=JSON.stringify({...s,slides:f,customLabels:y}).replace(/</g,`\\u003c`);return`<!doctype html><html lang="zh-CN"`+(n.reducedMotion?` data-motion="reduced"`:``)+`><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>`+i(s.title)+`</title><style>:root{--paper:`+m+`;--ink:`+g+`}`+a+`</style></head><body><main data-mode="`+r.interaction+`"><div class="poster" data-mark="`+r.motif+`">`+d+`<div class="copy"><p class="brand">`+i(s.brand)+`</p><h1>`+i(s.title)+`</h1></div></div><p class="intro">`+i(e.caseIntro??r.description)+`</p>`+(v?`<strong>`+i(v)+`</strong>`:``)+p+`<div id="controls" class="controls"></div><section id="result" class="result" aria-live="polite"></section>`+(_?`<p class="hint">`+i(_)+`</p>`:``)+`</main><script id="config" type="application/json">`+b+`<\/script><script>`+o+`<\/script></body></html>`}var c={social:{label:`社媒图文`,kind:`social`,example:`一周的阳台日记`,action:`读完整篇`,color:`#196452`,targets:[`copy`,`social`,`feed`,`story`,`page`]},travel:{label:`旅行手记`,kind:`social`,example:`海边的慢车旅行`,action:`展开行程`,color:`#2b627a`,targets:[`copy`,`social`,`script`,`feed`,`wide`,`page`]},personal:{label:`个人视觉`,kind:`design`,example:`林夏的影像集`,action:`查看作品介绍`,color:`#775048`,targets:[`copy`,`square`,`feed`,`wide`,`page`]},event:{label:`活动邀请`,kind:`site`,example:`松林露天放映会`,action:`查看活动安排`,color:`#8b4a5d`,targets:[`copy`,`social`,`script`,`square`,`story`,`page`]},story:{label:`有声故事`,kind:`audio`,example:`一封寄到月亮的信`,action:`读故事`,color:`#594c85`,targets:[`copy`,`script`,`feed`,`page`]},site:{label:`互动网页`,kind:`site`,example:`周末聚餐投票`,action:`展开详情`,color:`#345944`,targets:[`copy`,`wide`,`page`]},game:{label:`网页小游戏`,kind:`game`,example:`节奏挑战`,action:`开始挑战`,color:`#5d4873`,targets:[`copy`,`social`,`square`,`page`]},campaign:{label:`门店上新`,kind:`campaign`,example:`桂花乌龙`,action:`查看详情`,color:`#26534b`,targets:[`copy`,`social`,`script`,`square`,`feed`,`story`,`wide`,`page`]}};function l(e){if(e.scene&&Object.hasOwn(c,e.scene))return e.scene;if([`train-window`,`coastal-diary`].includes(e.templateId||``))return`travel`;if(e.templateId===`opening-invite`)return`event`;if(!e.templateId){let t=e.prompt||``;if(/门店|上新|新品|[¥￥]|\d\s*元/.test(t))return`campaign`;if(/旅行|旅游|出游|游记|旅拍|行程|攻略/.test(t))return`travel`;if(/个人主页|个人名片|个人介绍|个人视觉|作品集|头像|肖像/.test(t))return`personal`;if(/有声|故事|配音|睡前|童话|旁白/.test(t))return`story`;if(/邀请|活动|派对|生日|婚礼|毕业|聚会|聚餐|音乐会|见面会|读书会/.test(t))return`event`;if(/社媒|小红书|朋友圈|社交平台|图文笔记/.test(t))return`social`;if(/小游戏|玩游戏/.test(t))return`game`;if(/网页|网站|落地页/.test(t))return`site`}return e.kind===`audio`?`story`:e.kind===`design`?`personal`:e.kind&&Object.hasOwn(c,e.kind)?e.kind:`campaign`}function u(e){let{title:t,person:n,place:r,date:i}=e,a=n||e.brand,o=r?`在${r}`:``,s=i?`${i}，`:``,c=`#`+t.replace(/\s+/g,``),l=[i,r,e.price].filter(Boolean).join(` · `),u=``,d=``,f=``;switch(e.scene){case`social`:u=`${s}${a||`我`}${o}记录下了这段「${t}」。把喜欢的瞬间留在这里，分享给${e.audience||`你`}。`,d=`今天，想和你分享一件小事。`,f=`你也有这样的瞬间吗？`;break;case`travel`:u=`${s}${n?`和${n}一起`:``}${o||`沿途`}慢慢走。把「${t}」里值得停留的片刻，收进这篇手记。`,d=`跟我去${r||`旅行`}吧。`,f=`下一站，你会想去哪里？`;break;case`personal`:u=`${a?`你好，我是${a}。`:``}这是我的作品「${t}」${r?`，创作于${r}`:``}。欢迎从这组画面认识我。`,d=`关于「${t}」，我想从第一张画面说起。`,f=`谢谢你来看我的作品。`;break;case`event`:u=`${a?a+`诚邀`:`邀请`}${e.audience||`你`}参加「${t}」。${l?`${l}，我们见！`:`期待与你相见！`}`,d=`给你留了一个位置。`,f=`把这张邀请函分享给同行的朋友吧。`;break;case`story`:u=`《${t}》\n${s}${n||`故事的主人公`}${o||`在窗边`}听见了一声轻轻的敲门声。门外放着一封写给明天的信。`,d=`闭上眼睛，故事开始了。`,f=`如果是你，会在信里写下什么？`;break;case`game`:u=`来玩一局「${t}」${n?`，和${n}比一比`:``}！`,d=`准备好了吗？`,f=`轮到你来挑战了。`;break;case`site`:u=[a,t,l].filter(Boolean).join(` · `),d=`打开「${t}」，一起看看吧。`,f=e.action;break;default:return null}let p=e.copy.trim()||u,m=e.items.trim().split(`
`).filter(Boolean),h=e.scene===`travel`?m.join(` → `):``;return{copy:p,social:[`朋友圈｜${p}`,h,``,`图文笔记｜${t}`,d,p,f,c].join(`
`),script:[d,p,h,f].filter(Boolean).join(`
`)}}var d=`data:audio/mpeg;base64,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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgMQ8AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqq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X6dl0npfF9HfeRmyxUvktUnk7lg2ANfdyB4Oh6My2Hn9d5rqgRc0RmL/84LE6yvatiw2fg1kQ5INDgquwB02wMZVmT/VTUwXux1myuUTi+pCBD5O9YBgbWHbeBsbRGjOm/kXnL97v6/HN61czc3Nzcy/fszPVtWzq4kj0J5TLidInYbQkpdLi9x+J5a1arzp8JITF1KIojDPxRsjPEj4hQ4kaLaC3NrbJDpm0Fua2tsh0viDCa2uBel8ZxmWgeNBUUFqhYV/iot/FhXinVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsT/NJr9hADDH6hVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsQ7AAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsQ7AAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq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qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/84LEOwAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/zgsQ7AAADSAAAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//OCxDsAAANIAAAAAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqTEFNRTMuMTAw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f3AYqJrIh83Kc2CYQYkBAiBcUkEG0WhRaZYaPeT3R++2xs0svO+x7pnp3RzO1fm68OdkrjYWIH7O2Sw2CVQagCgdPSSIpNUlURT2TkST1bLT2pQRAiTXYDE9rVpcuuST55sxJIIgdJpJJy8cQak05JIkiCIROXH/84LE7iyzshw2Mk1VKBsO0eXJQlHzzJ6ycu4dCUZLnmnpSiSJIkiSDUs1ZeZWrVvJhKPqutXdgeZMVy5cSidfjoQj2B7ZZMRBA6nEk9gu7JyTYaRhKACIokk0xOhCJxKJzx0JUdjqM5JJierTF621WrQUAwRIwDJc0AhNVVEiRZHDiW+qqteTSIKgEFolcsGoansFRjrlrBWCq4dJT1VMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsT/Mwsp9AJjDTxVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsQ7AAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsQ7AAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsQ7AAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsQ7AAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsQ7AAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsQ7AAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsQ7AAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zgsQ7AAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//OCxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/84LEOwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==`,f=e({basic:()=>h,extractFacts:()=>b,filled:()=>C,fonts:()=>g,formats:()=>p,imagePath:()=>y,init:()=>x,loadImg:()=>D,names:()=>m,oldFacts:()=>T,pageSource:()=>j,paint:()=>k,reduced:()=>O,restoreBrief:()=>S,reuse:()=>E,revise:()=>w,subtitle:()=>M}),p={square:[1080,1080],feed:[1080,1350],story:[1080,1920],wide:[1920,1080]},m={copy:`主文案`,social:`社交平台`,script:`口播稿`,square:`方形海报`,feed:`图文封面`,story:`竖屏海报`,wide:`横版海报`,page:`互动网页`,voice:`配音`,srt:`字幕`,image:`精修图`},h=Object.keys(m).slice(0,8),g={sans:`"PingFang SC","Microsoft YaHei",sans-serif`,serif:`"Songti SC","SimSun","Noto Serif SC",serif`,kai:`"Kaiti SC","KaiTi","STKaiti",cursive`},_=[`title`,`brand`,`person`,`place`,`price`,`date`],v=[`copy`,`social`,`script`,`items`,`action`],y=(e,t)=>`/api/projects/`+e+`/assets/`+t;function b(e){let t={},n=e.match(/(?:店名|品牌|门店名称)[是为：:\s]+([^，,。；;\s]{1,40})/)?.[1]||e.match(/^(?:我们是|我是)?([\u4e00-\u9fa5A-Za-z]{2,16}?(?:店|茶铺|茶馆|咖啡馆|工作室|花坊|面包房|书屋|餐厅))(?=在|将|于|要|上新|推出|[，,。\s]|\d)/)?.[1],r=e.match(/(?:[¥￥]\s*\d+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?\s*元)/)?.[0],i=e.match(/(?:(?:\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*[日号]|\d{4}-\d{1,2}-\d{1,2}|(?:本|下)?周[一二三四五六日天]|明天|后天)(?:\s*(?:清晨|早上|上午|中午|下午|傍晚|晚上)?\s*(?:\d{1,2}[:：]\d{2}|[零一二三四五六七八九十两\d]{1,3}[点时](?:半|[零一二三四五六七八九十两\d]{1,3}分)?))?/)?.[0],a=e.match(/(?:(?:产品(?:名称)?|商品(?:名称)?|标题|题名|主题|活动名称|作品名称)[是为：:\s]+|(?:推出|上新(?!作品))[：:\s]*)[「“《]?([^，,。；;”」》\s]{1,45})/)?.[1],o=e.match(/(?:人物|姓名|主角|嘉宾|主人公|寿星|新人|主讲人)[是为叫：:\s]+[「“]?([^，,。；;”」\s]{1,40})/)?.[1],s=e.match(/(?:地点|地址|目的地|举办地|城市)[是为：:\s]+[「“]?([^，,。；;”」\s]{1,60})/)?.[1]||e.match(/(?:在|相约|前往)([^，,。；;！!\n]{1,35}?)(?:集合|碰面|见面|举办|开场|开幕)/)?.[1]?.trim(),c=e.match(/(?:仅限|限)?(?:门店自取|到店自取|到店领取|扫码报名|到店购买|外卖配送|现场领取)/)?.[0];return n&&(t.brand=n),r&&(t.price=r),i&&(t.date=i),a&&(t.title=a),o&&(t.person=o),s&&(t.place=s),c&&(t.action=c),t}function x(e={}){let n=t(e.templateId||``),r=l({scene:e.scene,kind:e.kind,templateId:e.templateId,prompt:e.prompt}),i=c[r],a=e.caseIntro||n?.description||``;return{scene:r,person:e.person||``,place:e.place||``,font:e.font||`sans`,authored:[],targets:[...i.targets],title:e.title||``,brand:e.brand||``,price:e.price||``,date:e.date||``,prompt:e.prompt||``,audience:``,color:e.brandColor||n?.palette[1]||i.color,tone:`自然、简洁`,avoid:``,action:e.cta||n?.action||i.action,logo:``,attachments:e.attachments||[],hero:``,voiceId:``,copy:a,social:``,script:e.kind===`audio`&&e.items?.join(`
`)||``,kind:e.kind||i.kind,templateId:e.templateId||``,items:(e.items||n?.copy||[]).join(`
`),cropX:`50`,cropY:`50`,...!n&&e.prompt?b(e.prompt):{}}}function S(e){let t=l(e);return{...x({scene:t}),...e,scene:t,kind:e.kind||c[t].kind,font:e.font||`sans`,color:e.color||c[t].color,targets:e.targets||[...h]}}function C(e){let t=u(e);if(t)return{...e,copy:t.copy,social:e.social.trim()||t.social,script:e.script.trim()||t.script};let n=e.copy.trim()||[e.audience?`献给`+e.audience:``,e.title,`欢迎来体验。`].filter(Boolean).join(` · `),r=[e.brand,e.person,e.title].filter(Boolean).join(` `),i=[e.date,e.place,e.price].filter(Boolean).join(`，`),a=e.social.trim()||[`朋友圈｜`+n,[i,e.action].filter(Boolean).join(` · `),``,`小红书｜`+r,`想知道`+e.title+`有什么特别？`+n,`#`+e.title.replace(/\s+/g,``),``,`短视频开场｜`+r+`，一起来看看。`].join(`
`);return{...e,copy:n,social:a,script:e.script.trim()||[r,i,n,e.action].filter(Boolean).map(e=>e.replace(/[。，.]+$/,``)).join(`。`)+`。`}}function w(e,t){let n={...e,...t},r=new Set(n.authored);if(!t.authored){for(let e of v)e in t&&(n[e].trim()?r.add(e):r.delete(e));n.authored=[...r]}if(e.prompt&&!(`prompt`in t)){let r=b(e.prompt);for(let i of _){let a=r[i];if(i in t&&a&&a===e[i]&&a!==n[i]){let e=n[i].trim()||`以创作单为准`;n.prompt=n.prompt.replaceAll(a,()=>e)}}}let i=C({...e,social:``,script:``});!r.has(`copy`)&&!(`copy`in t)&&e.copy&&e.copy===C({...e,copy:``}).copy&&(n.copy=C({...n,copy:``}).copy);let a=C({...n,social:``,script:``});for(let o of[`social`,`script`])!r.has(o)&&!(o in t)&&e[o]&&e[o]===i[o]&&(n[o]=a[o]);return n}function T(e,t){return _.flatMap(n=>{let r=e[n];return!r||r===t[n]?[]:v.some(e=>{let i=t[e];return(t[n]?i.replaceAll(t[n],``):i).includes(r)})?[r]:[]})}function E(e){let t=w(e,{price:``,date:``,hero:``,attachments:[],prompt:``});for(let n of[`title`,`copy`,`social`,`script`,`items`,`action`])[e.price,e.date].some(e=>e&&t[n].includes(e))&&(t[n]=``);return t}async function D(e){let t=new Image;return t.src=e,await t.decode(),t}function O(e,t=1280,n=!1){let r=document.createElement(`canvas`),i=Math.min(1,t/Math.max(e.width,e.height));r.width=Math.max(1,Math.round(e.width*i)),r.height=Math.max(1,Math.round(e.height*i));let a=r.getContext(`2d`);return n||(a.fillStyle=`white`,a.fillRect(0,0,r.width,r.height)),a.drawImage(e,0,0,r.width,r.height),r.toDataURL(n?`image/png`:`image/jpeg`,.87)}function k(e,t,n,r,i){let[a,o]=p[n];e.width=a,e.height=o;let s=e.getContext(`2d`),c=a>o,l=Math.min(a,o),u=t.color,d=l*.064,f=c?a*.46:0,m=c?0:o*(o>a*1.4?.37:.4),h=a-f,_=o-m;if(s.fillStyle=`#faf8f0`,s.fillRect(0,0,a,o),s.save(),s.beginPath(),s.rect(f,m,h,_),s.clip(),s.fillStyle=u,s.fillRect(f,m,h,_),r){let e=Math.max(h/r.width,_/r.height);s.drawImage(r,f+(h-r.width*e)*Number(t.cropX)/100,m+(_-r.height*e)*Number(t.cropY)/100,r.width*e,r.height*e)}else{let e=Math.min(h,_)*.43;s.translate(f+h*.54,m+_*.48);for(let t=0;t<17;t++){s.save(),s.rotate(-.56+t*.185);let n=s.createLinearGradient(-e,0,e,0);n.addColorStop(0,`rgba(255,245,212,.92)`),n.addColorStop(.52,`rgba(255,255,246,.16)`),n.addColorStop(1,u),s.fillStyle=n,s.beginPath(),s.ellipse(0,e*.24,e*1.22,e*.26,0,0,Math.PI*2),s.fill(),s.strokeStyle=`#fff8`,s.lineWidth=1.1,s.stroke(),s.restore()}s.globalAlpha=.65,s.fillStyle=`#f3dd9e`,s.beginPath(),s.arc(-h*.36,-_*.28,l*.056,0,2*Math.PI),s.fill()}s.restore();let v=(c?f:a)-d*2;s.fillStyle=`#142921`,s.textBaseline=`middle`;function y(e,n,r,i=500,a=0){s.font=i+` `+n+`px `+(g[t.font]||g.sans),s.fillText(e,d+a,r,v-a)}let b=c?d*1.4:d;if(i){let e=Math.min(72/i.width,72/i.height);s.drawImage(i,d,b-i.height*e/2,i.width*e,i.height*e)}y([t.brand,t.person].filter(Boolean).join(`  /  `),36,b,650,i?92:0);let x=Array.from(t.title||`你的作品标题`),S=x.length>8,C=S?[x.slice(0,Math.ceil(x.length/2)).join(``),x.slice(Math.ceil(x.length/2)).join(``)]:[x.join(``)],w=c?o*.46:m*.48,T=c?S?106:120:Math.min(146,m*(S?.2:.29));C.forEach((e,t)=>y(e,T,w+T*(t-(C.length-1)/2)*1.08,800));let E=c?o-d*2:m-d*.82;y([t.date,t.place,t.price].filter(Boolean).join(`   /   `),c?46:38,E,550)}var A=e=>e.replace(/[&<>"']/g,e=>`&#`+e.charCodeAt(0)+`;`);function j(e,t,n,r=!1){let i=t?O(t):``,a=[e.brand,e.person].filter(Boolean).join(` · `),o=[e.date,e.place,e.price].filter(Boolean).join(` · `),c=Object.hasOwn(g,e.font)?g[e.font]:g.sans,l=s({...e,brand:[a,e.place].filter(Boolean).join(` · `),items:(e.templateId===`opening-invite`?e.script:e.items).split(`
`),caseIntro:e.copy,prompt:``,brandColor:e.color,cta:e.action},{...n,imageDataUrl:i,welcomeAudio:d,reducedMotion:r});if(l)return l.replace(`</style>`,`body,h1{font-family:${c}}</style>`);let u=e.scene===`story`?e.script:e.items;return`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>`+A(e.title)+`</title><style>body{margin:0;background:#f7fbfa;color:#172321;font:18px/1.75 ${c}}main{max-width:900px;margin:auto;padding:6vw}header{display:flex;align-items:center;gap:15px;overflow-wrap:anywhere}header img{width:56px}h1{font-size:48px;line-height:1.18;overflow-wrap:anywhere}@media(max-width:560px){h1{font-size:34px}}section{background:`+(/^#[a-f0-9]{6}$/i.test(e.color)?e.color:`#254846`)+`;min-height:180px;position:relative;overflow:hidden;border-radius:15px}section img{display:block;width:100%;max-height:68vh;object-fit:cover}section:empty:before{content:"";position:absolute;inset:-120px;background:repeating-radial-gradient(ellipse at 60% 70%,transparent 0 22px,#fffc 23px 24px);transform:rotate(-21deg)}p{white-space:pre-wrap;overflow-wrap:anywhere}summary{cursor:pointer;font-weight:650}details{border-block:1px solid #abb8ad;padding:20px 0}</style><main><header>`+(e.logo?`<img alt="" src="`+A(e.logo)+`">`:``)+A(a)+`</header><h1>`+A(e.title)+`</h1>`+(o?`<p><strong>`+A(o)+`</strong></p>`:``)+`<section>`+(i?`<img alt="" src="`+i+`">`:``)+`</section><p>`+A(e.copy)+`</p><details><summary>`+A(e.action||`查看详情`)+`</summary><p>`+A(u||[e.title,o].filter(Boolean).join(` · `))+`</p></details></main></html>`}async function M(e,t){let i=await fetch(e);if(!i.ok)throw Error(`配音暂时无法读取。`);let a=new AudioContext;try{let{duration:o}=await a.decodeAudioData(await i.arrayBuffer());return n(r([{id:e,text:t,durationMs:Math.round(o*1e3)}]))}finally{await a.close()}}export{M as _,p as a,s as b,D as c,j as d,k as f,w as g,E as h,C as i,m as l,S as m,h as n,y as o,O as p,b as r,x as s,f as t,T as u,d as v,c as y};