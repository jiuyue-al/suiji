import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Mic,
  MicOff,
  Plus,
  Loader2,
  Check,
  ExternalLink,
  X,
  FileText,
  Image as ImageIcon,
  FileUp,
  ChevronDown,
  Cpu,
} from 'lucide-react';
import { CloverAIIcon } from './CloverAIIcon';
import { SharedAsrEngine, useSharedVoiceInput } from '../utils/useVoiceInput';
import { SpotlightStyleSettings } from '../types';

type SpotlightMode = 'auto' | 'outline' | 'note' | 'kanban';

interface SyncedSpotlightState {
  providers: Array<{ id: string; name: string; activeModel: string; hasKey: boolean }>;
  activeProviderId?: string;
  recentDocs: Array<{ id: string; title: string; isCurrent?: boolean }>;
  isDark?: boolean;
  spotlightStyle?: SpotlightStyleSettings;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

const MODES: { id: SpotlightMode; label: string; hint: string }[] = [
  { id: 'auto', label: '智能操控', hint: '输入想法、修改已有大纲，或让 AI 操控随记任意功能…' },
  { id: 'outline', label: '新建大纲', hint: '输入主题或上传资料，AI 直接生成结构化大纲文档…' },
  { id: 'note', label: '贴便利贴', hint: '快速记下灵感，立刻贴到便利贴墙…' },
  { id: 'kanban', label: '加入看板', hint: '描述待办或排期任务，直接加入项目看板…' },
];

export const SpotlightPopup: React.FC = () => {
  const [visible, setVisible] = useState(false);
  const [backdrop, setBackdrop] = useState<string | null>(null);
  const [openTick, setOpenTick] = useState(0);
  useEffect(() => {
    const off = window.electronAPI?.onSpotlightOpened?.(() => setOpenTick((n) => n + 1));
    return () => off?.();
  }, []);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<SpotlightMode>('auto');
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [engineChoice, setEngineChoice] = useState<string>('auto'); // 'auto' | 'local' | providerId
  const [synced, setSynced] = useState<SyncedSpotlightState>({ providers: [], recentDocs: [] });

  // Attached context: workspace note (persists across turns for continuous editing!), uploaded file, or image
  const [targetDoc, setTargetDoc] = useState<{ id: string; title: string } | null>(null);
  const [attachedFile, setAttachedFile] = useState<{ name: string; text: string } | null>(null);
  const [attachedImage, setAttachedImage] = useState<{ name: string; dataUrl: string } | null>(null);

  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; summary: string; docId?: string; docTitle?: string } | null>(
    null
  );
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const voice = useSharedVoiceInput({
    onText: (seg) => setText((prev) => (prev.trim() ? `${prev.trim()}${/[，。！？；：]$/.test(prev.trim()) ? '' : ' '}${seg}` : seg)),
    onReplaceLast: (oldSeg, newSeg) =>
      setText((prev) => {
        const idx = prev.lastIndexOf(oldSeg);
        if (idx === -1) return prev;
        return `${prev.slice(0, idx)}${newSeg}${prev.slice(idx + oldSeg.length)}`;
      }),
  });
  const voiceActive = voice.active;
  const voiceInterim = voice.interim;
  const stopVoice = voice.stop;
  const toggleVoice = voice.toggle;

  const closeSmooth = () => {
    stopVoice();
    setVisible(false);
    setAttachMenuOpen(false);
    setModelMenuOpen(false);
    setVoiceMenuOpen(false);
    setTimeout(() => {
      void window.electronAPI?.hideSpotlight?.();
    }, 170);
  };

  useEffect(() => {
    // Strictly transparent root so zero white/gray rectangular box appears behind rounded card
    document.documentElement.style.setProperty('background', 'transparent', 'important');
    document.body.style.setProperty('background', 'transparent', 'important');
    const root = document.getElementById('root');
    if (root) root.style.setProperty('background', 'transparent', 'important');

    const offOpened = window.electronAPI?.onSpotlightOpened?.(() => {
      setAttachMenuOpen(false);
      setModelMenuOpen(false);
      setVoiceMenuOpen(false);
      // Force fresh pop-in animation every single time Spotlight opens
      setVisible(false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true));
      });
      setTimeout(() => inputRef.current?.focus(), 45);
    });
    const offClosing = window.electronAPI?.onSpotlightClosing?.(() => {
      stopVoice();
      setAttachMenuOpen(false);
      setModelMenuOpen(false);
      setVoiceMenuOpen(false);
      setVisible(false);
    });
    const offState = window.electronAPI?.onSpotlightStateSynced?.((raw) => {
      const st = raw as SyncedSpotlightState;
      if (st && Array.isArray(st.providers)) {
        setSynced(st);
        document.documentElement.classList.toggle('dark', Boolean(st.isDark));
      }
    });
    const offResult = window.electronAPI?.onSpotlightResult?.((res) => {
      setBusy(false);
      setResult(res);
      if (res.ok) {
        setText('');
        setAttachedFile(null);
        setAttachedImage(null);
        if (res.docId && res.docTitle) {
          setTargetDoc({ id: res.docId, title: res.docTitle });
        }
      }
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeSmooth();
      }
    };
    window.addEventListener('keydown', onKey);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setVisible(true));
    });
    setTimeout(() => inputRef.current?.focus(), 60);

    return () => {
      if (offOpened) offOpened();
      if (offClosing) offClosing();
      if (offState) offState();
      if (offResult) offResult();
      window.removeEventListener('keydown', onKey);
      stopVoice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePickDoc = async () => {
    setAttachMenuOpen(false);
    const res = await window.electronAPI?.pickAndExtractDoc?.();
    if (res?.ok && res.fileName && res.text) {
      setAttachedFile({ name: res.fileName, text: res.text.slice(0, 10000) });
      inputRef.current?.focus();
    }
  };

  const handlePickImage = async () => {
    setAttachMenuOpen(false);
    const res = await window.electronAPI?.pickImage?.();
    if (res?.ok && res.dataUrl) {
      setAttachedImage({ name: res.fileName || '已选图片', dataUrl: res.dataUrl });
      inputRef.current?.focus();
    }
  };

  const handleSubmit = async () => {
    const prompt = text.trim();
    if ((!prompt && !attachedFile && !attachedImage) || busy) return;
    if (voiceActive) stopVoice();
    setAttachMenuOpen(false);
    setModelMenuOpen(false);
    setBusy(true);
    setResult(null);
    await window.electronAPI?.submitSpotlight?.({
      prompt: prompt || (attachedFile ? `整理文档《${attachedFile.name}》` : '识别并整理这张图片'),
      mode,
      engineChoice,
      targetDocId: targetDoc?.id,
      attachedFile,
      attachedImage,
    });
  };

  const activeMode = MODES.find((m) => m.id === mode) ?? MODES[0];
  const activeProv =
    engineChoice === 'local'
      ? null
      : engineChoice === 'auto'
      ? synced.providers.find((p) => p.id === synced.activeProviderId) ?? synced.providers[0]
      : synced.providers.find((p) => p.id === engineChoice);

  const engineLabel =
    engineChoice === 'local'
      ? '本地引擎'
      : activeProv && activeProv.hasKey
      ? `${activeProv.name} · ${activeProv.activeModel}`
      : '智能模型（未填 Key 时走本地）';

  const st = synced.spotlightStyle ?? {};
  const isDark = Boolean(synced.isDark);
  const cardAlpha = Math.max(0.65, Math.min(1, (st.opacity ?? 96) / 100));
  const cardRadius = st.borderRadius ?? 22;
  const cardBorderW = st.borderWidth ?? 1;
  const cardBorderCol =
    st.borderColor?.trim() || (isDark ? 'rgba(148,163,184,0.28)' : 'rgba(148,163,184,0.45)');
  const baseBgHex = st.bgColor?.trim() || (isDark ? '#0f172a' : '#ffffff');
  const cardBgCss =
    st.glassSheen !== false
      ? `linear-gradient(180deg, ${hexToRgba(baseBgHex, Math.min(1, cardAlpha + 0.03))} 0%, ${hexToRgba(
          baseBgHex,
          Math.max(0.62, cardAlpha - 0.05)
        )} 100%)`
      : hexToRgba(baseBgHex, cardAlpha);
  const shadowLevel = st.shadowLevel ?? 'medium';
  const insetHighlight =
    st.glassSheen !== false
      ? isDark
        ? ', inset 0 1px 0 rgba(255,255,255,0.12)'
        : ', inset 0 1px 0 rgba(255,255,255,0.95)'
      : '';
  const cardShadow =
    shadowLevel === 'none'
      ? insetHighlight.replace(/^, /, '') || 'none'
      : shadowLevel === 'soft'
      ? `0 4px 12px rgba(15,23,42,${isDark ? 0.3 : 0.08})${insetHighlight}`
      : shadowLevel === 'deep'
      ? `0 12px 24px rgba(15,23,42,${isDark ? 0.55 : 0.2}), 0 2px 6px rgba(15,23,42,0.08)${insetHighlight}`
      : `0 8px 18px rgba(15,23,42,${isDark ? 0.42 : 0.13}), 0 2px 5px rgba(15,23,42,0.06)${insetHighlight}`;
  const showTopGlow = st.topGlow !== false;
  const topGlowColor = st.glowColor?.trim() || 'var(--ui-accent)';
  const minRows = Math.max(2, Math.min(5, st.minRows ?? 3));

  return (
    <div className="relative w-full h-full px-7 pt-5 pb-9 flex flex-col justify-start bg-transparent select-none overflow-hidden">
      <div
        style={{
          borderRadius: `${cardRadius}px`,
          borderWidth: `${cardBorderW}px`,
          borderStyle: 'solid',
          borderColor: cardBorderCol,
          background: cardBgCss,
          boxShadow: cardShadow,
          transition: visible
            ? 'opacity 210ms cubic-bezier(0.16, 1, 0.3, 1), transform 220ms cubic-bezier(0.16, 1, 0.3, 1)'
            : 'opacity 150ms cubic-bezier(0.4, 0, 1, 1), transform 160ms cubic-bezier(0.4, 0, 1, 1)',
        }}
        className={`relative w-full origin-top overflow-hidden ${
          visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-[0.94] -translate-y-2.5'
        }`}
      >
        {showTopGlow && (
          <div
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${topGlowColor} 50%, transparent 100%)`,
              opacity: 0.55,
            }}
            className="pointer-events-none absolute inset-x-4 top-0 h-[1.5px] rounded-full"
          />
        )}
        {(targetDoc || attachedFile || attachedImage) && (
          <div className="px-4 pt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            {targetDoc && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] px-2 py-0.5 font-medium max-w-[230px]">
                <FileText className="size-3 shrink-0" />
                <span className="truncate">关联修改：{targetDoc.title}</span>
                <button
                  type="button"
                  onClick={() => setTargetDoc(null)}
                  title="取消关联（改为新建）"
                  className="hover:opacity-75"
                >
                  <X className="size-3" />
                </button>
              </span>
            )}
            {attachedFile && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2 py-0.5 max-w-[200px]">
                <FileText className="size-3 shrink-0 text-slate-400" />
                <span className="truncate">{attachedFile.name}</span>
                <button type="button" onClick={() => setAttachedFile(null)}>
                  <X className="size-3" />
                </button>
              </span>
            )}
            {attachedImage && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-2 py-0.5 max-w-[180px]">
                <img src={attachedImage.dataUrl} alt="" className="size-4 rounded object-cover" />
                <span className="truncate">{attachedImage.name}</span>
                <button type="button" onClick={() => setAttachedImage(null)}>
                  <X className="size-3" />
                </button>
              </span>
            )}
          </div>
        )}

        <div className="flex items-start gap-2.5 px-4 pt-3.5 pb-1.5">
          <CloverAIIcon className="size-4 shrink-0 mt-1 text-[var(--ui-accent)]" />
          <textarea
            ref={inputRef}
            rows={(() => {
              const lines = text.split('\n').reduce((acc, ln) => acc + Math.max(1, Math.ceil(ln.length / 32)), 0);
              return Math.max(minRows, Math.min(5, Math.max(lines, text.length > 24 ? 4 : minRows)));
            })()}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder={
              targetDoc
                ? `继续对《${targetDoc.title}》下达修改指令（如：补充第3点 / 精简总结）…`
                : activeMode.hint
            }
            className="flex-1 resize-none bg-transparent text-[14px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none select-text"
          />
        </div>

        {/* Post-dictation Smart Organize Pill */}
        {voice.organizing && (
          <div className="mx-4 mb-2 flex justify-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-3 py-1 text-[11px] font-medium shadow-md animate-pop">
              <Loader2 className="size-3 animate-spin text-sky-400 dark:text-sky-600" />
              ✨ 智能整理中…
            </span>
          </div>
        )}

        {/* Live Voice Interim Strip */}
        {voiceActive && (
          <div className="mx-4 mb-2 rounded-xl bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] px-3 py-1.5 text-xs text-[var(--ui-accent-text)] flex items-center gap-2">
            <span className="size-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
            <span className="truncate">
              {voiceInterim ? `实时识别：${voiceInterim}` : '正在聆听，请直接说出你的想法或修改要求…'}
            </span>
          </div>
        )}

        {/* Live Busy Spinner Strip */}
        {busy && (
          <div className="mx-4 mb-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 px-3 py-2 text-xs text-slate-600 dark:text-slate-200 flex items-center gap-2">
            <Loader2 className="size-3.5 animate-spin text-[var(--ui-accent)] shrink-0" />
            <span className="truncate">
              {targetDoc
                ? `正在使用「${engineLabel}」智能修改《${targetDoc.title}》…`
                : `正在使用「${engineLabel}」思考并执行指令…`}
            </span>
          </div>
        )}

        {/* Bottom Controls Strip */}
        <div className="relative px-3.5 pb-2.5 pt-1 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1 flex-wrap">
            {/* "+" Upload Doc / Image / Pick Existing Note */}
            <button
              type="button"
              onClick={() => {
                setAttachMenuOpen((v) => !v);
                setModelMenuOpen(false);
              }}
              title="上传图片、文档或引用已有笔记进行修改"
              className={`size-7 rounded-lg border flex items-center justify-center transition ${
                attachMenuOpen
                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'border-slate-200/90 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
              }`}
            >
              <Plus className="size-3.5" />
            </button>

            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  inputRef.current?.focus();
                }}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                  mode === m.id
                    ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)]'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Engine / Model Picker */}
            <button
              type="button"
              onClick={() => {
                setModelMenuOpen((v) => !v);
                setAttachMenuOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200/90 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 max-w-[160px] transition"
            >
              <Cpu className="size-3 text-[var(--ui-accent)] shrink-0" />
              <span className="truncate">{engineLabel}</span>
              <ChevronDown className="size-3 opacity-60 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => void toggleVoice()}
              onContextMenu={(e) => {
                e.preventDefault();
                void voice.refreshMics();
                setVoiceMenuOpen((v) => !v);
                setAttachMenuOpen(false);
                setModelMenuOpen(false);
              }}
              title={voiceActive ? '停止语音输入（右键切换语音引擎/麦克风）' : '语音输入（右键切换本地模型 / 系统 / API / 麦克风）'}
              className={`size-8 rounded-xl flex items-center justify-center transition ${
                voiceActive
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {voiceActive ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </button>

            <button
              type="button"
              disabled={(!text.trim() && !attachedFile && !attachedImage) || busy}
              onClick={() => void handleSubmit()}
              title="发送执行 (Enter)"
              className="size-8 rounded-xl bg-[var(--ui-accent)] text-white flex items-center justify-center shadow-xs hover:opacity-90 disabled:opacity-35 transition"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
            </button>
          </div>
        </div>

        {/* "+" Attachment & Existing Note Picker Drawer */}
        {attachMenuOpen && (
          <div className="px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/50 space-y-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handlePickDoc()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent-border)]"
              >
                <FileUp className="size-3.5 text-[var(--ui-accent)]" /> 上传文档 (.docx / .pdf / .md)
              </button>
              <button
                type="button"
                onClick={() => void handlePickImage()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent-border)]"
              >
                <ImageIcon className="size-3.5 text-[var(--ui-accent)]" /> 上传图片
              </button>
            </div>
            {synced.recentDocs.length > 0 && (
              <div>
                <div className="text-[10px] text-slate-400 mb-1">选择已有笔记进行智能修改（当前 + 最近 4 篇）：</div>
                <div className="flex flex-wrap gap-1.5">
                  {synced.recentDocs.slice(0, 5).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setTargetDoc({ id: d.id, title: d.title });
                        setAttachMenuOpen(false);
                        inputRef.current?.focus();
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] max-w-[200px] transition ${
                        d.isCurrent
                          ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)]'
                      }`}
                    >
                      <FileText className="size-3 shrink-0 opacity-75" />
                      {d.isCurrent && (
                        <span className="text-[9px] px-1 rounded bg-[var(--ui-accent)] text-white shrink-0">当前</span>
                      )}
                      <span className="truncate">{d.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Engine / API Model Picker Drawer */}
        {modelMenuOpen && (
          <div className="px-3.5 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/50 space-y-1 text-xs max-h-36 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                setEngineChoice('local');
                setModelMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition ${
                engineChoice === 'local'
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                  : 'hover:bg-white dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span>⚡ 本地离线引擎（快速创建 / 操控软件）</span>
              {engineChoice === 'local' && <Check className="size-3.5" />}
            </button>
            {synced.providers.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setEngineChoice(p.id);
                  setModelMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition ${
                  engineChoice === p.id || (engineChoice === 'auto' && p.id === synced.activeProviderId)
                    ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                    : 'hover:bg-white dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span className="truncate">
                  {p.name} · {p.activeModel}
                </span>
                <span className={`text-[10px] ${p.hasKey ? 'text-emerald-600' : 'text-slate-400'}`}>
                  {p.hasKey ? '已配置' : '未填 Key'}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Right-Click Voice Engine & Mic Picker Drawer */}
        {voiceMenuOpen && (
          <div className="px-3.5 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/50 space-y-1 text-xs">
            <div className="text-[10px] font-semibold text-slate-400 px-1">语音识别引擎（右键麦克风切换）</div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'whisper', label: '本地 faster-whisper' },
                  { id: 'system', label: 'Windows 系统离线' },
                  { id: 'api', label: '全局云端 API' },
                ] as { id: SharedAsrEngine; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    voice.setEngine(opt.id);
                    setVoiceMenuOpen(false);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] border transition ${
                    voice.engine === opt.id
                      ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Execution Result Bar */}
        {result && !busy && (
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 rounded-b-[22px] flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              {result.ok ? (
                <Check className="size-3.5 text-emerald-500 shrink-0" />
              ) : (
                <X className="size-3.5 text-rose-500 shrink-0" />
              )}
              <span className="truncate text-slate-700 dark:text-slate-200">{result.summary}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setVisible(false);
                setTimeout(() => void window.electronAPI?.focusMainFromSpotlight?.(), 100);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)] px-2.5 py-1 text-[11px] font-medium hover:bg-[var(--ui-accent-hover)] shrink-0"
            >
              <ExternalLink className="size-3" /> 打开随记查看
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
