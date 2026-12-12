import { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import { playChime, speakText, stopSpeech } from '../core/sound';
import { CloverStarLoader } from '../ui/CloverStarLoader';
import { Modal } from '../ui/Modal';
import { Button, Switch } from '../ui/Primitives';
import { OrbFigure, useOrbSdk } from './OrbFigure';
import { useOrbSyncStatus } from './OrbPreferencesSync';
import type { InlineOrbElement } from './orbBridge';
import { useOrbReduced } from './orbMotion';
import { DEFAULT_ORB_PREFS, EXPRESSION_SECONDS, useOrbPrefs } from './orbPrefs';
import type { OrbActionId } from './orbTypes';
import './orb.css';

const appearances = { home: '仅首页', low: '低', medium: '中', high: '高' };
const occasions = {
  home: '仅在首页出现',
  low: '有事项需要处理时出现',
  medium: '任务完成或需要处理时出现',
  high: '进入工作室、开始任务、完成或需要处理时出现',
};
const frequencies = { off: '关', low: '低', medium: '中', high: '高' };
const amplitudes = { gentle: '轻柔', medium: '适中', lively: '活泼' };
const mouths = { minimal: '极简微弧', cute: '灵动可爱', wave: '声波律动', none: '纯净无嘴' };
const syncLabels = { local: '保存在本机', saving: '同步中…', synced: '已同步至账号', pending: '已在本机保存，等待同步' };
const panels = { appearance: '形象偏好', preview: '表情与动作', audio: '声音' };
const samples: [OrbActionId, string, string][] = [
  ['wink', '俏皮眨眼', '嗨～'], ['love', '心动比心', '灵感满满'], ['laugh', '捧腹大笑', '哈哈哈～'],
  ['curious', '歪头疑惑', '嗯？这是什么'], ['shy', '害羞躲闪', '有点害羞'], ['sneeze', '打个喷嚏', '阿嚏！'],
  ['cool', '墨镜大佬', '稳稳拿捏'], ['smug', '小得意', '交给我吧'], ['surprise', '惊喜', '哇！'],
  ['bored', '发呆', '想点什么好呢'], ['sleep', '打个盹', '呼…'], ['bow', '鞠躬', '谢谢你'],
  ['paint', '挥毫绘画', '挥毫作画中～'], ['code', '专注编程', '全速写代码中…'], ['mail', '飞鸽发信', '消息已飞出！'],
  ['notify', '铃铛提醒', '叮咚，有新提醒～'], ['search', '放大检索', '仔细找一找…'], ['upload', '云端传输', '同步中…'],
  ['sparkle', '灵光一闪', '有新灵感！'], ['magic', '时空跃迁', '星环启动！'], ['music', '律动派对', '跟着节奏～'],
  ['celebrate', '烟花盛典', '太棒啦！'], ['bounce', '弹跳', '出发！'], ['dizzy', '晕头转向', '转晕啦'],
  ['waiting-bloom', '繁花推演', '推演中…'], ['waiting-spin', '旋转等待', '构思中…'],
  ['waiting-cross', '交错等待', '整理中…'], ['waiting-wave', '波浪等待', '思考中…'],
];

function Choices<T extends string>({ label, value, labels, onChange, detail }: {
  label: string;
  value: T;
  labels: Record<T, string>;
  onChange: (next: T) => void;
  detail?: string;
}) {
  return (
    <div className="gd-orb-setting" role="group" aria-label={label}>
      <div className="gd-orb-setting-line">
        <strong>{label}</strong>
        <div className="gd-orb-options">
          {(Object.keys(labels) as T[]).map(id => (
            <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>{labels[id]}</button>
          ))}
        </div>
      </div>
      {detail && <span className="ms-hint">{detail}</span>}
    </div>
  );
}

const speechId = 'orb-voice-preview';

function SoundSettings() {
  const [prefs, update] = useOrbPrefs();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [playing, setPlaying] = useState(false);
  const [message, setMessage] = useState('');
  const speech = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  useEffect(() => {
    if (!speech) return;
    const refresh = () => setVoices(speech.getVoices().slice().sort((a, b) =>
      Number(b.lang.startsWith('zh')) - Number(a.lang.startsWith('zh'))));
    refresh();
    speech.addEventListener('voiceschanged', refresh);
    return () => {
      speech.removeEventListener('voiceschanged', refresh);
      stopSpeech(speechId);
    };
  }, [speech]);

  const previewVoice = () => {
    if (playing) {
      stopSpeech(speechId);
      return;
    }
    const end = () => setPlaying(false);
    const error = () => {
      end();
      setMessage('语音试听失败，请换一种音色重试。');
    };
    setMessage('');
    setPlaying(true);
    if (!speakText('你好，我是小果冻。你的作品已经完成啦！', {
      id: speechId, title: '小果冻语音试听', lang: 'zh-CN', voiceName: prefs.voiceName,
      rate: prefs.voiceRate, onEnd: end, onError: error, onStop: end,
    })) error();
  };

  return (
    <div className="gd-orb-settings">
      <Switch label="提示音效" checked={prefs.soundEnabled} onCheckedChange={soundEnabled => {
        update({ soundEnabled });
        if (soundEnabled) playChime('switch');
      }} />
      <label className="gd-orb-slider">
        音量
        <input type="range" min={0} max={100} step={1} value={Math.round(prefs.soundVolume * 100)}
          onChange={event => update({ soundVolume: event.target.valueAsNumber / 100 })} />
        <output>{Math.round(prefs.soundVolume * 100)}%</output>
      </label>
      <div className="gd-orb-samples">
        {([['create', '创建'], ['complete', '完成'], ['reminder', '提醒'], ['favorite', '收藏'], ['error', '错误'], ['delivery', '交付']] as const)
          .map(([cue, label]) => (
            <Button key={cue} size="sm" disabled={!prefs.soundEnabled || !prefs.soundVolume} onClick={() => playChime(cue)}>
              <Volume2 size={14} /> {label}
            </Button>
          ))}
      </div>
      <Switch label="语音播报" description={speech ? '播报任务完成和待处理提醒' : '当前浏览器暂不支持语音播报'}
        checked={prefs.voiceEnabled} disabled={!speech} onCheckedChange={voiceEnabled => {
          if (!voiceEnabled) stopSpeech(speechId);
          update({ voiceEnabled });
        }} />
      <label className="gd-orb-slider">
        音色
        <select className="ms-select" value={prefs.voiceName} disabled={!speech}
          onChange={event => update({ voiceName: event.target.value })}>
          <option value="">系统默认</option>
          {prefs.voiceName && !voices.some(voice => voice.name === prefs.voiceName) &&
            <option value={prefs.voiceName}>本机使用系统默认音色</option>}
          {voices.map(voice => <option key={voice.voiceURI} value={voice.name}>{voice.name} · {voice.lang}</option>)}
        </select>
      </label>
      <label className="gd-orb-slider">
        语速
        <input type="range" min={0.5} max={2} step={0.1} value={prefs.voiceRate} disabled={!speech}
          onChange={event => update({ voiceRate: event.target.valueAsNumber })} />
        <output>{prefs.voiceRate.toFixed(1)}×</output>
      </label>
      <div className="gd-orb-samples">
        <Button size="sm" onClick={previewVoice} disabled={!speech}>
          {playing ? <Square size={14} /> : <Play size={14} />} {playing ? '停止试听' : '试听语音'}
        </Button>
        {message && <span className="ms-hint" role="status">{message}</span>}
      </div>
    </div>
  );
}

export function OrbPreferencesPanel() {
  const [prefs, update] = useOrbPrefs();
  const [panel, setPanel] = useState<keyof typeof panels>('appearance');
  const [loaderSize, setLoaderSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [sample, setSample] = useState<{ action: OrbActionId; note: string }>();
  const [notice, setNotice] = useState('');
  const syncStatus = useOrbSyncStatus();
  const ready = useOrbSdk();
  const reduced = useOrbReduced();
  const avatar = useRef<InlineOrbElement | null>(null);
  const preview = (action: OrbActionId, note = '') => {
    setNotice('');
    setSample({ action, note });
  };

  useEffect(() => {
    if (!sample || !ready || !avatar.current) return;
    const element = avatar.current;
    element.play?.(sample.action);
    const timer = window.setTimeout(() => setSample(undefined), 3000);
    return () => {
      window.clearTimeout(timer);
      element.play?.('idle');
    };
  }, [sample, ready]);

  return (
    <section className="gd-orb-panel" data-orb-preview="true" aria-label="小果冻偏好">
      <div className="gd-orb-preview">
        <button type="button" className="gd-orb-figure" aria-label="试演俏皮眨眼" disabled={!ready}
          onClick={() => preview('wink', '嗨～')}>
          <OrbFigure size={108} ready={ready} elementRef={avatar} />
        </button>
        <div className="gd-orb-preview-copy">
          <strong>{reduced ? '静态形象' : (prefs.whispers && sample?.note) || '小果冻'}</strong>
          <span className="ms-hint" role="status">{notice && `${notice} · `}{syncLabels[syncStatus]}</span>
        </div>
        <Button size="sm" variant="ghost" onClick={() => {
          stopSpeech(speechId);
          setSample(undefined);
          update(DEFAULT_ORB_PREFS);
          setNotice('已恢复默认设置');
        }}><RotateCcw size={14} /> 恢复默认</Button>
      </div>
      <div className="gd-orb-tabs" role="group" aria-label="小果冻设置分区">
        {(Object.keys(panels) as (keyof typeof panels)[]).map(id => (
          <button key={id} type="button" aria-pressed={id === panel} onClick={() => {
            setPanel(id);
            setSample(undefined);
            setNotice('');
          }}>{panels[id]}</button>
        ))}
      </div>
      {panel === 'appearance' && (
        <div className="gd-orb-settings">
          <Choices label="形象出现频率" labels={appearances} value={prefs.appearanceFrequency}
            detail={occasions[prefs.appearanceFrequency]} onChange={appearanceFrequency => {
              update({ appearanceFrequency });
              preview('affirm');
            }} />
          <Choices label="表情频率" labels={frequencies} value={prefs.expressionFrequency}
            detail={prefs.expressionFrequency === 'off' ? '已关闭空闲表情' : `空闲时约每 ${EXPRESSION_SECONDS[prefs.expressionFrequency]} 秒一次`}
            onChange={expressionFrequency => {
              update({ expressionFrequency });
              preview(expressionFrequency === 'off' ? 'idle' : 'wink');
            }} />
          <Choices label="动作频率" labels={frequencies} value={prefs.actionFrequency}
            detail={prefs.actionFrequency === 'off' ? '已关闭空闲动作' : `空闲时约每 ${EXPRESSION_SECONDS[prefs.actionFrequency] * 2} 秒一次`}
            onChange={actionFrequency => {
              update({ actionFrequency });
              preview(actionFrequency === 'off' ? 'idle' : 'bounce');
            }} />
          <Choices label="动作幅度" labels={amplitudes} value={prefs.amplitude} onChange={amplitude => {
            update({ amplitude });
            preview('celebrate');
          }} />
          <Choices label="嘴型风格" labels={mouths} value={prefs.mouth} onChange={mouth => {
            update({ mouth });
            preview('idle');
          }} />
          <Switch label="微语提示" checked={prefs.whispers} onCheckedChange={whispers => {
            update({ whispers });
            preview('wink', '一起创作吧');
          }} />
        </div>
      )}
      {panel === 'preview' && (
        <div className="gd-orb-settings">
          <div className="gd-orb-samples" role="group" aria-label="独立试演">
            {samples.map(([action, label, note]) => (
              <button key={action} type="button" className="ms-chip" disabled={!ready}
                aria-pressed={sample?.action === action} onClick={() => preview(action, note)}>{label}</button>
            ))}
          </div>
          <Choices label="星瓣加载动画" labels={{ sm: '小', md: '中', lg: '大' }} value={loaderSize} onChange={setLoaderSize} />
          <div className="gd-orb-loader">
            <CloverStarLoader key={`${loaderSize}-${reduced}`} size={loaderSize} scene="image" interactive={!reduced} showCaption={false} />
          </div>
        </div>
      )}
      {panel === 'audio' && <SoundSettings />}
    </section>
  );
}

export function OrbPreferencesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="小果冻设置">
      <OrbPreferencesPanel />
    </Modal>
  );
}
