import { useMemo, useState } from 'react';
import { Check, CircleHelp, ClipboardCheck, Lightbulb, ListChecks, WandSparkles } from 'lucide-react';
import type { QuickMode } from '../production/quickDraft';
import { Modal } from '../ui/Modal';
import { OrbPreferencesDialog } from '../orb/OrbPreferencesPanel';

const modeNames: Record<QuickMode, string> = {
  suite: '一套完整作品', poster: '海报', text: '图文内容', speech: '配音稿', page: '网页',
};
const checks = [
  { id: 'audience', label: '受众', pattern: /面向|适合|给.{0,8}(?:看|用|的)|受众|用户|顾客/ },
  { id: 'style', label: '风格', pattern: /风格|简约|温暖|活泼|正式|复古|清新|高级/ },
  { id: 'details', label: '关键信息', pattern: /时间|日期|地点|地址|价格|电话|链接|尺寸|比例/ },
  { id: 'goal', label: '希望用户做什么', pattern: /预约|报名|购买|关注|联系|体验|参加|下载|行动/ },
];

export default function HomeAssistant({ open, prompt, hasImage, mode, onClose, onApply }: {
  prompt: string;
  hasImage: boolean;
  mode: QuickMode;
  open: boolean;
  onClose: () => void;
  onApply: (value: string) => void;
}) {
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const missing = useMemo(() => {
    const text = prompt.trim();
    return checks.filter((item) => !item.pattern.test(text)).map((item) => item.label);
  }, [prompt]);
  const improved = useMemo(() => {
    const text = prompt.trim();
    if (!text) return `请帮我制作一份${modeNames[mode]}。\n\n希望呈现的内容：\n适合的人群：\n风格或语气：\n需要出现的时间、地点或其他信息：\n希望看到作品的人做什么：\n\n信息不完整的部分请留空提示我补充，不要自行编造。`;
    if (missing.length === 0) return text;
    const fields = missing.map((field) => `${field}：`).join('\n');
    return `${text}\n\n请继续完善这些信息：\n${fields}\n\n只使用我提供的事实，缺失内容先留空让我确认。`;
  }, [mode, missing, prompt]);
  const reviewText = prompt.trim()
    ? missing.length
      ? `已有创作方向。补充${missing.join('、')}会让成品更贴近预期。${hasImage ? '参考图会一并带入试做。' : ''}`
      : `描述已经包含主要信息，可以直接开始${modeNames[mode]}。${hasImage ? '参考图会一并带入试做。' : ''}`
    : `先写下主题或上传一张参考图，我可以帮你检查还缺哪些信息。当前选择的是${modeNames[mode]}。`;

  return <>
    <Modal open={open} onOpenChange={(open) => !open && onClose()} title="小果冻创作助手"
      description="先检查需求，再决定要不要补充。这里的整理建议不会消耗积分。" wide>
      <div className="gd-assistant-body">
        <div className="gd-assistant-status">
          <div className="gd-assistant-icon"><ClipboardCheck size={21} /></div>
          <div><strong>创作需求检查</strong><p>{reviewText}</p></div>
        </div>
        <div className="gd-assistant-checks" role="group" aria-label="需求细节检查">
          {checks.map((item) => {
            const complete = prompt.trim() ? item.pattern.test(prompt) : false;
            return <span key={item.id} data-complete={complete}>
              {complete ? <Check size={14} /> : <CircleHelp size={14} />}{item.label}
            </span>;
          })}
        </div>
        <div className="gd-assistant-suggestion">
          <div className="gd-assistant-suggestion-title"><Lightbulb size={17} /><strong>补充建议</strong></div>
          <p>{missing.length ? `可补充${missing.join('、')}。不确定的内容可以先留空，完成后再确认。` : '关键信息已比较完整，预览后可以再调整文字、比例和配色。'}</p>
          <div className="gd-assistant-actions">
            <button type="button" onClick={() => { onApply(improved); setCopied(true); }}>
              {copied ? <Check size={16} /> : <WandSparkles size={16} />}
              {copied ? '已放入创作框' : '补齐检查清单'}
            </button>
            {prompt.trim() && <button type="button" onClick={() => onApply(prompt.trim())}>
              <ListChecks size={16} />使用原描述
            </button>}
          </div>
        </div>
        <button type="button" className="gd-assistant-settings" onClick={() => setPreferencesOpen(true)}>
          设置小果冻的表情、动作和出现频率
        </button>
      </div>
    </Modal>
    <OrbPreferencesDialog open={preferencesOpen} onOpenChange={setPreferencesOpen} />
  </>;
}
