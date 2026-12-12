import { getShowcaseCase, type ShowcaseSeed } from './catalog';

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
*{box-sizing:border-box}html{color-scheme:light}body{margin:0;color:#192923;background:var(--paper);font:16px/1.6 system-ui,'Microsoft YaHei',sans-serif}
main{width:min(720px,100%);margin:0 auto;padding:clamp(22px,5.8vw,58px)}.poster{min-height:155px;position:relative;display:grid;align-content:end;overflow:hidden;border-radius:22px;background:var(--ink);color:#fff;padding:26px}
.poster:after{content:attr(data-mark);font-family:Georgia,'SimSun',serif;font-size:clamp(90px,24vw,180px);line-height:.9;position:absolute;right:14px;top:13px;color:#fff2;pointer-events:none}
.poster img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0;opacity:.64}.poster:has(img):after{display:none}
.poster .copy{position:relative;z-index:1;max-width:95%}.brand{margin:0;font-size:.82rem;font-weight:650;letter-spacing:.11em}
h1{font:650 clamp(34px,8vw,60px)/1.16 Georgia,'Noto Serif SC','SimSun',serif;margin:13px 0 0;overflow-wrap:anywhere}.intro{margin:23px 0 18px;overflow-wrap:anywhere}
.controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.controls label{flex-basis:100%;font-weight:650;margin-top:5px}button,input,select{font:inherit}
button,select,input[type=text],input[type=search]{border:1px solid #23332f59;border-radius:10px;padding:8px 12px;background:#fff;color:#172924;min-height:42px;max-width:100%}
button{cursor:pointer;font-size:.92rem;font-weight:660}button:hover{background:#f0f4ec}button[aria-pressed=true]{background:var(--ink);color:#fff;border-color:transparent}
button:disabled{opacity:.64;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #ba6417;outline-offset:2px}
input[type=range]{max-width:100%;accent-color:var(--ink)}.result{display:grid;gap:8px;justify-items:start;min-height:92px;margin-top:18px;border-radius:17px;background:#fff9;padding:14px 17px;overflow-wrap:anywhere}
.result p,.result ul{margin:0}.result input[type=checkbox]{accent-color:var(--ink);width:17px;height:17px;margin-right:8px}.step{font-weight:750;color:var(--ink)}.hint{font-size:.83rem;opacity:.82;margin:12px 0 0}
.demo-board{display:grid;place-items:center;max-width:100%;text-align:center;color:#fff;background:var(--ink);border-radius:8px;padding:12px;font-size:1.3rem;overflow-wrap:anywhere}
.swatches{display:flex;flex-wrap:wrap;gap:7px}.swatch{display:grid;place-content:end start;border-radius:7px;width:75px;aspect-ratio:1;color:#fff;padding:6px;font-size:.72rem}
.cover{padding:19px;min-height:122px;aspect-ratio:5/7;background:var(--ink);border-radius:3px;color:#fff;font-size:1.4rem;display:grid;align-content:center;overflow-wrap:anywhere}
.game-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:min(100%,295px)}.game-tiles button{min-height:52px}.timer{font-variant-numeric:tabular-nums;font-size:2rem;font-weight:740;letter-spacing:.04em}
.score{width:100%;height:8px;border:0;border-radius:99px;accent-color:var(--ink)}small{font-size:.78rem;opacity:.8}
`;

const script = String.raw`
const demo=JSON.parse(document.getElementById('config').textContent);
const controls=document.getElementById('controls');
const output=document.getElementById('result');
const poster=document.querySelector('.poster');
const make=(tag,text,host=output)=>{const node=document.createElement(tag);node.textContent=text;host.append(node);return node};
const note=(text)=>{output.replaceChildren();return make('p',text)};
const heading=(text)=>{const node=make('strong',text);node.className='step';return node};
const btn=(text,act,host=controls)=>{
  const node=make('button',text,host);node.type='button';node.addEventListener('click',act);return node;
};
const choices=(values,update)=>{
  const nodes=values.map((value,index)=>btn(value,()=>select(index)));
  function select(index){nodes.forEach((node,n)=>node.setAttribute('aria-pressed',String(n===index)));update(index)}
  select(0);
};
const name=demo.title;
const texts=demo.copy;
let audio;
function playMotif(index){
  const AudioConstructor=window.AudioContext||window.webkitAudioContext;
  if(!AudioConstructor){note('此浏览器暂不支持合成音，仍可阅读音色说明。');make('p',texts[index]);return}
  if(!audio)audio=new AudioConstructor();
  void audio.resume().catch(()=>{note('浏览器阻止了音频播放，请再次点击。')});
  const tunes=[[261.63,329.63,392],[392,329.63,293.66],[246.94,369.99,246.94]];
  const now=audio.currentTime;
  tunes[index].forEach((frequency,i)=>{
    const osc=audio.createOscillator(),gain=audio.createGain(),start=now+i*.21;
    osc.type=index===2?'sine':'triangle';
    osc.frequency.value=frequency;
    gain.gain.setValueAtTime(.001,start);
    gain.gain.exponentialRampToValueAtTime(.12,start+.06);
    gain.gain.exponentialRampToValueAtTime(.001,start+.25);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);osc.stop(start+.29);
  });
}
function stopSpeech(){
  if('speechSynthesis' in window)window.speechSynthesis.cancel();
}
function speak(text,rate,pitch,onFinish){
  if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){
    make('small','设备不支持语音试听，可查看台词。');
    onFinish?.();
    return;
  }
  stopSpeech();
  const utter=new SpeechSynthesisUtterance(text);
  utter.lang='zh-CN';utter.rate=rate;utter.pitch=pitch;
  utter.onend=onFinish || null;
  utter.onerror=(event)=>{
    if(event.error!=='canceled'&&event.error!=='interrupted')make('small','设备暂不能播放中文语音，可查看台词。');
    onFinish?.();
  };
  window.speechSynthesis.speak(utter);
}
window.addEventListener('pagehide',()=>{stopSpeech();if(audio&&audio.state!=='closed')void audio.close().catch(()=>{});});
function pageButtons(label,paint){
  let index=0;
  function step(delta){index=(index+delta+texts.length)%texts.length;paint(index);}
  btn('上一'+label,()=>step(-1));btn('下一'+label,()=>step(1));paint(index);
}
function previewInfo(summary,body){
  output.replaceChildren();heading(summary);make('p',body);
}
const mode=demo.interaction;
switch(mode){
  case 'tea': {
    let flavor=0, amount=1;
    function subtotal(){
      const price=Number(String(demo.price||'').replace(/[^\d.]/g,''))||0;
      previewInfo(texts[flavor]+' × '+amount, price ? '参考合计 ¥'+(price*amount).toFixed(2)+'。这是订单摘要演示。' : '这是订单摘要演示。');
    }
    choices(texts,index=>{flavor=index;subtotal()});
    const quantity=make('label','瓶数',controls);
    const select=make('select','',quantity);
    select.style.marginLeft='10px';
    [1,2,3,4,6].forEach(n=>{make('option',String(n),select).value=n});
    select.addEventListener('change',()=>{amount=Number(select.value);subtotal()});
    break;
  }
  case 'bouquet': {
    const stages=['选材','组花','包扎'];
    choices(stages,index=>previewInfo([demo.date,stages[index]].filter(Boolean).join(' · '),texts[index]));
    break;
  }
  case 'lamp':
    choices(texts,index=>{
      poster.style.background=['#746144','#6b4c2b','#42382b'][index];
      poster.style.boxShadow='inset 0 0 62px '+['#cec093','#ac8a52','#67472b'][index];
      previewInfo(texts[index],['处理清单和快速记录','画图和看纸书','灯留半盏，准备休息'][index]);
    });
    break;
  case 'coffee':
    choices(texts,index=>previewInfo(texts[index],['搭清甜磅蛋糕，适合手冲','搭盐味曲奇，适合手冲或冷萃','搭黑巧克力，适合拿铁'][index]));
    break;
  case 'market': {
    let selected=0;
    choices(texts,index=>{selected=index;previewInfo(texts[index],['入口签到，领取地图','棚下长桌，材料现场领取','码头灯塔旁集合'][index]);});
    btn('预览入场卡',()=>previewInfo('入场卡：'+texts[selected],(demo.date||'活动当天')+'，请提前十分钟抵达。'));
    break;
  }
  case 'pack':
    choices(texts,index=>{
      output.replaceChildren();heading(texts[index]);
      const list=make('ul','');
      ['饮水及地图','轻便雨衣和手电','露营毯、备用电源和食物'].slice(0,index+1).forEach(item=>make('li',item,list));
    });
    break;
  case 'recipe':
    pageButtons('页',index=>previewInfo(['01 食材','02 火候','03 上桌'][index],texts[index]));
    break;
  case 'voice':
    choices(['亲切口吻','日记口吻','专栏口吻'],index=>previewInfo(texts[index],['如果你也刚刚开始，给自己留一点试错的余地。','午饭很晚，笔记写了半页，终于记得用同一个文件名。','允许自己看见惯例之外的东西，是持续成长的起点。'][index]));
    break;
  case 'itinerary': {
    let order=[0,1,2];
    const show=()=>{output.replaceChildren();heading('发布顺序');const list=make('ol','');order.forEach(n=>make('li',texts[n],list))};
    btn('首篇挪到最后',()=>{order.push(order.shift());show()});
    btn('倒序',()=>{order.reverse();show()});
    btn('还原',()=>{order=[0,1,2];show()});show();
    break;
  }
  case 'book':
    choices(['阅读感受','标记笔记','读书会'],index=>previewInfo(texts[index],['#夜读 #一口气读完','#读书笔记 #划线摘录','#读书会 #共读提问'][index]));
    break;
  case 'shot':
    pageButtons('镜',index=>previewInfo(['固定近景，保留脚步声','人物半身，环境声压低','巷口远景，淡出字幕'][index],texts[index]));
    break;
  case 'ratio':
    choices(texts,index=>{
      note(['1080 × 1350','1080 × 1080','1920 × 1080'][index]);
      const board=make('div',name);board.className='demo-board';
      board.style.width=['126px','150px','220px'][index];board.style.aspectRatio=['4/5','1','16/9'][index];
    });
    break;
  case 'palette':
    choices(texts,index=>{
      const swatches=[['#874737','#b56855','#f0dac4'],['#32505b','#637a83','#d5e3e7'],['#3e6543','#779077','#d7e3cc']][index];
      note('色板：'+swatches.join(' / '));
      const line=make('div','');line.className='swatches';
      swatches.forEach((color,n)=>{const item=make('code',color,line);item.className='swatch';item.style.background=color;if(n===2)item.style.color='#1c2623'});
    });
    break;
  case 'cover':
    choices(texts,index=>{
      note(texts[index]);
      const book=make('div',name);book.className='cover';
      if(index===0)book.style.writingMode='vertical-rl';
      if(index===1)book.style.textAlign='center';
      if(index===2){book.style.fontSize='1rem';book.style.alignContent='end';}
    });
    break;
  case 'label':
    choices(texts,index=>{
      note('材质：'+texts[index]);const label=make('div',demo.brand+'  '+name);label.className='demo-board';
      label.style.background=['#faf2dc','#ac8359','#aebeb3'][index];label.style.color='#2d271d';label.style.minWidth='150px';
    });
    break;
  case 'arrange': {
    let row=[0,1,2];
    const show=()=>{note('从左至右');const frame=make('div','');frame.className='swatches';row.forEach((n)=>{const tile=make('div',texts[n],frame);tile.className='demo-board';tile.style.background=['#355a4b','#743c32','#475875'][n];tile.style.width='95px';tile.style.fontSize='.85rem'});};
    btn('向左移动首张',()=>{row.push(row.shift());show();});btn('交换两张边图',()=>{[row[0],row[2]]=[row[2],row[0]];show();});show();
    break;
  }
  case 'welcome': {
    const recording=document.querySelector('audio');
    const greeting=texts.join('');
    const play=btn('播放欢迎词',()=>{
      play.disabled=true;
      stop.disabled=false;
      const readAloud=()=>speak(greeting,1,1,finish);
      if(!recording)readAloud();
      else recording.play().catch(error=>{
        if(error.name!=='AbortError' && play.disabled)readAloud();
      });
    });
    function finish(){
      play.disabled=!greeting;
      stop.disabled=true;
    }
    const stop=btn('停止',()=>{
      if(recording){
        recording.pause();
        recording.currentTime=0;
      }
      stopSpeech();
      finish();
    });
    if(recording)recording.onended=finish;
    finish();
    if(demo.date)heading(demo.date);
    texts.filter(Boolean).forEach(line=>make('p',line));
    if(!greeting)make('small','填写欢迎词后即可播放。');
    break;
  }
  case 'rain':case 'dialogue':case 'guide':case 'tempo':case 'tone': {
    let index=0;
    let rate=mode==='tempo'?.75:1;
    const sampleLabels={
      rain:['开场','转折','结尾'],dialogue:['主持人开场','嘉宾回答','主持人收尾'],
      guide:['旧仓库','溪水石阶','铜墙'],tempo:['第一段','第二段','第三段'],tone:['上行','回落','双音'],
    }[mode];
    choices(sampleLabels,n=>{index=n;stopSpeech();previewInfo(sampleLabels[n],texts[n]);});
    if(mode==='tempo'){
      const label=make('label','语速',controls);
      const slider=make('input','',label);
      slider.type='range';slider.min='.55';slider.max='1.4';slider.step='.05';slider.value=String(rate);
      slider.addEventListener('input',()=>{rate=Number(slider.value);slider.setAttribute('aria-valuetext',rate+' 倍');});
    }
    btn('播放试听',()=>{
      previewInfo(sampleLabels[index],texts[index]);
      if(mode==='tone')playMotif(index);
      else speak(texts[index],rate,mode==='dialogue'&&index===1?.82:1);
    });
    btn('停止',()=>{stopSpeech();if(audio&&audio.state==='running')void audio.suspend();});
    break;
  }
  case 'portfolio':
    choices(['全部','视觉','网页','策划'],index=>{
      output.replaceChildren();heading('作品列表');
      const list=make('ul','');texts.filter(text=>index===0||text.startsWith(['','视觉','网页','策划'][index])).forEach(text=>make('li',text,list));
    });
    break;
  case 'focus': {
    let left=1500,timerId=null;
    function pause(){window.clearInterval(timerId);timerId=null}
    function display(){
      note(left?'剩余时间':'本轮完成');
      const node=make('span',Math.floor(left/60)+':'+String(left%60).padStart(2,'0'));node.className='timer';
    }
    choices(texts,index=>{pause();left=[1500,300,15][index];display()});
    btn('开始计时',()=>{if(timerId||left<1)return;timerId=window.setInterval(()=>{left--;display();if(left===0)pause()},1000)});
    btn('暂停',pause);
    break;
  }
  case 'rsvp': {
    const label=make('label','示例称呼',controls);
    const input=make('input','',label);
    input.type='text';input.placeholder='比如小野';input.maxLength=35;input.style.marginLeft='10px';
    const pick=make('select','',controls);
    pick.setAttribute('aria-label','参与方式');texts.forEach(text=>make('option',text,pick));
    btn('生成本地回执',()=>previewInfo('给 '+(input.value.trim()||'访客')+' 的回执',(demo.date||'活动日')+' · '+pick.value+'。这份回执只显示在此预览。'));
    note('输入示例称呼后，可查看回执效果。');
    break;
  }
  case 'search': {
    const label=make('label','查找种子',controls);
    const input=make('input','',label);input.type='search';input.placeholder='试试「罗勒」';input.style.marginLeft='10px';
    function results(){const matches=texts.filter(text=>text.includes(input.value.trim()));note('找到 '+matches.length+' 项');const list=make('ul','');matches.forEach(text=>make('li',text,list));}
    input.addEventListener('input',results);results();
    break;
  }
  case 'checklist': {
    output.replaceChildren();
    const count=heading('完成 0 / 3');
    const score=make('progress','');score.className='score';score.max=texts.length;score.value=0;score.setAttribute('aria-label','清单完成度');
    texts.forEach(text=>{
      const label=make('label','');
      const check=make('input','',label);check.type='checkbox';label.append(text);
      check.addEventListener('change',()=>{score.value=output.querySelectorAll(':checked').length;count.textContent='完成 '+score.value+' / '+texts.length;});
    });
    btn('清空清单',()=>{output.querySelectorAll('input').forEach(check=>{check.checked=false});score.value=0;count.textContent='完成 0 / 3';});
    break;
  }
  case 'sequence': {
    let turn=0;
    const sequence=[0,1,2,1];
    texts.forEach((text,index)=>btn(text,()=>{
      if(turn===sequence.length)return;
      if(index!==sequence[turn]){turn=0;note('顺序有误，重新从叶开始。');return}
      playMotif(index);turn++;
      note(turn===sequence.length?'花园醒来，顺序挑战完成。':'已奏响 '+turn+' / '+sequence.length);
    }));
    btn('重新开始',()=>{turn=0;note('依次点击：叶 → 雨 → 风 → 雨')});note('依次点击：叶 → 雨 → 风 → 雨');
    break;
  }
  case 'route': {
    let turn=0;
    const route=[1,0,2];
    const hints=['先去名字里有颜色的岛。','再去有灯塔的岛。','最后找有帆的岛。','信已送达。'];
    texts.forEach((text,index)=>btn(text,()=>{if(turn===3)return;if(route[turn]===index){turn++;note(hints[turn])}else{note('还没找到。'+hints[turn]);}}));
    btn('再次启航',()=>{turn=0;note(hints[0]);});note(hints[0]);break;
  }
  case 'pairs': {
    let sequence=[0,1,2,1,0,2];
    let first=null,locked=false,pending;
    const grid=make('div','',controls);grid.className='game-tiles';
    const cards=sequence.map((_,index)=>btn('灯 '+(index+1),()=>flip(index),grid));
    function flip(index){
      if(locked||index===first||cards[index].disabled)return;
      cards[index].textContent=texts[sequence[index]];
      if(first===null){first=index;return}
      if(sequence[first]===sequence[index]){
        cards[first].disabled=cards[index].disabled=true;first=null;
        const found=cards.filter(card=>card.disabled).length/2;
        note(found===3?'三对灯都点亮了。':'已点亮 '+found+' / 3 对');
      }else{
        const previous=first;locked=true;
        pending=window.setTimeout(()=>{cards[index].textContent='灯 '+(index+1);cards[previous].textContent='灯 '+(previous+1);first=null;locked=false;},700);
      }
    }
    btn('重新布灯',()=>{
      window.clearTimeout(pending);first=null;locked=false;
      sequence=sequence.slice(1).concat(sequence[0]);
      cards.forEach((card,index)=>{card.textContent='灯 '+(index+1);card.disabled=false;});note('翻开两盏灯，找相同的店招。');
    });
    note('翻开两盏灯，找相同的店招。');break;
  }
  case 'budget': {
    const weights=[2,3,5],prices=[1,3,4];
    let total=0,spent=0;
    function status(){previewInfo('承重 '+total+' / 9，预算 '+spent+' / 6',total===9&&spent<=6?'桥建好了。':total>9||spent>6?'超出限制，请重置。':'选择材料，恰好填满承重且预算不超 6。');}
    texts.forEach((text,index)=>btn(text+' '+weights[index]+' / ¥'+prices[index],()=>{if(total>=9||spent>6)return;total+=weights[index];spent+=prices[index];status();}));
    btn('清空材料',()=>{total=spent=0;status();});status();break;
  }
  case 'code': {
    let chunk='';
    texts.forEach(text=>btn(text,()=>{
      if(chunk.length===3)return;
      chunk+=text;
      previewInfo(chunk,chunk.length<3?'还需输入 '+(3-chunk.length)+' 枚短语。':chunk==='星月潮'?'已解锁：春风将比邮差先到。':'代码有误，重置后再试。');
    }));
    btn('重置电报',()=>{chunk='';note('线索：夜空的光、弯弯的月、月引来的海潮。');});
    note('线索：夜空的光、弯弯的月、月引来的海潮。');break;
  }
}
`;

export function buildShowcaseHtml(
  seed: ShowcaseSeed,
  options: { imageDataUrl?: string; welcomeAudio?: string } = {},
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
  const imageData = options.imageDataUrl;
  const audio = options.welcomeAudio;
  const recording =
    sample.interaction === 'welcome' &&
    copy.copy.join('') === sample.copy.join('') &&
    audio &&
    /^data:audio\/mpeg;base64,[a-z0-9+/]+={0,2}$/i.test(audio)
      ? '<audio preload="metadata" src="' + audio + '"></audio>'
      : '';
  const image =
    imageData && /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(imageData)
      ? '<img alt="" src="' + imageData + '">'
      : '';
  const [paper, fallback] = sample.palette;
  const ink = seed.brandColor && /^#[0-9a-f]{6}$/i.test(seed.brandColor) ? seed.brandColor : fallback;
  const price = copy.price && /^\d+(\.\d+)?$/.test(copy.price) ? '¥' + copy.price : copy.price;
  const event = ['bouquet', 'welcome'].includes(sample.interaction);
  const details = [price, !event && copy.date].filter(Boolean).join(' · ');
  const action = event && seed.cta === sample.action ? '' : seed.cta;
  const config = JSON.stringify(copy).replace(/</g, '\\u003c');
  return (
    '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    safe(copy.title) +
    '</title><style>:root{--paper:' +
    paper +
    ';--ink:' +
    ink +
    '}' +
    style +
    '</style></head><body>' +
    '<main><div class="poster" data-mark="' +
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
