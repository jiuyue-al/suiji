import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUp,
  Check,
  ChevronDown,
  Cpu,
  ExternalLink,
  FileText,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Settings,
  X,
  Zap,
} from 'lucide-react';
import { useWorkspaceStore, DEFAULT_AI_PROVIDERS } from '../store/useWorkspaceStore';
import { useSharedVoiceInput } from '../utils/useVoiceInput';
import { executeSpotlightCommand, SpotlightMode, SpotlightCommandResult } from '../utils/spotlightExecutor';
import { CloverAIIcon } from './CloverAIIcon';

const MODES: { id: SpotlightMode; label: string; hint: string }[] = [
  { id: 'auto', label: '全局掌控', hint: '操控软件任意功能（切深色/切导图/开清单/换配色），或修改与新建大纲…' },
  { id: 'outline', label: '新建大纲', hint: '输入主题或上传资料，直接生成结构化大纲…' },
  { id: 'note', label: '加入清单', hint: '快速输入待办事项，一键加入待办清单…' },
  { id: 'kanban', label: '加入看板', hint: '描述待办或排期任务，直接加入项目看板…' },
];

const LOCAL_QUICK_COMMANDS: Array<{ label: string; cmd: string }> = [
  { label: '切深浅色', cmd: '切换深浅' },
  { label: '切导图', cmd: '切换思维导图' },
  { label: '鱼骨图', cmd: '切换鱼骨图' },
  { label: '待办清单', cmd: '打开待办清单' },
  { label: '开看板', cmd: '打开看板' },
  { label: '开日历', cmd: '打开日历' },
  { label: '关系图谱', cmd: '打开关系图谱' },
  { label: '偏好设置', cmd: '打开设置' },
];

/**
 * In-app Global Smart Palette (全局智能调板) for Mobile, Tablet & Web.
 * Supports full app control, switching any AI model or local offline engine,
 * attaching files/images/notes, and built-in voice dictation.
 */
export const MobileSpotlightModal: React.FC = () => {
  const { documents, activeDocumentId, settings, selectDocument, setSettingsOpen } = useWorkspaceStore();

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<SpotlightMode>('auto');
  const [text, setText] = useState('');
  const [engineChoice, setEngineChoice] = useState<string>('auto'); // 'auto' | 'local' | providerId
  const [targetDoc, setTargetDoc] = useState<{ id: string; title: string } | null>(null);
  const [attachedFile, setAttachedFile] = useState<{ name: string; text: string } | null>(null);
  const [attachedImage, setAttachedImage] = useState<{ name: string; dataUrl: string } | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SpotlightCommandResult | null>(null);
  const [composing, setComposing] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const docFileInputRef = useRef<HTMLInputElement>(null);
  const imgFileInputRef = useRef<HTMLInputElement>(null);

  const voice = useSharedVoiceInput({
    onText: (seg) =>
      setText((prev) =>
        prev.trim() ? `${prev.trim()}${/[，。！？；：]$/.test(prev.trim()) ? '' : ' '}${seg}` : seg
      ),
    onReplaceLast: (oldSeg, newSeg) =>
      setText((prev) => {
        const idx = prev.lastIndexOf(oldSeg);
        if (idx === -1) return prev;
        return `${prev.slice(0, idx)}${newSeg}${prev.slice(idx + oldSeg.length)}`;
      }),
  });

  const providers = settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
  const activeProv = providers.find((p) => p.id === settings.activeProviderId) ?? providers[0];

  const recentDocs = useMemo(() => {
    const alive = documents.filter((d) => !d.deleted);
    const sorted = [...alive].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    const list: Array<{ id: string; title: string; isCurrent: boolean }> = [];
    const cur = alive.find((d) => d.id === activeDocumentId);
    if (cur) list.push({ id: cur.id, title: cur.title || '无标题文档', isCurrent: true });
    for (const d of sorted) {
      if (d.id === activeDocumentId) continue;
      list.push({ id: d.id, title: d.title || '无标题文档', isCurrent: false });
      if (list.length >= 5) break;
    }
    return list;
  }, [documents, activeDocumentId]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ mode?: SpotlightMode; targetDocId?: string; startVoice?: boolean }>).detail;
      setMode(detail?.mode ?? 'auto');
      setAttachMenuOpen(false);
      setModelMenuOpen(false);
      setResult(null);
      if (detail?.targetDocId) {
        const hit = useWorkspaceStore.getState().documents.find((d) => d.id === detail.targetDocId && !d.deleted);
        setTargetDoc(hit ? { id: hit.id, title: hit.title || '无标题文档' } : null);
      } else {
        setTargetDoc(null);
      }
      setOpen(true);
      window.setTimeout(() => {
        textareaRef.current?.focus();
        if (detail?.startVoice && !voice.active) {
          void voice.toggle();
        }
      }, 90);
    };
    window.addEventListener('suiji:open-spotlight', onOpen);
    return () => window.removeEventListener('suiji:open-spotlight', onOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeModal = () => {
    voice.stop();
    setAttachMenuOpen(false);
    setModelMenuOpen(false);
    setOpen(false);
  };

  const runPrompt = async (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? text).trim();
    if (!prompt && !attachedFile && !attachedImage) return;
    if (busy) return;
    voice.stop();
    setAttachMenuOpen(false);
    setModelMenuOpen(false);
    setBusy(true);
    setResult(null);
    const res = await executeSpotlightCommand({
      prompt,
      mode: overridePrompt ? 'auto' : mode,
      engineChoice,
      targetDocId: overridePrompt ? undefined : targetDoc?.id,
      attachedFile: overridePrompt ? null : attachedFile,
      attachedImage: overridePrompt ? null : attachedImage,
    });
    setBusy(false);
    setResult(res);
    if (res.ok && !overridePrompt) {
      setText('');
      setAttachedFile(null);
      setAttachedImage(null);
    }
  };

  if (!open || typeof document === 'undefined') return null;

  const currentModeObj = MODES.find((m) => m.id === mode) ?? MODES[0];
  const sp = settings.spotlightStyle ?? {};
  const rad = Math.max(16, Math.min(28, sp.borderRadius ?? 24));
  const topGlow = sp.topGlow !== false;

  const engineLabel =
    engineChoice === 'local'
      ? '本地引擎'
      : engineChoice === 'auto'
      ? activeProv?.apiKey?.trim()
        ? `自动 · ${activeProv.name}`
        : '自动 · 本地引擎'
      : providers.find((p) => p.id === engineChoice)?.name || 'AI 模型';

  return createPortal(
    <div
      data-floating-panel="true"
      onClick={closeModal}
      className="fixed inset-0 z-[1050] bg-slate-900/45 flex items-center justify-center px-3.5 py-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ borderRadius: `${rad}px` }}
        className="relative w-full max-w-[430px] max-h-[86dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/90 shadow-2xl animate-pop"
      >
        {topGlow && (
          <div
            style={{
              background: `linear-gradient(90deg, transparent, ${sp.glowColor?.trim() || 'var(--ui-accent)'}, transparent)`,
              opacity: 0.75,
            }}
            className="pointer-events-none absolute inset-x-6 top-0 h-[2px]"
          />
        )}

        {/* Hidden file inputs for doc / image attachments */}
        <input
          ref={docFileInputRef}
          type="file"
          accept=".md,.txt,.json,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const reader = new FileReader();
            reader.onload = () => {
              setAttachedFile({ name: f.name, text: String(reader.result || '') });
              setAttachMenuOpen(false);
            };
            reader.readAsText(f);
            e.target.value = '';
          }}
        />
        <input
          ref={imgFileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const reader = new FileReader();
            reader.onload = () => {
              setAttachedImage({ name: f.name, dataUrl: String(reader.result || '') });
              setAttachMenuOpen(false);
            };
            reader.readAsDataURL(f);
            e.target.value = '';
          }}
        />

        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
          <div className="flex items-center gap-2">
            <span className="size-7 rounded-xl bg-[var(--ui-accent-soft)] text-[var(--ui-accent)] flex items-center justify-center">
              <CloverAIIcon className="size-4" />
            </span>
            <div>
              <div className="text-[14px] font-bold text-slate-800 dark:text-slate-100 leading-tight">全局智能调板</div>
              <div className="text-[11px] text-slate-400 leading-tight">操控软件全部功能 · 自由切换模型与本地引擎</div>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="关闭智能调板"
            className="size-8 rounded-full flex items-center justify-center text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Mode Pills */}
        <div className="px-4 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-3 py-1.5 rounded-xl text-[12px] font-medium whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'bg-[var(--ui-accent)] text-white shadow-sm'
                    : 'bg-slate-100/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Active Context Badges (Attached Doc / File / Image) */}
        {(targetDoc || attachedFile || attachedImage) && (
          <div className="px-4 pb-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            {targetDoc && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-2.5 py-0.5 font-medium max-w-[200px]">
                <FileText className="size-3 shrink-0" />
                <span className="truncate">改：{targetDoc.title}</span>
                <button type="button" onClick={() => setTargetDoc(null)} className="ml-0.5 opacity-70">
                  <X className="size-3" />
                </button>
              </span>
            )}
            {attachedFile && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-0.5 max-w-[180px]">
                <FileUp className="size-3 shrink-0" />
                <span className="truncate">{attachedFile.name}</span>
                <button type="button" onClick={() => setAttachedFile(null)} className="ml-0.5 opacity-70">
                  <X className="size-3" />
                </button>
              </span>
            )}
            {attachedImage && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2.5 py-0.5 max-w-[160px]">
                <ImageIcon className="size-3 shrink-0" />
                <span className="truncate">{attachedImage.name}</span>
                <button type="button" onClick={() => setAttachedImage(null)} className="ml-0.5 opacity-70">
                  <X className="size-3" />
                </button>
              </span>
            )}
          </div>
        )}

        {/* Input Box */}
        <div className="px-4 py-1">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-3.5 py-2.5 focus-within:border-[var(--ui-accent)] transition">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onCompositionStart={() => setComposing(true)}
              onCompositionEnd={() => setComposing(false)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  closeModal();
                } else if (e.key === 'Enter' && !e.shiftKey && !composing && !(e.nativeEvent as KeyboardEvent).isComposing) {
                  e.preventDefault();
                  void runPrompt();
                }
              }}
              rows={Math.max(3, Math.min(5, sp.minRows ?? 3))}
              placeholder={currentModeObj.hint}
              className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-slate-800 dark:text-slate-100 placeholder:text-slate-400 outline-none"
            />
            {voice.active && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-rose-500 font-medium">
                <span className="size-2 rounded-full bg-rose-500 animate-pulse" />
                <span className="truncate">{voice.interim || '正在聆听语音输入…'}</span>
              </div>
            )}
          </div>
        </div>

        {/* One-Tap Local Global Control Strip */}
        {mode === 'auto' && (
          <div className="px-4 pt-1.5 pb-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="inline-flex items-center gap-0.5 text-[10px] text-slate-400 shrink-0 mr-0.5">
              <Zap className="size-3 text-amber-500" />
              直达：
            </span>
            {LOCAL_QUICK_COMMANDS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => void runPrompt(item.cmd)}
                className="px-2.5 py-1 rounded-full bg-slate-100/85 dark:bg-slate-800/90 text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0 active:scale-95 transition"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {/* Bottom Controls Row: Attach (+), Model/Local Picker, Voice, Send */}
        <div className="px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setAttachMenuOpen((v) => !v);
                setModelMenuOpen(false);
              }}
              aria-label="添加文档、图片或关联笔记"
              className={`size-9 rounded-full border flex items-center justify-center shrink-0 transition ${
                attachMenuOpen
                  ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Plus className="size-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setModelMenuOpen((v) => !v);
                setAttachMenuOpen(false);
              }}
              className={`inline-flex items-center gap-1 h-9 px-3 rounded-full text-[12px] font-medium border max-w-[175px] transition ${
                modelMenuOpen
                  ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Cpu className="size-3.5 text-[var(--ui-accent)] shrink-0" />
              <span className="truncate">{engineLabel}</span>
              <ChevronDown className="size-3 opacity-60 shrink-0" />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void voice.toggle()}
              aria-label={voice.active ? '停止语音输入' : '语音输入'}
              className={`size-9 rounded-full flex items-center justify-center border transition ${
                voice.active
                  ? 'border-rose-400 bg-rose-500 text-white animate-pulse'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {voice.active ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            </button>

            <button
              type="button"
              disabled={(!text.trim() && !attachedFile && !attachedImage) || busy}
              onClick={() => void runPrompt()}
              aria-label="发送执行"
              className={`h-9 px-3.5 rounded-full flex items-center justify-center gap-1 text-[13px] font-semibold transition ${
                (text.trim() || attachedFile || attachedImage) && !busy
                  ? 'bg-[var(--ui-accent)] text-white shadow-sm active:scale-95'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400'
              }`}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
              <span>执行</span>
            </button>
          </div>
        </div>

        {/* "+" Attachment & Existing Note Picker Drawer */}
        {attachMenuOpen && (
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => docFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[11.5px] font-medium text-slate-700 dark:text-slate-200"
              >
                <FileUp className="size-3.5 text-[var(--ui-accent)]" /> 上传文档
              </button>
              <button
                type="button"
                onClick={() => imgFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-[11.5px] font-medium text-slate-700 dark:text-slate-200"
              >
                <ImageIcon className="size-3.5 text-[var(--ui-accent)]" /> 上传图片
              </button>
            </div>
            {recentDocs.length > 0 && (
              <div>
                <div className="text-[10.5px] text-slate-400 mb-1.5">选择要修改或追加内容的文档：</div>
                <div className="flex flex-wrap gap-1.5">
                  {recentDocs.map((d) => {
                    const picked = targetDoc?.id === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          setTargetDoc(picked ? null : { id: d.id, title: d.title });
                          setAttachMenuOpen(false);
                          textareaRef.current?.focus();
                        }}
                        className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] max-w-[190px] transition ${
                          picked
                            ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <FileText className="size-3 shrink-0" />
                        <span className="truncate">
                          {d.isCurrent ? `当前：${d.title}` : d.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Model & Local Engine Switcher Drawer */}
        {modelMenuOpen && (
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 space-y-1.5 text-xs">
            <div className="flex items-center justify-between pb-1">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                切换执行引擎 / AI 模型
              </span>
              <button
                type="button"
                onClick={() => {
                  closeModal();
                  setSettingsOpen(true);
                  window.setTimeout(() => window.dispatchEvent(new CustomEvent('suiji:open-ai-tab')), 60);
                }}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--ui-accent-text)] font-medium"
              >
                <Settings className="size-3" /> 配置 API
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setEngineChoice('auto');
                setModelMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-left transition ${
                engineChoice === 'auto'
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                  : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div>
                <div className="text-[12px]">智能自动（默认）</div>
                <div className="text-[10px] opacity-70">本地直控软件 + 复杂任务调用当前默认 AI 模型</div>
              </div>
              {engineChoice === 'auto' && <Check className="size-4 shrink-0" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setEngineChoice('local');
                setModelMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-left transition ${
                engineChoice === 'local'
                  ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                  : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div>
                <div className="text-[12px]">⚡ 纯本地离线引擎</div>
                <div className="text-[10px] opacity-70">零 API 消耗 · 控软件、建大纲、贴便利贴、排看板</div>
              </div>
              {engineChoice === 'local' && <Check className="size-4 shrink-0" />}
            </button>

            <div className="grid grid-cols-1 gap-1 pt-0.5 max-h-40 overflow-y-auto">
              {providers.map((p) => {
                const selected = engineChoice === p.id;
                const hasKey = Boolean(p.apiKey?.trim());
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setEngineChoice(p.id);
                      setModelMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-left transition ${
                      selected
                        ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                        : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] truncate">{p.name}</div>
                      <div className="text-[10px] opacity-65 truncate">
                        {p.activeModel || '默认模型'} · {hasKey ? '已配置' : '未填 Key（自动回退本地）'}
                      </div>
                    </div>
                    {selected && <Check className="size-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Result Banner */}
        {result && (
          <div
            className={`mx-4 mb-3.5 rounded-2xl px-3.5 py-2.5 text-[12px] flex items-center justify-between gap-2 ${
              result.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/60'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {result.ok && <Check className="size-3.5 shrink-0" />}
              <span className="truncate">{result.summary}</span>
            </div>
            {result.docId && (
              <button
                type="button"
                onClick={() => {
                  selectDocument(result.docId!);
                  closeModal();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/80 dark:bg-slate-900/60 font-semibold shrink-0"
              >
                <span>查看</span>
                <ExternalLink className="size-3" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
