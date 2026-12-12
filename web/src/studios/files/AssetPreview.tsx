import React, { useEffect, useRef, useState } from 'react';
import { Captions, Download, FileText, Film, ImageOff, Maximize2, Music, Play, RotateCw, Workflow } from 'lucide-react';
import { Button } from '../../ui/Primitives';
import {
  assetDescription, assetKind, assetLabels, isTextFile, mediaCaptions, mediaPoster, mediaTime,
  parseCaptions, readTextPreview, type CaptionCue, type PreviewFile,
} from './assetMedia';
import './files.css';

interface PreviewProps {
  file: PreviewFile;
  files?: PreviewFile[];
  allowDownload?: boolean;
}

export function AssetCover({ file, files = [], onOpen }: PreviewProps & { onOpen: () => void }) {
  const kind = assetKind(file);
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(false);
  const [failedPoster, setFailedPoster] = useState<string>();
  const [duration, setDuration] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const candidate = kind === 'video' ? mediaPoster(file, files) : undefined;
  const poster = candidate === failedPoster ? undefined : candidate;
  const icon = { video: Film, audio: Music, document: FileText, image: ImageOff, workflow: Workflow };
  const Icon = icon[kind];
  const thumbnail = file.thumbUrl || (file.projectId && file.id && /^image\/(png|jpeg|webp|avif|gif)$/i.test(file.mime)
    ? `/api/resources/${encodeURIComponent(file.id)}/thumbnail?width=480` : file.url);

  useEffect(() => {
    setFailed(false);
    setDuration(0);
  }, [file.url, file.available, poster]);

  useEffect(() => {
    if (kind !== 'video' || poster || !button.current) return;
    if (!window.IntersectionObserver) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: '140px' });
    observer.observe(button.current);
    return () => observer.disconnect();
  }, [kind, poster]);

  const canLoad = file.available !== false && !failed;
  return (
    <button type="button" ref={button} className={`gd-file-cover gd-file-cover-${kind}`}
      aria-label={`预览${assetLabels[kind]} ${file.name}`} onClick={onOpen}>
      {canLoad && (kind === 'image' || poster) ? (
        <img src={poster || thumbnail} loading="lazy" decoding="async" alt={assetDescription(file)}
          onError={(event) => {
            const img = event.currentTarget;
            if (poster) setFailedPoster(poster);
            else if (kind === 'image' && img.getAttribute('src') !== file.url) img.src = file.url;
            else setFailed(true);
          }} />
      ) : canLoad && kind === 'video' && visible ? (
        <video muted playsInline tabIndex={-1} aria-hidden="true" preload="metadata" src={`${file.url}#t=0.1`}
          data-audio-title={file.name} onError={() => setFailed(true)}
          onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)} />
      ) : (
        <span className="gd-file-symbol"><Icon aria-hidden="true" size={32} />
          {!canLoad ? '预览暂不可用' : kind === 'document' ? file.name.split('.').pop()?.toUpperCase().slice(0, 8) : null}
        </span>
      )}
      {canLoad && kind === 'video' && <span className="gd-file-play"><Play size={19} fill="currentColor" /></span>}
      {Number.isFinite(duration) && duration > 0 && <span className="gd-file-time">{mediaTime(duration)}</span>}
    </button>
  );
}

function Retry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="gd-file-retry" role="alert">
      <span>{message}</span>
      <Button variant="secondary" size="sm" onClick={onRetry}><RotateCw size={14} /> 重试</Button>
    </div>
  );
}

function DocumentPreview({ file, onError, allowDownload }: PreviewProps & { onError: () => void }) {
  const [document, setDocument] = useState<{ text: string; truncated: boolean }>();
  const [pdfUrl, setPdfUrl] = useState('');
  const pdf = file.mime === 'application/pdf' || /\.pdf$/i.test(file.name);
  const text = isTextFile(file);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    let objectUrl = '';
    const load = async () => {
      if (pdf) {
        const result = await fetch(file.url, { signal });
        if (!result.ok) throw new Error('PDF 读取失败');
        const blob = await result.blob();
        if (signal.aborted) return;
        objectUrl = URL.createObjectURL(blob.slice(0, blob.size, 'application/pdf'));
        setPdfUrl(objectUrl);
      } else if (text) {
        const content = await readTextPreview(file.url, signal);
        if (!signal.aborted) setDocument(content);
      }
    };
    void load().catch(() => { if (!signal.aborted) onError(); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.url, pdf, text, onError]);

  if (pdfUrl) return <iframe className="gd-file-pdf" title={file.name} src={`${pdfUrl}${allowDownload ? '' : '#toolbar=0'}`} />;
  if (document) return (
    <>
      <pre className="gd-file-text" tabIndex={0} aria-label={`${file.name} 文本预览`}>{document.text || '文件内容为空'}</pre>
      {document.truncated && <span className="ms-hint">已显示前 512 KB 内容</span>}
    </>
  );
  return text || pdf ? <span className="ms-hint" role="status">正在读取文档…</span> : (
    <div className="gd-file-symbol"><FileText size={26} />{assetDescription(file)}<span className="ms-hint">此格式暂不支持在线预览</span></div>
  );
}

function captionTime(seconds: number) {
  const millis = Math.round(seconds * 1000);
  const hours = Math.floor(millis / 3600000);
  return `${String(hours).padStart(2, '0')}:${mediaTime((millis % 3600000) / 1000)}.${String(millis % 1000).padStart(3, '0')}`;
}

function useCaptions(url: string) {
  const [captions, setCaptions] = useState<{ cues: CaptionCue[]; src: string }>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setCaptions(undefined);
    setError('');
    if (!url) return;
    const controller = new AbortController();
    let src = '';
    void readTextPreview(url, controller.signal).then(({ text, truncated }) => {
      if (controller.signal.aborted) return;
      const cues = parseCaptions(text);
      if (!cues.length || truncated) { setError(truncated ? '字幕超过 512 KB' : '字幕时间码无效'); return; }
      const blocks = cues.map((cue) => `${captionTime(cue.start)} --> ${captionTime(cue.end)}\n${cue.text}`);
      src = URL.createObjectURL(new Blob(['WEBVTT\n\n', blocks.join('\n\n'), '\n'], { type: 'text/vtt' }));
      setCaptions({ cues, src });
    }).catch(() => { if (!controller.signal.aborted) setError('字幕读取失败'); });
    return () => {
      controller.abort();
      if (src) URL.revokeObjectURL(src);
    };
  }, [url, attempt]);
  return { captions, error, retry: () => setAttempt((current) => current + 1) };
}

function MediaPreview({ file, files = [], allowDownload }: PreviewProps) {
  const video = assetKind(file) === 'video';
  const media = useRef<HTMLMediaElement | null>(null);
  const { captions: options, active } = mediaCaptions(file, files);
  const [selection, setSelection] = useState<string>();
  const selected = selection ?? active?.url ?? '';
  const { captions, error, retry } = useCaptions(selected);
  const [time, setTime] = useState(0);
  const [failed, setFailed] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);
  const [trackError, setTrackError] = useState(false);
  const description = assetDescription(file);
  const attributes = {
    controls: true, preload: 'metadata', src: file.url,
    controlsList: allowDownload ? undefined : 'nodownload',
    'aria-label': description, 'data-audio-title': file.name,
    onError: () => setFailed(true),
    onTimeUpdate: (event: React.SyntheticEvent<HTMLMediaElement>) => setTime(event.currentTarget.currentTime),
    ref: (element: HTMLMediaElement | null) => { media.current = element; },
  };
  const fullscreen = async () => {
    const element = media.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!element) return;
    try {
      if (element.requestFullscreen) await element.requestFullscreen();
      else if (element.webkitEnterFullscreen) element.webkitEnterFullscreen();
      else setFullscreenError(true);
    } catch { setFullscreenError(true); }
  };
  const seek = (start: number) => {
    const player = media.current;
    if (!player) return;
    player.currentTime = start;
    void player.play().catch((reason) => { if (reason.name !== 'AbortError') setFailed(true); });
  };
  return (
    <>
      {failed ? <Retry message="媒体加载失败，请检查网络或文件格式。" onRetry={() => { setFailed(false); setTime(0); setFullscreenError(false); }} /> : video ? (
        <video {...attributes} playsInline poster={mediaPoster(file, files)} onLoadedMetadata={(event) => {
          const video = event.currentTarget;
          if (video.videoWidth && video.videoHeight) video.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
        }}>
          {captions && <track key={captions.src} src={captions.src} kind="captions" label="字幕" srcLang="zh" default
            onError={(event) => { event.stopPropagation(); setTrackError(true); }} />}
          {description}
        </video>
      ) : <audio {...attributes}>{description}</audio>}
      <div className="gd-file-actions">
        {video && !failed && <Button size="sm" variant="secondary" onClick={fullscreen}><Maximize2 size={14} /> 全屏播放</Button>}
        {options.length > 0 && (
          <label className="gd-file-caption-picker">
            <Captions size={17} aria-hidden="true" />
            <select className="ms-select" aria-label="字幕文件" value={selected}
              onChange={(event) => { setTrackError(false); setSelection(event.target.value); }}>
              <option value="">关闭字幕</option>
              {options.map((item) => <option key={item.url} value={item.url}>{item.name}</option>)}
            </select>
          </label>
        )}
        {fullscreenError && <span className="ms-hint" role="status">请使用播放器内的全屏按钮</span>}
      </div>
      {error || trackError ? <Retry message={error || '字幕轨加载失败'} onRetry={() => { setTrackError(false); retry(); }} /> : null}
      {captions ? (
        <details className="gd-file-transcript" open>
          <summary>文字稿 · {captions.cues.length} 段</summary>
          <div>
            {captions.cues.map((cue, index) => (
              <button key={index} type="button" disabled={failed} onClick={() => seek(cue.start)}
                aria-current={time >= cue.start && time < cue.end ? 'true' : undefined}>
                <time>{mediaTime(cue.start)}</time><span>{cue.text}</span>
              </button>
            ))}
          </div>
        </details>
      ) : <span className="ms-hint gd-file-description">{description}</span>}
    </>
  );
}

function PreviewContent({ file, files, allowDownload = true }: PreviewProps) {
  const [failed, setFailed] = useState(false);
  const onError = React.useCallback(() => setFailed(true), []);
  const kind = assetKind(file);
  return (
    <div className="gd-file-preview">
      {failed ? <Retry message={`${assetDescription(file)} 暂时无法预览`} onRetry={() => setFailed(false)} />
        : kind === 'image' ? <img src={file.url} alt={assetDescription(file)} onError={onError} />
        : kind === 'video' || kind === 'audio' ? <MediaPreview file={file} files={files} allowDownload={allowDownload} />
        : <DocumentPreview file={file} onError={onError} allowDownload={allowDownload} />}
    </div>
  );
}

export function AssetPreview(props: PreviewProps) {
  return <PreviewContent key={props.file.url} {...props} />;
}

export function DownloadFile({ file, label = '下载原文件' }: { file: PreviewFile; label?: string }) {
  if (file.available === false) return null;
  const href = file.url.startsWith('/api/public/shares/')
    ? `${file.url}${file.url.includes('?') ? '&' : '?'}download=1` : file.url;
  return (
    <a className="ms-btn ms-btn-secondary ms-btn-sm gd-file-download" href={href} download={file.name}
      aria-label={`下载 ${file.name}`}><Download size={14} /><span>{label}</span></a>
  );
}
