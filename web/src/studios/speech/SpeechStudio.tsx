import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import WaveSurfer from 'wavesurfer.js';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bookmark,
  Captions,
  ClipboardPaste,
  Clock,
  Copy,
  Download,
  FileText,
  Gauge,
  Layers,
  Loader2,
  Mic,
  MonitorPlay,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Scissors,
  Settings,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Volume2,
} from 'lucide-react';
import { api, request } from '../../core/api';
import { CreditReceipt, useCreditQuote } from '../../core/billing';
import { clearDraftText, readDraftText } from '../../core/draftStore';
import { playChime, registerMediaElement, speakText, stopSpeech } from '../../core/sound';
import { useActiveTasks, useAudioControl, useAuth, useCapabilities, useToast } from '../../core/store';
import { useRouter } from '../../core/router';
import type { ProjectDetail, SpeechParagraph, SpeechVoicePreset } from '../../core/types';
import { Badge, Button, formatRelativeTime } from '../../ui/Primitives';
import { Modal } from '../../ui/Modal';
import { EqualizerBars, fireConfetti } from '../../ui/InteractiveFX';
import {
  LiveSoundscapePlayer,
  SOUNDSCAPE_PRESETS,
  type SoundscapePresetId,
  renderSoundscapeWav,
} from './AudioSynthEngine';
import { isTaskActive, isTaskFailedState } from '../StudioTaskMonitor';
import { StudioModelPicker, useStudioProviders } from '../StudioModelPicker';
import { consumeStudioHandoff } from '../studioHandoff';
import { orbPlay } from '../../orb/orbBridge';
import { InlineOrbAvatar } from '../../orb/InlineOrbAvatar';
import { RowActionMenu } from '../../ui/RowActionMenu';
import { SpeechTimeline } from './SpeechTimeline';
import { SpeechClipEditor, type EditableClip } from './SpeechClipEditor';
import { estimateSpeechMs, type SpeechSegment } from './speechTiming';
import { matchesScript, speechBatchInput, useSpeechQuote, type SpeechTake } from './speechScript';
import './speech.css';

const DIRECTOR_TAGS = [
  { label: '+0.5s 停顿', insert: '（轻停顿半秒）' },
  { label: '温柔低语', insert: '用温柔舒缓的近距离低语语气：' },
  { label: '明亮自信', insert: '用明亮、富有感染力且节奏轻快的语气：' },
  { label: '沉稳解说', insert: '用纪录片般沉稳克制的旁白口吻：' },
  { label: '激昂发布', insert: '用发布会主讲人极具号召力的昂扬语调：' },
  { label: '轻笑衔接', insert: '（带着自然微笑）' },
];

const SCRIPT_TEMPLATES: Record<string, SpeechParagraph[]> = {
  launch: [
    {
      id: 'tpl-l1',
      speaker: '品牌旁白',
      voiceId: '',
      speed: 0.96,
      volume: 0,
      pauseAfterMs: 500,
      inputMode: 'intent',
      text: '用沉稳克制、富有空间感的语气开场：每一次创作的起点，往往只是一闪而过的微光。',
    },
    {
      id: 'tpl-l2',
      speaker: '主讲人',
      voiceId: '',
      speed: 1.04,
      volume: 0,
      pauseAfterMs: 400,
      inputMode: 'intent',
      text: '语气明亮自信、节奏轻快：现在，对话、图像暗房、网页编程、工作流与多轨配音全部汇聚在果冻AI。',
    },
    {
      id: 'tpl-l3',
      speaker: '品牌旁白',
      voiceId: '',
      speed: 0.95,
      volume: 0,
      pauseAfterMs: 600,
      inputMode: 'intent',
      text: '温和收尾，留出回味：把想法交给小果冻，即刻落成真实作品。',
    },
  ],
  podcast: [
    {
      id: 'tpl-p1',
      speaker: '主持人',
      voiceId: '',
      speed: 1.0,
      volume: 0,
      pauseAfterMs: 400,
      inputMode: 'intent',
      text: '温暖亲和开场：欢迎来到本期创意对谈，今天聊一聊东方瓷釉美学如何让效率工具更有温度。',
    },
    {
      id: 'tpl-p2',
      speaker: '特邀嘉宾',
      voiceId: '',
      speed: 0.98,
      volume: 0,
      pauseAfterMs: 450,
      inputMode: 'intent',
      text: '带着自然微笑：好工具应该像茶室里的一盏清瓷，不喧宾夺主，却在每次抬手时让人安心。',
    },
  ],
};

function WaveformClip({
  projectId,
  assetId,
  audioUrl,
  format,
  onEdit,
  onMeasured,
}: {
  projectId: string;
  assetId: string;
  audioUrl: string;
  format?: string;
  onEdit: () => void;
  onMeasured: (id: string, seconds: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let alive = true;
    let detach: (() => void) | undefined;

    const mount = async () => {
      let peaks: number[][] | undefined;
      let duration: number | undefined;
      try {
        const p = await api.getAudioPeaks(projectId, assetId);
        if (p.peaks?.length) peaks = [p.peaks];
        if (Number.isFinite(p.durationSec) && p.durationSec > 0 && alive) {
          duration = p.durationSec;
          onMeasured(assetId, duration);
        }
      } catch {}
      if (!alive || !containerRef.current) return;

      const ws = WaveSurfer.create({
        container: containerRef.current,
        waveColor: '#98aca4',
        progressColor: getComputedStyle(el).getPropertyValue('--brand').trim() || '#078970',
        cursorColor: '#12a98b',
        barWidth: 2,
        barGap: 2,
        barRadius: 2,
        height: 44,
        url: audioUrl,
        ...(peaks ? { peaks, duration } : {}),
      });
      const media = ws.getMediaElement();
      if (media) detach = registerMediaElement(media, { id: assetId, title: '波形试听', src: audioUrl });
      ws.on('ready', (seconds) => { if (alive && !duration) onMeasured(assetId, seconds); });
      ws.on('error', () => { if (alive) setFailed(true); });
      ws.on('play', () => setPlaying(true));
      ws.on('pause', () => setPlaying(false));
      ws.on('finish', () => setPlaying(false));
      wsRef.current = ws;
    };
    mount().catch(() => { if (alive) setFailed(true); });

    return () => {
      alive = false;
      detach?.();
      wsRef.current?.destroy();
      wsRef.current = null;
    };
  }, [projectId, assetId, audioUrl, onMeasured, attempt]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px', borderRadius: 10, background: 'var(--bg-subtle)' }}>
      <Button
        size="icon"
        variant="primary"
        aria-label={failed ? '重新加载波形' : playing ? '暂停波形试听' : '播放波形试听'}
        onClick={() => {
          if (failed) {
            setFailed(false);
            setPlaying(false);
            setAttempt((value) => value + 1);
          } else {
            void wsRef.current?.playPause().catch(() => setFailed(true));
          }
        }}
      >
        {failed ? <RefreshCw size={14} /> : playing ? <Pause size={14} /> : <Play size={14} />}
      </Button>
      {failed && <span className="ms-hint" role="status">音频加载失败，请重试</span>}
      <div ref={containerRef} style={{ flex: 1, minWidth: 0 }} />
      <Button variant="ghost" size="icon" title="剪辑音频" aria-label="剪辑本段音频" onClick={onEdit}><Scissors size={14} /></Button>
      <a
        className="ms-btn ms-btn-ghost ms-btn-sm"
        href={audioUrl}
        download={`speech-${assetId.slice(0, 8)}.${format || 'mp3'}`}
        aria-label="下载本段音频"
        title="下载音频文件"
      >
        <Download size={13} />
      </a>
    </div>
  );
}

interface RemoteVoiceItem {
  id: string;
  name: string;
  description?: string;
  previewUrl?: string;
}

export function SpeechStudio({
  project,
  onRefresh,
  syncSeq = 0,
  active = true,
}: {
  project: ProjectDetail;
  onRefresh: () => Promise<void>;
  syncSeq?: number;
  active?: boolean;
}) {
  const { playTrack } = useAudioControl();
  const { notify } = useToast();
  const { user } = useAuth();
  const { capabilitiesHealth } = useCapabilities();
  const { refreshTasks } = useActiveTasks();
  const { navigate } = useRouter();
  const { current: currentSpeechModel } = useStudioProviders('speech', project);
  const isFishAudio = currentSpeechModel.adapter === 'fish-audio';

  const [paragraphs, setParagraphs] = useState<SpeechParagraph[]>([
    {
      id: `p-${Date.now()}`,
      speaker: '旁白',
      text: '',
      voiceId: '',
      speed: 1,
      volume: 0,
      inputMode: 'literal',
      pauseAfterMs: 400,
    },
  ]);
  const [tasks, setTasks] = useState<SpeechTake[]>([]);
  const [previewIds, setPreviewIds] = useState<Record<string, string>>({});
  const [clip, setClip] = useState<EditableClip>();
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [mixFormat, setMixFormat] = useState<'mp3' | 'wav'>('mp3');
  const [durations, setDurations] = useState<Record<string, number>>({});
  const onMeasured = useCallback((id: string, seconds: number) => {
    if (Number.isFinite(seconds) && seconds > 0) setDurations((prev) => ({ ...prev, [id]: Math.round(seconds * 1000) }));
  }, []);
  const [mobilePane, setMobilePane] = useState<'script' | 'audio'>('script');
  const [savingDraft, setSavingDraft] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [submittingId, setSubmittingId] = useState('');
  const pendingRequest = useRef(new Map<string, string>());
  const [draftReady, setDraftReady] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [mixing, setMixing] = useState(false);
  const [auditionId, setAuditionId] = useState<string | null>(null);
  // Voice Library & Role Presets state (Fish Audio & OpenAI-compatible)
  const [voiceModalParaId, setVoiceModalParaId] = useState<string | null>(null);
  const [voiceQuery, setVoiceQuery] = useState('');
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [remoteVoices, setRemoteVoices] = useState<RemoteVoiceItem[]>([]);
  const [voicePresets, setVoicePresets] = useState<SpeechVoicePreset[]>([]);
  const [savingPreset, setSavingPreset] = useState(false);
  // Web Audio Soundscape Synthesizer + Spectrum + Teleprompter state
  const [bgmPreset, setBgmPreset] = useState<SoundscapePresetId>('zen');
  const [bgmPlaying, setBgmPlaying] = useState(false);
  const [bgmVol, setBgmVol] = useState(0.32);
  const [renderingWav, setRenderingWav] = useState(false);
  const [prompterOpen, setPrompterOpen] = useState(false);
  const [prompterSize, setPrompterSize] = useState(30);
  const [prompterRolling, setPrompterRolling] = useState(false);
  // Multi-speaker plain-text script batch import modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importRawText, setImportRawText] = useState('');
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');

  const synthRef = useRef<LiveSoundscapePlayer | null>(null);
  const specRafRef = useRef<number | null>(null);
  const spectrumRef = useRef<HTMLCanvasElement | null>(null);
  const prompterScrollRef = useRef<HTMLDivElement | null>(null);
  const draftLoadedRef = useRef(false);
  const draftDirtyRef = useRef(false);
  const speechReader = `speech-reader:${project.id}`;
  const readerPause = useRef<number | undefined>(undefined);
  const historySeq = useRef(0);
  const lastSpeechSigRef = useRef('');
  const paragraphsRef = useRef(paragraphs);
  paragraphsRef.current = paragraphs;
  const speechModelRef = useRef(currentSpeechModel);
  speechModelRef.current = currentSpeechModel;

  const stopSoundscape = useCallback(() => {
    if (specRafRef.current !== null) {
      window.cancelAnimationFrame(specRafRef.current);
      specRafRef.current = null;
    }
    synthRef.current?.stop();
    synthRef.current = null;
    setBgmPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      window.clearTimeout(readerPause.current);
      stopSpeech(speechReader);
      if (specRafRef.current !== null) {
        window.cancelAnimationFrame(specRafRef.current);
        specRafRef.current = null;
      }
      synthRef.current?.stop();
      synthRef.current = null;
    };
  }, [speechReader]);

  useEffect(() => {
    if (!prompterRolling || !prompterOpen) return;
    let raf = 0;
    const step = () => {
      const el = prompterScrollRef.current;
      if (el) {
        el.scrollTop += 0.9;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setPrompterRolling(false);
          return;
        }
      }
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [prompterRolling, prompterOpen]);

  useEffect(() => {
    if (bgmPlaying) return;
    const canvas = spectrumRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const bars = 28;
    const bw = canvas.width / bars;
    for (let i = 0; i < bars; i++) {
      const wave = 0.22 + 0.42 * Math.abs(Math.sin(i * 0.42 + (bgmPreset === 'zen' ? 0.2 : bgmPreset === 'rain' ? 1.1 : bgmPreset === 'lofi' ? 2.0 : 2.9)));
      const h = Math.max(5, Math.round(wave * (canvas.height - 10)));
      ctx.fillStyle = i % 3 === 0 ? 'rgba(214, 178, 103, 0.55)' : 'rgba(57, 190, 153, 0.55)';
      ctx.fillRect(i * bw + 2, canvas.height - h, Math.max(3, bw - 4), h);
    }
  }, [bgmPlaying, bgmPreset]);

  const toggleSoundscape = () => {
    if (bgmPlaying) {
      stopSoundscape();
      return;
    }
    if (specRafRef.current !== null) {
      window.cancelAnimationFrame(specRafRef.current);
      specRafRef.current = null;
    }
    if (!synthRef.current) synthRef.current = new LiveSoundscapePlayer();
    const analyser = synthRef.current.start(bgmPreset, bgmVol);
    setBgmPlaying(true);
    if (analyser && spectrumRef.current) {
      const data = new Uint8Array(analyser.frequencyBinCount);
      const drawSpec = () => {
        const canvas = spectrumRef.current;
        if (!canvas || !synthRef.current) {
          specRafRef.current = null;
          return;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          specRafRef.current = null;
          return;
        }
        analyser.getByteFrequencyData(data);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const bars = 28;
        const bw = canvas.width / bars;
        for (let i = 0; i < bars; i++) {
          const val = data[i] / 255;
          const h = Math.max(4, val * (canvas.height - 6));
          ctx.fillStyle = i % 3 === 0 ? '#d6b267' : '#39be99';
          ctx.fillRect(i * bw + 2, canvas.height - h, Math.max(3, bw - 4), h);
        }
        if (synthRef.current) {
          specRafRef.current = window.requestAnimationFrame(drawSpec);
        } else {
          specRafRef.current = null;
        }
      };
      specRafRef.current = window.requestAnimationFrame(drawSpec);
    }
  };

  const handleExportBgmWav = async () => {
    if (renderingWav) return;
    setRenderingWav(true);
    try {
      const preset = SOUNDSCAPE_PRESETS.find((p) => p.id === bgmPreset) || SOUNDSCAPE_PRESETS[0];
      const wavBlob = await renderSoundscapeWav(bgmPreset, 6, bgmVol);
      const saved = await api.uploadBlob(project.id, wavBlob, `bgm-${bgmPreset}-${Date.now().toString().slice(-4)}.wav`);
      playChime('success');
      orbPlay('smug-bounce');
      playTrack({ id: saved.id, title: `${preset.name} (6s 声景母带)`, src: saved.url });
      notify({ tone: 'success', title: `已离线合成 6 秒立体声 WAV 声景并存入项目资产！` });
      await onRefresh();
    } catch (err) {
      notify({ tone: 'error', title: '合成 WAV 失败', description: (err as Error).message });
    } finally {
      setRenderingWav(false);
    }
  };

  const moveParagraph = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= paragraphs.length) return;
    draftDirtyRef.current = true;
    setParagraphs((prev) => {
      const arr = [...prev];
      const [moved] = arr.splice(idx, 1);
      arr.splice(next, 0, moved);
      return arr;
    });
  };

  const stopAudition = useCallback(() => {
    window.clearTimeout(readerPause.current);
    stopSpeech(speechReader);
    setAuditionId(null);
  }, [speechReader]);

  useEffect(() => {
    if (!active) {
      stopAudition();
      stopSoundscape();
    }
  }, [active, stopAudition, stopSoundscape]);

  const readOnDevice = (list: SpeechParagraph[]) => {
    stopAudition();
    if (!list.length) return;
    const failed = () => {
      setAuditionId(null);
      notify({ tone: 'warning', title: '设备朗读不可用，请检查系统语音设置' });
    };
    const read = (index: number) => {
      const para = list[index];
      setAuditionId(para.id);
      const clean = para.inputMode === 'intent' ? para.text.replace(/^[^：:]{2,36}[：:]/, '').trim() : para.text.trim();
      const ok = speakText(clean || para.text, {
        id: speechReader,
        title: `设备朗读 · ${para.speaker || '旁白'}`,
        rate: para.speed,
        lang: 'zh-CN',
        onError: failed,
        onStop: () => setAuditionId(null),
        onEnd: () => {
          if (index + 1 === list.length) setAuditionId(null);
          else readerPause.current = window.setTimeout(() => read(index + 1), para.pauseAfterMs ?? 400);
        },
      });
      if (!ok) setAuditionId(null);
    };
    read(0);
  };

  const auditionParagraph = (p: SpeechParagraph) => {
    if (auditionId === p.id) stopAudition();
    else if (p.text.trim()) readOnDevice([p]);
  };

  const auditionAll = () => {
    if (auditionId) stopAudition();
    else readOnDevice(paragraphs.filter((p) => p.text.trim()));
  };

  const refreshSpeechTasks = useCallback(async () => {
    const seq = ++historySeq.current;
    try {
      const history = await api.listSpeechTasks(project.id, 100);
      const current = new Map(history.tasks.map((task) => [task.id, task]));
      if (history.nextCursor) {
        const ids = new Set(paragraphsRef.current.map((p) => p.taskId).filter((id) => id && !current.has(id)));
        const linked = await Promise.allSettled([...ids].map((id) =>
          request<SpeechTake>(`/api/projects/${encodeURIComponent(project.id)}/speech/${encodeURIComponent(id!)}`),
        ));
        for (const result of linked) {
          if (result.status === 'fulfilled') current.set(result.value.id, result.value);
        }
      }
      if (seq !== historySeq.current) return;
      setTasks([...current.values()]);
      setHistoryError('');
    } catch (err) {
      if (seq === historySeq.current) setHistoryError((err as Error).message);
    }
  }, [project.id]);

  const loadVoicePresets = useCallback(async () => {
    try {
      const res = await api.listVoicePresets();
      setVoicePresets(res.presets || []);
    } catch {}
  }, []);

  const searchProviderVoices = useCallback(
    async (q = '') => {
      if (!currentSpeechModel.providerId) {
        setRemoteVoices([]);
        setVoiceError('尚未配置或选择语音服务商，请先在上方选择语音模型或在设置中接入语音接口。');
        return;
      }
      setVoiceLoading(true);
      setVoiceError('');
      try {
        const res = await api.listProviderVoices(currentSpeechModel.providerId, q.trim());
        setRemoteVoices(res.voices || []);
      } catch (err) {
        setVoiceError((err as Error).message || '拉取音色列表失败');
        setRemoteVoices([]);
      } finally {
        setVoiceLoading(false);
      }
    },
    [currentSpeechModel.providerId],
  );

  const draftRevision = useRef(0);
  const pendingSave = useRef(Promise.resolve());
  const migratedMobile = useRef(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const persistDraftSilently = useCallback((list: SpeechParagraph[], opts?: { throwOnError?: boolean }) => {
    const pid = project.id;
    const model = speechModelRef.current;
    const save = async () => {
      if (!draftLoadedRef.current) return;
      setAutoSaveState('saving');
      try {
        const saved = await api.saveSpeechDraft(pid, {
          paragraphs: list,
          baseRevision: draftRevision.current,
          modelSelection: model.providerId && model.modelId ? { providerId: model.providerId, modelId: model.modelId } : null,
        });
        draftRevision.current = saved.revision;
        if (migratedMobile.current) {
          clearDraftText(`m-speech:${pid}`);
          migratedMobile.current = false;
        }
        if (paragraphsRef.current === list) {
          draftDirtyRef.current = false;
          setAutoSaveState('saved');
          setDraftError('');
        }
      } catch (err) {
        setAutoSaveState('idle');
        setDraftError(`剧本尚未保存。${(err as Error).message}`);
        if (opts?.throwOnError) throw err;
      }
    };
    const result = pendingSave.current.then(save);
    pendingSave.current = result.catch(() => {});
    return result;
  }, [project.id]);

  useEffect(() => {
    let alive = true;
    draftLoadedRef.current = false;
    draftDirtyRef.current = false;
    setDraftReady(false);
    setDraftError('');
    api.getSpeechDraft(project.id).then((draft) => {
      if (!alive) return;
      const loaded = draft.paragraphs.map((p) => ({ pauseAfterMs: 400, ...p }));
      const mobile = readDraftText(`m-speech:${project.id}`);
      if (mobile.trim() && !loaded.some((p) => p.text.trim() === mobile.trim())) {
        const blocks = mobile.match(/[\s\S]{1,12000}/g) || [];
        if (loaded.length + blocks.length <= 100 && loaded.reduce((sum, p) => sum + p.text.length, mobile.length) <= 120000) {
          for (const [index, text] of blocks.entries()) {
            loaded.push({ id: `mobile-${Date.now()}-${index}`, speaker: '旁白', text, voiceId: '', speed: 1, volume: 0, inputMode: 'literal', pauseAfterMs: 400 });
          }
          migratedMobile.current = true;
          draftDirtyRef.current = true;
        } else {
          setImportRawText(mobile);
          setImportModalOpen(true);
        }
      }
      if (loaded.length) {
        paragraphsRef.current = loaded;
        setParagraphs(loaded);
      }
      draftRevision.current = draft.revision;
      draftLoadedRef.current = true;
      setDraftReady(true);
      void refreshSpeechTasks();
    }).catch((err) => {
      if (alive) setDraftError(`无法读取剧本。${err.message}`);
    });
    void loadVoicePresets();
    return () => { alive = false; };
  }, [project.id, loadAttempt, refreshSpeechTasks, loadVoicePresets]);

  useEffect(() => {
    if (!draftReady || !draftDirtyRef.current) return;
    setAutoSaveState('idle');
    const timer = window.setTimeout(() => {
      if (draftDirtyRef.current) void persistDraftSilently(paragraphsRef.current);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [draftReady, paragraphs, persistDraftSilently]);

  useEffect(() => {
    const flush = () => {
      if (!draftLoadedRef.current || !draftDirtyRef.current) return;
      const model = speechModelRef.current;
      void fetch(`/api/projects/${encodeURIComponent(project.id)}/speech-draft`, {
        method: 'PUT', credentials: 'same-origin', keepalive: true,
        headers: { 'Content-Type': 'application/json', 'X-Moshu-Client': 'fusion-2' },
        body: JSON.stringify({
          paragraphs: paragraphsRef.current,
          baseRevision: draftRevision.current,
          modelSelection: model.providerId && model.modelId ? { providerId: model.providerId, modelId: model.modelId } : null,
        }),
      }).catch(() => {});
    };
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      if (draftLoadedRef.current && draftDirtyRef.current) void persistDraftSilently(paragraphsRef.current);
    };
  }, [project.id, persistDraftSilently]);

  useEffect(() => {
    if (!active || !draftReady) return;
    const handoff = consumeStudioHandoff(project.id, 'speech');
    if (!handoff?.prompt?.trim()) return;
    const blocks = handoff.prompt.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean);
    const current = paragraphsRef.current.filter((p) => p.text.trim());
    if (blocks.length + current.length > 100 || blocks.some((text) => text.length > 12000) ||
        current.reduce((sum, p) => sum + p.text.length, handoff.prompt.length) > 120000) {
      setImportRawText(handoff.prompt);
      setImportMode('append');
      setImportModalOpen(true);
      return;
    }
    const added: SpeechParagraph[] = blocks.map((text, idx) => ({
      id: `p-ho-${Date.now()}-${idx}`, speaker: '旁白', text, voiceId: '', speed: handoff.speed ?? 1, volume: 0,
      inputMode: 'literal', pauseAfterMs: 400,
    }));
    draftDirtyRef.current = true;
    setParagraphs([...current, ...added]);
    notify({ tone: 'success', title: `已导入 ${blocks.length} 段配音台本` });
  }, [project.id, active, draftReady, notify]);

  // REAL-TIME SSE SYNC: Deduplicated by speechTasks state signature to prevent redundant network storms!
  const speechSig = useMemo(
    () => (project.speechTasks || []).map((t) => `${t.id}:${t.state}:${t.phase}:${t.updatedAt}`).join('|'),
    [project.speechTasks],
  );
  useEffect(() => {
    if (!active && !speechSig) return;
    if (lastSpeechSigRef.current === speechSig) return;
    lastSpeechSigRef.current = speechSig;
    if (syncSeq > 0) {
      refreshSpeechTasks();
    }
  }, [speechSig, syncSeq, active, refreshSpeechTasks]);

  // Open voice browser loads live voices immediately
  useEffect(() => {
    if (voiceModalParaId) {
      searchProviderVoices(voiceQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceModalParaId, currentSpeechModel.providerId]);

  // Project audio assets not already shown as speech_tasks (e.g. 6s Soundscape WAV & FFmpeg Mixdown!)
  const extraAudioAssets = useMemo(() => {
    const linkedIds = new Set(tasks.map((t) => t.assetId).filter(Boolean));
    return (project.assets || []).filter((a) => a.mime.startsWith('audio/') && !linkedIds.has(a.id));
  }, [project.assets, tasks]);

  const activeSpeechCount = tasks.filter((t) => isTaskActive(t.state)).length;
  const speechModelUnconfigured = capabilitiesHealth !== null && !capabilitiesHealth.speechReady;
  const openModelSettings = () => {
    if (user?.role === 'admin') navigate({ page: 'admin', section: 'models' });
    else navigate({ page: 'settings', section: 'byok' });
  };

  const updatePara = (id: string, patch: Partial<SpeechParagraph>) => {
    draftDirtyRef.current = true;
    setParagraphs((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addParagraph = () => {
    if (paragraphs.length >= 100) return;
    draftDirtyRef.current = true;
    const id = `p-${Date.now()}-${paragraphs.length}`;
    const actors = Array.from(new Set(paragraphs.map((p) => p.speaker).filter(Boolean)));
    const speaker = actors.length < 2 ? (actors[0] === '主讲人' ? '旁白' : '主讲人') : actors[paragraphs.length % actors.length];
    const prior = paragraphs.findLast((p) => p.speaker === speaker);
    setParagraphs((prev) => [...prev, {
      id, speaker, text: '', voiceId: prior?.voiceId || '', speed: prior?.speed ?? 1,
      volume: prior?.volume ?? 0, inputMode: prior?.inputMode || 'literal', pauseAfterMs: prior?.pauseAfterMs ?? 400,
    }]);
    window.requestAnimationFrame(() => document.getElementById(`speech-line-${id}`)?.focus());
  };

  const handleSaveDraft = async () => {
    setSavingDraft(true);
    try {
      await persistDraftSilently(paragraphs, { throwOnError: true });
      orbPlay('affirm');
      notify({ tone: 'success', title: '多角色配音剧本草稿已保存' });
    } catch (err) {
      notify({ tone: 'error', title: '保存草稿失败', description: (err as Error).message });
    } finally {
      setSavingDraft(false);
    }
  };

  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const batchInput = useMemo(() => speechBatchInput(paragraphs, currentSpeechModel), [paragraphs, currentSpeechModel]);
  const linkedSignature = batchInput.paragraphs.map((p) => taskById.get(p.taskId || '')?.state || '').join(',');
  const queued = batchInput.paragraphs.some((p) => isTaskActive(taskById.get(p.taskId || '')?.state || ''));
  const { quote, quoteError, refreshQuote } = useSpeechQuote(project.id, batchInput,
    active && draftReady && !speechModelUnconfigured && !queued, linkedSignature);
  const credit = useCreditQuote('speech', quote?.count ?? 1);
  const single = useCreditQuote('speech');
  const available = credit.available;
  const unit = quote?.unit ?? credit.unit;
  const unitLabel = unit === null ? '报价中…' : unit === 0 ? '免费' : `${unit} 积分`;
  const submitting = batchSubmitting || Boolean(submittingId);
  const disabled = speechModelUnconfigured || submitting || !draftReady;
  const insufficient = quote && available !== null && quote.total > available;
  const singleDisabled = disabled || unit === null || (unit > 0 && (single.insufficient || single.dailyExceeded));
  const batchDisabled = disabled || !quote?.count || queued || Boolean(insufficient) || credit.dailyExceeded;
  const batchLabel = batchSubmitting ? '合成中…' : queued ? '一键合成全部 · 等待当前任务' :
    quote ? (quote.count ? `一键合成全部 · ${quote.total} 积分` : '已全部合成') : '一键合成全部';

  function currentTake(para: SpeechParagraph) {
    const task = taskById.get(para.taskId || '');
    if (task?.state !== 'done' || !task.audioUrl || !task.assetId || !matchesScript(para, task, currentSpeechModel)) return undefined;
    if (quote && !quote.reusedIds.includes(para.id)) return undefined;
    return task;
  }

  const segments: SpeechSegment[] = paragraphs.map((para) => {
    const task = currentTake(para);
    const durationMs = task?.assetId ? durations[task.assetId] || Math.round((task.audioProcessing?.durationSeconds || 0) * 1000) : 0;
    return {
      id: para.id, text: task?.preparedText || para.text, speaker: para.speaker, speed: para.speed,
      pauseAfterMs: para.pauseAfterMs, audioUrl: task?.audioUrl, durationMs, timestamps: task?.timestamps,
    };
  });
  const segmentTimes = segments.map((segment) => segment.durationMs || estimateSpeechMs(segment.text, segment.speed));
  const totalMs = segments.reduce((sum, segment, i) => sum + (segment.text.trim() ? segmentTimes[i] + (segment.pauseAfterMs ?? 400) : 0), 0);
  const estimated = segments.some((s) => s.text.trim() && !s.durationMs);
  const staleCount = batchInput.paragraphs.filter((para) => taskById.get(para.taskId || '')?.state === 'done' && !currentTake(para)).length;

  const handleSynthesize = async (para?: SpeechParagraph, preview = false) => {
    if (submittingRef.current || disabled || (!para && batchDisabled)) return;
    if (para && (!para.text.trim() || singleDisabled || isTaskActive(taskById.get(para.taskId || '')?.state || ''))) return;
    const rows = para ? speechBatchInput([para], currentSpeechModel) : batchInput;
    const input = para ? {
      ...rows.paragraphs[0], modelSelection: rows.modelSelection, preview, quotedCredits: unit,
    } : { ...rows, title: project.title, quotedCredits: quote?.total };
    const key = JSON.stringify(input);
    const requestId = pendingRequest.current.get(key) || crypto.randomUUID();
    pendingRequest.current.set(key, requestId);
    submittingRef.current = true;
    if (para) setSubmittingId(para.id);
    else setBatchSubmitting(true);
    try {
      const payload = { ...input, requestId };
      const items = para ? [{ paragraphId: para.id, task: await api.submitSpeech(project.id, payload) }]
        : (await api.submitSpeechBatch(project.id, payload)).items as Array<{ paragraphId: string; task: SpeechTake }>;
      pendingRequest.current.delete(key);
      const byParagraph = new Map(items.map((item) => [item.paragraphId, item.task]));
      setTasks((prev) => [...byParagraph.values(), ...prev.filter((task) => !items.some((item) => item.task.id === task.id))]);
      if (preview && para) {
        setPreviewIds((prev) => ({ ...prev, [para.id]: items[0].task.id }));
      } else {
        // Apply only returned links. Text and ordering can change while the request is in flight.
        const next = paragraphsRef.current.map((row) => {
          const returned = byParagraph.get(row.id);
          return returned ? { ...row, taskId: returned.id } : row;
        });
        paragraphsRef.current = next;
        draftDirtyRef.current = true;
        setParagraphs(next);
        void persistDraftSilently(next);
      }
      notify({ tone: 'success', title: preview ? '已提交音色试音' : `已提交 ${para ? 1 : quote?.count} 段配音` });
      await Promise.allSettled([refreshSpeechTasks(), refreshTasks()]);
    } catch (err) {
      refreshQuote();
      notify({ tone: 'error', title: preview ? '试音失败' : '提交语音合成失败', description: (err as Error).message });
    } finally {
      submittingRef.current = false;
      setSubmittingId('');
      setBatchSubmitting(false);
    }
  };

  const retryTake = async (task: SpeechTake) => {
    if (submittingRef.current || singleDisabled || unit === null) return;
    submittingRef.current = true;
    setSubmittingId(task.id);
    try {
      const next = await api.retrySpeech(project.id, task.id, unit);
      setTasks((prev) => prev.map((item) => item.id === task.id ? next : item));
      await Promise.allSettled([refreshSpeechTasks(), refreshTasks()]);
    } catch (err) {
      refreshQuote();
      notify({ tone: 'error', title: '重试失败', description: (err as Error).message });
    } finally {
      submittingRef.current = false;
      setSubmittingId('');
    }
  };

  const handleMixdown = async () => {
    if (mixing) return;
    if (batchInput.paragraphs.length > 60) {
      notify({ tone: 'warning', title: '单次混音最多支持 60 段，请分成多个剧本' });
      return;
    }
    const missing = paragraphs.findIndex((p) => p.text.trim() && !currentTake(p));
    if (missing !== -1 || !batchInput.paragraphs.length) {
      notify({ tone: 'warning', title: missing === -1 ? '请先填写台词' : `第 ${missing + 1} 段需要合成当前版本` });
      return;
    }
    setMixing(true);
    try {
      await persistDraftSilently(paragraphs, { throwOnError: true });
      if (paragraphsRef.current !== paragraphs) throw Error('剧本已修改，请核对后再次混音');
      const res = await request<{ asset: { id: string; name: string; url: string } }>(
        `/api/projects/${encodeURIComponent(project.id)}/speech/mixdown`, {
          method: 'POST', body: { title: `${project.title}-母带混音`, format: mixFormat, draftRevision: draftRevision.current },
        },
      );
      notify({ tone: 'success', title: `已将 ${batchInput.paragraphs.length} 段混音存入项目音频` });
      playTrack({ id: res.asset.id, title: res.asset.name, src: res.asset.url });
      await onRefresh();
    } catch (err) {
      notify({ tone: 'error', title: '混音失败', description: (err as Error).message });
    } finally {
      setMixing(false);
    }
  };

  const firstSpeed = paragraphs[0]?.speed ?? 1;
  const firstPauseMs = paragraphs[0]?.pauseAfterMs ?? 400;

  const handleUnifySpeed = () => {
    if (paragraphs.length === 0) return;
    draftDirtyRef.current = true;
    setParagraphs((prev) => prev.map((p) => ({ ...p, speed: firstSpeed })));
    notify({ tone: 'success', title: `已统一全本 ${paragraphs.length} 段语速为 ${firstSpeed}×` });
  };

  const handleUnifyPause = () => {
    if (paragraphs.length === 0) return;
    draftDirtyRef.current = true;
    setParagraphs((prev) => prev.map((p) => ({ ...p, pauseAfterMs: firstPauseMs })));
    notify({ tone: 'success', title: `已统一全本 ${paragraphs.length} 段尾停顿为 ${firstPauseMs}ms` });
  };

  const exportPlainText = () => {
    const lines = paragraphs
      .filter((p) => p.text.trim())
      .map((p) => `${(p.speaker || '旁白').trim()}：${p.text.trim()}`);
    if (lines.length === 0) {
      notify({ tone: 'warning', title: '当前没有可导出的非空台词段落' });
      return;
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title}-script.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify({ tone: 'success', title: `已导出纯文本剧本（共 ${lines.length} 段）` });
  };

  const parseMultiSpeakerLines = useCallback(
    (raw: string): SpeechParagraph[] => {
      const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const voiceBySpeaker = new Map<string, string>();
      for (const existing of paragraphs) {
        if (existing.speaker.trim() && existing.voiceId.trim() && !voiceBySpeaker.has(existing.speaker.trim())) {
          voiceBySpeaker.set(existing.speaker.trim(), existing.voiceId.trim());
        }
      }
      const baseSpeed = paragraphs[0]?.speed ?? 1;
      const basePause = paragraphs[0]?.pauseAfterMs ?? 400;
      const now = Date.now();
      const speakerPrefixRe = /^([^：:，,。！？!?\n]{1,16})[：:]\s*(.+)$/;
      const discoveredSpeakers: string[] = [];

      return lines.map((line, idx) => {
        const match = line.match(speakerPrefixRe);
        let speaker: string;
        let text: string;
        if (match) {
          speaker = match[1].trim();
          text = match[2].trim();
          if (!discoveredSpeakers.includes(speaker)) discoveredSpeakers.push(speaker);
        } else {
          const pool = discoveredSpeakers.length >= 2 ? discoveredSpeakers : ['旁白', '主讲人'];
          speaker = pool[idx % pool.length];
          text = line;
        }
        return {
          id: `imp-${now}-${idx}`,
          speaker,
          text,
          voiceId: voiceBySpeaker.get(speaker) || '',
          speed: baseSpeed,
          volume: 0,
          inputMode: 'literal' as const,
          pauseAfterMs: basePause,
        };
      });
    },
    [paragraphs],
  );

  const parsedImportPreview = useMemo(
    () => (importModalOpen ? parseMultiSpeakerLines(importRawText) : []),
    [importModalOpen, importRawText, parseMultiSpeakerLines],
  );

  const handleConfirmImportScript = () => {
    const parsed = parseMultiSpeakerLines(importRawText);
    if (parsed.length === 0) {
      notify({ tone: 'warning', title: '请先粘贴至少一行台本内容' });
      return;
    }
    draftDirtyRef.current = true;
    const hasMeaningfulExisting = paragraphs.some((p) => p.text.trim().length > 0);
    if (importMode === 'append' && hasMeaningfulExisting) {
      setParagraphs((prev) => [...prev, ...parsed]);
    } else {
      setParagraphs(parsed);
    }
    const speakers = Array.from(new Set(parsed.map((p) => p.speaker)));
    setImportRawText('');
    setImportModalOpen(false);
    notify({
      tone: 'success',
      title: `已导入 ${parsed.length} 段多角色台本`,
      description: `已分配 ${speakers.length} 位角色：${speakers.slice(0, 5).join('、')}`,
    });
  };

  // Ctrl+S shortcut to save multi-track speech script cleanly (only when SpeechStudio tab is active!)
  useEffect(() => {
    if (!active || !draftReady) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSaveDraft();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, draftReady, handleSaveDraft]);

  if (!draftReady) return (
    <div className="ms-studio-notice" role="status">
      {draftError || '正在读取配音剧本…'}
      {draftError && <Button size="sm" variant="secondary" onClick={() => setLoadAttempt((n) => n + 1)}><RefreshCw size={14} /> 重试</Button>}
    </div>
  );

  return (
    <div className={`ms-speech-grid ms-speech-mobile-${mobilePane}`}>
      <div className="ms-studio-mobile-subtabs" role="tablist" aria-label="配音台视图切换">
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'script'}
          className={`ms-tab ${mobilePane === 'script' ? 'is-active' : ''}`}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => setMobilePane('script')}
        >
          剧本与台词 ({paragraphs.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'audio'}
          className={`ms-tab ${mobilePane === 'audio' ? 'is-active' : ''}`}
          style={{ flex: 1, justifyContent: 'center' }}
          onClick={() => setMobilePane('audio')}
        >
          音频成片与声景 ({tasks.length + extraAudioAssets.length})
        </button>
      </div>
      {/* Left Multi-Track Script & WaveSurfer Stage */}
      <section className="ms-speech-main" aria-label="多轨配音剧本编辑区">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
            <InlineOrbAvatar
              size={60}
              elevated
              scene="speech"
              initialAction="music"
              waiting={tasks.some((t) => t.state === 'running')}
              openQuickChat
              label="配音台 AI 导演"
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: '1.12rem' }}>多轨配音台</h2>
                <Badge tone="brand">
                  <Clock size={12} /> {estimated ? '预计' : '总长'} {(totalMs / 1000).toFixed(1)} 秒
                </Badge>
                <StudioModelPicker role="speech" project={project} onChanged={onRefresh} compact />
                {(Boolean(auditionId) || tasks.some((t) => t.state === 'running')) && <EqualizerBars active />}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <Button size="sm" variant={auditionId ? 'danger' : 'secondary'} disabled={!batchInput.paragraphs.length && !auditionId} onClick={auditionAll}>
              {auditionId ? <Square size={13} /> : <Volume2 size={14} />}
              {auditionId ? '停止朗读' : '设备朗读全本'}
            </Button>
            <Button size="sm" variant="secondary" disabled={savingDraft} onClick={handleSaveDraft} title="Ctrl+S 快捷保存">
              <Save size={14} /> {savingDraft ? '保存中…' : autoSaveState === 'saved' ? '已保存' : '保存剧本'}
            </Button>
            <Button size="sm" variant="secondary" disabled={!batchInput.paragraphs.length} onClick={() => setTimelineOpen(true)}>
              <Captions size={14} /> 字幕校时与导出
            </Button>
            <Button size="sm" variant="secondary" disabled={paragraphs.length >= 100} onClick={addParagraph}>
              <Plus size={14} /> 新增段落
            </Button>
            <Button size="sm" variant="primary" disabled={batchDisabled} onClick={() => handleSynthesize()}>
              <Sparkles size={14} /> {batchLabel}
            </Button>
            <RowActionMenu
              ariaLabel="更多配音与导出工具"
              actions={[
                { id: 'prompter', label: '提词器模式', icon: <MonitorPlay size={14} />, onSelect: () => setPrompterOpen(true) },
                {
                  id: 'import-script',
                  label: '批量粘贴多角色台本',
                  icon: <ClipboardPaste size={14} />,
                  dividerBefore: true,
                  onSelect: () => setImportModalOpen(true),
                },
                {
                  id: 'unify-speed',
                  label: `统一全本语速为当前首段 (${firstSpeed}×)`,
                  icon: <Gauge size={14} />,
                  disabled: paragraphs.length === 0,
                  onSelect: handleUnifySpeed,
                },
                {
                  id: 'unify-pause',
                  label: `统一全本段尾停顿为 ${firstPauseMs}ms`,
                  icon: <Timer size={14} />,
                  disabled: paragraphs.length === 0,
                  onSelect: handleUnifyPause,
                },
                {
                  id: 'txt',
                  label: '导出纯文本剧本 (.txt)',
                  icon: <FileText size={14} />,
                  dividerBefore: true,
                  onSelect: exportPlainText,
                },
                { id: 'srt', label: '导出字幕 (.srt)', icon: <Download size={14} />, onSelect: () => setTimelineOpen(true) },
              ]}
            />
          </div>
        </div>

        {historyError && <div className="speech-row speech-problem" role="alert">
          配音记录读取失败，{historyError}
          <Button size="sm" variant="secondary" onClick={refreshSpeechTasks}>重新加载</Button>
        </div>}
        {draftError && <p role="alert" className="speech-problem">{draftError}</p>}
        {quoteError && <div className="speech-row speech-problem" role="alert">{quoteError}
          <Button size="sm" variant="secondary" onClick={refreshQuote}><RefreshCw size={14} /> 刷新报价</Button>
        </div>}
        {quote && <div className="speech-row speech-quote" role="status">
          <span>合成 {quote.count} 段 · 复用 {quote.reusedIds.length} 段 · 预计 {quote.total} 积分</span>
          {available !== null && <span className={insufficient ? 'speech-problem' : 'ms-hint'}>可用 {available} 积分{insufficient && ' · 余额不足'}</span>}
        </div>}
        {credit.dailyExceeded && <p className="speech-problem" role="status">本次合成超出今日额度，请减少合成段数或明天再试。</p>}
        {staleCount > 0 && <div className="speech-problem" role="status">{staleCount} 段台词或合成设置已改动，混音前请重新合成。</div>}
        {speechModelUnconfigured && (
          <div className="ms-studio-notice" role="status">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={14} style={{ color: 'var(--warning)', flexShrink: 0 }} />
              尚未配置云端配音模型，设备朗读使用系统声音。
            </span>
            <Button size="sm" variant="secondary" onClick={openModelSettings}>
              <Settings size={13} /> 配置语音模型
            </Button>
          </div>
        )}

        {activeSpeechCount > 0 && (
          <div className="ms-task-monitor" role="status" aria-live="polite">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <Badge tone="brand">
                <Loader2 size={12} className="ms-spin-icon" aria-hidden="true" />
                语音合成进行中（{activeSpeechCount} 段）
              </Badge>
              <span className="ms-hint" style={{ fontSize: '0.78rem' }}>
                完成后波形试听条将自动出现在对应台词下方并存入项目资产
              </span>
            </div>
            <progress className="ms-progress" aria-label="配音队列合成进度" max={100} />
          </div>
        )}

        {/* Multi-Speaker Proportional Timeline & Quick Script Templates */}
        <div className="speech-sequence">
          <div className="speech-row">
            <label htmlFor="speech-mix-format" className="ms-hint">混音格式</label>
            <select className="ms-select" id="speech-mix-format" style={{ width: 'auto' }} value={mixFormat}
              onChange={(event) => setMixFormat(event.target.value === 'wav' ? 'wav' : 'mp3')}>
              <option value="mp3">MP3</option>
              <option value="wav">WAV</option>
            </select>
            <Button size="sm" variant="secondary" disabled={mixing || !batchInput.paragraphs.length}
              onClick={handleMixdown}><Layers size={14} />{mixing ? '混音中…' : '混音到项目'}</Button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ fontSize: '0.84rem' }}>多角色分轨时间轴</strong>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ms-chip"
                onClick={() => {
                  draftDirtyRef.current = true;
                  setParagraphs(SCRIPT_TEMPLATES.launch.map((p) => ({ ...p, id: `${p.id}-${Date.now()}` })));
                  notify({ tone: 'info', title: '已载入「60 秒新品发布双人旁白」示范剧本' });
                }}
              >
                载入发布会示范剧本
              </button>
              <button
                type="button"
                className="ms-chip"
                onClick={() => {
                  draftDirtyRef.current = true;
                  setParagraphs(SCRIPT_TEMPLATES.podcast.map((p) => ({ ...p, id: `${p.id}-${Date.now()}` })));
                  notify({ tone: 'info', title: '已载入「深度播客双人对谈」示范剧本' });
                }}
              >
                载入播客示范剧本
              </button>
              <button
                type="button"
                className="ms-chip"
                onClick={() => setImportModalOpen(true)}
              >
                <ClipboardPaste size={12} aria-hidden="true" /> 批量粘贴台本
              </button>
            </div>
          </div>
          <div className="ms-timeline-bar" role="group" aria-label="配音段落比例时间轴">
            {paragraphs.map((p, idx) => {
              const sec = segmentTimes[idx] / 1000;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`ms-timeline-seg ${idx % 2 === 1 ? 'is-alt' : ''} ${auditionId === p.id ? 'is-speaking' : ''}`}
                  style={{ flex: Math.max(2, sec) }}
                  title={`定位到第 ${idx + 1} 段 · ${p.speaker}`}
                  onClick={() => document.getElementById(idx ? `speech-line-${p.id}` : 'm-speech-text')?.focus()}
                >
                  #{idx + 1} {p.speaker} · {sec > 0 ? `${segments[idx].durationMs ? '' : '约'}${sec.toFixed(1)}s` : '待填台词'}
                </button>
              );
            })}
          </div>
        </div>

        {paragraphs.map((p, idx) => {
          const matchedTask = taskById.get(p.taskId || '');
          const previewTask = taskById.get(previewIds[p.id]);
          const waiting = isTaskActive(matchedTask?.state || '') || isTaskActive(previewTask?.state || '');
          const cannotSubmit = singleDisabled || !p.text.trim() || waiting;
          const assetId = matchedTask?.assetId;
          const audioUrl = matchedTask?.audioUrl;
          return (
            <article key={p.id} className="ms-card" data-speaking={auditionId === p.id || undefined}
              style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div className="speech-row">
                  <Badge tone="brand">#{idx + 1}</Badge>
                  <input
                    className="ms-input"
                    style={{ width: 'min(130px, 42vw)', minBlockSize: 34, fontWeight: 700 }}
                    aria-label="角色名称"
                    value={p.speaker}
                    onChange={(e) => updatePara(p.id, { speaker: e.target.value })}
                  />
                  <select
                    className="ms-select"
                    style={{ width: 'auto', minBlockSize: 34 }}
                    aria-label="输入演绎方式"
                    value={p.inputMode}
                    onChange={(e) => updatePara(p.id, { inputMode: e.target.value as 'intent' | 'literal' })}
                  >
                    <option value="intent">智能演绎</option>
                    <option value="literal">直接朗读</option>
                  </select>
                </div>

                <div className="speech-row">
                  <Badge>{segments[idx].durationMs ? '' : '约 '}{(segmentTimes[idx] / 1000).toFixed(1)} 秒</Badge>
                  {paragraphs.length >= 2 && (
                    <>
                      <Button size="icon" variant="ghost" aria-label="上移本段" title="上移本段" disabled={idx === 0} onClick={() => moveParagraph(idx, -1)}>
                        <ArrowUp size={13} />
                      </Button>
                      <Button size="icon" variant="ghost" aria-label="下移本段" title="下移本段" disabled={idx === paragraphs.length - 1} onClick={() => moveParagraph(idx, 1)}>
                        <ArrowDown size={13} />
                      </Button>
                    </>
                  )}
                  <Button
                    size="icon"
                    variant={auditionId === p.id ? 'primary' : 'ghost'}
                    aria-label={auditionId === p.id ? '停止本段试听' : '设备朗读本段'}
                    title="设备朗读本段 · 免费"
                    onClick={() => auditionParagraph(p)}
                  >
                    {auditionId === p.id ? <Square size={13} /> : <Volume2 size={14} />}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="复制本段台词"
                    title="复制本段"
                    disabled={paragraphs.length >= 100}
                    onClick={() => {
                      draftDirtyRef.current = true;
                      setParagraphs((prev) => [
                        ...prev.slice(0, idx + 1),
                        { ...p, id: crypto.randomUUID(), taskId: undefined },
                        ...prev.slice(idx + 1),
                      ]);
                    }}
                  >
                    <Copy size={14} />
                  </Button>
                  <Button size="sm" variant="ghost" disabled={cannotSubmit} onClick={() => handleSynthesize(p, true)}>
                    AI 试音 · {unitLabel}
                  </Button>
                  <Button size="sm" variant="secondary" disabled={cannotSubmit} onClick={() => handleSynthesize(p)}>
                    <Sparkles size={14} /> 生成本段 · {unitLabel}
                  </Button>
                  {paragraphs.length > 1 && (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="删除本段"
                      onClick={() => {
                        draftDirtyRef.current = true;
                        setParagraphs((prev) => prev.filter((x) => x.id !== p.id));
                      }}
                    >
                      <Trash2 size={15} />
                    </Button>
                  )}
                </div>
              </div>

              <div className="ms-chip-rail">
                {DIRECTOR_TAGS.map((tag) => (
                  <button
                    key={tag.label}
                    type="button"
                    className="ms-chip"
                    onClick={() => updatePara(p.id, { text: `${tag.insert}${p.text}` })}
                  >
                    {tag.label}
                  </button>
                ))}
              </div>

              <textarea
                className="ms-textarea"
                id={idx ? `speech-line-${p.id}` : 'm-speech-text'}
                maxLength={12000}
                value={p.text}
                onChange={(e) => updatePara(p.id, { text: e.target.value })}
                placeholder="输入台词内容，可叠加导演情绪与停顿指令…"
                aria-label={`第 ${idx + 1} 段台词`}
              />

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 160px), 1fr))', gap: 10 }}>
                <div className="ms-field">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <label className="ms-hint" htmlFor={`voice-${p.id}`}>音色（选填）</label>
                    <Button
                      size="sm"
                      variant="ghost"
                      style={{ minBlockSize: 24, padding: '2px 6px', fontSize: '0.72rem' }}
                      onClick={() => setVoiceModalParaId(p.id)}
                    >
                      <Search size={11} /> 音色库
                    </Button>
                  </div>
                  <input
                    id={`voice-${p.id}`}
                    className="ms-input"
                    style={{ minBlockSize: 34 }}
                    value={p.voiceId}
                    onChange={(e) => updatePara(p.id, { voiceId: e.target.value })}
                    placeholder={isFishAudio ? '点上方「音色库」选音色' : '默认音色（如 alloy / nova）'}
                  />
                </div>
                <div className="ms-field">
                  <label className="ms-hint" htmlFor={`spd-${p.id}`}>语速：{p.speed}×</label>
                  <input id={`spd-${p.id}`} type="range" min={0.5} max={2} step={0.1} value={p.speed} onChange={(e) => updatePara(p.id, { speed: Number(e.target.value) })} />
                </div>
                {isFishAudio && (
                  <div className="ms-field">
                    <label className="ms-hint" htmlFor={`vol-${p.id}`}>音量增益：{p.volume > 0 ? `+${p.volume}` : p.volume} dB</label>
                    <input id={`vol-${p.id}`} type="range" min={-12} max={12} step={1} value={p.volume} onChange={(e) => updatePara(p.id, { volume: Number(e.target.value) })} />
                  </div>
                )}
                <div className="ms-field">
                  <label className="ms-hint" htmlFor={`gap-${p.id}`}>段尾停顿：{p.pauseAfterMs || 0} ms</label>
                  <input id={`gap-${p.id}`} type="range" min={0} max={3000} step={100} value={p.pauseAfterMs || 0} onChange={(e) => updatePara(p.id, { pauseAfterMs: Number(e.target.value) })} />
                </div>
              </div>
              {voicePresets.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span className="ms-hint" style={{ fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Bookmark size={11} /> 快捷预设：
                  </span>
                  {voicePresets.slice(0, 6).map((vp) => (
                    <button
                      key={vp.id}
                      type="button"
                      className={`ms-chip ${p.voiceId === vp.voiceId ? 'is-active' : ''}`}
                      onClick={() => updatePara(p.id, { voiceId: vp.voiceId, speed: vp.speed, volume: isFishAudio ? vp.volume : 0 })}
                    >
                      {vp.name}
                    </button>
                  ))}
                </div>
              )}

              {previewTask && <div className="speech-row">
                <span className="ms-hint">AI 试音 · {previewTask.state === 'done' ? '已完成' : previewTask.message}</span>
                {previewTask.audioUrl && <Button size="sm" variant="secondary" onClick={() =>
                  playTrack({ id: previewTask.id, src: previewTask.audioUrl!, title: 'AI 试音 · ' + p.speaker })}>播放试音</Button>}
              </div>}
              {matchedTask && isTaskActive(matchedTask.state) && (
                <div className="ms-task-monitor" role="status" aria-live="polite">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <Badge tone="brand">
                      <Loader2 size={12} className="ms-spin-icon" aria-hidden="true" />
                      {matchedTask.state === 'queued' ? '排队中' : matchedTask.phase === 'preparing' ? '理解台词中' : '合成语音中'} · {matchedTask.message || '处理中…'}
                    </Badge>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await api.stopSpeech(project.id, matchedTask.id);
                        await Promise.all([refreshSpeechTasks(), refreshTasks()]);
                      }}
                    >
                      <Square size={12} /> 停止
                    </Button>
                  </div>
                  <progress className="ms-progress" aria-label={`第 ${idx + 1} 段语音合成进度`} max={100} />
                </div>
              )}

              {matchedTask && isTaskFailedState(matchedTask.state) && (
                <div className="ms-task-monitor is-failed" role="alert">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--danger)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <AlertTriangle size={14} /> {matchedTask.message || '本段语音合成失败'}
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={singleDisabled}
                        onClick={() => retryTake(matchedTask)}
                      >
                        <RefreshCw size={12} /> 重试本段 · {unitLabel}
                      </Button>
                      <Button size="sm" variant="primary" onClick={openModelSettings}>
                        <Settings size={12} /> 检查语音配置
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {matchedTask?.state === 'done' && assetId && audioUrl && (
                <WaveformClip
                  projectId={project.id}
                  assetId={assetId}
                  audioUrl={audioUrl}
                  format={matchedTask.format}
                  onEdit={() => setClip({ id: assetId, src: audioUrl, title: p.speaker || '配音片段' })}
                  onMeasured={onMeasured}
                />
              )}
            </article>
          );
        })}
      </section>

      {/* Right Synthesis History & Web Audio Soundscape Mixer */}
      <aside className="ms-speech-aside" aria-label="配音历史与声景合成器">
        {/* Built-in Procedural Web Audio BGM & FFT Spectrum Deck */}
        <div className="ms-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Music size={15} style={{ color: 'var(--brand)' }} /> 氛围声景合成器
            </strong>
            <Badge tone="brand">零积分离线 WAV</Badge>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {SOUNDSCAPE_PRESETS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                className={`ms-chip ${bgmPreset === pr.id ? 'is-active' : ''}`}
                onClick={() => {
                  setBgmPreset(pr.id);
                  if (bgmPlaying) {
                    synthRef.current?.stop();
                    setBgmPlaying(false);
                  }
                }}
              >
                {pr.name}
              </button>
            ))}
          </div>
          <canvas
            ref={spectrumRef}
            width={260}
            height={48}
            aria-hidden="true"
            style={{
              width: '100%',
              height: 48,
              borderRadius: 8,
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-hairline)',
            }}
          />
          <label className="ms-label" htmlFor="bgm-vol" style={{ fontSize: '0.76rem' }}>
            <span>声景音量</span>
            <span style={{ fontFamily: 'var(--font-mono)' }}>{Math.round(bgmVol * 100)}%</span>
          </label>
          <input
            id="bgm-vol"
            type="range"
            min={0.05}
            max={0.75}
            step={0.05}
            value={bgmVol}
            onChange={(e) => {
              const v = Number(e.target.value);
              setBgmVol(v);
              synthRef.current?.setVolume(v);
            }}
          />
          <div style={{ display: 'flex', gap: 6 }}>
            <Button size="sm" variant={bgmPlaying ? 'danger' : 'secondary'} style={{ flex: 1 }} onClick={toggleSoundscape}>
              {bgmPlaying ? <Pause size={13} /> : <Play size={13} />} {bgmPlaying ? '停止试听' : '实时试听'}
            </Button>
            <Button size="sm" variant="secondary" style={{ flex: 1.2 }} disabled={renderingWav} onClick={handleExportBgmWav}>
              <Download size={13} /> {renderingWav ? '合成中…' : '导出 6s WAV'}
            </Button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
          <strong style={{ fontSize: '0.92rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Mic size={16} style={{ color: 'var(--brand)' }} /> 已生成音频 ({tasks.length + extraAudioAssets.length})
          </strong>
        </div>

        {tasks.length === 0 && extraAudioAssets.length === 0 ? (
          <div className="ms-hint">完成任意段落合成、导出 6s 声景 WAV 或母带混音后，音频轨道会立即出现在此处并支持试听与下载。</div>
        ) : (
          <>
            {extraAudioAssets.map((asset) => (
              <div key={asset.id} className="ms-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <Badge tone="brand">项目音频成片</Badge>
                  <span className="ms-hint">{formatRelativeTime(asset.createdAt)}</span>
                </div>
                <div style={{ fontSize: '0.84rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={asset.name}>
                  {asset.name}
                </div>
                <audio controls preload="none" src={asset.url} style={{ width: '100%', height: 32 }} />
                <div style={{ display: 'flex', gap: 6 }}>
                  <Button
                    size="sm"
                    variant="secondary"
                    style={{ flex: 1 }}
                    onClick={() => playTrack({ id: asset.id, title: asset.name, src: asset.url })}
                  >
                    <Play size={13} /> 全局播放
                  </Button>
                  <a className="ms-btn ms-btn-ghost ms-btn-sm" href={asset.url} download={asset.name}>
                    <Download size={13} /> 下载
                  </a>
                </div>
              </div>
            ))}
            {tasks.map((t) => (
              <div key={t.id} className="ms-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Badge tone={t.state === 'done' ? 'success' : t.state === 'failed' ? 'danger' : 'brand'}>
                    {t.state === 'done' ? '已完成' : t.state === 'failed' ? '失败' : t.state === 'running' ? '合成中' : t.state === 'queued' ? '排队中' : t.state}
                  </Badge>
                  <span className="ms-hint">{t.preview ? 'AI 试音' : 'AI 合成'} · {formatRelativeTime(t.createdAt)}</span>
                </div>
                <div style={{ fontSize: '0.84rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={t.text || t.message}>
                  {t.text || t.message}
                </div>
                <CreditReceipt taskId={t.id} state={t.state} className="ms-hint" />
                {isTaskActive(t.state) && (
                  <>
                    <progress className="ms-progress" aria-label="音频合成进度" max={100} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span className="ms-hint" style={{ fontSize: '0.74rem' }}>{t.message}</span>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          await api.stopSpeech(project.id, t.id);
                          await Promise.all([refreshSpeechTasks(), refreshTasks()]);
                        }}
                      >
                        <Square size={12} /> 停止
                      </Button>
                    </div>
                  </>
                )}
                {isTaskFailedState(t.state) && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <span className="ms-hint" style={{ fontSize: '0.74rem', color: 'var(--danger)' }}>{t.message}</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={singleDisabled}
                      onClick={() => retryTake(t)}
                    >
                      <RefreshCw size={12} /> 重新合成 · {unitLabel}
                    </Button>
                  </div>
                )}
                {t.state === 'done' && t.audioUrl && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <audio controls preload="none" src={t.audioUrl} style={{ width: '100%', height: 32 }} />
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button
                        size="sm"
                        variant="secondary"
                        style={{ flex: 1 }}
                        onClick={() => playTrack({ id: t.id, title: (t.text || '配音作品').slice(0, 28), src: t.audioUrl! })}
                      >
                        <Play size={13} /> 全局播放
                      </Button>
                      <a
                        className="ms-btn ms-btn-ghost ms-btn-sm"
                        href={t.audioUrl}
                        download={`speech-${t.id.slice(0, 8)}.${t.format || 'mp3'}`}
                      >
                        <Download size={13} /> 下载
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </>
        )}
      </aside>

      {/* Fish Audio / Provider Voice Library & Role Presets Modal */}
      <Modal
        open={Boolean(voiceModalParaId)}
        onOpenChange={(v) => {
          if (!v) setVoiceModalParaId(null);
        }}
        title={isFishAudio ? 'Fish Audio 音色库与角色预设' : '语音音色选择与角色预设'}
        description={
          currentSpeechModel.provider
            ? `当前接口：${currentSpeechModel.provider.name}（${currentSpeechModel.modelId || currentSpeechModel.adapter}）— 点击即可应用到当前段落或整角色`
            : '请先配置语音服务接口'
        }
        wide
      >
        {(() => {
          const targetPara = paragraphs.find((item) => item.id === voiceModalParaId) || null;
          const applyVoice = (voiceId: string, voiceName: string, applyAllSpeaker = false) => {
            if (!targetPara) return;
            draftDirtyRef.current = true;
            setParagraphs((prev) =>
              prev.map((item) => {
                if (item.id === targetPara.id || (applyAllSpeaker && item.speaker === targetPara.speaker)) {
                  return { ...item, voiceId };
                }
                return item;
              }),
            );
            notify({
              tone: 'success',
              title: applyAllSpeaker
                ? `已将「${voiceName}」应用到全部「${targetPara.speaker}」段落`
                : `已选择音色「${voiceName}」`,
            });
            setVoiceModalParaId(null);
          };
          const saveCurrentAsPreset = async (voiceId: string, voiceName: string) => {
            if (savingPreset) return;
            const name = (targetPara?.speaker ? `${targetPara.speaker} · ${voiceName}` : voiceName).slice(0, 80);
            setSavingPreset(true);
            try {
              await api.createVoicePreset({
                projectId: project.id,
                name,
                voiceId,
                speed: targetPara?.speed || 1,
                volume: isFishAudio ? targetPara?.volume || 0 : 0,
                ...(currentSpeechModel.providerId && currentSpeechModel.modelId
                  ? { modelSelection: { speech: { providerId: currentSpeechModel.providerId, modelId: currentSpeechModel.modelId } } }
                  : {}),
              });
              await loadVoicePresets();
              notify({ tone: 'success', title: `已保存角色预设「${name}」` });
            } catch (err) {
              notify({ tone: 'error', title: '保存预设失败', description: (err as Error).message });
            } finally {
              setSavingPreset(false);
            }
          };

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  searchProviderVoices(voiceQuery);
                }}
                style={{ display: 'flex', gap: 8 }}
              >
                <input
                  className="ms-input"
                  value={voiceQuery}
                  onChange={(e) => setVoiceQuery(e.target.value)}
                  placeholder={isFishAudio ? '搜索 Fish Audio 音色名称（如：御姐、旁白、男声、播音）…' : '筛选可用音色…'}
                  aria-label="搜索语音音色"
                  style={{ flex: 1 }}
                />
                <Button type="submit" variant="primary" disabled={voiceLoading}>
                  <Search size={14} /> {voiceLoading ? '查询中…' : '搜索音色'}
                </Button>
              </form>

              {voicePresets.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <strong style={{ fontSize: '0.84rem' }}>已保存角色预设 ({voicePresets.length})</strong>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {voicePresets.map((vp) => (
                      <div
                        key={vp.id}
                        className="ms-card"
                        style={{ padding: '4px 8px', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem' }}
                      >
                        <button
                          type="button"
                          style={{ fontWeight: 700, color: 'var(--brand)' }}
                          onClick={() => applyVoice(vp.voiceId, vp.name, false)}
                        >
                          {vp.name}
                        </button>
                        <button
                          type="button"
                          aria-label={`删除预设 ${vp.name}`}
                          style={{ color: 'var(--ink-muted)' }}
                          onClick={async () => {
                            await api.deleteVoicePreset(vp.id);
                            await loadVoicePresets();
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {voiceError && (
                <div className="ms-task-monitor is-failed" role="alert">
                  <span style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>{voiceError}</span>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 250px), 1fr))', gap: 10, maxHeight: 360, overflowY: 'auto' }}>
                {voiceLoading ? (
                  <div className="ms-hint" style={{ padding: 20 }}>正在从语音服务商加载音色列表…</div>
                ) : remoteVoices.length === 0 ? (
                  <div className="ms-hint" style={{ padding: 20 }}>未查找到匹配音色，可更换关键词重试或直接留空使用默认音色。</div>
                ) : (
                  remoteVoices.map((v) => (
                    <div key={v.id} className="ms-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                        <strong style={{ fontSize: '0.88rem', lineHeight: 1.3 }}>{v.name}</strong>
                        <Badge>{v.id.slice(0, 8)}</Badge>
                      </div>
                      {v.description && (
                        <p className="ms-hint" style={{ margin: 0, fontSize: '0.75rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {v.description}
                        </p>
                      )}
                      {v.previewUrl && (
                        <div className="ms-hint">音色样例录音
                          <audio controls preload="none" src={v.previewUrl} aria-label={v.name + '样例录音'} style={{ width: '100%', height: 32 }} />
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>
                        <Button size="sm" variant="primary" onClick={() => applyVoice(v.id, v.name, false)}>
                          应用本段
                        </Button>
                        {targetPara && (
                          <Button size="sm" variant="secondary" onClick={() => applyVoice(v.id, v.name, true)}>
                            套用同角色
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" disabled={savingPreset} onClick={() => saveCurrentAsPreset(v.id, v.name)}>
                          <Bookmark size={12} /> 存预设
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Studio Teleprompter Modal */}
      <Modal
        open={prompterOpen}
        onOpenChange={(v) => {
          if (!v) setPrompterRolling(false);
          setPrompterOpen(v);
        }}
        title="配音导演提词器"
        description="支持平滑自动滚屏与字号调节，适合真人录配与演播预演"
        wide
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '0.84rem' }}>
              <span>提词字号 {prompterSize}px</span>
              <input type="range" min={20} max={44} value={prompterSize} onChange={(e) => setPrompterSize(Number(e.target.value))} aria-label="提词字号" />
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" variant="secondary" onClick={() => { if (prompterScrollRef.current) prompterScrollRef.current.scrollTop = 0; }}>
                回到顶部
              </Button>
              <Button size="sm" variant={prompterRolling ? 'danger' : 'primary'} onClick={() => setPrompterRolling((r) => !r)}>
                {prompterRolling ? <Pause size={14} /> : <Play size={14} />} {prompterRolling ? '暂停滚屏' : '开始滚屏'}
              </Button>
            </div>
          </div>
          <div
            ref={prompterScrollRef}
            tabIndex={0}
            aria-label="提词器正文滚动区"
            style={{
              height: 360,
              overflowY: 'auto',
              borderRadius: 'var(--radius-md)',
              background: '#0d1412',
              color: '#eef4f2',
              padding: '28px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: 24,
            }}
          >
            {paragraphs.map((p, idx) => (
              <div key={p.id} style={{ borderLeft: '3px solid #39be99', paddingLeft: 16 }}>
                <div style={{ fontSize: '0.82rem', color: '#8ff0d2', fontWeight: 700, marginBottom: 6 }}>
                  #{idx + 1} · {p.speaker}（{p.speed}× · 停顿 {p.pauseAfterMs || 0}ms）
                </div>
                <div style={{ fontSize: prompterSize, lineHeight: 1.6, fontWeight: 600 }}>
                  {p.text || '（本段暂未填写台词）'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* Batch Multi-Speaker Plain-Text Script Import Modal */}
      <Modal
        open={importModalOpen}
        onOpenChange={setImportModalOpen}
        title="批量粘贴多角色台本"
        description="每行一条台词，支持「角色：台词」自动分轨，未写角色名将自动交替分配"
        footer={
          <>
            <div style={{ marginInlineEnd: 'auto', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`ms-chip ${importMode === 'replace' ? 'is-active' : ''}`}
                aria-pressed={importMode === 'replace'}
                onClick={() => setImportMode('replace')}
              >
                替换当前剧本
              </button>
              <button
                type="button"
                className={`ms-chip ${importMode === 'append' ? 'is-active' : ''}`}
                aria-pressed={importMode === 'append'}
                onClick={() => setImportMode('append')}
              >
                追加到末尾
              </button>
            </div>
            <Button variant="secondary" onClick={() => setImportModalOpen(false)}>
              取消
            </Button>
            <Button
              variant="primary"
              disabled={parsedImportPreview.length === 0}
              onClick={handleConfirmImportScript}
            >
              <ClipboardPaste size={14} /> 导入 {parsedImportPreview.length || ''} 段台本
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <textarea
            className="ms-textarea"
            style={{ minBlockSize: 196, fontFamily: 'var(--font-sans)', lineHeight: 1.6 }}
            aria-label="粘贴多角色纯文本台本"
            value={importRawText}
            onChange={(e) => setImportRawText(e.target.value)}
            placeholder={'旁白：大家好，欢迎来到果冻AI。\n主持人：今天我们来聊一聊多轨配音与声景编排。\n特邀嘉宾：直接粘贴多行台本即可自动拆分角色轨道。'}
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span className="ms-hint" style={{ fontSize: '0.78rem' }}>
              已继承当前首段语速 ({firstSpeed}×) 与段尾停顿 ({firstPauseMs}ms)，同名角色自动沿用已选音色
            </span>
            {parsedImportPreview.length > 0 && (
              <Badge tone="brand">
                已识别 {parsedImportPreview.length} 段 · {new Set(parsedImportPreview.map((p) => p.speaker)).size} 位角色
              </Badge>
            )}
          </div>
        </div>
      </Modal>
      {timelineOpen && (
        <Modal open onOpenChange={setTimelineOpen} title="字幕校时与导出" wide
          description="按句调整字幕和时间。缺少语音时间戳时，按实际段长或台词长度估算。">
          <SpeechTimeline projectId={project.id} title={project.title} segments={segments} />
        </Modal>
      )}
      {clip && (
        <SpeechClipEditor
          projectId={project.id}
          clip={clip}
          onClose={() => setClip(undefined)}
          onRefresh={onRefresh}
        />
      )}
    </div>
  );
}
