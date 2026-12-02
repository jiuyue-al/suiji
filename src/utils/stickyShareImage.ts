import { StickyNote, StickyNoteStyle } from '../types';

const SHARE_THEMES: Record<
  StickyNote['color'],
  { bgTop: string; bgBottom: string; cardBg: string; accent: string; ink: string; muted: string }
> = {
  yellow: {
    bgTop: '#f5f1e8',
    bgBottom: '#eae3d4',
    cardBg: '#fdfbf6',
    accent: '#5265ff',
    ink: '#262420',
    muted: '#8c8478',
  },
  green: {
    bgTop: '#e6f0eb',
    bgBottom: '#d6e6de',
    cardBg: '#f7fbf9',
    accent: '#447565',
    ink: '#21312b',
    muted: '#6c877d',
  },
  blue: {
    bgTop: '#e8f0f8',
    bgBottom: '#d8e5f2',
    cardBg: '#f8fbfe',
    accent: '#4d7094',
    ink: '#203042',
    muted: '#6e8399',
  },
  pink: {
    bgTop: '#f6eaec',
    bgBottom: '#ecd9dc',
    cardBg: '#fdf9f9',
    accent: '#9c626a',
    ink: '#3c2629',
    muted: '#947478',
  },
  purple: {
    bgTop: '#efebf7',
    bgBottom: '#e2dbee',
    cardBg: '#faf9fd',
    accent: '#736194',
    ink: '#2e263f',
    muted: '#827799',
  },
};

function getGlobalUiAccent(): string {
  try {
    const val = getComputedStyle(document.documentElement).getPropertyValue('--ui-accent').trim();
    if (val) return val;
  } catch {
    // ignore
  }
  return '#5265ff';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Draws the authentic SuiJi (随记) brand icon matching TopBar.tsx's BrandIcon SVG (32x32 viewBox).
 */
function drawAuthenticSuijiIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  accentColor: string
) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 32;
  ctx.scale(s, s);

  // Outer white rounded square + soft slate border
  drawRoundedRect(ctx, 2, 2, 28, 28, 7);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Top node dot & bar
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(9.5, 10.5, 1.7, 0, Math.PI * 2);
  ctx.fill();
  drawRoundedRect(ctx, 13, 9.2, 11, 2.6, 1.3);
  ctx.fill();

  // Vertical tree connector line
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(9.5, 13);
  ctx.lineTo(9.5, 21.5);
  ctx.stroke();

  // Middle child node dot & bar
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(14, 16.5, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#64748b';
  drawRoundedRect(ctx, 17, 15.5, 7, 2.1, 1.05);
  ctx.fill();

  // Bottom accent child node dot & bar
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(14, 21.5, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  drawRoundedRect(ctx, 17, 20.5, 5.5, 2.1, 1.05);
  ctx.fill();

  // Top-right 4-point sparkle star in global accent color
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(24.2, 5.2);
  ctx.lineTo(24.8, 6.8);
  ctx.lineTo(26.4, 7.4);
  ctx.lineTo(24.8, 8.0);
  ctx.lineTo(24.2, 9.6);
  ctx.lineTo(23.6, 8.0);
  ctx.lineTo(22.0, 7.4);
  ctx.lineTo(23.6, 6.8);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawWavyLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  x2: number,
  y: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const amp = 2.4;
  const period = 28;
  ctx.moveTo(x1, y);
  for (let px = x1; px <= x2; px += 4) {
    const py = y + Math.sin(((px - x1) / period) * Math.PI * 2) * amp;
    ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  for (const para of paragraphs) {
    if (!para) {
      out.push('');
      continue;
    }
    let line = '';
    for (const ch of para) {
      const candidate = line + ch;
      if (ctx.measureText(candidate).width > maxWidth && line.length > 0) {
        out.push(line);
        line = ch;
      } else {
        line = candidate;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

/**
 * Renders a refined 2x HiDPI share PNG card matching the sticky note's real visual style & surface tint,
 * with the authentic SuiJi brand mark in the bottom-right corner and zero filler text.
 */
interface CuratedSharePreset {
  id: string;
  bgTop: string;
  bgBottom: string;
  cardBg: string;
  cardBorder: string;
  ink: string;
  muted: string;
  divider: string;
  accent: string;
  frosted: boolean;
  dark?: boolean;
  orbs?: Array<{ rx: number; ry: number; radius: number; color: string }>;
}

const CURATED_SHARE_PRESETS: CuratedSharePreset[] = [
  // 1. 冰雾蓝极简白（与参考图一致的纯净高级白卡）
  {
    id: 'ice-mist-white',
    bgTop: '#edf2fa',
    bgBottom: '#dfe8f6',
    cardBg: 'rgba(255, 255, 255, 0.94)',
    cardBorder: 'rgba(255, 255, 255, 0.96)',
    ink: '#1f2329',
    muted: '#8c939e',
    divider: 'rgba(15, 23, 42, 0.065)',
    accent: '#5265ff',
    frosted: false,
    orbs: [
      { rx: 0.16, ry: 0.16, radius: 220, color: 'rgba(147, 197, 253, 0.28)' },
      { rx: 0.86, ry: 0.86, radius: 210, color: 'rgba(199, 210, 254, 0.26)' },
    ],
  },
  // 2. 液态磨砂玻璃（通透毛玻璃 + 彩晕光球折射 + 顶部高光棱边）
  {
    id: 'liquid-frosted-glass',
    bgTop: '#dce8fa',
    bgBottom: '#cfe0f7',
    cardBg: 'rgba(255, 255, 255, 0.56)',
    cardBorder: 'rgba(255, 255, 255, 0.96)',
    ink: '#161c26',
    muted: '#5b677a',
    divider: 'rgba(15, 23, 42, 0.09)',
    accent: '#4f6bed',
    frosted: true,
    orbs: [
      { rx: 0.14, ry: 0.22, radius: 190, color: 'rgba(56, 189, 248, 0.62)' },
      { rx: 0.84, ry: 0.20, radius: 175, color: 'rgba(167, 139, 250, 0.58)' },
      { rx: 0.64, ry: 0.86, radius: 205, color: 'rgba(52, 211, 153, 0.48)' },
    ],
  },
  // 3. 暖宣纸雅白（温润奶霜纸卡）
  {
    id: 'warm-ivory-paper',
    bgTop: '#f5f0e7',
    bgBottom: '#eae1d2',
    cardBg: 'rgba(254, 252, 248, 0.95)',
    cardBorder: 'rgba(255, 255, 255, 0.92)',
    ink: '#292524',
    muted: '#8c8378',
    divider: 'rgba(68, 56, 40, 0.08)',
    accent: '#b07d4f',
    frosted: false,
    orbs: [
      { rx: 0.2, ry: 0.15, radius: 200, color: 'rgba(253, 230, 138, 0.28)' },
      { rx: 0.85, ry: 0.82, radius: 200, color: 'rgba(245, 208, 173, 0.30)' },
    ],
  },
  // 4. 极光紫雾磨砂（柔和薰衣草光晕玻璃）
  {
    id: 'lavender-aurora-glass',
    bgTop: '#e7e2fa',
    bgBottom: '#d8cef5',
    cardBg: 'rgba(255, 255, 255, 0.58)',
    cardBorder: 'rgba(255, 255, 255, 0.95)',
    ink: '#211c33',
    muted: '#6b6385',
    divider: 'rgba(67, 56, 120, 0.09)',
    accent: '#7c5ce6',
    frosted: true,
    orbs: [
      { rx: 0.18, ry: 0.24, radius: 200, color: 'rgba(139, 92, 246, 0.58)' },
      { rx: 0.84, ry: 0.78, radius: 195, color: 'rgba(244, 114, 182, 0.48)' },
      { rx: 0.52, ry: 0.14, radius: 150, color: 'rgba(96, 165, 250, 0.42)' },
    ],
  },
  // 5. 晨露青雾玻璃（清透鼠尾草薄荷磨砂）
  {
    id: 'sage-dew-glass',
    bgTop: '#dff0e9',
    bgBottom: '#cbe4da',
    cardBg: 'rgba(255, 255, 255, 0.60)',
    cardBorder: 'rgba(255, 255, 255, 0.95)',
    ink: '#172620',
    muted: '#567065',
    divider: 'rgba(20, 60, 45, 0.09)',
    accent: '#3b8266',
    frosted: true,
    orbs: [
      { rx: 0.20, ry: 0.20, radius: 195, color: 'rgba(52, 211, 153, 0.55)' },
      { rx: 0.82, ry: 0.82, radius: 195, color: 'rgba(56, 189, 248, 0.52)' },
    ],
  },
  // 6. 暮云玫瑰玻璃（莫兰迪玫瑰霞光磨砂）
  {
    id: 'rose-mist-glass',
    bgTop: '#f5e4ea',
    bgBottom: '#ead0da',
    cardBg: 'rgba(255, 255, 255, 0.60)',
    cardBorder: 'rgba(255, 255, 255, 0.95)',
    ink: '#2e1d23',
    muted: '#82636d',
    divider: 'rgba(120, 50, 70, 0.09)',
    accent: '#c0657b',
    frosted: true,
    orbs: [
      { rx: 0.16, ry: 0.24, radius: 195, color: 'rgba(244, 114, 182, 0.55)' },
      { rx: 0.84, ry: 0.78, radius: 200, color: 'rgba(251, 146, 60, 0.44)' },
    ],
  },
  // 7. 曜石深空液态磨砂（高光暗色透明玻璃卡）
  {
    id: 'obsidian-frosted-dark',
    bgTop: '#111726',
    bgBottom: '#0b0f19',
    cardBg: 'rgba(255, 255, 255, 0.10)',
    cardBorder: 'rgba(255, 255, 255, 0.26)',
    ink: '#f8fafc',
    muted: '#a5b4cc',
    divider: 'rgba(255, 255, 255, 0.14)',
    accent: '#818cf8',
    frosted: true,
    dark: true,
    orbs: [
      { rx: 0.16, ry: 0.20, radius: 215, color: 'rgba(99, 102, 241, 0.68)' },
      { rx: 0.84, ry: 0.82, radius: 215, color: 'rgba(56, 189, 248, 0.58)' },
      { rx: 0.78, ry: 0.18, radius: 165, color: 'rgba(192, 132, 252, 0.46)' },
    ],
  },
];

let lastPickedSharePresetIdx = -1;

function pickRandomSharePreset(): CuratedSharePreset {
  const n = CURATED_SHARE_PRESETS.length;
  let idx = Math.floor(Math.random() * n);
  if (idx === lastPickedSharePresetIdx) {
    idx = (idx + 1 + Math.floor(Math.random() * (n - 1))) % n;
  }
  lastPickedSharePresetIdx = idx;
  return CURATED_SHARE_PRESETS[idx];
}

async function renderStickyNoteShareCanvas(input: {
  title?: string;
  content: string;
  color: StickyNote['color'];
  style?: StickyNoteStyle;
  customBg?: string;
  paperTint?: string;
  createdAt?: number;
}): Promise<{ canvas: HTMLCanvasElement; filename: string }> {
  const globalAccent = getGlobalUiAccent();
  const preset = pickRandomSharePreset();
  const isGlass = preset.frosted;
  const isDarkCard = Boolean(preset.dark);
  const bgTop = preset.bgTop;
  const bgBottom = preset.bgBottom;
  const cardBg = preset.cardBg;
  const accent = preset.accent || globalAccent;
  const inkColor = preset.ink;
  const mutedColor = preset.muted;
  const dividerColor = preset.divider;

  const scale = 2;
  const W = 540;
  const outerPad = 36;
  const cardX = outerPad;
  const cardW = W - outerPad * 2;
  const innerPadX = 34;
  const textMaxW = cardW - innerPadX * 2;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d')!;
  const fontStack = '"PingFang SC", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif';

  const cleanTitle = (input.title ?? '').trim();
  const cleanBody = (input.content ?? '').trim();

  mctx.font = `700 22px ${fontStack}`;
  const titleLines = cleanTitle ? wrapLines(mctx, cleanTitle, textMaxW) : [];

  mctx.font = `400 16px ${fontStack}`;
  const bodyLines = cleanBody ? wrapLines(mctx, cleanBody, textMaxW) : [];

  const titleH = titleLines.length > 0 ? titleLines.length * 32 + 16 : 0;
  const bodyH = Math.max(92, bodyLines.length * 30);
  const cardTopPad = 56;
  const cardBottomPad = 70;
  const cardH = cardTopPad + titleH + bodyH + cardBottomPad;
  const H = cardH + outerPad * 2;

  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  // 1. Soft curated aesthetic backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, bgTop);
  bgGrad.addColorStop(1, bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Ambient luminous orbs (glow right through frosted cards!)
  for (const orb of preset.orbs ?? []) {
    const ox = W * orb.rx;
    const oy = H * orb.ry;
    const g = ctx.createRadialGradient(ox, oy, 8, ox, oy, orb.radius);
    g.addColorStop(0, orb.color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // 2. Elevated floating card (authentic offscreen frosted-glass refraction + liquid specular rim!)
  const cardRadius = 22;
  ctx.save();
  ctx.shadowColor = isDarkCard ? 'rgba(0, 0, 0, 0.50)' : 'rgba(15, 23, 42, 0.12)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, cardRadius);
  ctx.fillStyle = isGlass ? (isDarkCard ? 'rgba(18, 22, 34, 0.26)' : 'rgba(255, 255, 255, 0.28)') : cardBg;
  ctx.fill();
  ctx.restore();

  if (isGlass) {
    // True Gaussian-blurred frosted refraction of the backdrop directly inside the rounded glass card
    const bgSnap = document.createElement('canvas');
    bgSnap.width = canvas.width;
    bgSnap.height = canvas.height;
    bgSnap.getContext('2d')!.drawImage(canvas, 0, 0);

    ctx.save();
    drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, cardRadius);
    ctx.clip();
    ctx.filter = isDarkCard ? 'blur(22px) saturate(1.6) brightness(1.08)' : 'blur(22px) saturate(1.5) brightness(1.06)';
    ctx.drawImage(bgSnap, 0, 0, W, H);
    ctx.filter = 'none';

    // Translucent glass body veil
    ctx.fillStyle = cardBg;
    ctx.fillRect(cardX, outerPad, cardW, cardH);

    // Liquid glass diagonal specular sheen + subtle chromatic dispersion tint
    const sheen = ctx.createLinearGradient(cardX, outerPad, cardX + cardW, outerPad + cardH);
    if (isDarkCard) {
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
      sheen.addColorStop(0.28, 'rgba(103, 232, 249, 0.06)');
      sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
      sheen.addColorStop(1, 'rgba(196, 181, 253, 0.10)');
    } else {
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.68)');
      sheen.addColorStop(0.32, 'rgba(186, 230, 253, 0.16)');
      sheen.addColorStop(0.60, 'rgba(255, 255, 255, 0.08)');
      sheen.addColorStop(1, 'rgba(254, 215, 170, 0.20)');
    }
    ctx.fillStyle = sheen;
    ctx.fillRect(cardX, outerPad, cardW, cardH);

    // Top luminous glass arc highlight
    const topArc = ctx.createLinearGradient(cardX, outerPad, cardX + cardW, outerPad);
    topArc.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    topArc.addColorStop(0.35, isDarkCard ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.98)');
    topArc.addColorStop(0.75, isDarkCard ? 'rgba(186, 230, 253, 0.28)' : 'rgba(255, 255, 255, 0.72)');
    topArc.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
    ctx.fillStyle = topArc;
    ctx.fillRect(cardX, outerPad, cardW, 2);
    ctx.restore();
  }

  // Specular glass border (subtle prismatic gradient rim on frosted cards)
  drawRoundedRect(ctx, cardX, outerPad, cardW, cardH, cardRadius);
  if (isGlass) {
    const rimGrad = ctx.createLinearGradient(cardX, outerPad, cardX + cardW, outerPad + cardH);
    if (isDarkCard) {
      rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      rimGrad.addColorStop(0.45, 'rgba(103, 232, 249, 0.26)');
      rimGrad.addColorStop(1, 'rgba(253, 186, 116, 0.24)');
    } else {
      rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      rimGrad.addColorStop(0.5, 'rgba(186, 230, 253, 0.72)');
      rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.86)');
    }
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1.6;
  } else {
    ctx.strokeStyle = preset.cardBorder;
    ctx.lineWidth = 1;
  }
  ctx.stroke();

  // 3. Date + Weekday + Time label (e.g. 2026/12/02 · 星期三 · 12:57)
  const dt = new Date(input.createdAt || Date.now());
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const datePart = `${dt.getFullYear()}/${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getDate()).padStart(2, '0')}`;
  const timePart = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  const dateLabel = `${datePart} · ${weekdays[dt.getDay()]} · ${timePart}`;
  ctx.font = `500 12px ${fontStack}`;
  ctx.fillStyle = mutedColor;
  ctx.textAlign = 'left';
  ctx.fillText(dateLabel, cardX + innerPadX, outerPad + 34);

  // 4. Title & Body
  let curY = outerPad + cardTopPad + 16;
  if (titleLines.length > 0) {
    ctx.font = `700 22px ${fontStack}`;
    ctx.fillStyle = inkColor;
    for (const line of titleLines) {
      ctx.fillText(line, cardX + innerPadX, curY);
      curY += 32;
    }
    curY += 12;
  }

  ctx.font = `400 16px ${fontStack}`;
  ctx.fillStyle = inkColor;
  for (const line of bodyLines) {
    if (line) {
      ctx.fillText(line, cardX + innerPadX, curY);
    }
    curY += 30;
  }

  // 5. Minimal hairline footer + Authentic SuiJi Brand Mark on bottom-right
  const footerY = outerPad + cardH - 36;
  ctx.strokeStyle = dividerColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX + innerPadX, footerY - 18);
  ctx.lineTo(cardX + cardW - innerPadX, footerY - 18);
  ctx.stroke();

  const brandLabel = '随记';
  ctx.font = `600 13px ${fontStack}`;
  const labelW = ctx.measureText(brandLabel).width;
  const iconSize = 20;
  const gap = 7;
  const totalBrandW = iconSize + gap + labelW;
  const brandX = cardX + cardW - innerPadX - totalBrandW;
  const brandY = footerY - 9;

  drawAuthenticSuijiIcon(ctx, brandX, brandY, iconSize, accent);
  ctx.fillStyle = inkColor;
  ctx.fillText(brandLabel, brandX + iconSize + gap, brandY + 14.5);

  const safeName = (cleanTitle || '随记便签').replace(/[\\/:*?"<>|]/g, '').slice(0, 18);
  const filename = `随记便签_${safeName}_${datePart.replace(/\//g, '')}.png`;
  return { canvas, filename };
}

export async function renderStickyNoteShareCard(input: {
  title?: string;
  content: string;
  color: StickyNote['color'];
  style?: StickyNoteStyle;
  customBg?: string;
  paperTint?: string;
  createdAt?: number;
}): Promise<{ dataUrl: string; filename: string }> {
  const res = await renderStickyNoteShareCanvas(input);
  const dataUrl = res.canvas.toDataURL('image/png');
  return { dataUrl, filename: res.filename };
}

export async function copyShareCardPng(dataUrl: string): Promise<boolean> {
  if (typeof window !== 'undefined' && window.electronAPI?.writeClipboardPng) {
    const res = await window.electronAPI.writeClipboardPng(dataUrl);
    if (res.ok) return true;
  }
  try {
    const resp = await fetch(dataUrl);
    const blob = await resp.blob();
    if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export async function saveShareCardPng(
  dataUrl: string,
  filename: string
): Promise<{ ok: boolean; canceled?: boolean; filePath?: string }> {
  if (typeof window !== 'undefined' && window.electronAPI?.saveBase64File) {
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    const res = await window.electronAPI.saveBase64File({
      defaultName: filename,
      base64,
      ext: 'png',
    });
    return { ok: res.ok, canceled: res.canceled, filePath: res.filePath };
  }
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
  return { ok: true };
}

export async function exportStickyNoteShareImage(input: {
  title?: string;
  content: string;
  color: StickyNote['color'];
  style?: StickyNoteStyle;
  customBg?: string;
  paperTint?: string;
  createdAt?: number;
  mode?: 'copy' | 'download' | 'both';
}): Promise<{ copied: boolean; downloaded: boolean; canceled?: boolean; filePath?: string }> {
  const { dataUrl, filename } = await renderStickyNoteShareCard(input);
  const mode = input.mode ?? 'both';
  let copied = false;
  let downloaded = false;
  let canceled = false;
  let filePath: string | undefined;

  if (mode === 'copy' || mode === 'both') {
    copied = await copyShareCardPng(dataUrl);
    if (!copied && mode === 'copy') {
      const saved = await saveShareCardPng(dataUrl, filename);
      downloaded = saved.ok;
      canceled = Boolean(saved.canceled);
      filePath = saved.filePath;
    }
  }

  if (mode === 'download' || mode === 'both') {
    const saved = await saveShareCardPng(dataUrl, filename);
    downloaded = saved.ok;
    canceled = Boolean(saved.canceled);
    filePath = saved.filePath;
  }

  return { copied, downloaded, canceled, filePath };
}
