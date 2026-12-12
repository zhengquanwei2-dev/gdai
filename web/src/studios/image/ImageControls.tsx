import React, { useRef, useState } from 'react';
import { Check, ImagePlus, Loader2, X } from 'lucide-react';
import { api } from '../../core/api';
import { useToast } from '../../core/store';
import type { Asset } from '../../core/types';
import { Button } from '../../ui/Primitives';
import './image.css';

export const RATIOS = [
  { id: '1:1', label: '1:1 方图', w: 1024, h: 1024 },
  { id: '3:4', label: '3:4 竖版', w: 896, h: 1152 },
  { id: '4:3', label: '4:3 横版', w: 1152, h: 896 },
  { id: '16:9', label: '16:9 电影', w: 1344, h: 768 },
  { id: '9:16', label: '9:16 海报', w: 768, h: 1344 },
  { id: '3:2', label: '3:2 摄影', w: 1216, h: 832 },
  { id: '2:3', label: '2:3 书封', w: 832, h: 1216 },
  { id: '21:9', label: '21:9 宽屏', w: 1536, h: 640 },
];

export const STYLE_CHIPS = [
  { label: '宋瓷留白', text: '东方宋代雅瓷美学，柔和自然窗光，大量留白，克制低饱和釉色，商业静物摄影', colors: ['#87b6a7', '#d7e4dd', '#f6f2eb'] },
  { label: '杂志大片', text: '高端时尚杂志封面光影，中画幅细腻质感，高级建筑几何背景，景深克制', colors: ['#9d423b', '#eed4ae', '#3f4340'] },
  { label: '电影剧照', text: '35mm 柯达胶片颗粒，青金双色轮廓光，宽银幕电影叙事氛围，柔焦远景', colors: ['#254950', '#7aa49c', '#e7aa62'] },
  { label: '新中式空间', text: '宋式极简原木茶室建筑室内摄影，宣纸格栅透出柔和晨光，空气静谧通透', colors: ['#725342', '#c5ae7c', '#e3e0c5'] },
  { label: '产品棚拍', text: '极简无影棚商业产品广告摄影，柔和漫反射高光，材质纹理清晰锐利', colors: ['#575e69', '#b8c4d3', '#e8eff3'] },
  { label: '胶片写真', text: '柯达胶片柔和颗粒质感，自然肤色与电影光影', colors: ['#527264', '#ddb789', '#edc5b3'] },
  { label: '3D 果冻', text: '通透 Q 弹 3D 果冻微光材质，柔和棚拍高光', colors: ['#78d0c7', '#aebde9', '#fac9d6'] },
  { label: '极简插画', text: '扁平杂志感极简插画，高级低饱和配色', colors: ['#d6a140', '#83a59c', '#eb917a'] },
];

export const MASK_INSTRUCTION = '第一张是原图，第二张是黑白选区图。仅修改白色区域，保持黑色区域的内容、构图和光线不变。\n';

export function styledPrompt(prompt: string, style: string | null) {
  const suffix = STYLE_CHIPS.find((s) => s.label === style)?.text;
  return suffix && !prompt.includes(suffix) ? `${prompt.trim()}，${suffix}` : prompt.trim();
}

export function isArtwork(asset: Asset) {
  return asset.mime.startsWith('image/') && !/^gdai-mask-\d+\.png$/i.test(asset.name);
}

export function isReference(asset: Asset) {
  return ['image/png', 'image/jpeg', 'image/webp'].includes(asset.mime) && isArtwork(asset);
}

export function ImagePresets({ ratio, onRatio, style, onStyle }: {
  ratio: string;
  onRatio: (ratio: string) => void;
  style: string | null;
  onStyle: (style: string | null) => void;
}) {
  return (
    <>
      <div className="ms-field">
        <span className="ms-label">画幅比例</span>
        <div className="gd-image-ratios" role="group" aria-label="画幅比例">
          {RATIOS.map((r) => (
            <button type="button" key={r.id} aria-label={r.label} title={r.label}
              aria-pressed={ratio === r.id} onClick={() => onRatio(r.id)}>
              <span className="gd-image-ratio-icon" aria-hidden="true">
                <i style={{ aspectRatio: r.id.replace(':', ' / '), [r.w >= r.h ? 'width' : 'height']: 18 }} />
              </span>
              {r.id}
            </button>
          ))}
        </div>
      </div>
      <div className="ms-field">
        <span className="ms-label">画面风格</span>
        <div className="gd-image-styles" role="group" aria-label="画面风格">
          <button type="button" aria-pressed={!style} onClick={() => onStyle(null)}>
            {!style && <Check size={13} />} 原生质感
          </button>
          {STYLE_CHIPS.map((s) => (
            <button key={s.label} type="button" title={s.text} aria-pressed={style === s.label}
              onClick={() => onStyle(style === s.label ? null : s.label)}>
              {style === s.label ? <Check size={13} /> : (
                <span className="gd-image-color-key" aria-hidden="true">
                  {s.colors.map((color) => <i key={color} style={{ background: color }} />)}
                </span>
              )}
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

const MAX_REFERENCES = 16;

export function ReferencePicker({ projectId, active, references, onChange, onUpload, busy, setBusy, editing }: {
  projectId: string;
  active?: Asset | null;
  references: Asset[];
  onChange: (ids: string[]) => void;
  onUpload: (asset: Asset) => Promise<void>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  editing?: boolean;
}) {
  const { notify } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const ids = references.map((asset) => asset.id);
  const hasCurrent = Boolean(active && ids.includes(active.id));
  const full = !editing && ids.length >= MAX_REFERENCES;
  const remove = (id: string) => onChange(ids.filter((item) => item !== id));

  async function upload(files: File[]) {
    if (!files.length || busy) return;
    if (editing ? files.length > 1 : files.length + ids.length > MAX_REFERENCES) {
      notify({ tone: 'error', title: editing ? '请选择一张原图' : `一次最多可用 ${MAX_REFERENCES} 张参考图` });
      return;
    }
    if (files.some((file) => !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 32 * 1024 * 1024)) {
      notify({ tone: 'error', title: '请选择 32 MB 以内的 PNG、JPEG 或 WebP 图片' });
      return;
    }
    setBusy(true);
    const uploaded: Asset[] = [];
    try {
      for (const file of files) {
        uploaded.push(await api.uploadAsset(projectId, file));
      }
    } catch (error) {
      notify({ tone: 'error', title: `上传中断，已完成 ${uploaded.length} 张`, description: (error as Error).message });
    }
    try {
      if (uploaded.length) {
        if (!editing) onChange([...ids, ...uploaded.map((asset) => asset.id)]);
        await onUpload(uploaded[0]);
      }
    } catch (error) {
      notify({ tone: 'error', title: '已上传，刷新项目失败', description: (error as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`gd-image-references ${dragging ? 'is-dragging' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); void upload(Array.from(e.dataTransfer.files)); }}>
      <input hidden type="file" ref={inputRef} multiple={!editing} accept="image/png,image/jpeg,image/webp"
        onChange={(e) => { void upload(Array.from(e.target.files || [])); e.target.value = ''; }} />
      <div className="gd-image-reference-row">
        <Button variant="secondary" size="sm" disabled={busy || full} onClick={() => inputRef.current?.click()}>
          {busy ? <Loader2 className="ms-spin-icon" size={15} /> : <ImagePlus size={15} />}
          {busy ? '上传中…' : editing ? '上传原图' : '上传参考图'}
        </Button>
        {active && !editing && isReference(active) && (
          <label className="gd-image-use-active">
            <input type="checkbox" checked={hasCurrent} aria-label="以当前画布图片作为图生图参考"
              disabled={busy || (full && !hasCurrent)}
              onChange={() => hasCurrent ? remove(active.id) : onChange([...ids, active.id])} />
            引用当前图
          </label>
        )}
        {editing && active && <span className="ms-hint" title={active.name}>{active.name}</span>}
      </div>
      {!editing && references.length > 0 && (
        <div className="gd-image-reference-strip" role="group" aria-label="已选参考图">
          {references.map((asset, index) => (
            <button key={asset.id} type="button" title={`移除参考图 ${asset.name}`} disabled={busy}
              aria-label={`移除参考图 ${asset.name}`} onClick={() => remove(asset.id)}>
              <img alt="" src={`/api/projects/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(asset.id)}/thumb?w=128`} />
              <span>{index + 1}</span><X size={16} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
