export const showcaseCategories = [
  { id: 'campaign', label: '品牌上新', short: '发布', color: '#234b3e' },
  { id: 'social', label: '社媒内容', short: '社媒', color: '#763b4c' },
  { id: 'design', label: '视觉设计', short: '视觉', color: '#674338' },
  { id: 'audio', label: '配音故事', short: '配音', color: '#31566b' },
  { id: 'site', label: '互动网页', short: '网页', color: '#345944' },
  { id: 'game', label: '网页小游戏', short: '游戏', color: '#5d4873' },
] as const;

export type ShowcaseKind = (typeof showcaseCategories)[number]['id'];

export interface ShowcaseSeed {
  title: string;
  prompt: string;
  templateId: string;
  price?: string;
  date?: string;
  brand?: string;
  kind?: string;
  caseIntro?: string;
  brandColor?: string;
  cta?: string;
  items?: string[];
}

type Sample = readonly [
  id: string,
  kind: ShowcaseKind,
  title: string,
  brand: string,
  description: string,
  action: string,
  interaction: string,
  motif: string,
  palette: readonly [string, string],
  copy: readonly [string, string, string],
  price?: string,
  date?: string,
];

const samples: readonly Sample[] = [
  [
    'guyu-tea',
    'campaign',
    '谷雨冷萃',
    '白露制茶',
    '一款冷萃茶的发布手册，可预览主图、卖点和订购摘要。',
    '选一款茶',
    'tea',
    '谷',
    ['#e8e6d5', '#315c46'],
    ['山野乌龙', '白桃茉莉', '桂花红茶'],
    '36',
    '04-19',
  ],
  [
    'flower-class',
    'campaign',
    '周末花艺课',
    '枝间花房',
    '跟花艺师学做一束自然风手捧花。花材和工具都已备好，课后带走自己的作品。',
    '查看课程安排',
    'bouquet',
    '花',
    ['#f3e3e6', '#76394f'],
    [
      '从当季的花里挑一朵主花，配上两种不同质感的绿叶。',
      '一边转动花束，一边斜放花枝，给每朵花留出舒展的空间。',
      '修齐花脚，叠好雾面纸，再用一条丝带收尾。',
    ],
    '168',
    '周六 14:00',
  ],
  [
    'window-light',
    'campaign',
    '窗间微光',
    '廊下灯具',
    '为可调光桌灯制作发布页，试听三种灯光场景。',
    '切换灯光',
    'lamp',
    '光',
    ['#f1dfb9', '#8c4f27'],
    ['晨光 4500K', '阅读 3500K', '夜灯 2700K'],
    '289',
    '05-04',
  ],
  [
    'hillside-coffee',
    'campaign',
    '半山咖啡周',
    '半山烘焙社',
    '一份咖啡上新企划，按风味挑选豆单并核对搭配。',
    '浏览咖啡豆',
    'coffee',
    '豆',
    ['#edcebc', '#7c4531'],
    ['柑橘 · 浅烘', '榛果 · 中烘', '可可 · 深烘'],
    '48',
    '06-06',
  ],
  [
    'harbor-market',
    'campaign',
    '潮汐手作集',
    '港口手作社',
    '为市集准备可切换的活动安排和入场卡。',
    '看摊位日程',
    'market',
    '集',
    ['#ebdfbd', '#765d31'],
    ['10:00 开摊', '14:00 纸艺课', '17:00 海边合影'],
    '25',
    '06-15',
  ],
  [
    'north-wind',
    'campaign',
    '北风徒步包',
    '坡地制造',
    '对比一天轻装和两日露营的装备清单。',
    '选择行程',
    'pack',
    '山',
    ['#dce6d3', '#49613e'],
    ['半日城市线', '一日野径线', '两日露营线'],
    '329',
    '09-08',
  ],
  [
    'song-kitchen',
    'social',
    '一周宋式食记',
    '小灶食帖',
    '把一份菜谱排成可逐页预览的社媒图文。',
    '翻食记',
    'recipe',
    '食',
    ['#efd4c4', '#834e3c'],
    ['准备豆腐、春笋与鲜香菇', '清水煨开，笋丝最后下锅', '盛碗前撒青葱和烤芝麻'],
  ],
  [
    'new-talent',
    'social',
    '非典型实习日',
    '石阶编辑部',
    '为生活栏目准备三种口吻的开场文案。',
    '切换口吻',
    'voice',
    '言',
    ['#f3ddeb', '#783b58'],
    ['一封写给刚入行的信', '今天从清理旧档案开始', '当新人也是一种优势'],
  ],
  [
    'train-window',
    'social',
    '两日慢车旅行',
    '缓行笔记',
    '按晨、午、晚重新安排一则慢旅行图文。',
    '排旅行顺序',
    'itinerary',
    '行',
    ['#e3e1f1', '#605182'],
    ['清晨过站，记录站牌', '午后沿河散步', '黄昏乘上返程车'],
  ],
  [
    'book-notes',
    'social',
    '给夜读者的书签',
    '晚窗读书会',
    '选择分享角度，生成短评卡和标签。',
    '选一个分享角度',
    'book',
    '书',
    ['#f1e3cf', '#705238'],
    ['适合一口气读完', '适合画线再重读', '适合和朋友讨论'],
  ],
  [
    'city-one-minute',
    'social',
    '一分钟读旧城',
    '走巷记录',
    '在短视频脚本里切换镜头并查看每段字幕。',
    '看脚本分镜',
    'shot',
    '巷',
    ['#e8d9cf', '#784b36'],
    ['00–08 秒：砖墙上还留着蓝色门牌', '08–34 秒：街坊讲老店从前的位置', '34–60 秒：天色将暗，巷子开始亮灯'],
  ],
  [
    'ink-posters',
    'design',
    '纸上山河',
    '见山展室',
    '替一场小展览试排三个海报比例。',
    '试海报尺寸',
    'ratio',
    '墨',
    ['#e3e5d7', '#454f3c'],
    ['展览竖版', '方形邀请卡', '横版长廊屏'],
  ],
  [
    'palette-album',
    'design',
    '岩色配方',
    '七屿色彩',
    '从三枚自然色板中点选一枚并复制色值。',
    '挑选颜色',
    'palette',
    '色',
    ['#f0dac4', '#84503e'],
    ['岩锈红', '雨后岩', '溪苔绿'],
  ],
  [
    'book-cover',
    'design',
    '落日书脊',
    '西窗出版',
    '试两种标题排版和一款极简封面。',
    '换封面排版',
    'cover',
    '页',
    ['#ead9c4', '#9a5435'],
    ['竖排书名', '大字居中', '左侧小字'],
  ],
  [
    'tea-label',
    'design',
    '纸封茶标',
    '含章茶铺',
    '切换茶标纸张并比较版面。',
    '试标签纸材',
    'label',
    '签',
    ['#eadebd', '#725d38'],
    ['米白棉纸', '褐色牛皮纸', '青灰纤维纸'],
  ],
  [
    'gallery-wall',
    'design',
    '云窗影像墙',
    '云窗暗房',
    '调换照片卡的展示顺序并检查排版。',
    '重排展墙',
    'arrange',
    '影',
    ['#dce4df', '#466052'],
    ['晨市灯影', '楼梯尽头', '北岸雾线'],
  ],
  [
    'opening-invite',
    'audio',
    '有声开业邀请函',
    '窗边茶室',
    '梧桐路 18 号，推开蓝色木门，来参加我们的第一场茶会。',
    '播放欢迎词',
    'welcome',
    '茶',
    ['#deebef', '#28516a'],
    [
      '把忙碌留在门外，进来喝杯茶吧。',
      '我们备好了新鲜出炉的点心，也为你留了靠窗的位置。',
      '带上朋友，一起来参加我们的开业茶会。',
    ],
    '',
    '周日 15:00',
  ],
  [
    'rain-tales',
    'audio',
    '檐下等雨',
    '檐雨剧场',
    '一个有三段旁白的雨夜故事，用设备语音试听。',
    '试听雨夜旁白',
    'rain',
    '雨',
    ['#d7e9eb', '#3d6272'],
    [
      '雨刚下时，屋檐滴落的第一声特别轻。',
      '钟响过九下，她把信放在门边。',
      '雨停了，信封的红色印记在晨光里慢慢醒来。',
    ],
  ],
  [
    'interview-room',
    'audio',
    '在场双人访谈',
    '人间放映室',
    '对照主持人与嘉宾的台词，按角色试听。',
    '试听角色台词',
    'dialogue',
    '声',
    ['#deddef', '#564e8b'],
    [
      '主持人：如果重来一次，你还会开这家小店吗？',
      '嘉宾：会，只是我会早点请隔壁帮我试第一杯茶。',
      '主持人：我们把这杯迟到的茶留给听众。',
    ],
  ],
  [
    'city-audio-guide',
    'audio',
    '城市光线导览',
    '步行美术馆',
    '为城市漫游准备三个可跳转的音频站点。',
    '选择导览站',
    'guide',
    '站',
    ['#d9e2eb', '#446597'],
    [
      '第一站，正前方旧仓库窗格折进一道晨光。',
      '第二站，沿石阶向下可听见墙后的溪水。',
      '第三站，在这面磨旧的铜墙前停一停。',
    ],
  ],
  [
    'sleep-tide',
    'audio',
    '潮汐来信',
    '潮线广播',
    '选择朗读语速，试听轻声版海边故事。',
    '调整旁白语速',
    'tempo',
    '潮',
    ['#d6e7e9', '#466a74'],
    [
      '海退得很慢，像在把一封长信收回去。',
      '船把灯留在海面，自己在岸边睡着了。',
      '我把风声折起来，放在今晚的枕头边。',
    ],
  ],
  [
    'foley-lab',
    'audio',
    '三声场配乐练习',
    '回响录音棚',
    '试听原创合成的提示音，比较高低声部。',
    '播放合成音色',
    'tone',
    '律',
    ['#e3e3f3', '#625692'],
    ['清晨上行', '傍晚回落', '夜场双音'],
  ],
  [
    'porcelain-portfolio',
    'site',
    '东方雅瓷作品集',
    '见素设计',
    '一个可按门类筛选的设计师作品网页。',
    '筛选作品',
    'portfolio',
    '瓷',
    ['#d8e5d7', '#3b6450'],
    ['视觉：春岭茶册', '网页：野渡小站', '策划：临河市集'],
  ],
  [
    'open-study',
    'site',
    '南窗自习室',
    '南窗工作室',
    '可切换专注、短休与清空的小型计时器。',
    '试用专注计时',
    'focus',
    '静',
    ['#e0e6cf', '#506b3e'],
    ['专注 25 分钟', '短休 5 分钟', '体验 15 秒'],
  ],
  [
    'wild-flower-rsvp',
    'site',
    '野花来信邀请函',
    '野花见面局',
    '填写一份本地活动回执，预览邀请卡。',
    '填写试听回执',
    'rsvp',
    '帖',
    ['#f2dcdc', '#894c56'],
    ['线上围观', '到场参加', '下次通知我'],
    '',
    '06-20',
  ],
  [
    'seed-library',
    'site',
    '街角种子书馆',
    '种子通讯',
    '即时搜索小小种子目录，查看季节提示。',
    '搜索种子目录',
    'search',
    '芽',
    ['#e4e5c7', '#626938'],
    ['罗勒：春季育苗', '向日葵：春夏播种', '甜豌豆：秋播越冬'],
  ],
  [
    'cloud-memo',
    'site',
    '云边旅途备忘录',
    '远野事务所',
    '勾选旅途中要准备的事项，查看完成进度。',
    '勾一份行前清单',
    'checklist',
    '记',
    ['#dce8e8', '#3b6469'],
    ['下载离线交通图', '携带雨具和水杯', '备份住宿电话'],
  ],
  [
    'dew-garden',
    'game',
    '晨露合声',
    '果冻小游戏',
    '按顺序唤醒叶、雨、风三声，听见花园开场。',
    '开始顺序挑战',
    'sequence',
    '露',
    ['#e4e9c8', '#58683c'],
    ['叶', '雨', '风'],
  ],
  [
    'island-courier',
    'game',
    '离岛信差',
    '果冻小游戏',
    '根据提示找到下一座岛，将一封信送过海湾。',
    '开始送信',
    'route',
    '屿',
    ['#dce6ec', '#42627e'],
    ['北灯岛', '红礁岛', '白帆岛'],
  ],
  [
    'lantern-pair',
    'game',
    '巷口对灯',
    '果冻小游戏',
    '翻开六盏原创灯牌，配出三对店招。',
    '翻灯找图案',
    'pairs',
    '灯',
    ['#efdcc2', '#805d38'],
    ['鲤', '竹', '月'],
  ],
  [
    'bridge-budget',
    'game',
    '松鼠修桥',
    '果冻小游戏',
    '在有限预算内选择材料，刚好填满桥的承重槽。',
    '试配桥料',
    'budget',
    '桥',
    ['#e5dfcb', '#6a5d3b'],
    ['细竹', '松板', '石扣'],
  ],
  [
    'constellation-note',
    'game',
    '抄星电报',
    '果冻小游戏',
    '辨认星图代码，用三枚短语解锁星台留言。',
    '解锁星台留言',
    'code',
    '星',
    ['#dddaf1', '#5d4d87'],
    ['月', '潮', '星'],
  ],
];

export interface ShowcaseCase {
  id: string;
  kind: ShowcaseKind;
  title: string;
  description: string;
  action: string;
  interaction: string;
  motif: string;
  palette: readonly [string, string];
  copy: readonly [string, string, string];
  seed: ShowcaseSeed;
}

export const showcaseCases: readonly ShowcaseCase[] = samples.map(
  ([id, kind, title, brand, description, action, interaction, motif, palette, copy, price, date]) => ({
    id,
    kind,
    title,
    description,
    action,
    interaction,
    motif,
    palette,
    copy,
    seed: { title, templateId: id, kind, brand, price, date, prompt: description },
  }),
);

export function getShowcaseCase(templateId: string) {
  return showcaseCases.find((item) => item.id === templateId);
}

export function describeShowcaseSeed(seed: ShowcaseSeed) {
  const sample = getShowcaseCase(seed.templateId);
  const fields = [
    seed.brand && `品牌 ${seed.brand}`,
    seed.price && `参考价 ¥${seed.price}`,
    seed.date && `日期 ${seed.date}`,
  ];
  return [
    `以「${seed.title}」为主题，制作可编辑的${sample ? showcaseCategories.find((item) => item.id === sample.kind)?.label || '原创' : '原创'}作品。`,
    fields.filter(Boolean).join('，'),
    seed.caseIntro || seed.prompt,
    seed.items?.filter(Boolean).join('\n'),
    sample ? `案例交互是「${sample.action}」，可继续编辑或替换示例内容。` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function trackShowcase(
  templateId: string,
  event: 'view' | 'edit' | 'start' | 'download' | 'continue',
) {
  let visitor = '',
    source = 'direct';
  try {
    const key = 'gdai:showcase:visitor';
    visitor = localStorage.getItem(key) || crypto.randomUUID();
    localStorage.setItem(key, visitor);
    const campaign = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
    source = campaign || sessionStorage.getItem('gdai:showcase:source') || 'direct';
    if (!['wechat', 'xiaohongshu', 'douyin', 'share', 'direct'].includes(source)) source = 'other';
    sessionStorage.setItem('gdai:showcase:source', source);
  } catch {
    /* Counting an action also works with browser storage disabled. */
  }
  const device = window.innerWidth <= 820 ? 'phone' : 'desktop';
  void fetch('/api/public/showcase/event', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ templateId, event, visitor, device, source }),
    keepalive: true,
  }).catch(() => {});
}
