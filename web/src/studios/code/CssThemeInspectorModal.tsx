import React, { useEffect, useState } from 'react';
import { Palette, RotateCcw, Save } from 'lucide-react';
import { api } from '../../core/api';
import { playChime } from '../../core/sound';
import { useToast } from '../../core/store';
import { Modal } from '../../ui/Modal';
import { Badge, Button } from '../../ui/Primitives';

function normalizeHex(raw: string): string {
  const s = raw.toLowerCase();
  if (s.length === 4) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  return s;
}

const SEMANTIC_VAR_LABELS: Record<string, string> = {
  '--bg': '页面底色',
  '--surface': '卡片背景',
  '--brand': '主题强调色',
  '--ink': '主文字色',
  '--muted': '次要说明色',
  '--border': '边框线条色',
  '--accent': '辅助点缀色',
};

const ORIENTAL_PALETTES = [
  { name: '天青瓷韵', colors: { '--bg': '#f5f7f5', '--surface': '#ffffff', '--brand': '#0c6b53', '--ink': '#101916', '--muted': '#4b5d56', '--border': '#dce3df' } },
  { name: '宣纸墨染', colors: { '--bg': '#f7f3eb', '--surface': '#fffdf9', '--brand': '#2c3e50', '--ink': '#1c1917', '--muted': '#57534e', '--border': '#e4dccf' } },
  { name: '暗夜曜石', colors: { '--bg': '#0c1210', '--surface': '#151e1b', '--brand': '#39be99', '--ink': '#eef4f2', '--muted': '#9cb0a8', '--border': '#25332e' } },
  { name: '朱砂故宫', colors: { '--bg': '#faf5f2', '--surface': '#ffffff', '--brand': '#9f1239', '--ink': '#1f1215', '--muted': '#6b4c52', '--border': '#eadad6' } },
];

interface ParsedColorEntry {
  orig: string;
  current: string;
  varName?: string;
  label: string;
}

function guessSemanticLabel(varName: string | undefined, hex: string, index: number): string {
  if (varName && SEMANTIC_VAR_LABELS[varName]) return SEMANTIC_VAR_LABELS[varName];
  if (varName) return varName.replace(/^--/, '');
  const n = normalizeHex(hex);
  if (n === '#ffffff' || n === '#f5f7f5') return '浅色画布 / 卡片底';
  if (n === '#0c6b53') return '品牌主色';
  if (n === '#101916') return '正文主文字';
  return `样式色值 #${index + 1}`;
}

export function CssThemeInspectorModal({
  open,
  onOpenChange,
  projectId,
  files,
  onApplied,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  projectId: string;
  files: Array<{ path: string }>;
  onApplied: () => Promise<void>;
}) {
  const { notify } = useToast();
  const [targetFile, setTargetFile] = useState('');
  const [rawCss, setRawCss] = useState('');
  const [colors, setColors] = useState<ParsedColorEntry[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const cssFile = files.find((f) => f.path.endsWith('.css'))?.path || files.find((f) => f.path.endsWith('.html'))?.path || '';
    setTargetFile(cssFile);
    if (!cssFile) return;
    api
      .readSourceFile(projectId, cssFile)
      .then((res) => {
        const text = res.content || '';
        setRawCss(text);
        const varMap = new Map<string, string>();
        for (const m of text.matchAll(/(--[\w-]+)\s*:\s*(#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3}))\b/g)) {
          if (!varMap.has(m[2])) varMap.set(m[2], m[1]);
        }
        const matches = [...text.matchAll(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)].map((m) => m[0]);
        const unique = [...new Set(matches)].slice(0, 12);
        setColors(
          unique.map((hex, i) => {
            const varName = varMap.get(hex);
            return {
              orig: hex,
              current: normalizeHex(hex),
              varName,
              label: guessSemanticLabel(varName, hex, i),
            };
          }),
        );
      })
      .catch(() => {});
  }, [open, projectId, files]);

  const applyPreset = (preset: Record<string, string>) => {
    const presetValues = Object.values(preset);
    setColors((prev) =>
      prev.map((c, idx) => {
        if (c.varName && preset[c.varName]) return { ...c, current: preset[c.varName] };
        return presetValues[idx] ? { ...c, current: presetValues[idx] } : c;
      }),
    );
  };

  const resetAll = () => {
    setColors((prev) => prev.map((c) => ({ ...c, current: normalizeHex(c.orig) })));
  };

  const handleApply = async () => {
    if (!targetFile || saving) return;
    setSaving(true);
    try {
      let nextCss = rawCss;
      for (const c of colors) {
        if (normalizeHex(c.orig) !== c.current.toLowerCase()) {
          if (c.varName) {
            nextCss = nextCss.replace(
              new RegExp(`(${c.varName}\\s*:\\s*)${c.orig.replace('#', '\\#')}`, 'gi'),
              `$1${c.current}`,
            );
          } else {
            nextCss = nextCss.split(c.orig).join(c.current);
          }
        }
      }
      await api.writeSourceFile(projectId, targetFile, nextCss);
      playChime('success');
      notify({ tone: 'success', title: `已更新 ${targetFile} 配色并刷新预览` });
      await onApplied();
      onOpenChange(false);
    } catch (err) {
      notify({ tone: 'error', title: (err as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="可视化页面调色盘"
      description={targetFile ? `自动识别 ${targetFile} 中的语义色值，点选东方预设或单独微调后实时生效` : '暂未找到样式文件'}
      footer={
        <>
          <Button variant="ghost" onClick={resetAll} disabled={!colors.length}>
            <RotateCcw size={14} /> 恢复原色
          </Button>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>取消</Button>
          <Button variant="primary" disabled={!colors.length || saving} onClick={handleApply}>
            <Save size={14} /> {saving ? '应用配色中…' : '应用配色并刷新预览'}
          </Button>
        </>
      }
    >
      {colors.length === 0 ? (
        <div className="ms-hint" style={{ padding: 16 }}>当前样式文件中未解析到颜色值。</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="ms-hint" style={{ fontSize: '0.76rem' }}>一键东方预设：</span>
            {ORIENTAL_PALETTES.map((p) => (
              <button
                key={p.name}
                type="button"
                className="ms-chip"
                onClick={() => applyPreset(p.colors)}
              >
                <span style={{ width: 10, height: 10, borderRadius: 99, background: p.colors['--brand'], display: 'inline-block' }} />
                {p.name}
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: 10 }}>
            {colors.map((c, idx) => (
              <label
                key={`${c.orig}-${idx}`}
                className="ms-card"
                style={{ padding: 10, display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}
              >
                <input
                  type="color"
                  value={c.current}
                  aria-label={`调整 ${c.label}`}
                  onChange={(e) =>
                    setColors((prev) => prev.map((item, i) => (i === idx ? { ...item, current: e.target.value } : item)))
                  }
                  style={{ width: 34, height: 34, border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {c.label}
                  </div>
                  <div className="ms-hint" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                    {c.current.toUpperCase()}
                  </div>
                </div>
                {normalizeHex(c.orig) !== c.current.toLowerCase() && (
                  <Badge tone="brand" style={{ marginLeft: 'auto' }}>改</Badge>
                )}
              </label>
            ))}
          </div>
        </div>
      )}
      <div className="ms-hint" style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
        <Palette size={13} /> 适合快速换肤品牌色与背景底色，无需手动查找替换。
      </div>
    </Modal>
  );
}
