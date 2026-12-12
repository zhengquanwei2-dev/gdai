import React, { useEffect, useRef, useState } from 'react';
import {
  Check, Columns2, Download, ExternalLink, History, Maximize2, Monitor,
  MousePointer2, PanelTop, RefreshCw, Share2, Smartphone, Tablet, X,
} from 'lucide-react';
import { Button } from '../../ui/Primitives';
import { RowActionMenu } from '../../ui/RowActionMenu';
import { useToast } from '../../core/store';
import {
  editPageField, inlinePageFiles, markFields, pageFields, sandboxPage,
  type FieldChanges, type PageField,
} from './pageSource';

const devices = [
  { width: 0, label: '自适应', icon: PanelTop },
  { width: 1280, label: '桌面', icon: Monitor },
  { width: 768, label: '平板', icon: Tablet },
  { width: 375, label: '手机', icon: Smartphone },
];

function colorHex(value: unknown, fallback: string) {
  if (typeof value !== 'string') return fallback;
  const rgb = value.match(/^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/);
  if (!rgb || rgb[4] === '0') return fallback;
  return '#' + rgb.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, '0')).join('');
}

interface DraftPreview {
  source: string;
  document: string;
  fields: PageField[];
}

interface PagePreviewProps {
  title: string;
  entry: string;
  url: string;
  revision: number;
  frameRef: React.RefObject<HTMLIFrameElement | null>;
  dirtyFiles: Set<string>;
  read: (path: string) => Promise<string>;
  apply: (path: string, before: string, after: string) => boolean;
  expanded: boolean;
  toggleExpanded: () => void;
  onRefresh: () => void;
  onShare: () => void;
  onHistory: () => void;
  onDownload: () => void;
  children: React.ReactNode;
}

export function PagePreview({
  title, entry, url, revision, frameRef, dirtyFiles, read, apply, expanded, toggleExpanded,
  onRefresh, onShare, onHistory, onDownload, children,
}: PagePreviewProps) {
  const { notify } = useToast();
  const stage = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [width, setWidth] = useState(0);
  const [visual, setVisual] = useState(false);
  const [draft, setDraft] = useState<DraftPreview | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(-1);
  const [initial, setInitial] = useState<FieldChanges>({});
  const [changes, setChanges] = useState<FieldChanges>({});
  const hasDraft = Boolean(dirtyFiles.size);
  const needDraft = Boolean(url && (visual || hasDraft));
  const field = draft?.fields[selected];

  useEffect(() => {
    const observer = new ResizeObserver(([box]) => {
      const { width, height } = box.contentRect;
      if (width && height) setBounds({ width, height });
    });
    if (stage.current) observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setError('');
    setSelected(-1);
    setChanges({});
    if (!needDraft) {
      setDraft(null);
      return;
    }
    let alive = true;
    const timer = window.setTimeout(async () => {
      try {
        const source = await read(entry);
        const fields = visual ? pageFields(source) : [];
        const marked = visual ? markFields(source, fields) : source;
        const html = await inlinePageFiles(marked, entry, async (path) => dirtyFiles.has(path) ? read(path) : undefined);
        if (alive) setDraft({ source, document: sandboxPage(html, url, visual), fields });
      } catch (err) {
        if (alive) setError((err as Error).message);
      }
    }, visual ? 0 : 280);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [needDraft, entry, url, revision, visual, dirtyFiles, read]);

  useEffect(() => {
    if (!visual || !draft) return;
    const pick = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || event.data?.type !== 'gdai-page-field') return;
      const { index, color, backgroundColor, fontSize } = event.data;
      if (!Number.isInteger(index) || !draft.fields[index]) return;
      setSelected(index);
      setChanges({});
      setInitial({
        text: draft.fields[index].text,
        color: colorHex(color, '#101916'),
        backgroundColor: colorHex(backgroundColor, '#ffffff'),
        fontSize: `${Math.round(parseFloat(fontSize) || 16)}px`,
      });
    };
    window.addEventListener('message', pick);
    return () => window.removeEventListener('message', pick);
  }, [draft, visual, frameRef]);

  const update = (patch: FieldChanges) => {
    const next = { ...changes, ...patch };
    setChanges(next);
    frameRef.current?.contentWindow?.postMessage({ type: 'gdai-update-field', changes: next }, '*');
  };
  const commit = () => {
    if (!draft || !field) return;
    const next = editPageField(draft.source, field, changes);
    if (!apply(entry, draft.source, next)) return;
    setVisual(false);
    notify({ tone: 'success', title: `已更新 ${entry} 草稿` });
  };

  const phone = width === 375;
  const frameWidth = width + (phone ? 20 : 0);
  const scale = width ? Math.min(1, Math.max(0.1, bounds.width / frameWidth)) : 1;
  const frameHeight = Math.max(1, Math.floor(bounds.height / scale));
  const frame = url && (
    <iframe
      key={revision}
      ref={frameRef}
      title={`${title} 实时预览${width ? ` (${width}px)` : ''}`}
      src={url}
      srcDoc={needDraft ? draft?.document : undefined}
      sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"
      referrerPolicy="no-referrer"
      style={{ width: width || '100%', height: '100%' }}
    />
  );
  const deviceLabel = width ? `${width}px` : '自适应';

  return (
    <>
      <div className="gd-page-toolbar">
        <div className="ms-ide-viewport-switcher" role="group" aria-label="切换预览视口宽度">
          {devices.map(({ width: pixels, label, icon: Icon }) => (
            <button
              key={pixels}
              type="button"
              aria-pressed={width === pixels}
              aria-label={`预览视口 ${pixels ? `${pixels}px` : label}`}
              title={pixels ? `${label} ${pixels}px` : label}
              onClick={() => setWidth(pixels)}
            >
              <Icon size={16} /> <span>{label}</span>
            </button>
          ))}
        </div>
        <select className="gd-device-select" aria-label="预览设备" value={width} onChange={(e) => setWidth(Number(e.target.value))}>
          {devices.map((device) => <option key={device.width} value={device.width}>{device.label}{device.width ? ` ${device.width}` : ''}</option>)}
        </select>
        <div className="gd-page-actions">
          <Button variant={visual ? 'secondary' : 'ghost'} size="sm" disabled={!url} onClick={() => setVisual(!visual)} aria-pressed={visual} aria-label="可视编辑" title="可视编辑">
            <MousePointer2 size={15} /> <span>{visual ? '退出编辑' : '可视编辑'}</span>
          </Button>
          <Button variant="ghost" size="icon" aria-label="版本对比" title="版本对比" onClick={onHistory}>
            <History size={16} />
          </Button>
          <Button variant="primary" size="sm" onClick={onShare} title="分享网页成品">
            <Share2 size={14} /> 分享<span>成品</span>
          </Button>
          <RowActionMenu ariaLabel="更多预览操作" actions={[
            { id: 'refresh', label: '刷新预览', icon: <RefreshCw size={15} />, onSelect: onRefresh },
            { id: 'window', label: '新窗口打开已保存网页', icon: <ExternalLink size={15} />, disabled: !url, onSelect: () => { window.open(url, '_blank', 'noopener,noreferrer'); } },
            { id: 'layout', label: expanded ? '恢复分屏代码编辑' : '放大预览视图', icon: expanded ? <Columns2 size={15} /> : <Maximize2 size={15} />, onSelect: toggleExpanded },
            { id: 'export', label: '导出独立单页 HTML', icon: <Download size={15} />, disabled: !url, onSelect: onDownload },
          ]} />
        </div>
      </div>
      {url && <div className="gd-page-status">
        <span>{hasDraft ? '草稿预览' : '实时预览'}</span>
        <span title={entry}>{entry}</span>
        <span>{deviceLabel}{scale < 1 ? ` · ${Math.round(scale * 100)}%` : ''}</span>
        <button type="button" aria-label="刷新预览" title="刷新预览" onClick={onRefresh}><RefreshCw size={13} /></button>
        <button type="button" className="gd-preview-expand" aria-label={expanded ? '恢复分屏代码编辑' : '放大预览视图'} title={expanded ? '恢复分屏代码编辑' : '放大预览视图'} onClick={toggleExpanded}>
          {expanded ? <Columns2 size={14} /> : <Maximize2 size={14} />}
        </button>
      </div>}
      {error && <span className="gd-page-warning" role="alert">草稿预览失败，{error}</span>}
      <div className={`ms-ide-preview-stage gd-page-stage${width && url ? ' is-scaled' : ''}`} ref={stage}>
        {!url ? children : !width ? frame : (
          <div className="gd-page-viewport" style={{
            width: frameWidth, height: phone ? Math.min(876, frameHeight) : frameHeight,
            transform: `scale(${scale})`,
          }}>
            {phone ? <div className="ms-device-bezel">{frame}<div className="ms-device-homebar" aria-hidden="true" /></div> : frame}
          </div>
        )}
      </div>
      {visual && url && (
        <div className="gd-page-inspector" role="group" aria-label="页面元素编辑">
          <div>
            <select className="ms-input" aria-label="可编辑元素" value={selected} onChange={(e) => {
              frameRef.current?.contentWindow?.postMessage({ type: 'gdai-select-field', index: Number(e.target.value) }, '*');
            }}>
              <option value="-1" disabled>{draft && !draft.fields.length ? '当前页面没有可编辑的静态文字' : '点选预览中的文字'}</option>
              {draft?.fields.map((item, index) => <option value={index} key={item.from}>{item.tag} · {item.text.slice(0, 40)}</option>)}
            </select>
            <Button size="icon" variant="ghost" aria-label="退出可视编辑" title="退出可视编辑" onClick={() => setVisual(false)}><X size={15} /></Button>
          </div>
          {field && <>
            <textarea className="ms-input" rows={2} aria-label="页面文字" value={changes.text ?? initial.text} onChange={(e) => update({ text: e.target.value })} />
            <div className="gd-field-styles">
              <label>文字<input type="color" value={changes.color ?? initial.color} onChange={(e) => update({ color: e.target.value })} /></label>
              <label>底色<input type="color" value={changes.backgroundColor ?? initial.backgroundColor} onChange={(e) => update({ backgroundColor: e.target.value })} /></label>
              <label>字号<input type="number" min="1" max="400" value={parseInt(changes.fontSize ?? initial.fontSize ?? '16') || ''} onChange={(e) => update({ fontSize: `${e.target.value}px` })} /></label>
              <Button size="sm" variant="primary" disabled={!Object.keys(changes).length || (!!changes.fontSize && !(parseInt(changes.fontSize) >= 1 && parseInt(changes.fontSize) <= 400))} onClick={commit}><Check size={14} />应用</Button>
            </div>
          </>}
        </div>
      )}
    </>
  );
}
