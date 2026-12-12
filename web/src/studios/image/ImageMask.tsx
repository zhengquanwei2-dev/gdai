import React, { useEffect, useRef, useState } from 'react';
import Konva from 'konva';

export interface StrokeRecord {
  tool: 'brush' | 'eraser';
  size: number;
  points: number[];
}

export function ImageMask({ src, editable, strokes, onStroke, brushSize, tool }: {
  src: string;
  editable: boolean;
  strokes: StrokeRecord[];
  onStroke: (stroke: StrokeRecord) => void;
  brushSize: number;
  tool: StrokeRecord['tool'];
}) {
  const container = useRef<HTMLDivElement>(null);
  const mask = useRef<Konva.Layer | null>(null);
  const brush = useRef({ brushSize, tool, onStroke });
  brush.current = { brushSize, tool, onStroke };
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = container.current;
    if (!host) return;
    setFailed(false);
    const stage = new Konva.Stage({ container: host, width: 1, height: 1 });
    const base = new Konva.Layer({ listening: false });
    const overlay = new Konva.Layer({ listening: false });
    stage.add(base, overlay);
    mask.current = overlay;
    const image = new Image();
    // The stage bounds match the visible image. Every path stays in source pixels.
    const resize = () => {
      if (!image.naturalWidth || !host.clientWidth || !host.clientHeight) return;
      const scale = Math.min(host.clientWidth / image.naturalWidth, host.clientHeight / image.naturalHeight);
      stage.size({ width: image.naturalWidth * scale, height: image.naturalHeight * scale });
      stage.scale({ x: scale, y: scale });
      stage.batchDraw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    image.onload = () => {
      base.add(new Konva.Image({ image }));
      resize();
      stage.getContent().classList.add('gd-image-ready');
    };
    image.onerror = () => setFailed(true);
    image.src = src;

    let drawing: StrokeRecord | undefined;
    let line: Konva.Line | undefined;
    const finish = () => {
      if (!drawing) return;
      brush.current.onStroke(drawing);
      drawing = undefined;
      line = undefined;
    };
    if (editable) {
      stage.on('mousedown touchstart', (event) => {
        if (drawing || !image.naturalWidth) return;
        if ('button' in event.evt && event.evt.button !== 0) return;
        const point = stage.getRelativePointerPosition();
        if (!point) return;
        drawing = {
          tool: brush.current.tool,
          size: brush.current.brushSize / stage.scaleX(),
          points: [point.x, point.y, point.x, point.y],
        };
        line = strokeLine(drawing);
        overlay.add(line);
      });
      stage.on('mousemove touchmove', () => {
        const point = stage.getRelativePointerPosition();
        if (!drawing || !line || !point) return;
        drawing.points.push(point.x, point.y);
        line.points(drawing.points);
        overlay.batchDraw();
      });
      stage.on('mouseup touchend touchcancel mouseleave', finish);
    }
    return () => {
      observer.disconnect();
      image.onload = image.onerror = null;
      stage.destroy();
      mask.current = null;
    };
  }, [src, editable]);

  useEffect(() => {
    const overlay = mask.current;
    if (!overlay) return;
    overlay.destroyChildren();
    if (editable) strokes.forEach((stroke) => overlay.add(strokeLine(stroke)));
    overlay.batchDraw();
  }, [src, editable, strokes]);

  return (
    <>
      <div ref={container} role="img" className={`gd-image-canvas ${editable ? 'is-editable' : ''}`}
        aria-label={editable ? '涂抹局部选区' : '当前作品'} />
      {failed && <div role="alert" className="gd-image-load-error">图片加载失败，请重新选择图片</div>}
    </>
  );
}

function strokeLine(stroke: StrokeRecord) {
  return new Konva.Line({
    points: stroke.points,
    stroke: 'rgba(36, 221, 174, 0.65)',
    strokeWidth: stroke.size,
    lineCap: 'round',
    lineJoin: 'round',
    globalCompositeOperation: stroke.tool === 'eraser' ? 'destination-out' : 'source-over',
  });
}

export function asPng(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('导出图片失败')), 'image/png');
  });
}

function createLayer(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('浏览器无法创建画布');
  return context;
}

export function drawSelection(width: number, height: number, strokes: StrokeRecord[], scale = 1) {
  const ctx = createLayer(width, height);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const { size, tool, points } of strokes) {
    ctx.strokeStyle = tool === 'eraser' ? '#000' : '#fff';
    ctx.lineWidth = size;
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  }
  ctx.resetTransform();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i]) return { canvas: ctx.canvas, data };
  }
  throw new Error('选区为空，请在画布上涂抹需要修改的位置');
}

export type Grade = { brightness: number; contrast: number; saturate: number; sepia: number };

export async function gradeImage(src: string, grade: Grade, strokes: StrokeRecord[], maxSide = Infinity) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = src;
  await image.decode();
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = createLayer(width, height);
  ctx.drawImage(image, 0, 0, width, height);
  const coverage = strokes.length ? drawSelection(width, height, strokes, scale).data : null;
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  const exposure = grade.brightness / 100;
  const contrast = grade.contrast / 100;
  const saturation = grade.saturate / 100;
  const warmth = grade.sepia / 100;
  const tone = (value: number) => (value * exposure - 127.5) * contrast + 127.5;
  // Blend in RGB so antialiased edges and the original alpha survive a local edit.
  for (let i = 0; i < data.length; i += 4) {
    const weight = coverage ? coverage[i] / 255 : 1;
    if (weight === 0) continue;
    const r = tone(data[i]), g = tone(data[i + 1]), b = tone(data[i + 2]);
    const gray = (0.213 * r + 0.715 * g + 0.072 * b) * (1 - saturation);
    const red = r * saturation + gray;
    const green = g * saturation + gray;
    const blue = b * saturation + gray;
    data[i] += weight * (red + warmth * (-0.607 * red + 0.769 * green + 0.189 * blue) - data[i]);
    data[i + 1] += weight * (green + warmth * (0.349 * red - 0.314 * green + 0.168 * blue) - data[i + 1]);
    data[i + 2] += weight * (blue + warmth * (0.272 * red + 0.534 * green - 0.869 * blue) - data[i + 2]);
  }
  ctx.putImageData(pixels, 0, 0);
  return ctx.canvas;
}
