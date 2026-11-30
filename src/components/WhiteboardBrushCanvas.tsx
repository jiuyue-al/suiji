import React, { useEffect, useRef, useState } from 'react';
import type { ArtisticBrushType, ArtisticStroke, ArtisticStrokePoint } from '../types';

export type EraserMode = 'soft' | 'hard' | 'stroke';
export type ActiveBrushMode =
  | 'selection'
  | 'pencil'
  | 'pen'
  | 'marker'
  | 'highlighter'
  | 'crayon'
  | 'eraser';

interface WhiteboardBrushCanvasProps {
  strokes: ArtisticStroke[];
  onChangeStrokes: (next: ArtisticStroke[]) => void;
  activeBrush: ActiveBrushMode;
  eraserMode: EraserMode;
  color: string;
  size: number; // 1 .. 80 px in world units
  opacity: number; // 0.1 .. 1.0
  viewport: { scrollX: number; scrollY: number; zoom: number };
  theme: 'light' | 'dark';
}

/** Fast deterministic PRNG (mulberry32) so brush grain never flickers on pan/zoom/redraw */
function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function renderStroke(
  ctx: CanvasRenderingContext2D,
  stroke: ArtisticStroke,
  theme: 'light' | 'dark'
) {
  const pts = stroke.points;
  if (!pts || pts.length === 0) return;

  const baseSize = Math.max(1, stroke.size);
  const baseAlpha = Math.max(0.05, Math.min(1, stroke.opacity));

  ctx.save();

  // Hard pixel eraser (crisp destination-out)
  if (stroke.brush === 'eraser-hard') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.fillStyle = 'rgba(0,0,0,1)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, baseSize);
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, Math.max(2, baseSize * 0.5), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) * 0.5;
        const my = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Soft feathered airbrush eraser (radial gradient destination-out)
  if (stroke.brush === 'eraser-soft') {
    ctx.globalCompositeOperation = 'destination-out';
    const radius = Math.max(6, baseSize * 0.65);
    const step = Math.max(1.5, radius * 0.25);
    const strength = Math.min(0.85, baseAlpha * 0.42);
    const stampSoft = (x: number, y: number) => {
      const grad = ctx.createRadialGradient(x, y, radius * 0.1, x, y, radius);
      grad.addColorStop(0, `rgba(0,0,0,${strength.toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(0,0,0,${(strength * 0.45).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    stampSoft(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const steps = Math.max(1, Math.ceil(dist / step));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        stampSoft(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t);
      }
    }
    ctx.restore();
    return;
  }

  const { r, g, b } = hexToRgb(stroke.color);
  const rand = mulberry32(stroke.seed || 1337);

  if (stroke.brush === 'highlighter') {
    ctx.globalCompositeOperation = theme === 'dark' ? 'screen' : 'multiply';
    ctx.strokeStyle = `rgba(${r},${g},${b},${Math.min(0.48, baseAlpha * 0.45)})`;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(10, baseSize * 1.9);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 1) {
      ctx.lineTo(pts[0].x + 0.5, pts[0].y + 0.5);
    } else {
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) * 0.5;
        const my = (pts[i].y + pts[i + 1].y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x, last.y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (stroke.brush === 'pen') {
    ctx.fillStyle = `rgba(${r},${g},${b},${baseAlpha})`;
    ctx.strokeStyle = `rgba(${r},${g},${b},${baseAlpha})`;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, baseSize * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const avgP = (p0.p + p1.p) * 0.5;
      const edgeTaper =
        i <= 2 ? 0.55 + i * 0.18 : i >= pts.length - 3 ? 0.55 + (pts.length - 1 - i) * 0.18 : 1;
      const w = Math.max(0.8, baseSize * (0.42 + avgP * 0.78) * Math.min(1, edgeTaper));
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (stroke.brush === 'marker') {
    const nibLen = Math.max(6, baseSize * 1.35);
    const nibThick = Math.max(2, baseSize * 0.34);
    const angle = -Math.PI / 5.2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const stampAlpha = Math.min(0.45, baseAlpha * 0.24);
    ctx.fillStyle = `rgba(${r},${g},${b},${stampAlpha})`;

    const stamp = (x: number, y: number, pressure: number) => {
      const scale = 0.85 + pressure * 0.25;
      ctx.save();
      ctx.translate(x, y);
      ctx.transform(cos, sin, -sin, cos, 0, 0);
      ctx.fillRect((-nibLen * scale) / 2, (-nibThick * scale) / 2, nibLen * scale, nibThick * scale);
      ctx.restore();
    };

    stamp(pts[0].x, pts[0].y, pts[0].p);
    const step = Math.max(1.2, nibThick * 0.45);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const steps = Math.max(1, Math.ceil(dist / step));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        stamp(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t, p0.p + (p1.p - p0.p) * t);
      }
    }
    ctx.restore();
    return;
  }

  if (stroke.brush === 'pencil') {
    const radius = Math.max(1.2, baseSize * 0.52);
    const step = Math.max(0.9, radius * 0.42);
    const grainsPerStamp = Math.max(4, Math.min(18, Math.round(radius * 2.4)));

    const stampGraphite = (x: number, y: number, p: number) => {
      const spread = radius * (0.75 + p * 0.4);
      for (let k = 0; k < grainsPerStamp; k++) {
        const a = rand() * Math.PI * 2;
        const d = Math.pow(rand(), 0.72) * spread;
        const gx = x + Math.cos(a) * d;
        const gy = y + Math.sin(a) * d;
        const paper = (Math.sin(gx * 0.75) * Math.cos(gy * 0.75) + 1) * 0.5;
        if (paper < 0.18 && rand() < 0.65) continue;
        const grainAlpha = baseAlpha * (0.14 + rand() * 0.34) * (0.65 + p * 0.45);
        const grainSize = 0.65 + rand() * Math.min(2.1, radius * 0.32);
        ctx.fillStyle = `rgba(${r},${g},${b},${grainAlpha.toFixed(3)})`;
        ctx.fillRect(gx - grainSize * 0.5, gy - grainSize * 0.5, grainSize, grainSize);
      }
    };

    stampGraphite(pts[0].x, pts[0].y, pts[0].p);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const steps = Math.max(1, Math.ceil(dist / step));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        stampGraphite(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t, p0.p + (p1.p - p0.p) * t);
      }
    }
    ctx.restore();
    return;
  }

  // Crayon / Oil Pastel
  const radius = Math.max(3, baseSize * 0.72);
  const step = Math.max(1.4, radius * 0.28);
  const bristles = Math.max(10, Math.min(34, Math.round(radius * 2.2)));

  const stampCrayon = (x: number, y: number, p: number) => {
    const spread = radius * (0.82 + p * 0.3);
    for (let k = 0; k < bristles; k++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * spread;
      const gx = x + Math.cos(a) * d;
      const gy = y + Math.sin(a) * d;
      const tooth =
        (Math.sin(gx * 0.48 + gy * 0.21) * Math.cos(gy * 0.52 - gx * 0.19) + 1) * 0.5;
      if (tooth < 0.36) continue;
      const edgeFade = 1 - (d / (spread + 0.01)) * 0.45;
      const alpha = baseAlpha * (0.28 + rand() * 0.45) * edgeFade;
      const w = 1.2 + rand() * Math.min(3.6, radius * 0.26);
      const h = 0.9 + rand() * Math.min(2.6, radius * 0.2);
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
      ctx.fillRect(gx - w * 0.5, gy - h * 0.5, w, h);
    }
  };

  stampCrayon(pts[0].x, pts[0].y, pts[0].p);
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const dist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      stampCrayon(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t, p0.p + (p1.p - p0.p) * t);
    }
  }
  ctx.restore();
}

export const WhiteboardBrushCanvas: React.FC<WhiteboardBrushCanvasProps> = ({
  strokes,
  onChangeStrokes,
  activeBrush,
  eraserMode,
  color,
  size,
  opacity,
  viewport,
  theme,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const liveStrokeRef = useRef<ArtisticStroke | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointTimeRef = useRef<number>(0);
  const strokesRef = useRef<ArtisticStroke[]>(strokes);
  strokesRef.current = strokes;

  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  const isInteractive = activeBrush !== 'selection';

  const redraw = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = parent.clientWidth || 1;
    const h = parent.clientHeight || 1;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.scale(viewport.zoom, viewport.zoom);
    ctx.translate(viewport.scrollX, viewport.scrollY);

    for (const s of strokesRef.current) {
      renderStroke(ctx, s, theme);
    }
    if (liveStrokeRef.current) {
      renderStroke(ctx, liveStrokeRef.current, theme);
    }
    ctx.restore();
  }, [viewport.scrollX, viewport.scrollY, viewport.zoom, theme]);

  useEffect(() => {
    redraw();
  }, [strokes, redraw]);

  useEffect(() => {
    const parent = canvasRef.current?.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => redraw());
    ro.observe(parent);
    return () => ro.disconnect();
  }, [redraw]);

  const screenToWorld = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: sx / viewport.zoom - viewport.scrollX,
      y: sy / viewport.zoom - viewport.scrollY,
    };
  };

  const eraseWholeStrokeAtWorld = (wx: number, wy: number) => {
    const radius = Math.max(12, size * 1.1) / Math.max(0.4, viewport.zoom);
    const r2 = radius * radius;
    const cur = strokesRef.current;
    const next = cur.filter((s) => {
      if (s.brush === 'eraser-hard' || s.brush === 'eraser-soft') return true;
      for (let i = 0; i < s.points.length; i++) {
        const dx = s.points[i].x - wx;
        const dy = s.points[i].y - wy;
        if (dx * dx + dy * dy <= r2) return false;
      }
      return true;
    });
    if (next.length !== cur.length) {
      strokesRef.current = next;
      onChangeStrokes(next);
      redraw();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isInteractive || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = screenToWorld(e.clientX, e.clientY);
    if (activeBrush === 'eraser' && eraserMode === 'stroke') {
      isDrawingRef.current = true;
      eraseWholeStrokeAtWorld(pt.x, pt.y);
      return;
    }

    const strokeBrush: ArtisticBrushType =
      activeBrush === 'eraser'
        ? eraserMode === 'soft'
          ? 'eraser-soft'
          : 'eraser-hard'
        : activeBrush;

    isDrawingRef.current = true;
    lastPointTimeRef.current = performance.now();
    const initialP = e.pressure && e.pressure > 0 && e.pressure < 1 ? e.pressure : 0.72;
    liveStrokeRef.current = {
      id: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      brush: strokeBrush,
      color,
      size,
      opacity,
      seed: Math.floor(Math.random() * 1_000_000) + 1,
      points: [{ x: pt.x, y: pt.y, p: initialP }],
    };
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      setCursorPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    }
    if (!isDrawingRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const pt = screenToWorld(e.clientX, e.clientY);
    if (activeBrush === 'eraser' && eraserMode === 'stroke') {
      eraseWholeStrokeAtWorld(pt.x, pt.y);
      return;
    }

    const stroke = liveStrokeRef.current;
    if (!stroke) return;
    const prev = stroke.points[stroke.points.length - 1];
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    if (dist < 1.2) return;

    const now = performance.now();
    const dt = Math.max(1, now - lastPointTimeRef.current);
    lastPointTimeRef.current = now;
    const velocity = dist / dt;
    const velPressure = Math.max(0.25, Math.min(1, 1 - velocity * 0.28));
    const p =
      e.pressure && e.pressure > 0 && e.pressure < 1
        ? e.pressure
        : prev.p * 0.55 + velPressure * 0.45;

    const nextPt: ArtisticStrokePoint = { x: pt.x, y: pt.y, p };
    stroke.points.push(nextPt);
    redraw();
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (liveStrokeRef.current) {
      const committed = liveStrokeRef.current;
      liveStrokeRef.current = null;
      const next = [...strokesRef.current, committed];
      strokesRef.current = next;
      onChangeStrokes(next);
      redraw();
    }
  };

  const cursorRadius = Math.max(4, (size * viewport.zoom) / 2);

  return (
    <div
      style={{ zIndex: 3 }}
      className={`absolute inset-0 ${
        isInteractive ? 'pointer-events-auto cursor-none' : 'pointer-events-none'
      }`}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={() => setCursorPos(null)}
        className="w-full h-full block touch-none"
      />
      {isInteractive && cursorPos && (
        <div
          style={{
            left: cursorPos.x,
            top: cursorPos.y,
            width: Math.max(10, cursorRadius * 2),
            height: Math.max(10, cursorRadius * 2),
            borderColor: activeBrush === 'eraser' ? '#ef4444' : color,
            borderStyle: activeBrush === 'eraser' && eraserMode === 'soft' ? 'dashed' : 'solid',
          }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-[0_0_0_1px_rgba(255,255,255,0.85)]"
        />
      )}
    </div>
  );
};
