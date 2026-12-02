import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  Copy,
  Crop,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  Loader2,
  ListTodo,
  Plus,
  RefreshCw,
  RotateCw,
  ScanLine,
  Sparkles,
  SwitchCamera,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspaceStore, DEFAULT_AI_PROVIDERS } from '../store/useWorkspaceStore';
import { CloverAIIcon } from './CloverAIIcon';
import {
  CropRect,
  extractTextFromScannedImage,
  FULL_CROP_RECT,
  processScannedDocument,
  readCameraFileToDataUrl,
  ScanFilterMode,
  ScanOcrEngine,
  ScanOcrFormat,
} from '../utils/documentScanner';
import { parseMarkdown } from '../utils/importExport';
import { createNode } from '../utils/tree';

interface ScannedPage {
  id: string;
  rawDataUrl: string;
  processedDataUrl: string;
  filter: ScanFilterMode;
  rotation: number;
  crop: CropRect;
}

const FILTER_OPTIONS: Array<{ id: ScanFilterMode; label: string; desc: string }> = [
  { id: 'original', label: '原图', desc: '保留色彩' },
  { id: 'enhance', label: '文档增强', desc: '去阴影提亮' },
  { id: 'bw', label: '黑白扫描', desc: '纯白打印感' },
  { id: 'gray', label: '柔和灰度', desc: '护眼讲义' },
];

const FORMAT_OPTIONS: Array<{ id: ScanOcrFormat; label: string }> = [
  { id: 'outline', label: '整理为大纲' },
  { id: 'text', label: '纯文字提取' },
  { id: 'table', label: '表格与要点' },
];

/**
 * Mobile & Tablet Camera · Document Scanner · Dual-Engine OCR Studio.
 * Triggered via `openMobileScanner()` or `suiji:open-mobile-scanner`.
 */
export const MobileScanModal: React.FC = () => {
  const {
    documents,
    activeDocumentId,
    sidebarFilter,
    folders,
    settings,
    createDocument,
    updateDocumentNodes,
    selectDocument,
    addStickyNote,
    setMainView,
    setViewMode,
  } = useWorkspaceStore();

  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<'capture' | 'camera' | 'edit' | 'ocr'>('capture');
  const [targetDocId, setTargetDocId] = useState<string | null>(null);

  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [processingImg, setProcessingImg] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Interactive crop state
  const [cropMode, setCropMode] = useState(false);
  const [draftCrop, setDraftCrop] = useState<CropRect>(FULL_CROP_RECT);
  const cropBoxRef = useRef<HTMLDivElement>(null);
  const cropDragRef = useRef<{
    corner: 'tl' | 'tr' | 'bl' | 'br';
    startX: number;
    startY: number;
    orig: CropRect;
    boxW: number;
    boxH: number;
  } | null>(null);

  // Live camera viewfinder state
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // OCR state
  const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
  const activeProv = providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];
  const hasVisionKey = Boolean(activeProv?.apiKey?.trim());

  const [ocrEngine, setOcrEngine] = useState<ScanOcrEngine>('local');
  const [ocrFormat, setOcrFormat] = useState<ScanOcrFormat>('outline');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatus, setOcrStatus] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [attachScanImage, setAttachScanImage] = useState(true);
  const [copied, setCopied] = useState(false);

  const nativeCameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const resetAll = () => {
    stopCameraStream();
    setPages([]);
    setActivePageIdx(0);
    setCropMode(false);
    setDraftCrop(FULL_CROP_RECT);
    setCameraError(null);
    setLoadError(null);
    setOcrBusy(false);
    setOcrProgress(0);
    setOcrStatus('');
    setOcrText('');
    setOcrError(null);
    setCopied(false);
    setStage('capture');
  };

  const closeModal = () => {
    resetAll();
    setOpen(false);
  };

  // Listen to global open event
  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (
        e as CustomEvent<{ initialAction?: 'picker' | 'camera' | 'gallery'; targetDocId?: string | null }>
      ).detail;
      resetAll();
      const store = useWorkspaceStore.getState();
      const provs = store.settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
      const curProv = provs.find((p) => p.id === store.settings.activeProviderId) ?? provs[0];
      setOcrEngine(curProv?.apiKey?.trim() ? 'ai' : 'local');
      setTargetDocId(detail?.targetDocId !== undefined ? detail.targetDocId : store.activeDocumentId);
      setOpen(true);
      if (detail?.initialAction === 'camera') {
        window.setTimeout(() => nativeCameraInputRef.current?.click(), 120);
      } else if (detail?.initialAction === 'gallery') {
        window.setTimeout(() => galleryInputRef.current?.click(), 120);
      }
    };
    window.addEventListener('suiji:open-mobile-scanner', onOpen);
    return () => window.removeEventListener('suiji:open-mobile-scanner', onOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Start / stop live camera when entering 'camera' stage
  useEffect(() => {
    if (!open || stage !== 'camera') {
      stopCameraStream();
      return;
    }
    let cancelled = false;
    setCameraError(null);

    const startCam = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setCameraError('当前浏览器不支持实时取景，请使用下方「系统相机拍照」。');
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch {
        setCameraError('未能开启摄像头权限，请允许相机访问或改用「系统相机拍照」。');
      }
    };

    void startCam();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [open, stage, facingMode]);

  const activePage = pages[activePageIdx] ?? pages[0] ?? null;
  const activeDoc = documents.find((d) => d.id === (targetDocId || activeDocumentId) && !d.deleted) ?? null;
  const currentFolder = folders.find((f) => f.id === sidebarFilter) ?? null;

  const addRawDataUrls = async (rawList: string[]) => {
    if (rawList.length === 0) return;
    setProcessingImg(true);
    setLoadError(null);
    try {
      const nextPages: ScannedPage[] = [];
      for (const raw of rawList) {
        // Default to 'original' to preserve true colors and load instantly; user can 1-tap enhance/B&W for paper docs
        nextPages.push({
          id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          rawDataUrl: raw,
          processedDataUrl: raw,
          filter: 'original',
          rotation: 0,
          crop: FULL_CROP_RECT,
        });
      }
      const nextIdx = pages.length + nextPages.length - 1;
      setPages((prev) => [...prev, ...nextPages]);
      setActivePageIdx(Math.max(0, nextIdx));
      setCropMode(false);
      setDraftCrop(FULL_CROP_RECT);
      setStage('edit');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '图片处理失败，请重试或换一张图片');
    } finally {
      setProcessingImg(false);
    }
  };

  const handleFilesSelected = async (fileList: File[]) => {
    if (!fileList || fileList.length === 0) return;
    setProcessingImg(true);
    setLoadError(null);
    try {
      const raws: string[] = [];
      for (let i = 0; i < Math.min(fileList.length, 8); i++) {
        const raw = await readCameraFileToDataUrl(fileList[i]);
        raws.push(raw);
      }
      await addRawDataUrls(raws);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '读取图片失败，请检查图片格式（支持 JPG / PNG / WebP）');
      setProcessingImg(false);
    }
  };

  // Allow pasting images directly when the scanner modal is open
  useEffect(() => {
    if (!open) return;
    const onPaste = (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imgFiles: File[] = [];
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) imgFiles.push(f);
        }
      }
      if (imgFiles.length > 0) {
        e.preventDefault();
        void handleFilesSelected(imgFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pages.length]);

  const handleLiveShutter = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    stopCameraStream();
    await addRawDataUrls([dataUrl]);
  };

  const updateCurrentPageTransform = async (patch: Partial<Pick<ScannedPage, 'filter' | 'rotation' | 'crop'>>) => {
    if (!activePage) return;
    const nextFilter = patch.filter ?? activePage.filter;
    const nextRotation = patch.rotation ?? activePage.rotation;
    const nextCrop = patch.crop ?? activePage.crop;
    setProcessingImg(true);
    try {
      const processed = await processScannedDocument(activePage.rawDataUrl, {
        filter: nextFilter,
        rotation: nextRotation,
        crop: nextCrop,
      });
      setPages((prev) =>
        prev.map((p, idx) =>
          idx === activePageIdx
            ? { ...p, filter: nextFilter, rotation: nextRotation, crop: nextCrop, processedDataUrl: processed }
            : p
        )
      );
    } finally {
      setProcessingImg(false);
    }
  };

  const runOcrExtraction = async (overrideEngine?: ScanOcrEngine, overrideFormat?: ScanOcrFormat) => {
    if (pages.length === 0) return;
    const eng = overrideEngine ?? ocrEngine;
    const fmt = overrideFormat ?? ocrFormat;
    setStage('ocr');
    setOcrBusy(true);
    setOcrError(null);
    setOcrProgress(5);
    setOcrStatus(pages.length > 1 ? `准备识别第 1 / ${pages.length} 页…` : '正在准备识别…');

    try {
      const outputs: string[] = [];
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const txt = await extractTextFromScannedImage({
          imageDataUrl: page.processedDataUrl,
          engine: eng,
          format: fmt,
          provider: activeProv,
          onProgress: (pct, status) => {
            const overall = Math.round(((i + pct / 100) / pages.length) * 100);
            setOcrProgress(overall);
            setOcrStatus(pages.length > 1 ? `第 ${i + 1}/${pages.length} 页 · ${status}` : status);
          },
        });
        outputs.push(pages.length > 1 ? `## 第 ${i + 1} 页\n${txt}` : txt);
      }
      setOcrText(outputs.join('\n\n'));
      setOcrProgress(100);
      setOcrStatus('识别完成');
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : String(err));
    } finally {
      setOcrBusy(false);
    }
  };

  const handleSaveImagesOnly = (insertIntoCurrent: boolean) => {
    if (pages.length === 0) return;
    const nowLabel = new Date().toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
    const imgNodes = pages.map((p, idx) =>
      createNode(pages.length > 1 ? `扫描文档 · 第 ${idx + 1} 页` : `${nowLabel} 扫描件`, {
        image: p.processedDataUrl,
      })
    );

    if (insertIntoCurrent && activeDoc) {
      updateDocumentNodes(activeDoc.id, [...activeDoc.nodes, ...imgNodes], true);
      selectDocument(activeDoc.id);
      closeModal();
      return;
    }

    const title = `${nowLabel} 扫描文档`;
    setViewMode('outline');
    const newId = createDocument(title, currentFolder?.id ?? null, { nodes: imgNodes }, true);
    selectDocument(newId);
    closeModal();
  };

  const handleSaveOcrToNewDoc = () => {
    const clean = ocrText.trim();
    if (!clean) return;
    const nowLabel = new Date().toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
    const parsed = parseMarkdown(clean, `${nowLabel} 扫描提取`);
    const scanNodes = attachScanImage
      ? pages.map((p, idx) =>
          createNode(pages.length > 1 ? `扫描原图 ${idx + 1}` : '扫描原图', { image: p.processedDataUrl })
        )
      : [];
    const finalNodes = [...scanNodes, ...parsed.nodes];
    setViewMode('outline');
    const newId = createDocument(
      parsed.title || `${nowLabel} 扫描提取`,
      currentFolder?.id ?? null,
      { nodes: finalNodes, category: '学习笔记' },
      true
    );
    selectDocument(newId);
    closeModal();
  };

  const handleInsertOcrToCurrentDoc = () => {
    const clean = ocrText.trim();
    if (!clean || !activeDoc) return;
    const parsed = parseMarkdown(clean, '扫描提取');
    const scanNodes = attachScanImage
      ? pages.map((p, idx) =>
          createNode(pages.length > 1 ? `扫描原图 ${idx + 1}` : '扫描原图', { image: p.processedDataUrl })
        )
      : [];
    updateDocumentNodes(activeDoc.id, [...activeDoc.nodes, ...scanNodes, ...parsed.nodes], true);
    selectDocument(activeDoc.id);
    closeModal();
  };

  const handleSaveToSticky = () => {
    const clean = ocrText.trim();
    if (!clean) return;
    const store = useWorkspaceStore.getState();
    const lines = clean
      .split(/\r?\n/)
      .map((l) => l.replace(/^[#\-*•\s]+/, '').trim())
      .filter(Boolean);
    const title = lines[0] || '扫描提取待办';
    const now = Date.now();
    const subtasks = lines.slice(1, 10).map((s, idx) => ({
      id: `sub_scan_${now}_${idx}`,
      title: s,
      completed: false,
    }));
    store.setTodoItems([
      {
        id: `todo_scan_${now}`,
        title,
        kind: 'task',
        priority: 'none',
        repeat: 'none',
        status: 'todo',
        group: '学习',
        subtasks,
        completed: false,
        createdAt: now,
        updatedAt: now,
      },
      ...store.todoItems,
    ]);
    setMainView('notes');
    closeModal();
  };

  const handleCopyText = async () => {
    const clean = ocrText.trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // fallback ignored
    }
  };

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-floating-panel="true"
      onClick={closeModal}
      className="fixed inset-0 z-[1080] bg-slate-900/50 flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          e.preventDefault();
        }}
        onDrop={(e) => {
          e.preventDefault();
          const dropped = Array.from(e.dataTransfer?.files || []).filter((f) =>
            f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|heic)$/i.test(f.name)
          );
          if (dropped.length > 0) {
            void handleFilesSelected(dropped);
          }
        }}
        className="w-full max-w-[440px] max-h-[90dvh] flex flex-col rounded-3xl border border-slate-200/90 dark:border-slate-700/90 bg-[var(--app-bg)] dark:bg-slate-900 shadow-2xl overflow-hidden animate-pop"
      >
        {/* Native camera & gallery file inputs kept inside inner modal so synthetic clicks never bubble to backdrop closeModal */}
        <input
          id="suiji-scan-camera-input"
          ref={nativeCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            const picked = Array.from(e.target.files || []);
            e.target.value = '';
            void handleFilesSelected(picked);
          }}
        />
        <input
          id="suiji-scan-gallery-input"
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            const picked = Array.from(e.target.files || []);
            e.target.value = '';
            void handleFilesSelected(picked);
          }}
        />
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="size-8 rounded-2xl bg-[var(--ui-accent-soft)] text-[var(--ui-accent)] flex items-center justify-center shrink-0">
              <ScanLine className="size-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-slate-900 dark:text-slate-100 truncate">
                {stage === 'capture'
                  ? '拍照扫描与文字提取'
                  : stage === 'camera'
                  ? '实时网格取景'
                  : stage === 'edit'
                  ? `扫描增强（共 ${pages.length} 页）`
                  : '文字提取结果'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {stage === 'capture'
                  ? '拍纸质文档、书页、白板，一键去阴影并提取文字'
                  : stage === 'camera'
                  ? '对齐文档四边后点击底部快门拍摄'
                  : stage === 'edit'
                  ? '切换扫描滤镜、旋转裁边或继续连拍'
                  : ocrEngine === 'ai'
                  ? `AI 视觉高精度模式 · ${activeProv?.name || '多模态'}`
                  : '免 Key 本地离线中英识别'}
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="关闭扫描面板"
            onClick={closeModal}
            className="size-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0 active:scale-95 transition"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          {/* STAGE 1: Capture Picker */}
          {stage === 'capture' && (
            <div className="space-y-3">
              <label
                htmlFor="suiji-scan-camera-input"
                className="mobile-spring-btn w-full flex items-center gap-3.5 rounded-2xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)]/70 p-4 text-left cursor-pointer active:scale-[0.98] transition"
              >
                <span className="size-12 rounded-2xl bg-[var(--ui-accent)] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Camera className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold text-slate-900 dark:text-slate-50">系统相机直接拍照</div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                    调用手机原生后置相机（自动对焦 / HDR / 闪光灯）
                  </div>
                </div>
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setStage('camera')}
                  className="mobile-spring-btn flex flex-col items-start gap-2 rounded-2xl border border-slate-200/85 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/55 p-3.5 text-left active:scale-[0.97] transition"
                >
                  <span className="size-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-[var(--ui-accent)] flex items-center justify-center">
                    <ScanLine className="size-5" />
                  </span>
                  <div>
                    <div className="text-[13px] font-bold text-slate-800 dark:text-slate-100">网格取景扫描</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">对齐辅助线实时拍摄</div>
                  </div>
                </button>

                <label
                  htmlFor="suiji-scan-gallery-input"
                  className="mobile-spring-btn flex flex-col items-start gap-2 rounded-2xl border border-slate-200/85 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/55 p-3.5 text-left cursor-pointer active:scale-[0.97] transition"
                >
                  <span className="size-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-[var(--ui-accent)] flex items-center justify-center">
                    <ImageIcon className="size-5" />
                  </span>
                  <div>
                    <div className="text-[13px] font-bold text-slate-800 dark:text-slate-100">从相册选图</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">支持多选 · 拖入或粘贴</div>
                  </div>
                </label>
              </div>

              {processingImg && (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)]/50 px-3.5 py-2.5 text-xs font-medium text-[var(--ui-accent-text)]">
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>正在载入图片…</span>
                </div>
              )}

              {loadError && (
                <div className="rounded-2xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/80 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-600 dark:text-rose-300">
                  {loadError}
                </div>
              )}

              {/* Clean OCR Engine Switcher */}
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/45 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-slate-700 dark:text-slate-200">文字识别方式</span>
                  <span className="text-[10.5px] text-slate-400 truncate">
                    {ocrEngine === 'ai'
                      ? hasVisionKey
                        ? `当前模型：${activeProv?.name || '多模态'}`
                        : '需在设置中填写 API Key'
                      : '免 Key · 本地离线中英识别'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/60 dark:bg-slate-900/80 p-1">
                  <button
                    type="button"
                    onClick={() => setOcrEngine('ai')}
                    className={`h-8 rounded-lg text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                      ocrEngine === 'ai'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <CloverAIIcon className="size-3.5 text-[var(--ui-accent)]" />
                    <span>AI 视觉</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOcrEngine('local')}
                    className={`h-8 rounded-lg text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                      ocrEngine === 'local'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <FileText className="size-3.5" />
                    <span>本地离线</span>
                  </button>
                </div>
                <div className="text-[10.5px] text-slate-400 leading-relaxed">
                  默认保留原图色彩，拍摄纸质文档时可一键切换「文档增强 / 黑白扫描 / 自由裁边」。
                </div>
              </div>
            </div>
          )}

          {/* STAGE 2: Live Grid Viewfinder */}
          {stage === 'camera' && (
            <div className="space-y-3">
              <div className="relative w-full aspect-[3/4] max-h-[54dvh] rounded-2xl overflow-hidden bg-slate-950 flex items-center justify-center">
                {cameraError ? (
                  <div className="px-5 text-center space-y-3">
                    <div className="text-xs text-slate-300 leading-relaxed">{cameraError}</div>
                    <button
                      type="button"
                      onClick={() => nativeCameraInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-[var(--ui-accent)] text-white text-xs font-semibold"
                    >
                      改用系统相机拍照
                    </button>
                  </div>
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="w-full h-full object-cover"
                    />
                    {/* Document alignment 3x3 guide grid + corner brackets */}
                    <div className="pointer-events-none absolute inset-4 border border-white/45 rounded-xl">
                      <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
                      <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
                      <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
                      <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center justify-around pt-1">
                <button
                  type="button"
                  onClick={() => setStage(pages.length > 0 ? 'edit' : 'capture')}
                  className="h-10 px-4 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  返回
                </button>
                <button
                  type="button"
                  disabled={Boolean(cameraError)}
                  onClick={() => void handleLiveShutter()}
                  aria-label="拍摄"
                  className="size-15 rounded-full border-4 border-[var(--ui-accent)] bg-white dark:bg-slate-800 flex items-center justify-center shadow-lg active:scale-90 disabled:opacity-40 transition"
                >
                  <span className="size-11 rounded-full bg-[var(--ui-accent)]" />
                </button>
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                  aria-label="切换前后摄像头"
                  className="size-10 rounded-full border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300"
                >
                  <SwitchCamera className="size-4" />
                </button>
              </div>
            </div>
          )}

          {/* STAGE 3: Scan Enhancement, Rotation & Touch Crop */}
          {stage === 'edit' && activePage && (
            <div className="space-y-3">
              {/* Preview Canvas Container */}
              <div className="relative rounded-2xl bg-slate-100 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 p-2 flex items-center justify-center min-h-[240px] max-h-[44dvh] overflow-hidden">
                {processingImg && (
                  <div className="absolute inset-0 z-20 bg-slate-900/35 flex items-center justify-center">
                    <div className="rounded-full bg-slate-900/90 text-white px-3.5 py-1.5 text-xs flex items-center gap-1.5">
                      <Loader2 className="size-3.5 animate-spin" />
                      <span>正在优化扫描件…</span>
                    </div>
                  </div>
                )}

                <div ref={cropBoxRef} className="relative inline-block max-w-full max-h-[40dvh]">
                  <img
                    src={cropMode ? activePage.rawDataUrl : activePage.processedDataUrl}
                    alt="扫描文档预览"
                    style={
                      cropMode
                        ? { transform: `rotate(${activePage.rotation}deg)` }
                        : undefined
                    }
                    className="max-w-full max-h-[40dvh] object-contain rounded-xl shadow-sm select-none"
                    draggable={false}
                  />

                  {/* Interactive 4-Corner Touch Crop Overlay */}
                  {cropMode && (
                    <div
                      style={{
                        left: `${draftCrop.x * 100}%`,
                        top: `${draftCrop.y * 100}%`,
                        width: `${draftCrop.w * 100}%`,
                        height: `${draftCrop.h * 100}%`,
                      }}
                      className="absolute border-2 border-[var(--ui-accent)] bg-[var(--ui-accent)]/10 touch-none"
                    >
                      {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => {
                        const posCls =
                          corner === 'tl'
                            ? '-top-2.5 -left-2.5'
                            : corner === 'tr'
                            ? '-top-2.5 -right-2.5'
                            : corner === 'bl'
                            ? '-bottom-2.5 -left-2.5'
                            : '-bottom-2.5 -right-2.5';
                        return (
                          <div
                            key={corner}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              const box = cropBoxRef.current?.getBoundingClientRect();
                              if (!box) return;
                              (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                              cropDragRef.current = {
                                corner,
                                startX: e.clientX,
                                startY: e.clientY,
                                orig: draftCrop,
                                boxW: Math.max(1, box.width),
                                boxH: Math.max(1, box.height),
                              };
                            }}
                            onPointerMove={(e) => {
                              const d = cropDragRef.current;
                              if (!d) return;
                              const dx = (e.clientX - d.startX) / d.boxW;
                              const dy = (e.clientY - d.startY) / d.boxH;
                              let { x, y, w, h } = d.orig;
                              const minS = 0.15;
                              if (d.corner === 'tl') {
                                const nx = Math.max(0, Math.min(x + w - minS, x + dx));
                                const ny = Math.max(0, Math.min(y + h - minS, y + dy));
                                w = x + w - nx;
                                h = y + h - ny;
                                x = nx;
                                y = ny;
                              } else if (d.corner === 'tr') {
                                const ny = Math.max(0, Math.min(y + h - minS, y + dy));
                                w = Math.max(minS, Math.min(1 - x, w + dx));
                                h = y + h - ny;
                                y = ny;
                              } else if (d.corner === 'bl') {
                                const nx = Math.max(0, Math.min(x + w - minS, x + dx));
                                w = x + w - nx;
                                x = nx;
                                h = Math.max(minS, Math.min(1 - y, h + dy));
                              } else {
                                w = Math.max(minS, Math.min(1 - x, w + dx));
                                h = Math.max(minS, Math.min(1 - y, h + dy));
                              }
                              setDraftCrop({ x, y, w, h });
                            }}
                            onPointerUp={() => {
                              cropDragRef.current = null;
                            }}
                            className={`absolute ${posCls} size-5 rounded-full bg-[var(--ui-accent)] border-2 border-white shadow-md touch-none`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Multi-Page Thumbnails Strip */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                {pages.map((p, idx) => (
                  <div key={p.id} className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActivePageIdx(idx);
                        setCropMode(false);
                      }}
                      className={`w-12 h-14 rounded-xl overflow-hidden border-2 transition ${
                        idx === activePageIdx
                          ? 'border-[var(--ui-accent)] shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 opacity-75'
                      }`}
                    >
                      <img src={p.processedDataUrl} alt={`第 ${idx + 1} 页`} className="w-full h-full object-cover" />
                    </button>
                    {pages.length > 1 && (
                      <button
                        type="button"
                        aria-label="删除此页"
                        onClick={() => {
                          setPages((prev) => prev.filter((_, i) => i !== idx));
                          setActivePageIdx((cur) => Math.max(0, Math.min(cur, pages.length - 2)));
                        }}
                        className="absolute -top-1 -right-1 size-4 rounded-full bg-rose-500 text-white flex items-center justify-center shadow"
                      >
                        <X className="size-2.5" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="w-12 h-14 shrink-0 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center gap-0.5 text-[10px] text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                >
                  <Plus className="size-4" />
                  <span>连拍</span>
                </button>
              </div>

              {/* Crop Confirmation Bar OR Filter & Tool Controls */}
              {cropMode ? (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftCrop(FULL_CROP_RECT);
                      setCropMode(false);
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-500"
                  >
                    取消裁边
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCropMode(false);
                      void updateCurrentPageTransform({ crop: draftCrop });
                    }}
                    className="px-4 py-1.5 rounded-xl bg-[var(--ui-accent)] text-white text-xs font-semibold"
                  >
                    确认裁剪
                  </button>
                </div>
              ) : (
                <>
                  {/* 4 Scan Filters */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {FILTER_OPTIONS.map((f) => {
                      const active = activePage.filter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => void updateCurrentPageTransform({ filter: f.id })}
                          className={`rounded-xl border py-2 px-1 text-center transition ${
                            active
                              ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                              : 'border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/60 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <div className="text-[11.5px] leading-tight">{f.label}</div>
                          <div className="text-[9.5px] opacity-65 mt-0.5">{f.desc}</div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Tools: Rotate / Crop / Re-pick */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void updateCurrentPageTransform({ rotation: (activePage.rotation + 90) % 360 })
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 active:scale-95 transition"
                      >
                        <RotateCw className="size-3.5" /> 旋转
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftCrop(activePage.crop);
                          setCropMode(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 active:scale-95 transition"
                      >
                        <Crop className="size-3.5" /> 裁边
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPages([]);
                        setStage('capture');
                      }}
                      className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="size-3.5" /> 重拍
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* STAGE 4: OCR Text Extraction & One-Tap Save */}
          {stage === 'ocr' && (
            <div className="space-y-3">
              {/* Engine & Format Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setOcrEngine('ai');
                      void runOcrExtraction('ai', ocrFormat);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-medium transition ${
                      ocrEngine === 'ai'
                        ? 'bg-white dark:bg-slate-700 text-[var(--ui-accent-text)] shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    AI 高精度
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOcrEngine('local');
                      void runOcrExtraction('local', ocrFormat);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-medium transition ${
                      ocrEngine === 'local'
                        ? 'bg-white dark:bg-slate-700 text-[var(--ui-accent-text)] shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    免 Key 本地
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  {FORMAT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setOcrFormat(opt.id);
                        void runOcrExtraction(ocrEngine, opt.id);
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition ${
                        ocrFormat === opt.id
                          ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Progress / Error / Editable Text Result */}
              {ocrBusy ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-6 flex flex-col items-center gap-3 text-center">
                  <Loader2 className="size-7 text-[var(--ui-accent)] animate-spin" />
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-200">{ocrStatus}</div>
                  <div className="w-full max-w-[240px] h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      style={{ width: `${ocrProgress}%` }}
                      className="h-full bg-[var(--ui-accent)] transition-all duration-200"
                    />
                  </div>
                </div>
              ) : ocrError ? (
                <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-4 space-y-2.5 text-xs text-rose-600 dark:text-rose-300">
                  <div className="leading-relaxed">{ocrError}</div>
                  <div className="flex items-center gap-2">
                    {ocrEngine === 'ai' && (
                      <button
                        type="button"
                        onClick={() => {
                          setOcrEngine('local');
                          void runOcrExtraction('local', ocrFormat);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[var(--ui-accent)] text-white font-semibold"
                      >
                        切换免 Key 本地识别
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void runOcrExtraction()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-300 dark:border-rose-700 font-medium"
                    >
                      <RefreshCw className="size-3" /> 重试
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <textarea
                    value={ocrText}
                    onChange={(e) => setOcrText(e.target.value)}
                    rows={9}
                    placeholder="识别出的文字将显示在这里，支持直接修改…"
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 p-3 text-[14.5px] leading-relaxed text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] resize-none"
                  />

                  <div className="flex items-center justify-between text-xs">
                    <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={attachScanImage}
                        onChange={(e) => setAttachScanImage(e.target.checked)}
                        className="accent-[var(--ui-accent)] rounded"
                      />
                      <span>同时保留高清扫描原图</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setStage('edit')}
                      className="text-[var(--ui-accent-text)] font-medium"
                    >
                      返回调图
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Action Footer for Edit & OCR Stages */}
        {stage === 'edit' && !cropMode && pages.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5 shrink-0 bg-[var(--app-bg)] dark:bg-slate-900">
            {/* Rewritten Clean Segmented OCR Engine Switch */}
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100/95 dark:bg-slate-800/80 p-1">
              <button
                type="button"
                onClick={() => setOcrEngine('ai')}
                className={`h-8 rounded-xl text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                  ocrEngine === 'ai'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <CloverAIIcon className="size-3.5 text-[var(--ui-accent)]" />
                <span>AI 视觉</span>
                <span className="text-[10px] font-normal opacity-60">高精度</span>
              </button>
              <button
                type="button"
                onClick={() => setOcrEngine('local')}
                className={`h-8 rounded-xl text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                  ocrEngine === 'local'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <FileText className="size-3.5" />
                <span>本地离线</span>
                <span className="text-[10px] font-normal opacity-60">免 Key</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleSaveImagesOnly(Boolean(activeDoc))}
                className="flex-1 h-11 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
              >
                <ImageIcon className="size-4 opacity-70" />
                <span>{activeDoc ? '插入图片' : '保存图片'}</span>
              </button>
              <button
                type="button"
                onClick={() => void runOcrExtraction(ocrEngine, ocrFormat)}
                className="flex-[1.35] h-11 rounded-2xl bg-[var(--ui-accent)] text-white text-[13px] font-semibold shadow-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
              >
                {ocrEngine === 'ai' ? (
                  <CloverAIIcon className="size-4" />
                ) : (
                  <ScanLine className="size-4" />
                )}
                <span>提取文字</span>
                <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-medium leading-none">
                  {ocrEngine === 'ai' ? 'AI' : '离线'}
                </span>
              </button>
            </div>
          </div>
        )}

        {stage === 'ocr' && !ocrBusy && ocrText.trim() && (
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 space-y-2 shrink-0 bg-[var(--app-bg)] dark:bg-slate-900">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSaveOcrToNewDoc}
                className="h-10 rounded-xl bg-[var(--ui-accent)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
              >
                <FilePlus2 className="size-4" /> 新建为大纲
              </button>
              {activeDoc ? (
                <button
                  type="button"
                  onClick={handleInsertOcrToCurrentDoc}
                  className="h-10 rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <FileText className="size-4" /> 插入当前文档
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSaveToSticky}
                  className="h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <ListTodo className="size-4" /> 加入待办清单
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {activeDoc && (
                <button
                  type="button"
                  onClick={handleSaveToSticky}
                  className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                >
                  <ListTodo className="size-3.5" /> 加入待办清单
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleCopyText()}
                className={`${activeDoc ? '' : 'col-span-2'} h-9 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-medium inline-flex items-center justify-center gap-1.5`}
              >
                {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
                <span>{copied ? '已复制全部文字' : '复制文字'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
