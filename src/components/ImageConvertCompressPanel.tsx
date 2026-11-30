import React, { useRef, useState } from 'react';
import {
  Download,
  Image as ImageIcon,
  Loader2,
  Sliders,
  Trash2,
  Upload,
  CheckCircle2,
  ArrowRightLeft,
} from 'lucide-react';
import {
  convertAndCompressImage,
  formatBytes,
  type ConvertedImageResult,
  type TargetImageFormat,
} from '../utils/imageCompress';

interface QueueItem {
  id: string;
  name: string;
  sourceDataUrl: string;
  originalBytes: number;
  result?: ConvertedImageResult;
  error?: string;
}

export const ImageConvertCompressPanel: React.FC = () => {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [format, setFormat] = useState<TargetImageFormat>('webp');
  const [quality, setQuality] = useState<number>(94); // 50 .. 100
  const [maxDimension, setMaxDimension] = useState<number>(0); // 0 = keep original
  const [processing, setProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ingestFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    const loaded: QueueItem[] = [];
    for (const f of files) {
      const dataUrl = await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ''));
        r.onerror = () => resolve('');
        r.readAsDataURL(f);
      });
      if (!dataUrl) continue;
      loaded.push({
        id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: f.name || '未命名图片.png',
        sourceDataUrl: dataUrl,
        originalBytes: f.size,
      });
    }
    if (loaded.length > 0) {
      setItems((prev) => [...prev, ...loaded]);
    }
  };

  const runConvertAll = async () => {
    if (items.length === 0 || processing) return;
    setProcessing(true);
    try {
      const next: QueueItem[] = [];
      for (const it of items) {
        try {
          const res = await convertAndCompressImage(it.sourceDataUrl, it.originalBytes, {
            format,
            quality: quality / 100,
            maxDimension: maxDimension > 0 ? maxDimension : undefined,
          });
          next.push({ ...it, result: res, error: undefined });
        } catch (err) {
          next.push({
            ...it,
            error: err instanceof Error ? err.message : '转换失败',
          });
        }
      }
      setItems(next);
    } finally {
      setProcessing(false);
    }
  };

  const downloadOne = (item: QueueItem) => {
    if (!item.result) return;
    const base = item.name.replace(/\.[^.]+$/, '');
    const a = document.createElement('a');
    a.href = item.result.dataUrl;
    a.download = `${base}.${item.result.ext}`;
    a.click();
  };

  const downloadAll = () => {
    items.forEach((it, idx) => {
      if (!it.result) return;
      window.setTimeout(() => downloadOne(it), idx * 140);
    });
  };

  const totalOrig = items.reduce((sum, i) => sum + i.originalBytes, 0);
  const totalOut = items.reduce((sum, i) => sum + (i.result ? i.result.outputBytes : i.originalBytes), 0);
  const convertedCount = items.filter((i) => i.result).length;

  return (
    <div
      className="space-y-3.5"
      onPaste={(e) => {
        const files = Array.from(e.clipboardData.items)
          .filter((it) => it.type.startsWith('image/'))
          .map((it) => it.getAsFile())
          .filter((f): f is File => Boolean(f));
        if (files.length > 0) void ingestFiles(files);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void ingestFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Dropzone & Controls */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          if (e.dataTransfer.files?.length) void ingestFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`rounded-xl border border-dashed p-4 text-center cursor-pointer transition ${
          dragActive
            ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-[var(--ui-accent)]'
        }`}
      >
        <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
          <Upload className="size-4 text-[var(--ui-accent)]" />
          <span>点击选择 / 拖拽多张图片到这里，或按 Ctrl+V 粘贴（纯本地处理，不上传）</span>
        </div>
        <div className="text-[11px] text-slate-400 mt-1">
          支持 PNG / JPG / WebP / BMP / AVIF 批量互转与无损级体积压缩
        </div>
      </div>

      {/* Format, Quality & Max Dimension Settings */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">输出格式</span>
            {(
              [
                { id: 'webp', label: 'WebP（推荐）' },
                { id: 'png', label: 'PNG' },
                { id: 'jpeg', label: 'JPG' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormat(opt.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium border transition whitespace-nowrap ${
                  format === opt.id
                    ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">尺寸限制</span>
            {(
              [
                { v: 0, label: '保持原尺寸' },
                { v: 2560, label: '2560px' },
                { v: 1920, label: '1920px' },
                { v: 1280, label: '1280px' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.v}
                type="button"
                onClick={() => setMaxDimension(opt.v)}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium border transition whitespace-nowrap ${
                  maxDimension === opt.v
                    ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Compression Level (works for WebP, JPG, AND PNG via quantized PNG compression!) */}
        <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            <Sliders className="size-3.5" />
            <span>{format === 'png' ? 'PNG 压缩程度' : '压缩画质'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ...(format === 'png' ? [{ q: 100, label: '纯无损 100%' }] : []),
                { q: 94, label: '无损级 94%' },
                { q: 85, label: '高清 85%' },
                { q: 72, label: '轻量 72%' },
              ] as const
            ).map((p) => (
              <button
                key={p.q}
                type="button"
                onClick={() => setQuality(p.q)}
                className={`rounded-md px-2 py-0.5 text-[11px] border transition whitespace-nowrap ${
                  quality === p.q
                    ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 flex-1 min-w-[140px]">
            <input
              type="range"
              min={50}
              max={100}
              step={1}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="flex-1 accent-[var(--ui-accent)] cursor-pointer"
            />
            <span className="text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200 w-9 text-right shrink-0">
              {quality}%
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
            {items.length === 0 ? (
              '等待添加图片...'
            ) : convertedCount > 0 ? (
              <span className="inline-flex flex-wrap items-center gap-1">
                <span>共 {items.length} 张 · {formatBytes(totalOrig)} →</span>
                <strong className="text-emerald-600 dark:text-emerald-400">{formatBytes(totalOut)}</strong>
                {totalOrig > totalOut && (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    （节省 {Math.round(((totalOrig - totalOut) / Math.max(1, totalOrig)) * 100)}%）
                  </span>
                )}
              </span>
            ) : (
              `已选 ${items.length} 张图片（总计 ${formatBytes(totalOrig)}）`
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => setItems([])}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 hover:text-red-500 hover:border-red-200 dark:hover:border-red-900/60 transition whitespace-nowrap"
              >
                <Trash2 className="size-3.5" /> 清空
              </button>
            )}
            <button
              type="button"
              disabled={items.length === 0 || processing}
              onClick={() => void runConvertAll()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-accent)] text-white px-3.5 py-1.5 text-xs font-medium shadow-xs hover:brightness-95 disabled:opacity-40 transition whitespace-nowrap"
            >
              {processing ? <Loader2 className="size-3.5 animate-spin" /> : <ArrowRightLeft className="size-3.5" />}
              开始转换压缩
            </button>
            {convertedCount > 0 && (
              <button
                type="button"
                onClick={downloadAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700 transition whitespace-nowrap"
              >
                <Download className="size-3.5" /> 保存全部 ({convertedCount})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* File List */}
      {items.length > 0 && (
        <div className="max-h-60 overflow-y-auto space-y-1.5 pr-0.5">
          {items.map((it) => {
            const savedPct =
              it.result && it.originalBytes > 0
                ? Math.round(((it.originalBytes - it.result.outputBytes) / it.originalBytes) * 100)
                : 0;
            return (
              <div
                key={it.id}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs"
              >
                <img
                  src={it.result?.dataUrl || it.sourceDataUrl}
                  alt={it.name}
                  className="size-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-700 dark:text-slate-200 truncate">{it.name}</div>
                  <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                    <span>原 {formatBytes(it.originalBytes)}</span>
                    {it.result && (
                      <>
                        <span>→</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          {formatBytes(it.result.outputBytes)} ({it.result.ext.toUpperCase()} · {it.result.width}×{it.result.height})
                        </span>
                        {savedPct > 0 && (
                          <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.2 text-[10px] font-semibold">
                            -{savedPct}%
                          </span>
                        )}
                      </>
                    )}
                    {it.error && <span className="text-red-500">{it.error}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {it.result ? (
                    <button
                      type="button"
                      onClick={() => downloadOne(it)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-2.5 py-1 text-[11px] font-medium hover:brightness-95"
                    >
                      <CheckCircle2 className="size-3" /> 保存
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 px-1.5">
                      <ImageIcon className="size-3" /> 待处理
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                    className="p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
                    title="移除"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
