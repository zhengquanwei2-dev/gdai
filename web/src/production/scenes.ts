import type { Brief } from './art';
import type { ShowcaseKind } from '../showcase/catalog';

type Scene = {
  label: string;
  kind: ShowcaseKind;
  example: string;
  action: string;
  color: string;
  targets: string[];
};

export const scenes: Record<string, Scene> = {
  social: {
    label: '社媒图文', kind: 'social', example: '一周的阳台日记', action: '读完整篇', color: '#196452',
    targets: ['copy', 'social', 'feed', 'story', 'page'],
  },
  travel: {
    label: '旅行手记', kind: 'social', example: '海边的慢车旅行', action: '展开行程', color: '#2b627a',
    targets: ['copy', 'social', 'script', 'feed', 'wide', 'page'],
  },
  personal: {
    label: '个人视觉', kind: 'design', example: '林夏的影像集', action: '查看作品介绍', color: '#775048',
    targets: ['copy', 'square', 'feed', 'wide', 'page'],
  },
  event: {
    label: '活动邀请', kind: 'site', example: '松林露天放映会', action: '查看活动安排', color: '#8b4a5d',
    targets: ['copy', 'social', 'script', 'square', 'story', 'page'],
  },
  story: {
    label: '有声故事', kind: 'audio', example: '一封寄到月亮的信', action: '读故事', color: '#594c85',
    targets: ['copy', 'script', 'feed', 'page'],
  },
  site: {
    label: '互动网页', kind: 'site', example: '周末聚餐投票', action: '展开详情', color: '#345944',
    targets: ['copy', 'wide', 'page'],
  },
  game: {
    label: '网页小游戏', kind: 'game', example: '节奏挑战', action: '开始挑战', color: '#5d4873',
    targets: ['copy', 'social', 'square', 'page'],
  },
  campaign: {
    label: '门店上新', kind: 'campaign', example: '桂花乌龙', action: '查看详情', color: '#26534b',
    targets: ['copy', 'social', 'script', 'square', 'feed', 'story', 'wide', 'page'],
  },
};

export function sceneFor(input: Partial<Brief>) {
  if (input.scene && Object.hasOwn(scenes, input.scene)) return input.scene;
  if (['train-window', 'coastal-diary'].includes(input.templateId || '')) return 'travel';
  if (input.templateId === 'opening-invite') return 'event';
  if (!input.templateId) {
    const prompt = input.prompt || '';
    if (/门店|上新|新品|[¥￥]|\d\s*元/.test(prompt)) return 'campaign';
    if (/旅行|旅游|出游|游记|旅拍|行程|攻略/.test(prompt)) return 'travel';
    if (/个人主页|个人名片|个人介绍|个人视觉|作品集|头像|肖像/.test(prompt)) return 'personal';
    if (/有声|故事|配音|睡前|童话|旁白/.test(prompt)) return 'story';
    if (/邀请|活动|派对|生日|婚礼|毕业|聚会|聚餐|音乐会|见面会|读书会/.test(prompt)) return 'event';
    if (/社媒|小红书|朋友圈|社交平台|图文笔记/.test(prompt)) return 'social';
    if (/小游戏|玩游戏/.test(prompt)) return 'game';
    if (/网页|网站|落地页/.test(prompt)) return 'site';
  }
  if (input.kind === 'audio') return 'story';
  if (input.kind === 'design') return 'personal';
  if (input.kind && Object.hasOwn(scenes, input.kind)) return input.kind;
  return 'campaign';
}

export function sceneCopy(b: Brief) {
  const { title, person, place, date } = b;
  const by = person || b.brand;
  const where = place ? `在${place}` : '';
  const when = date ? `${date}，` : '';
  const tag = '#' + title.replace(/\s+/g, '');
  const info = [date, place, b.price].filter(Boolean).join(' · ');
  let intro = '';
  let opener = '';
  let ending = '';
  switch (b.scene) {
    case 'social':
      intro = `${when}${by || '我'}${where}记录下了这段「${title}」。把喜欢的瞬间留在这里，分享给${b.audience || '你'}。`;
      opener = '今天，想和你分享一件小事。';
      ending = '你也有这样的瞬间吗？';
      break;
    case 'travel':
      intro = `${when}${person ? `和${person}一起` : ''}${where || '沿途'}慢慢走。把「${title}」里值得停留的片刻，收进这篇手记。`;
      opener = `跟我去${place || '旅行'}吧。`;
      ending = '下一站，你会想去哪里？';
      break;
    case 'personal':
      intro = `${by ? `你好，我是${by}。` : ''}这是我的作品「${title}」${place ? `，创作于${place}` : ''}。欢迎从这组画面认识我。`;
      opener = `关于「${title}」，我想从第一张画面说起。`;
      ending = '谢谢你来看我的作品。';
      break;
    case 'event':
      intro = `${by ? by + '诚邀' : '邀请'}${b.audience || '你'}参加「${title}」。${info ? `${info}，我们见！` : '期待与你相见！'}`;
      opener = '给你留了一个位置。';
      ending = '把这张邀请函分享给同行的朋友吧。';
      break;
    case 'story':
      intro = `《${title}》\n${when}${person || '故事的主人公'}${where || '在窗边'}听见了一声轻轻的敲门声。门外放着一封写给明天的信。`;
      opener = '闭上眼睛，故事开始了。';
      ending = '如果是你，会在信里写下什么？';
      break;
    case 'game':
      intro = `来玩一局「${title}」${person ? `，和${person}比一比` : ''}！`;
      opener = '准备好了吗？';
      ending = '轮到你来挑战了。';
      break;
    case 'site':
      intro = [by, title, info].filter(Boolean).join(' · ');
      opener = `打开「${title}」，一起看看吧。`;
      ending = b.action;
      break;
    default:
      return null;
  }
  const body = b.copy.trim() || intro;
  const details = b.items.trim().split('\n').filter(Boolean);
  const list = b.scene === 'travel' ? details.join(' → ') : '';
  return {
    copy: body,
    social: [`朋友圈｜${body}`, list, '', `图文笔记｜${title}`, opener, body, ending, tag].join('\n'),
    script: [opener, body, list, ending].filter(Boolean).join('\n'),
  };
}
