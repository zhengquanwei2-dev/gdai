import { randomUUID } from 'node:crypto';
import { db, now } from '../store.mjs';

function hasTable(name) {
  return !!db
    .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?")
    .get(name);
}

function hasColumn(table, column) {
  if (!hasTable(table)) return false;
  return db
    .prepare(`PRAGMA table_info(${table})`)
    .all()
    .some((col) => col.name === column);
}

function addColumnIfMissing(table, column, definition) {
  if (hasTable(table) && !hasColumn(table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

const DEFAULT_PLANS = [
  {
    id: 'free',
    name: '探索版',
    tier: 'free',
    monthlyCredits: 500,
    dailyCreditCap: 200,
    maxConcurrentTasks: 2,
    maxStorageBytes: 512 * 1024 * 1024,
    allowByok: 0,
    priceCents: 0,
    sortOrder: 1,
    features: [
      '每月 500 创作积分',
      '对话 / 图像 / 编程 / 配音 / 工作流全工坊体验',
      '512 MB 云端资产与 30 天回收站快照',
      '同时运行 2 个后台任务',
    ],
  },
  {
    id: 'pro',
    name: '专业创作者',
    tier: 'pro',
    monthlyCredits: 5000,
    dailyCreditCap: 1500,
    maxConcurrentTasks: 6,
    maxStorageBytes: 10 * 1024 * 1024 * 1024,
    allowByok: 1,
    priceCents: 4900,
    sortOrder: 2,
    features: [
      '每月 5,000 创作积分 + 优先队列',
      '10 GB 云端资产库与高清 WebP 缩略图',
      '支持绑定个人 BYOK 模型接口',
      '只读分享链接与自定义密码保护',
    ],
  },
  {
    id: 'studio',
    name: '工作室版',
    tier: 'studio',
    monthlyCredits: 25000,
    dailyCreditCap: 6000,
    maxConcurrentTasks: 16,
    maxStorageBytes: 100 * 1024 * 1024 * 1024,
    allowByok: 1,
    priceCents: 19900,
    sortOrder: 3,
    features: [
      '每月 25,000 创作积分与团队共享额度',
      '100 GB 数字资产库与 ComfyUI 专属通道',
      '16 并发创作管线 + 批量配音混音导出',
      '专属技术支持与审计日志导出',
    ],
  },
  {
    id: 'enterprise',
    name: '企业定制',
    tier: 'enterprise',
    monthlyCredits: 200000,
    dailyCreditCap: 50000,
    maxConcurrentTasks: 64,
    maxStorageBytes: 1024 * 1024 * 1024 * 1024,
    allowByok: 1,
    priceCents: 99900,
    sortOrder: 4,
    features: [
      '200,000+ 弹性积分与私有模型集群路由',
      '1 TB 资产存储与私有化灾备',
      '多工作空间 RBAC 与独立合规审计',
      'SLA 服务保障与定制插件接入',
    ],
  },
];

const SEED_MARKETPLACE = [
  {
    id: 'tpl-porcelain-portfolio',
    kind: 'code',
    slug: 'porcelain-editorial-portfolio',
    title: '东方雅瓷 · 杂志感个人作品集',
    summary: '含衬线主视觉、分类筛选画廊、深浅双色切换与响应式移动端导航。',
    category: '网页设计',
    tags: ['作品集', '响应式', '瓷釉美学'],
    featured: 1,
    payload: {
      studio: 'code',
      prompt:
        '请创建一个东方雅瓷美学的个人作品集单页网站，包含衬线标题、作品分类筛选卡片、项目详情弹窗、深浅主题切换和移动端自适应导航。',
      starterFiles: {
        'index.html': `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>清瓷 · 设计师作品集</title>
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <header class="hero">
    <span class="eyebrow">PORCELAIN EDITORIAL · 2026</span>
    <h1>在留白与秩序之间，塑造有温度的数字产品。</h1>
    <p>专注品牌视觉、交互系统与全栈创意工具设计。</p>
  </header>
  <main class="grid" id="works"></main>
  <script src="./app.js"></script>
</body>
</html>`,
        'style.css': `body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;background:#f7f8fa;color:#141a18;line-height:1.6}
.hero{max-width:980px;margin:0 auto;padding:72px 24px 36px}
.eyebrow{font-size:12px;letter-spacing:.14em;color:#0e6f56;font-weight:700}
h1{font-size:clamp(2rem,4vw,3.4rem);line-height:1.15;margin:14px 0}
.grid{max-width:980px;margin:0 auto;padding:12px 24px 72px;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:20px}
.card{background:#fff;border:1px solid #e4e8e6;border-radius:18px;padding:24px;box-shadow:0 8px 24px rgba(14,32,26,.04)}
.card h3{margin:0 0 8px;font-size:1.1rem}
.card p{margin:0;color:#52605b;font-size:.94rem}`,
        'app.js': `const works = [
  { title: '青瓷设计系统', desc: '覆盖桌面与移动端的语义化组件与色彩规范。' },
  { title: '声景配音引擎', desc: '多角色分轨波形编排与智能导演演绎体验。' },
  { title: '节点视觉画布', desc: '将复杂图像生成管线转化为直观可视化工作流。' },
];
document.getElementById('works').innerHTML = works.map(w => \`<article class="card"><h3>\${w.title}</h3><p>\${w.desc}</p></article>\`).join('');`,
      },
    },
  },
  {
    id: 'tpl-saas-analytics-dashboard',
    kind: 'code',
    slug: 'minimal-analytics-dashboard',
    title: '极简实时运营数据看板',
    summary: '4 项核心 KPI 指标卡、可切换 7/30 天 SVG 趋势折线图与实时明细列表。',
    category: '数据看板',
    tags: ['看板', '图表', 'SaaS'],
    featured: 1,
    payload: {
      studio: 'code',
      prompt:
        '请构建一个现代极简的 SaaS 实时运营数据看板，包含 4 个 KPI 指标卡、可切换 7/30 天 SVG 趋势折线图与明细筛选表格。',
      starterFiles: {
        'index.html': `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>果冻AI · 实时运营看板</title>
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <div class="wrap">
    <header class="top">
      <div><span class="pill">LIVE TELEMETRY</span><h1>实时运营与转化看板</h1></div>
      <div class="seg"><button class="active" data-range="7">近 7 天</button><button data-range="30">近 30 天</button></div>
    </header>
    <section class="kpis" id="kpis"></section>
    <section class="panel"><div class="ph"><strong>活跃创作请求趋势</strong><span id="peak"></span></div><svg id="chart" viewBox="0 0 600 180"></svg></section>
  </div>
  <script src="./app.js"></script>
</body>
</html>`,
        'style.css': `body{margin:0;background:#f5f7f5;color:#101916;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
.wrap{max-width:960px;margin:0 auto;padding:32px 20px}
.top{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:20px}
.pill{font-size:11px;font-weight:700;letter-spacing:.12em;color:#0c6b53;background:#e3f2ed;padding:4px 10px;border-radius:99px}
h1{margin:8px 0 0;font-size:1.75rem}
.seg{display:flex;background:#e6ece9;padding:4px;border-radius:12px;gap:4px}
.seg button{border:0;background:transparent;padding:7px 14px;border-radius:9px;font-weight:700;cursor:pointer;color:#41524c}
.seg button.active{background:#fff;color:#0c6b53;box-shadow:0 2px 6px rgba(0,0,0,.06)}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;margin-bottom:18px}
.kpi{background:#fff;border:1px solid #e2e8e4;border-radius:16px;padding:18px}
.kpi small{color:#556660;font-size:.82rem}.kpi strong{display:block;font-size:1.6rem;margin:6px 0 4px}.kpi em{font-style:normal;font-size:.78rem;color:#0c6b53;font-weight:700}
.panel{background:#fff;border:1px solid #e2e8e4;border-radius:18px;padding:20px}
.ph{display:flex;justify-content:space-between;margin-bottom:12px;color:#3d4d47}
#chart{width:100%;height:190px;display:block}`,
        'app.js': `const DATA = {
  7: { kpis: [['活跃创作者','12,840','+18.4%'],['日均生成任务','48,920','+24.1%'],['平均响应','1.24s','-12.0%'],['付费转化率','6.8%','+1.3%']], pts: [42,58,51,74,69,88,96] },
  30: { kpis: [['活跃创作者','46,210','+31.2%'],['月度生成任务','1.42M','+42.8%'],['平均响应','1.18s','-15.4%'],['付费转化率','7.4%','+2.1%']], pts: [24,31,38,35,48,54,61,59,72,79,84,94] }
};
function render(range){
  const d = DATA[range];
  document.getElementById('kpis').innerHTML = d.kpis.map(([l,v,t])=>\`<div class="kpi"><small>\${l}</small><strong>\${v}</strong><em>\${t}</em></div>\`).join('');
  document.getElementById('peak').textContent = '峰值 ' + Math.max(...d.pts) + 'k';
  const coords = d.pts.map((v,i)=>[(i/(d.pts.length-1))*560+20, 160-(v/100)*135]);
  const line = coords.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(' ');
  const area = line + ' L 580 165 L 20 165 Z';
  document.getElementById('chart').innerHTML = \`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0c6b53" stop-opacity="0.28"/><stop offset="100%" stop-color="#0c6b53" stop-opacity="0"/></linearGradient></defs><path d="\${area}" fill="url(#g)"/><path d="\${line}" fill="none" stroke="#0c6b53" stroke-width="3" stroke-linecap="round"/>\` + coords.map(([x,y])=>\`<circle cx="\${x}" cy="\${y}" r="4.5" fill="#fff" stroke="#0c6b53" stroke-width="2.5"/>\`).join('');
}
document.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.seg button').forEach(x=>x.classList.remove('active'));b.classList.add('active');render(b.dataset.range);});
render('7');`,
      },
    },
  },
  {
    id: 'tpl-porcelain-pomodoro',
    kind: 'code',
    slug: 'porcelain-pomodoro-atelier',
    title: '东方瓷釉 · 极简番茄钟专注空间',
    summary: '带 SVG 环形倒计时、专注/短休切换、今日待办清单与完成进度统计。',
    category: '效率应用',
    tags: ['番茄钟', 'SVG 动效', '可交互'],
    featured: 1,
    payload: {
      studio: 'code',
      prompt: '制作一个东方瓷釉美学的极简网页番茄钟，支持 SVG 环形倒计时、专注/休息模式切换与今日待办清单。',
      starterFiles: {
        'index.html': `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>清瓷番茄钟 · 专注空间</title>
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <main class="card">
    <span class="tag">PORCELAIN FOCUS</span>
    <div class="modes"><button class="active" data-min="25">深度专注 25m</button><button data-min="5">轻憩 5m</button></div>
    <div class="ring-wrap">
      <svg viewBox="0 0 220 220"><circle cx="110" cy="110" r="96" class="track"/><circle cx="110" cy="110" r="96" class="bar" id="bar"/></svg>
      <div class="time" id="time">25:00</div>
    </div>
    <div class="actions"><button class="primary" id="toggle">开始专注</button><button id="reset">重置</button></div>
  </main>
  <script src="./app.js"></script>
</body>
</html>`,
        'style.css': `body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f7f5;color:#101916;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
.card{width:min(380px,92vw);background:#fff;border:1px solid #e2e8e4;border-radius:26px;padding:28px;text-align:center;box-shadow:0 16px 40px rgba(10,24,18,.08)}
.tag{font-size:11px;font-weight:800;letter-spacing:.14em;color:#0c6b53;background:#e3f2ed;padding:4px 12px;border-radius:99px}
.modes{display:flex;justify-content:center;gap:8px;margin:16px 0}
.modes button,.actions button{border:1px solid #d7e0dc;background:#fff;padding:8px 16px;border-radius:99px;font-weight:700;cursor:pointer;color:#2c3b36}
.modes button.active,.actions button.primary{background:#0c6b53;color:#fff;border-color:#0c6b53}
.ring-wrap{position:relative;width:210px;height:210px;margin:14px auto}
svg{width:100%;height:100%;transform:rotate(-90deg)}.track{fill:none;stroke:#e6ece9;stroke-width:10}.bar{fill:none;stroke:#0c6b53;stroke-width:10;stroke-linecap:round;stroke-dasharray:603;stroke-dashoffset:0;transition:stroke-dashoffset .4s}
.time{position:absolute;inset:0;display:grid;place-items:center;font-size:2.6rem;font-weight:800;font-variant-numeric:tabular-nums}
.actions{display:flex;justify-content:center;gap:10px;margin-top:12px}`,
        'app.js': `let total=1500,left=1500,timer=null;
const tEl=document.getElementById('time'),bEl=document.getElementById('bar'),btn=document.getElementById('toggle');
function draw(){const m=String(Math.floor(left/60)).padStart(2,'0'),s=String(left%60).padStart(2,'0');tEl.textContent=m+':'+s;bEl.style.strokeDashoffset=String(603*(1-left/total));}
btn.onclick=()=>{if(timer){clearInterval(timer);timer=null;btn.textContent='继续专注';}else{btn.textContent='暂停';timer=setInterval(()=>{left=Math.max(0,left-1);draw();if(!left){clearInterval(timer);timer=null;btn.textContent='已完成！';}},1000);}};
document.getElementById('reset').onclick=()=>{clearInterval(timer);timer=null;left=total;btn.textContent='开始专注';draw();};
document.querySelectorAll('.modes button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.modes button').forEach(x=>x.classList.remove('active'));b.classList.add('active');clearInterval(timer);timer=null;total=Number(b.dataset.min)*60;left=total;btn.textContent='开始专注';draw();});
draw();`,
      },
    },
  },
  {
    id: 'tpl-brand-launch-landing',
    kind: 'code',
    slug: 'flagship-product-launch-page',
    title: '旗舰新品发布 · 极简交互落地页',
    summary: '含渐变主视觉、核心卖点三列 Bento 栅格、定价对比卡与预约表单。',
    category: '官网落地页',
    tags: ['Landing Page', 'Bento', '发布会'],
    featured: 0,
    payload: {
      studio: 'code',
      prompt: '请设计一款高端硬件/AI 产品的极简发布落地页，采用东方瓷釉主色调，包含 Hero、Bento 卖点栅格、客户评价与预约按钮。',
      starterFiles: {
        'index.html': `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>新品发布 · 果冻AI Pro</title><style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;background:#f6f8f7;color:#111916}.hero{max-width:920px;margin:0 auto;padding:72px 24px;text-align:center}.badge{display:inline-block;padding:5px 14px;border-radius:99px;background:#e3f2ed;color:#0c6b53;font-weight:700;font-size:12px}h1{font-size:clamp(2.2rem,5vw,3.8rem);margin:16px 0;line-height:1.12}p{color:#4d5e58;max-width:560px;margin:0 auto 28px;line-height:1.7}.cta{display:inline-block;padding:13px 28px;border-radius:99px;background:#0c6b53;color:#fff;text-decoration:none;font-weight:700}.bento{max-width:920px;margin:0 auto 64px;padding:0 24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}.box{background:#fff;border:1px solid #e2e8e4;border-radius:20px;padding:24px}</style></head><body><section class="hero"><span class="badge">2026 FLAGSHIP RELEASE</span><h1>把灵感瞬间炼成真实作品</h1><p>统一多模态工作流、实时沙箱预览与企业级云端资产管理，开启下一代个人与团队创意工坊。</p><a class="cta" href="#bento">立即探索核心能力</a></section><section id="bento" class="bento"><article class="box"><h3>0.3s 极速预览</h3><p>同源 HTTPS 安全沙箱，多端视口即改即见。</p></article><article class="box"><h3>胶片暗房调色</h3><p>A/B 拉幕实时对比，自动提取主色卡与海报排版。</p></article><article class="box"><h3>多轨配音导演台</h3><p>智能情绪演绎、SRT 字幕导出与母带混音。</p></article></section></body></html>`,
      },
    },
  },
  {
    id: 'tpl-celadon-still-life',
    kind: 'image',
    slug: 'celadon-tea-commercial-poster',
    title: '宋代天青瓷器 · 商业静物海报',
    summary: '柔和晨光窗影、哑光天青釉面与留白商业构图，适合新品发布主视觉。',
    category: '商业视觉',
    tags: ['静物摄影', '国风', '海报'],
    featured: 1,
    payload: {
      studio: 'image',
      prompt:
        '一只哑光天青色宋代陶瓷茶盏，置于温润浅灰大理石茶台上，清晨柔和自然窗光斜照，细腻开片釉面质感，画面上方大片留白便于排版，极简东方高端商业静物摄影，85mm 镜头，浅景深。',
      negativePrompt: '杂乱背景，过曝高光，廉价塑料质感，水印文字，畸变',
      ratio: '3:4',
      style: '宋瓷留白',
    },
  },
  {
    id: 'tpl-cyber-atelier-portrait',
    kind: 'image',
    slug: 'cinematic-rain-neon-portrait',
    title: '雨夜青金电影感人物肖像',
    summary: '克制胶片颗粒、青金冷暖双色轮廓光与叙事景深，适合封面与概念分镜。',
    category: '电影人像',
    tags: ['人像', '电影光影', '胶片'],
    featured: 1,
    payload: {
      studio: 'image',
      prompt:
        '雨夜城市天桥上的电影感半身人像，柔和青色冷光与暖琥珀街灯双色轮廓光，细雨反光，柯达 500T 胶片颗粒质感，克制低饱和色彩，浅景深虚化背景，电影剧照构图。',
      ratio: '16:9',
      style: '杂志大片',
    },
  },
  {
    id: 'tpl-brand-launch-voiceover',
    kind: 'speech',
    slug: 'brand-launch-60s-voiceover',
    title: '60 秒品牌新品发布双人旁白剧本',
    summary: '预设「主讲人 + 品牌旁白」双角色段落、停顿节奏与情绪导演指令。',
    category: '品牌配音',
    tags: ['发布会', '双角色', '口播'],
    featured: 1,
    payload: {
      studio: 'speech',
      paragraphs: [
        {
          speaker: '品牌旁白',
          inputMode: 'intent',
          text: '用沉稳克制、富有空间感的语气开场：每一次创作的起点，往往只是一闪而过的微光。停顿半秒后温和推进：我们打造果冻AI，是为了让灵感从第一句话到最终成品，不再被繁琐工具割裂。',
        },
        {
          speaker: '主讲人',
          inputMode: 'intent',
          text: '语气明亮自信、节奏轻快：对话、生图、网页编程、工作流与多轨配音，现在全部汇聚在同一座工作台里。今天，一起把想法真正做出来。',
        },
      ],
    },
  },
  {
    id: 'tpl-prd-architect',
    kind: 'chat',
    slug: 'structured-prd-and-acceptance-kit',
    title: '深度需求拆解与验收清单模板',
    summary: '自动输出目标拆解、核心用户旅程、边界异常清单、里程碑与可观测验收标准。',
    category: '策划与研究',
    tags: ['产品规划', 'PRD', '工作流'],
    featured: 1,
    payload: {
      studio: 'chat',
      prompt:
        '请作为资深产品架构师，帮我围绕以下创意输出一份完整可落地的方案文档：\n1. 核心定位与目标用户画像\n2. 关键用户旅程与信息架构\n3. MVP 功能范围与 P0/P1/P2 优先级\n4. 风险清单与量化验收标准\n\n我的创意背景是：',
    },
  },
  {
    id: 'tpl-sdxl-product-workflow',
    kind: 'workflow',
    slug: 'sdxl-studio-lighting-pipeline',
    title: 'SDXL 商业棚拍出图标准管线',
    summary: '内置正向/负向提示词、分辨率参数节点与 KSampler 采样配置，开箱即用。',
    category: '图像工作流',
    tags: ['SDXL', 'ComfyUI', '棚拍'],
    featured: 1,
    payload: {
      studio: 'workflow',
      templateId: 'sdxl-txt2img',
    },
  },
  {
    id: 'tpl-editorial-tea-house',
    kind: 'image',
    slug: 'song-minimalist-tea-house',
    title: '宋式极简原木茶室 · 空间建筑摄影',
    summary: '宣纸格栅晨光、哑光石材与原木肌理，适合高端空间与品牌画册主图。',
    category: '空间美学',
    tags: ['建筑摄影', '宋式极简', '光影'],
    featured: 0,
    payload: {
      studio: 'image',
      prompt: '宋式极简原木茶室室内建筑摄影，宣纸格栅透入柔和晨光斜影，浅灰微水泥地面，一枝枯山水梅影，空气静谧通透，建筑杂志大片构图，35mm 移轴镜头。',
      ratio: '16:9',
      style: '新中式空间',
    },
  },
  {
    id: 'tpl-podcast-interview-script',
    kind: 'speech',
    slug: 'dual-host-podcast-opening',
    title: '深度对谈播客 · 双人开场与片头脚本',
    summary: '主持人 + 特邀嘉宾自然寒暄、金句抛砖与 0.5s 呼吸节奏标注。',
    category: '播客节目',
    tags: ['播客', '访谈', '双轨'],
    featured: 0,
    payload: {
      studio: 'speech',
      paragraphs: [
        { speaker: '主持人', inputMode: 'intent', text: '用温暖亲和的播客开场口吻：欢迎回到本期深度对谈。今天我们请到了一位把东方美学融入现代工具的设计总监。' },
        { speaker: '特邀嘉宾', inputMode: 'intent', text: '轻笑衔接，语气真诚松弛：很高兴来聊天，其实好工具就像好茶器，用起来顺手、看着安心，灵感自然就会留下来。' },
      ],
    },
  },
  {
    id: 'tpl-portrait-retouch-workflow',
    kind: 'workflow',
    slug: 'highres-portrait-upscale-pipeline',
    title: '商业视觉 4K 超分与细节精修管线',
    summary: '串联 4x-UltraSharp 超分模型与自然微锐化节点，一键输出印刷级高清成片。',
    category: '高清精修',
    tags: ['超分 4K', '精修', '印刷级'],
    featured: 0,
    payload: {
      studio: 'workflow',
      templateId: 'upscale-4k',
    },
  },
];

let migrated = false;

export function runMigrations() {
  if (migrated) return;
  migrated = true;

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations(
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      appliedAt TEXT NOT NULL
    );
  `);

  const applied = new Set(
    db
      .prepare('SELECT version FROM schema_migrations')
      .all()
      .map((r) => r.version),
  );

  const apply = (version, name, fn) => {
    if (applied.has(version)) return;
    db.exec('BEGIN IMMEDIATE');
    try {
      fn();
      db.prepare(
        'INSERT INTO schema_migrations(version, name, appliedAt) VALUES(?,?,?)',
      ).run(version, name, now());
      db.exec('COMMIT');
      applied.add(version);
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {}
      throw err;
    }
  };

  // v1: Multi-Tenant Workspaces & Ownership columns (strictly additive)
  apply(1, 'multi_tenant_workspaces_and_ownership', () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS workspaces(
        id TEXT PRIMARY KEY,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        ownerUserId TEXT NOT NULL,
        planId TEXT NOT NULL DEFAULT 'free',
        settingsJson TEXT NOT NULL DEFAULT '{}',
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS workspace_members(
        workspaceId TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        userId TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        joinedAt TEXT NOT NULL,
        PRIMARY KEY(workspaceId, userId)
      );
      CREATE INDEX IF NOT EXISTS workspace_members_user ON workspace_members(userId);
    `);

    addColumnIfMissing('projects', 'ownerUserId', 'TEXT');
    addColumnIfMissing('projects', 'workspaceId', 'TEXT');
    addColumnIfMissing('projects', 'category', "TEXT NOT NULL DEFAULT ''");
    addColumnIfMissing('projects', 'tagsJson', "TEXT NOT NULL DEFAULT '[]'");
    addColumnIfMissing('projects', 'description', "TEXT NOT NULL DEFAULT ''");
    addColumnIfMissing('projects', 'coverAssetId', 'TEXT');

    addColumnIfMissing('recovery_snapshots', 'ownerUserId', 'TEXT');
    addColumnIfMissing('recovery_snapshots', 'workspaceId', 'TEXT');

    addColumnIfMissing('workflow_library', 'ownerUserId', 'TEXT');
    addColumnIfMissing('workflow_library', 'workspaceId', 'TEXT');
    addColumnIfMissing(
      'workflow_library',
      'visibility',
      "TEXT NOT NULL DEFAULT 'workspace'",
    );

    if (hasTable('users')) {
      addColumnIfMissing('users', 'email', "TEXT NOT NULL DEFAULT ''");
      addColumnIfMissing('users', 'avatarUrl', "TEXT NOT NULL DEFAULT ''");
      addColumnIfMissing('users', 'bio', "TEXT NOT NULL DEFAULT ''");
      addColumnIfMissing(
        'users',
        'mustChangePassword',
        'INTEGER NOT NULL DEFAULT 0',
      );
      addColumnIfMissing('users', 'planId', "TEXT NOT NULL DEFAULT 'free'");
    }

    db.exec(`
      CREATE INDEX IF NOT EXISTS projects_owner ON projects(ownerUserId, updatedAt DESC);
      CREATE INDEX IF NOT EXISTS projects_workspace ON projects(workspaceId, updatedAt DESC);
    `);
  });

  // v2: Commercial Billing, Plans, Atomic Credit Ledger, Redemption & Invite Codes
  apply(2, 'billing_plans_and_credit_ledger', () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS plans(
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        tier TEXT NOT NULL,
        monthlyCredits INTEGER NOT NULL,
        dailyCreditCap INTEGER NOT NULL,
        maxConcurrentTasks INTEGER NOT NULL DEFAULT 3,
        maxStorageBytes INTEGER NOT NULL,
        allowByok INTEGER NOT NULL DEFAULT 0,
        priceCents INTEGER NOT NULL DEFAULT 0,
        featuresJson TEXT NOT NULL DEFAULT '[]',
        active INTEGER NOT NULL DEFAULT 1,
        sortOrder INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS quota_accounts(
        userId TEXT PRIMARY KEY,
        planId TEXT NOT NULL DEFAULT 'free',
        creditBalance INTEGER NOT NULL DEFAULT 500,
        reservedCredits INTEGER NOT NULL DEFAULT 0,
        dailyUsedCredits INTEGER NOT NULL DEFAULT 0,
        dailyResetDate TEXT NOT NULL,
        monthlyUsedCredits INTEGER NOT NULL DEFAULT 0,
        monthlyResetMonth TEXT NOT NULL,
        maxConcurrentTasks INTEGER NOT NULL DEFAULT 2,
        storageLimitBytes INTEGER NOT NULL DEFAULT 536870912,
        updatedAt TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS credit_ledger(
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        projectId TEXT,
        taskId TEXT,
        kind TEXT NOT NULL,
        amount INTEGER NOT NULL,
        balanceAfter INTEGER NOT NULL,
        status TEXT NOT NULL DEFAULT 'settled',
        reason TEXT NOT NULL DEFAULT '',
        metadataJson TEXT NOT NULL DEFAULT '{}',
        idempotencyKey TEXT UNIQUE,
        createdAt TEXT NOT NULL,
        settledAt TEXT
      );
      CREATE INDEX IF NOT EXISTS credit_ledger_user ON credit_ledger(userId, createdAt DESC);
      CREATE TABLE IF NOT EXISTS redemption_codes(
        code TEXT PRIMARY KEY,
        kind TEXT NOT NULL DEFAULT 'credits',
        credits INTEGER NOT NULL DEFAULT 0,
        planId TEXT,
        planDays INTEGER NOT NULL DEFAULT 30,
        maxUses INTEGER NOT NULL DEFAULT 1,
        usedCount INTEGER NOT NULL DEFAULT 0,
        expiresAt TEXT,
        createdBy TEXT,
        note TEXT NOT NULL DEFAULT '',
        disabled INTEGER NOT NULL DEFAULT 0,
        createdAt TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS redemption_claims(
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL REFERENCES redemption_codes(code) ON DELETE CASCADE,
        userId TEXT NOT NULL,
        claimedAt TEXT NOT NULL,
        UNIQUE(code, userId)
      );
      CREATE TABLE IF NOT EXISTS invite_codes(
        code TEXT PRIMARY KEY,
        maxUses INTEGER NOT NULL DEFAULT 1,
        usedCount INTEGER NOT NULL DEFAULT 0,
        bonusCredits INTEGER NOT NULL DEFAULT 500,
        expiresAt TEXT,
        createdBy TEXT,
        note TEXT NOT NULL DEFAULT '',
        disabled INTEGER NOT NULL DEFAULT 0,
        createdAt TEXT NOT NULL
      );
    `);

    const insertPlan = db.prepare(`
      INSERT OR IGNORE INTO plans(id, name, tier, monthlyCredits, dailyCreditCap, maxConcurrentTasks, maxStorageBytes, allowByok, priceCents, featuresJson, active, sortOrder)
      VALUES(?,?,?,?,?,?,?,?,?,?,1,?)
    `);
    for (const p of DEFAULT_PLANS) {
      insertPlan.run(
        p.id,
        p.name,
        p.tier,
        p.monthlyCredits,
        p.dailyCreditCap,
        p.maxConcurrentTasks,
        p.maxStorageBytes,
        p.allowByok,
        p.priceCents,
        JSON.stringify(p.features),
        p.sortOrder,
      );
    }
  });

  // v3: User Preferences, Onboarding Sync, Notifications & Support Tickets
  apply(3, 'preferences_notifications_and_support', () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS user_preferences(
        userId TEXT PRIMARY KEY,
        theme TEXT NOT NULL DEFAULT 'system',
        locale TEXT NOT NULL DEFAULT 'zh-CN',
        fontScale TEXT NOT NULL DEFAULT 'normal',
        reducedMotion TEXT NOT NULL DEFAULT 'system',
        sidebarCollapsed INTEGER NOT NULL DEFAULT 0,
        onboardingStateJson TEXT NOT NULL DEFAULT '{"completed":false,"skipped":false,"interests":[],"step":0}',
        studioPrefsJson TEXT NOT NULL DEFAULT '{}',
        shortcutsJson TEXT NOT NULL DEFAULT '{}',
        updatedAt TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS notifications(
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        kind TEXT NOT NULL DEFAULT 'info',
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        actionUrl TEXT NOT NULL DEFAULT '',
        readAt TEXT,
        createdAt TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS notifications_user ON notifications(userId, createdAt DESC);
      CREATE TABLE IF NOT EXISTS support_tickets(
        id TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'bug',
        priority TEXT NOT NULL DEFAULT 'normal',
        status TEXT NOT NULL DEFAULT 'open',
        subject TEXT NOT NULL,
        diagnosticsJson TEXT NOT NULL DEFAULT '{}',
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        closedAt TEXT
      );
      CREATE INDEX IF NOT EXISTS support_tickets_user ON support_tickets(userId, updatedAt DESC);
      CREATE TABLE IF NOT EXISTS support_ticket_messages(
        id TEXT PRIMARY KEY,
        ticketId TEXT NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
        authorId TEXT NOT NULL,
        authorName TEXT NOT NULL,
        authorRole TEXT NOT NULL DEFAULT 'user',
        body TEXT NOT NULL,
        createdAt TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS ticket_messages_ticket ON support_ticket_messages(ticketId, createdAt ASC);
    `);
  });

  // v4: Marketplace, Project Shares, Password Reset Tokens & Hourly Metrics
  apply(4, 'marketplace_sharing_and_observability', () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS marketplace_items(
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT '通用',
        tagsJson TEXT NOT NULL DEFAULT '[]',
        authorId TEXT,
        authorName TEXT NOT NULL DEFAULT '果冻AI 官方',
        coverUrl TEXT NOT NULL DEFAULT '',
        payloadJson TEXT NOT NULL DEFAULT '{}',
        featured INTEGER NOT NULL DEFAULT 0,
        remixCount INTEGER NOT NULL DEFAULT 0,
        visibility TEXT NOT NULL DEFAULT 'public',
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS marketplace_kind ON marketplace_items(kind, featured DESC, remixCount DESC);
      CREATE TABLE IF NOT EXISTS project_shares(
        id TEXT PRIMARY KEY,
        projectId TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        ownerUserId TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        scope TEXT NOT NULL DEFAULT 'preview',
        passcodeHash TEXT NOT NULL DEFAULT '',
        expiresAt TEXT,
        viewCount INTEGER NOT NULL DEFAULT 0,
        revokedAt TEXT,
        createdAt TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS project_shares_project ON project_shares(projectId, createdAt DESC);
      CREATE TABLE IF NOT EXISTS password_reset_tokens(
        tokenHash TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        expiresAt TEXT NOT NULL,
        usedAt TEXT,
        createdAt TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS metrics_hourly(
        bucket TEXT PRIMARY KEY,
        requests INTEGER NOT NULL DEFAULT 0,
        errors INTEGER NOT NULL DEFAULT 0,
        tasksCreated INTEGER NOT NULL DEFAULT 0,
        tasksDone INTEGER NOT NULL DEFAULT 0,
        tasksFailed INTEGER NOT NULL DEFAULT 0,
        creditsSettled INTEGER NOT NULL DEFAULT 0,
        activeUsersJson TEXT NOT NULL DEFAULT '[]',
        updatedAt TEXT NOT NULL
      );
    `);

    const ts = now();
    const ins = db.prepare(`
      INSERT OR IGNORE INTO marketplace_items(id, kind, slug, title, summary, category, tagsJson, authorId, authorName, coverUrl, payloadJson, featured, remixCount, visibility, createdAt, updatedAt)
      VALUES(?,?,?,?,?,?,?,NULL,'果冻AI 官方','',?,?,0,'public',?,?)
    `);
    for (const item of SEED_MARKETPLACE) {
      ins.run(
        item.id,
        item.kind,
        item.slug,
        item.title,
        item.summary,
        item.category,
        JSON.stringify(item.tags),
        JSON.stringify(item.payload),
        item.featured,
        ts,
        ts,
      );
    }
  });

  // v5: Infinite Moodboard Canvas + Personal Creative Activity Log
  apply(5, 'infinite_canvas_and_creative_analytics', () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS project_canvas(
        projectId TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
        nodesJson TEXT NOT NULL DEFAULT '[]',
        edgesJson TEXT NOT NULL DEFAULT '[]',
        viewportJson TEXT NOT NULL DEFAULT '{"x":0,"y":0,"zoom":1}',
        revision INTEGER NOT NULL DEFAULT 1,
        updatedAt TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS creative_activity(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        userId TEXT NOT NULL,
        projectId TEXT,
        studio TEXT NOT NULL,
        action TEXT NOT NULL,
        createdAt TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS creative_activity_user_time ON creative_activity(userId, createdAt DESC);
    `);
  });

  // v6: Plan expiration lifecycle on quota_accounts
  apply(6, 'quota_plan_expires_at', () => {
    addColumnIfMissing('quota_accounts', 'planExpiresAt', 'TEXT');
  });
}

/**
 * Ensures every existing user has a personal workspace and backfills legacy
 * unowned rows (projects, snapshots, workflows) to the primary admin owner.
 */
export function ensureTenantBackfill() {
  runMigrations();
  // Ensure additive ownership columns exist on tables created by modules imported after auth.mjs
  addColumnIfMissing('quota_accounts', 'planExpiresAt', 'TEXT');
  addColumnIfMissing('recovery_snapshots', 'ownerUserId', 'TEXT');
  addColumnIfMissing('recovery_snapshots', 'workspaceId', 'TEXT');
  addColumnIfMissing('workflow_library', 'ownerUserId', 'TEXT');
  addColumnIfMissing('workflow_library', 'workspaceId', 'TEXT');
  addColumnIfMissing(
    'workflow_library',
    'visibility',
    "TEXT NOT NULL DEFAULT 'workspace'",
  );
  if (!hasTable('users')) return;

  const users = db.prepare('SELECT id, username, displayName, role, planId FROM users ORDER BY rowid ASC').all();
  if (!users.length) return;

  const ts = now();
  const findWs = db.prepare('SELECT id FROM workspaces WHERE ownerUserId=? ORDER BY rowid ASC LIMIT 1');
  const insWs = db.prepare(
    'INSERT INTO workspaces(id, slug, name, ownerUserId, planId, settingsJson, createdAt, updatedAt) VALUES(?,?,?,?,?,?,?,?)',
  );
  const insMem = db.prepare(
    'INSERT OR IGNORE INTO workspace_members(workspaceId, userId, role, joinedAt) VALUES(?,?,?,?)',
  );

  let defaultAdmin = users.find((u) => u.role === 'admin') || users[0];
  let defaultWsId = null;

  for (const u of users) {
    let ws = findWs.get(u.id);
    if (!ws) {
      const wsId = randomUUID();
      const slug = `${u.username.replace(/[^a-z0-9-]/gi, '') || 'user'}-${wsId.slice(0, 6)}`;
      insWs.run(
        wsId,
        slug,
        `${u.displayName || u.username} 的空间`,
        u.id,
        u.planId || (u.role === 'admin' ? 'enterprise' : 'free'),
        '{}',
        ts,
        ts,
      );
      insMem.run(wsId, u.id, 'owner', ts);
      ws = { id: wsId };
    }
    if (u.id === defaultAdmin.id) defaultWsId = ws.id;
  }

  if (defaultAdmin && defaultWsId) {
    if (hasColumn('projects', 'ownerUserId')) {
      db.prepare(
        "UPDATE projects SET ownerUserId=?, workspaceId=? WHERE ownerUserId IS NULL OR ownerUserId=''",
      ).run(defaultAdmin.id, defaultWsId);
    }
    if (hasTable('recovery_snapshots') && hasColumn('recovery_snapshots', 'ownerUserId')) {
      db.prepare(
        `UPDATE recovery_snapshots
         SET ownerUserId = COALESCE((SELECT p.ownerUserId FROM projects p WHERE p.id = recovery_snapshots.projectId), ?),
             workspaceId = COALESCE((SELECT p.workspaceId FROM projects p WHERE p.id = recovery_snapshots.projectId), ?)
         WHERE ownerUserId IS NULL OR ownerUserId=''`,
      ).run(defaultAdmin.id, defaultWsId);
    }
    if (hasTable('workflow_library') && hasColumn('workflow_library', 'ownerUserId')) {
      db.prepare(
        "UPDATE workflow_library SET ownerUserId=?, workspaceId=? WHERE ownerUserId IS NULL OR ownerUserId=''",
      ).run(defaultAdmin.id, defaultWsId);
    }
  }

  // Idempotently seed any newly added flagship marketplace templates & starter files
  if (hasTable('marketplace_items')) {
    const insTpl = db.prepare(
      `INSERT OR IGNORE INTO marketplace_items(id, kind, slug, title, summary, category, tagsJson, payloadJson, coverUrl, authorId, authorName, visibility, featured, remixCount, createdAt, updatedAt)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    );
    const updPayload = db.prepare(
      "UPDATE marketplace_items SET payloadJson=?, summary=?, updatedAt=? WHERE id=? AND authorId=''",
    );
    for (const item of SEED_MARKETPLACE) {
      insTpl.run(
        item.id,
        item.kind,
        item.slug,
        item.title,
        item.summary,
        item.category,
        JSON.stringify(item.tags),
        JSON.stringify(item.payload),
        '',
        '',
        '果冻AI 官方',
        'public',
        item.featured ? 1 : 0,
        0,
        ts,
        ts,
      );
      if (item.payload?.starterFiles) {
        updPayload.run(JSON.stringify(item.payload), item.summary, ts, item.id);
      }
    }
    db.prepare("UPDATE marketplace_items SET authorName='果冻AI 官方' WHERE authorName='模枢官方'").run();
  }
}

export function getMigrationStatus() {
  runMigrations();
  return db
    .prepare('SELECT version, name, appliedAt FROM schema_migrations ORDER BY version ASC')
    .all();
}
