import Tesseract from 'tesseract.js';
import { AIProviderProfile } from '../types';
import { callAIChat } from './aiClient';

export type ScanFilterMode = 'original' | 'enhance' | 'bw' | 'gray';
export type ScanOcrEngine = 'ai' | 'local';
export type ScanOcrFormat = 'text' | 'outline' | 'table';

export interface CropRect {
  /** Normalized 0..1 coordinates */
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FULL_CROP_RECT: CropRect = { x: 0, y: 0, w: 1, h: 1 };

export interface ScanProcessOptions {
  filter: ScanFilterMode;
  rotation: number; // 0 | 90 | 180 | 270
  crop?: CropRect;
  maxEdge?: number;
  quality?: number;
}

/**
 * Load an image from a dataURL, blob URL, or HTTP URL cleanly.
 * Never sets crossOrigin on data:/blob: URLs (avoids WebView/Chromium load errors).
 */
function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:/i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片解码失败，请尝试常见格式（JPG / PNG / WebP）'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      if (!res) reject(new Error('读取图片文件内容为空'));
      else resolve(res);
    };
    reader.onerror = () => reject(new Error('读取图片文件失败'));
    reader.readAsDataURL(file);
  });
}

/**
 * Read a File / Blob from camera capture or gallery into a compressed, orientation-safe JPEG dataURL.
 */
export async function readCameraFileToDataUrl(file: File, maxEdge = 1800): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  try {
    const img = await loadHtmlImage(rawDataUrl);
    const nw = img.naturalWidth || img.width || 1;
    const nh = img.naturalHeight || img.height || 1;
    const scale = Math.min(1, maxEdge / Math.max(nw, nh));
    const w = Math.max(1, Math.round(nw * scale));
    const h = Math.max(1, Math.round(nh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', 0.9);
  } catch {
    // Graceful fallback to raw FileReader dataURL if canvas re-encode fails
    return rawDataUrl;
  }
}

/**
 * Apply rotation, normalized crop, and document scan enhancement filter on Canvas 2D.
 * Produces crisp, shadow-removed document scans suitable for both reading and OCR.
 */
export async function processScannedDocument(
  srcDataUrl: string,
  options: ScanProcessOptions
): Promise<string> {
  const {
    filter,
    rotation,
    crop = FULL_CROP_RECT,
    maxEdge = 1600,
    quality = 0.88,
  } = options;

  const img = await loadHtmlImage(srcDataUrl);
  const normRot = ((rotation % 360) + 360) % 360;
  const swap = normRot === 90 || normRot === 270;

  // Step 1: Rotate into an intermediate canvas
  const rotW = swap ? img.naturalHeight : img.naturalWidth;
  const rotH = swap ? img.naturalWidth : img.naturalHeight;
  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = rotW;
  rotCanvas.height = rotH;
  const rotCtx = rotCanvas.getContext('2d');
  if (!rotCtx) throw new Error('Canvas 初始化失败');
  rotCtx.save();
  rotCtx.translate(rotW / 2, rotH / 2);
  rotCtx.rotate((normRot * Math.PI) / 180);
  rotCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  rotCtx.restore();

  // Step 2: Crop & scale to target maxEdge
  const sx = Math.max(0, Math.min(rotW - 1, Math.round(crop.x * rotW)));
  const sy = Math.max(0, Math.min(rotH - 1, Math.round(crop.y * rotH)));
  const sw = Math.max(16, Math.min(rotW - sx, Math.round(crop.w * rotW)));
  const sh = Math.max(16, Math.min(rotH - sy, Math.round(crop.h * rotH)));

  const scale = Math.min(1, maxEdge / Math.max(sw, sh));
  const outW = Math.max(1, Math.round(sw * scale));
  const outH = Math.max(1, Math.round(sh * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 初始化失败');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

  if (filter === 'original') {
    return outCanvas.toDataURL('image/jpeg', quality);
  }

  const imageData = ctx.getImageData(0, 0, outW, outH);
  const data = imageData.data;

  if (filter === 'enhance') {
    // Auto-level shadow lift + white balance + vivid text contrast
    const hist = new Uint32Array(256);
    const total = outW * outH;
    for (let i = 0; i < data.length; i += 4) {
      const lum = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
      hist[lum]++;
    }
    let low = 0;
    let high = 255;
    let acc = 0;
    const lowTarget = total * 0.03;
    const highTarget = total * 0.92;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc < lowTarget) low = v;
      if (acc <= highTarget) high = v;
    }
    const span = Math.max(24, high - low);
    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        let v = ((data[i + c] - low) * 255) / span;
        // Slight gamma bright lift so paper looks clean white
        v = v < 0 ? 0 : v > 255 ? 255 : Math.pow(v / 255, 0.88) * 255;
        // Mild S-curve contrast boost
        const n = v / 255;
        const sc = n < 0.5 ? 2 * n * n : 1 - Math.pow(-2 * n + 2, 2) / 2;
        const mixed = v * 0.65 + sc * 255 * 0.35;
        data[i + c] = mixed < 0 ? 0 : mixed > 255 ? 255 : mixed;
      }
    }
    ctx.putImageData(imageData, 0, 0);
    return outCanvas.toDataURL('image/jpeg', quality);
  }

  if (filter === 'gray') {
    // Clean soft paper grayscale with gentle contrast stretch
    for (let i = 0; i < data.length; i += 4) {
      const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      let v = (lum - 24) * 1.18 + 12;
      if (v > 235) v = 248 + (v - 235) * 0.35;
      v = v < 0 ? 0 : v > 255 ? 255 : v;
      data[i] = data[i + 1] = data[i + 2] = v;
    }
    ctx.putImageData(imageData, 0, 0);
    return outCanvas.toDataURL('image/jpeg', quality);
  }

  if (filter === 'bw') {
    // Illumination-invariant B&W document scan:
    // Estimate local paper background using a tiny blurred canvas, then normalize!
    const bgW = Math.max(8, Math.round(outW / 18));
    const bgH = Math.max(8, Math.round(outH / 18));
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = bgW;
    bgCanvas.height = bgH;
    const bgCtx = bgCanvas.getContext('2d');
    if (bgCtx) {
      bgCtx.filter = 'blur(2px)';
      bgCtx.drawImage(outCanvas, 0, 0, bgW, bgH);
    }
    const upCanvas = document.createElement('canvas');
    upCanvas.width = outW;
    upCanvas.height = outH;
    const upCtx = upCanvas.getContext('2d', { willReadFrequently: true });
    let bgData: Uint8ClampedArray | null = null;
    if (upCtx) {
      upCtx.drawImage(bgCanvas, 0, 0, outW, outH);
      bgData = upCtx.getImageData(0, 0, outW, outH).data;
    }

    for (let i = 0; i < data.length; i += 4) {
      const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      const bgLum = bgData
        ? Math.max(40, bgData[i] * 0.299 + bgData[i + 1] * 0.587 + bgData[i + 2] * 0.114)
        : 220;
      const ratio = lum / bgLum;
      // Soft-edge thresholding for crisp anti-aliased print text
      let outVal: number;
      if (ratio >= 0.9) {
        outVal = 255;
      } else if (ratio <= 0.66) {
        outVal = 16;
      } else {
        outVal = Math.round(((ratio - 0.66) / 0.24) * 239 + 16);
      }
      data[i] = data[i + 1] = data[i + 2] = outVal;
    }
    ctx.putImageData(imageData, 0, 0);
    return outCanvas.toDataURL('image/jpeg', quality);
  }

  return outCanvas.toDataURL('image/jpeg', quality);
}

/**
 * Dual-engine OCR text extraction:
 * 1) 'ai' — Uses the user's configured Vision AI Provider (GPT-4o / Gemini / Qwen-VL / Claude, etc.)
 * 2) 'local' — Runs offline/keyless Chinese + English OCR directly in-browser via tesseract.js
 */
export async function extractTextFromScannedImage(params: {
  imageDataUrl: string;
  engine: ScanOcrEngine;
  format: ScanOcrFormat;
  provider?: AIProviderProfile | null;
  onProgress?: (pct: number, statusText: string) => void;
}): Promise<string> {
  const { imageDataUrl, engine, format, provider, onProgress } = params;

  if (engine === 'ai') {
    if (!provider?.apiKey?.trim()) {
      throw new Error('请先在「设置 → AI 模型与 API」配置支持识图的 API Key，或切换到「免 Key 本地识字」模式。');
    }
    onProgress?.(20, `正在调用 ${provider.name} 高精度识图…`);
    const promptByFormat: Record<ScanOcrFormat, string> = {
      text: '请准确提取图片中的所有文字内容，尽量保留原有分段和标点，不要添加额外解释或前缀。',
      outline:
        '请识别图片中的所有文字与要点，并直接整理为结构清晰的中文 Markdown 大纲（第一行用 # 作为合适标题，下面用 - 分级列表），不要输出多余解释。',
      table:
        '请识别图片中的文字与表格信息，如果是表格请整理为清晰的 Markdown 表格或要点列表，保留所有关键数字与名称，不要多余解释。',
    };
    const out = await callAIChat(
      provider,
      [
        {
          role: 'user',
          content: [
            { type: 'text', text: promptByFormat[format] },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ],
      { temperature: 0.2 }
    );
    onProgress?.(100, '识别完成');
    return out.trim();
  }

/**
 * Prepare a dedicated high-contrast, upscaled grayscale canvas strictly for local Tesseract OCR
 * without altering the user's visible original image.
 */
async function prepareImageForLocalOcr(srcDataUrl: string): Promise<string> {
  try {
    const img = await loadHtmlImage(srcDataUrl);
    const nw = img.naturalWidth || img.width || 1;
    const nh = img.naturalHeight || img.height || 1;
    // Upscale small screenshots/photos so glyph height reaches Tesseract's ~30px sweet spot
    const maxDim = Math.max(nw, nh);
    const upscale = maxDim < 1100 ? Math.min(2, 2000 / maxDim) : maxDim > 2200 ? 2200 / maxDim : 1;
    const w = Math.max(1, Math.round(nw * upscale));
    const h = Math.max(1, Math.round(nh * upscale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return srcDataUrl;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // Sample average luminance to detect dark-mode screenshots
    let sumLum = 0;
    const step = Math.max(4, Math.floor(d.length / 40000) * 4);
    let samples = 0;
    for (let i = 0; i < d.length; i += step) {
      sumLum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      samples++;
    }
    const isDarkBg = samples > 0 && sumLum / samples < 105;

    // Crisp contrast-stretched grayscale (black text on white paper for Tesseract LSTM)
    for (let i = 0; i < d.length; i += 4) {
      let lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      if (isDarkBg) lum = 255 - lum;
      let v = (lum - 28) * 1.28 + 14;
      if (v > 222) v = 255;
      else if (v < 28) v = 0;
      else v = Math.max(0, Math.min(255, v));
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return srcDataUrl;
  }
}

function isLikelyGarbageLine(line: string): boolean {
  const s = line.trim();
  if (!s) return true;
  // Keep any line with at least 2 CJK characters
  const cjkCount = (s.match(/[\u4e00-\u9fa5]/g) || []).length;
  if (cjkCount >= 2) return false;
  // Keep meaningful English/numeric lines (e.g. URLs, dates, headings) with mostly alphanumeric chars
  const alnumCount = (s.match(/[A-Za-z0-9]/g) || []).length;
  const symbolCount = s.replace(/[\u4e00-\u9fa5A-Za-z0-9\s]/g, '').length;
  if (cjkCount === 0 && (s.length <= 2 || symbolCount > alnumCount)) return true;
  // Reject fragmented single-letter ASCII noise like "i F 4) be. 4d" or "N \ ="
  const tokens = s.split(/\s+/).filter(Boolean);
  if (cjkCount === 0 && tokens.length >= 2) {
    const shortNoise = tokens.filter((t) => t.length <= 2 && !/^\d+$/.test(t)).length;
    if (shortNoise / tokens.length >= 0.6) return true;
  }
  return false;
}

  // Local keyless OCR via tesseract.js (statically bundled wrapper to avoid dynamic chunk fetch failures)
  onProgress?.(6, '正在优化文字清晰度…');
  const ocrInputUrl = await prepareImageForLocalOcr(imageDataUrl);
  onProgress?.(12, '正在启动本地中英识别引擎…');
  const result = await Tesseract.recognize(ocrInputUrl, 'chi_sim+eng', {
    logger: (m) => {
      if (typeof m.progress === 'number') {
        const pct = Math.min(99, Math.max(14, Math.round(m.progress * 100)));
        const label =
          m.status === 'recognizing text'
            ? `正在识别文字 ${pct}%`
            : m.status?.includes('loading')
            ? `首次加载中文字库 ${pct}%`
            : `本地引擎处理中 ${pct}%`;
        onProgress?.(pct, label);
      }
    },
  });

  // Extract lines with confidence filtering when available to strip icon/background gibberish
  const overallConf = typeof result?.data?.confidence === 'number' ? result.data.confidence : 60;
  const rawLines: string[] = [];
  const blocks = (result?.data as { blocks?: Array<{ paragraphs?: Array<{ lines?: Array<{ text?: string; confidence?: number; words?: Array<{ text?: string; confidence?: number }> }> }> }> })?.blocks;
  if (Array.isArray(blocks) && blocks.length > 0) {
    for (const blk of blocks) {
      for (const para of blk.paragraphs || []) {
        for (const ln of para.lines || []) {
          const lineConf = typeof ln.confidence === 'number' ? ln.confidence : overallConf;
          const words = Array.isArray(ln.words) ? ln.words : [];
          let textLine = '';
          if (words.length > 0) {
            const kept = words
              .filter((w) => {
                const wt = String(w.text || '').trim();
                if (!wt) return false;
                const wc = typeof w.confidence === 'number' ? w.confidence : lineConf;
                const hasCjk = /[\u4e00-\u9fa5]/.test(wt);
                // Keep CJK tokens at >= 35 confidence; require >= 58 for short ASCII/symbol noise
                if (hasCjk) return wc >= 35;
                if (wt.length <= 3) return wc >= 65 && /^[A-Za-z0-9.,:%+-]+$/.test(wt);
                return wc >= 52;
              })
              .map((w) => String(w.text || '').trim());
            textLine = kept.join(' ');
          } else {
            textLine = String(ln.text || '').trim();
          }
          if (!textLine) continue;
          const hasCjk = /[\u4e00-\u9fa5]/.test(textLine);
          if (!hasCjk && lineConf < 48) continue;
          if (isLikelyGarbageLine(textLine)) continue;
          rawLines.push(textLine);
        }
      }
    }
  }

  const fallbackText = String(result?.data?.text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !isLikelyGarbageLine(l))
    .join('\n');

  const rawText = (rawLines.length > 0 ? rawLines.join('\n') : fallbackText).trim();
  if (!rawText || (overallConf < 32 && !/[\u4e00-\u9fa5]{3,}/.test(rawText))) {
    throw new Error(
      '本地离线 OCR 仅适合白底黑字的文档、书页或清晰截图；艺术字、海报或复杂背景建议点击上方切换「AI 视觉」高精度识别。'
    );
  }

  // Clean extra spaces between Chinese characters & strip stray symbol noise
  const cleaned = rawText
    .replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2')
    .replace(/([\u4e00-\u9fa5])\s+([\u4e00-\u9fa5])/g, '$1$2')
    .replace(/([\u4e00-\u9fa5])\s+([，。！？；：、（）])/g, '$1$2')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  onProgress?.(100, '本地识别完成');

  if (format === 'outline') {
    const lines = cleaned
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return cleaned;
    const title = lines[0].slice(0, 32);
    const body = lines.slice(1).map((l) => `- ${l}`).join('\n');
    return `# ${title}\n${body || `- ${lines[0]}`}`;
  }
  return cleaned;
}

export function openMobileScanner(detail?: { initialAction?: 'picker' | 'camera' | 'gallery'; targetDocId?: string | null }) {
  window.dispatchEvent(new CustomEvent('suiji:open-mobile-scanner', { detail: detail ?? {} }));
}
