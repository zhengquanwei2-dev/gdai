import React, { useEffect, useRef } from 'react';
import type { Asset } from '../../core/types';

export type ProceduralArtStyle = 'celadon' | 'bauhaus' | 'aurora';

/**
 * Real-time RGB & Luminance Histogram Canvas computed directly from the active image
 * (with live CSS color-grading filter applied so histogram curves respond instantaneously).
 */
export function ImageHistogram({ src, filterCss }: { src: string; filterCss?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!src) return;
    let alive = true;
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!alive) return;
      const sample = document.createElement('canvas');
      sample.width = 96;
      sample.height = 72;
      const sctx = sample.getContext('2d');
      if (!sctx) return;
      if (filterCss) sctx.filter = filterCss;
      sctx.drawImage(img, 0, 0, sample.width, sample.height);
      const data = sctx.getImageData(0, 0, sample.width, sample.height).data;

      const bins = 64;
      const rB = new Uint32Array(bins);
      const gB = new Uint32Array(bins);
      const bB = new Uint32Array(bins);
      const lB = new Uint32Array(bins);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 64) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
        rB[Math.min(bins - 1, r >> 2)]++;
        gB[Math.min(bins - 1, g >> 2)]++;
        bB[Math.min(bins - 1, b >> 2)]++;
        lB[Math.min(bins - 1, l >> 2)]++;
      }

      const maxVal = Math.max(1, ...rB, ...gB, ...bB, ...lB);
      const out = canvasRef.current;
      if (!out) return;
      const ctx = out.getContext('2d');
      if (!ctx) return;
      const W = out.width;
      const H = out.height;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#0e1614';
      ctx.fillRect(0, 0, W, H);

      // Subtle grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (const gx of [W * 0.25, W * 0.5, W * 0.75]) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }

      const drawCurve = (arr: Uint32Array, fill: string, stroke: string) => {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let i = 0; i < bins; i++) {
          const x = (i / (bins - 1)) * W;
          const y = H - Math.min(1, Math.sqrt(arr[i] / maxVal)) * (H - 8);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      };

      drawCurve(rB, 'rgba(248, 113, 113, 0.24)', 'rgba(248, 113, 113, 0.75)');
      drawCurve(gB, 'rgba(57, 190, 153, 0.28)', 'rgba(57, 190, 153, 0.85)');
      drawCurve(bB, 'rgba(96, 165, 250, 0.24)', 'rgba(96, 165, 250, 0.75)');
      drawCurve(lB, 'rgba(255, 255, 255, 0.14)', 'rgba(255, 255, 255, 0.65)');
    };
    img.src = src;
    return () => {
      alive = false;
    };
  }, [src, filterCss]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
        <span>实时 RGB / 亮度直方图</span>
        <span>暗部 · 中间调 · 高光</span>
      </div>
      <canvas
        ref={canvasRef}
        width={280}
        height={72}
        aria-label="图像 RGB 与亮度直方图"
        style={{ width: '100%', height: 72, borderRadius: 10, border: '1px solid var(--border-hairline)' }}
      />
    </div>
  );
}

export async function renderProceduralArtBlob(style: ProceduralArtStyle): Promise<{ blob: Blob; filename: string; label: string }> {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  if (style === 'bauhaus') {
    ctx.fillStyle = '#f5efe2';
    ctx.fillRect(0, 0, 1024, 768);
    // Architectural grid
    ctx.strokeStyle = 'rgba(16,25,22,0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 1024; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 768); ctx.stroke();
    }
    for (let y = 0; y < 768; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke();
    }
    // Bold Bauhaus celadon arch + amber pillar + cinnabar circle
    ctx.fillStyle = '#0c6b53';
    ctx.beginPath();
    ctx.arc(380, 480, 220, Math.PI, 0);
    ctx.lineTo(600, 768);
    ctx.lineTo(160, 768);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d6b267';
    ctx.fillRect(540, 140, 190, 460);

    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.arc(690, 260, 108, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#101916';
    ctx.fillRect(160, 120, 240, 34);
    ctx.fillRect(160, 174, 150, 14);
  } else if (style === 'aurora') {
    const bg = ctx.createLinearGradient(0, 0, 1024, 768);
    bg.addColorStop(0, '#07110e');
    bg.addColorStop(0.55, '#0d221c');
    bg.addColorStop(1, '#121922');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 768);

    const orb = (x: number, y: number, r: number, c1: string) => {
      const g = ctx.createRadialGradient(x, y, 10, x, y, r);
      g.addColorStop(0, c1);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1024, 768);
    };
    orb(320, 280, 340, 'rgba(57, 190, 153, 0.52)');
    orb(700, 460, 320, 'rgba(214, 178, 103, 0.42)');
    orb(560, 180, 260, 'rgba(96, 165, 250, 0.34)');

    // Crisp luminous orbital rings
    ctx.strokeStyle = 'rgba(143, 240, 210, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(512, 384, 340, 128, -0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 198, 134, 0.32)';
    ctx.beginPath();
    ctx.ellipse(512, 384, 260, 96, 0.32, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Song Dynasty Celadon Mist & Mountains
    const sky = ctx.createLinearGradient(0, 0, 0, 768);
    sky.addColorStop(0, '#eef5f2');
    sky.addColorStop(0.48, '#d4e7df');
    sky.addColorStop(1, '#a9cec1');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1024, 768);

    const sun = ctx.createRadialGradient(710, 210, 14, 710, 210, 210);
    sun.addColorStop(0, 'rgba(245, 224, 174, 0.96)');
    sun.addColorStop(0.4, 'rgba(232, 198, 134, 0.42)');
    sun.addColorStop(1, 'rgba(232, 198, 134, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(460, 0, 520, 460);

    const drawRidge = (baseY: number, amp: number, freq: number, phase: number, color: string) => {
      ctx.beginPath();
      ctx.moveTo(0, 768);
      for (let x = 0; x <= 1024; x += 12) {
        const y = baseY - Math.sin(x * freq + phase) * amp - Math.cos(x * freq * 0.45) * (amp * 0.48);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(1024, 768);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    drawRidge(485, 78, 0.0042, 0.4, 'rgba(69, 132, 112, 0.36)');
    drawRidge(560, 66, 0.0055, 2.1, 'rgba(32, 105, 84, 0.58)');
    drawRidge(648, 52, 0.0068, 4.2, 'rgba(12, 74, 58, 0.84)');
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(0, 680, 1024, 88);
  }

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('导出样图失败'))), 'image/png'),
  );
  const meta: Record<ProceduralArtStyle, { prefix: string; label: string }> = {
    celadon: { prefix: 'song-celadon-mist', label: '宋瓷山岚' },
    bauhaus: { prefix: 'bauhaus-porcelain', label: '包豪斯几何' },
    aurora: { prefix: 'obsidian-jade-aurora', label: '黑曜极光' },
  };
  return {
    blob,
    filename: `${meta[style].prefix}-${Date.now().toString().slice(-4)}.png`,
    label: meta[style].label,
  };
}

export async function exportContactSheetBlob(images: Asset[], projectTitle: string): Promise<Blob> {
  const slice = images.slice(0, 6);
  const cols = slice.length <= 2 ? 2 : 3;
  const rows = Math.ceil(slice.length / cols);
  const W = 1440;
  const H = 220 + rows * 420;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  ctx.fillStyle = '#f5f7f5';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#101916';
  ctx.font = '700 40px "Songti SC", Georgia, serif';
  ctx.fillText(`${projectTitle} · 作品集拼图总览`, 64, 92);
  ctx.fillStyle = '#4b5d56';
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText(`JELLY AI ATELIER CONTACT SHEET · ${slice.length} WORKS`, 64, 132);

  const cellW = Math.floor((W - 128 - (cols - 1) * 28) / cols);
  const cellH = 340;

  for (let i = 0; i < slice.length; i++) {
    const asset = slice[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 64 + col * (cellW + 28);
    const y = 176 + row * 412;

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#d7e0dc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, cellW, cellH + 54, 16);
    ctx.fill();
    ctx.stroke();

    try {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej();
        img.src = asset.url;
      });
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + 12, y + 12, cellW - 24, cellH - 12, 10);
      ctx.clip();
      const s = Math.max((cellW - 24) / (img.naturalWidth || 1), (cellH - 12) / (img.naturalHeight || 1));
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      ctx.drawImage(img, x + 12 + (cellW - 24 - dw) / 2, y + 12 + (cellH - 12 - dh) / 2, dw, dh);
      ctx.restore();
    } catch {
      throw new Error(`无法读取图片 ${asset.name}`);
    }

    ctx.fillStyle = '#101916';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(`#${i + 1}  ${asset.name.slice(0, 28)}`, x + 16, y + cellH + 34);
  }

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('拼图导出失败'))), 'image/png'),
  );
}
