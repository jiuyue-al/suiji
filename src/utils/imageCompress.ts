/**
 * Built-in smart lossless-grade image compression & local format conversion.
 * - Leaves animated GIFs, SVGs, and normal-sized images untouched when configured.
 * - Supports 4 user-selectable compression presets:
 *     'off'      : keep original untouched
 *     'lossless' : WebP quality 0.94, max 2560px (visually indistinguishable from lossless)
 *     'balanced' : WebP quality 0.85, max 2048px (crisp HD, ~80% smaller)
 *     'compact'  : WebP quality 0.72, max 1600px (ultra-lightweight)
 * - Also exports `convertAndCompressImage` for batch format conversion (WebP / PNG / JPEG).
 */

export type ImageCompressLevel = 'off' | 'lossless' | 'balanced' | 'compact';

export interface ImageCompressOptions {
  maxDimension?: number;
  minCharsToCompress?: number;
  quality?: number;
}

export const IMAGE_COMPRESS_PRESETS: Record<
  ImageCompressLevel,
  { label: string; desc: string; quality: number; maxDimension: number; minChars: number }
> = {
  off: {
    label: '关闭（原图）',
    desc: '完全保留原始图片，不进行任何压缩',
    quality: 1,
    maxDimension: Infinity,
    minChars: Infinity,
  },
  lossless: {
    label: '无损级（推荐）',
    desc: '超清无损观感（94% 精度，2560px 上限），仅自动压缩 >1MB 大图',
    quality: 0.94,
    maxDimension: 2560,
    minChars: 1_350_000,
  },
  balanced: {
    label: '高清均衡',
    desc: '肉眼几乎无损（85% 精度，2048px 上限），体积缩小约 75%',
    quality: 0.85,
    maxDimension: 2048,
    minChars: 420_000,
  },
  compact: {
    label: '极致轻量',
    desc: '轻快省空间（72% 精度，1600px 上限），适合海量截图整理',
    quality: 0.72,
    maxDimension: 1600,
    minChars: 180_000,
  },
};

export async function compressImageDataUrl(
  dataUrl: string,
  options: ImageCompressOptions = {}
): Promise<{ dataUrl: string; compressed: boolean; savedBytes: number }> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    return { dataUrl, compressed: false, savedBytes: 0 };
  }
  if (/^data:image\/(gif|svg\+xml)/i.test(dataUrl)) {
    return { dataUrl, compressed: false, savedBytes: 0 };
  }

  const maxDimension = options.maxDimension ?? 2560;
  const minChars = options.minCharsToCompress ?? 1_350_000;
  const quality = options.quality ?? 0.94;
  if (!Number.isFinite(minChars) && !Number.isFinite(maxDimension)) {
    return { dataUrl, compressed: false, savedBytes: 0 };
  }

  const isLargePayload = dataUrl.length >= minChars;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('image-load-failed'));
      el.src = dataUrl;
    });

    const nw = img.naturalWidth || img.width;
    const nh = img.naturalHeight || img.height;
    if (!nw || !nh) return { dataUrl, compressed: false, savedBytes: 0 };

    const needsResize = Number.isFinite(maxDimension) && (nw > maxDimension || nh > maxDimension);
    if (!isLargePayload && !needsResize) {
      return { dataUrl, compressed: false, savedBytes: 0 };
    }

    const scale = needsResize ? Math.min(maxDimension / nw, maxDimension / nh) : 1;
    const targetW = Math.max(1, Math.round(nw * scale));
    const targetH = Math.max(1, Math.round(nh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { dataUrl, compressed: false, savedBytes: 0 };

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const webp = canvas.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp') && webp.length < dataUrl.length * 0.96) {
      const savedBytes = Math.round(((dataUrl.length - webp.length) * 3) / 4);
      return { dataUrl: webp, compressed: true, savedBytes };
    }

    if (needsResize) {
      const png = canvas.toDataURL('image/png');
      if (png.length < dataUrl.length * 0.96) {
        const savedBytes = Math.round(((dataUrl.length - png.length) * 3) / 4);
        return { dataUrl: png, compressed: true, savedBytes };
      }
    }

    return { dataUrl, compressed: false, savedBytes: 0 };
  } catch {
    return { dataUrl, compressed: false, savedBytes: 0 };
  }
}

export async function compressImageBySetting(
  dataUrl: string,
  level: ImageCompressLevel = 'lossless'
): Promise<{ dataUrl: string; compressed: boolean; savedBytes: number }> {
  if (level === 'off') return { dataUrl, compressed: false, savedBytes: 0 };
  const preset = IMAGE_COMPRESS_PRESETS[level] ?? IMAGE_COMPRESS_PRESETS.lossless;
  return compressImageDataUrl(dataUrl, {
    quality: preset.quality,
    maxDimension: preset.maxDimension,
    minCharsToCompress: preset.minChars,
  });
}

export type TargetImageFormat = 'webp' | 'png' | 'jpeg';

export interface ConvertedImageResult {
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
  originalBytes: number;
  outputBytes: number;
  ext: string;
}

export async function convertAndCompressImage(
  sourceDataUrl: string,
  originalBytes: number,
  opts: { format: TargetImageFormat; quality: number; maxDimension?: number }
): Promise<ConvertedImageResult> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('无法读取该图片文件'));
    el.src = sourceDataUrl;
  });

  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  const maxDim = opts.maxDimension && opts.maxDimension > 0 ? opts.maxDimension : Infinity;
  const scale = Number.isFinite(maxDim) && (nw > maxDim || nh > maxDim) ? Math.min(maxDim / nw, maxDim / nh) : 1;
  const width = Math.max(1, Math.round(nw * scale));
  const height = Math.max(1, Math.round(nh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器画布不可用');

  if (opts.format === 'jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const mime = opts.format === 'png' ? 'image/png' : opts.format === 'jpeg' ? 'image/jpeg' : 'image/webp';
  const quality = Math.min(1, Math.max(0.1, opts.quality));

  // For PNG when quality < 0.99: apply gentle ordered-dither color quantization so deflate compresses dramatically
  if (opts.format === 'png' && quality < 0.99) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    // Map quality 0.50..0.98 -> quantization levels per channel (10 .. 96)
    const t = Math.max(0, Math.min(1, (quality - 0.5) / 0.48));
    const levels = Math.round(10 + t * t * 86);
    const step = 255 / (levels - 1);
    // 4x4 Bayer matrix normalized to [-0.5, 0.5] for smooth gradients without banding
    const bayer4 = [
      0, 8, 2, 10,
      12, 4, 14, 6,
      3, 11, 1, 9,
      15, 7, 13, 5,
    ];
    const ditherStrength = step * 0.45;
    for (let y = 0; y < height; y++) {
      const rowOff = (y & 3) << 2;
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) << 2;
        if (data[i + 3] === 0) continue;
        const d = (bayer4[rowOff + (x & 3)] / 16 - 0.5) * ditherStrength;
        data[i] = Math.max(0, Math.min(255, Math.round((data[i] + d) / step) * step));
        data[i + 1] = Math.max(0, Math.min(255, Math.round((data[i + 1] + d) / step) * step));
        data[i + 2] = Math.max(0, Math.min(255, Math.round((data[i + 2] + d) / step) * step));
        if (data[i + 3] < 255) {
          data[i + 3] = Math.max(0, Math.min(255, Math.round(data[i + 3] / step) * step));
        }
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('图片编码失败'))),
      mime,
      opts.format === 'png' ? undefined : quality
    );
  });
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => reject(new Error('读取转换结果失败'));
    r.readAsDataURL(blob);
  });

  return {
    dataUrl,
    blob,
    width,
    height,
    originalBytes,
    outputBytes: blob.size,
    ext: opts.format === 'jpeg' ? 'jpg' : opts.format,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
