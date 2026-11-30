import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, RotateCcw } from 'lucide-react';
import {
  SharedAsrEngine,
  appendTextToHtmlInput,
  useSharedVoiceInput,
} from '../utils/useVoiceInput';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { useIsTablet } from '../utils/platform';

export const VOICE_POS_KEY = 'suiji-voice-pos-v3';

export type VoiceSavedPos = { rx: number; ry: number };

export function readSavedVoicePos(): VoiceSavedPos | null {
  try {
    const saved = JSON.parse(localStorage.getItem(VOICE_POS_KEY) || 'null');
    if (
      saved &&
      typeof saved.rx === 'number' &&
      typeof saved.ry === 'number' &&
      Number.isFinite(saved.rx) &&
      Number.isFinite(saved.ry)
    ) {
      return {
        rx: Math.max(0, Math.min(1, saved.rx)),
        ry: Math.max(0, Math.min(1, saved.ry)),
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export function resolveVoicePixelPos(pos: VoiceSavedPos | null): { x: number; y: number } | null {
  if (!pos || typeof window === 'undefined') return null;
  const maxW = Math.max(12, window.innerWidth - 46);
  const maxH = Math.max(52, window.innerHeight - 46);
  return {
    x: Math.max(12, Math.min(maxW, Math.round(pos.rx * window.innerWidth))),
    y: Math.max(52, Math.min(maxH, Math.round(pos.ry * window.innerHeight))),
  };
}

/**
 * Converts dragged pixel coordinates into a viewport-relative saved position.
 * If dropped near the default docked spot beside 「AI 助手」, magnetically snaps back to `null`
 * so it automatically follows 「AI 助手」 on window resize.
 */
export function toVoiceSavedPos(
  x: number,
  y: number,
  aiAssistantOpen: boolean,
  elevatedBottom: boolean
): VoiceSavedPos | null {
  if (typeof window === 'undefined') return null;
  const dockRight = aiAssistantOpen ? 400 : 132;
  const dockBottom = elevatedBottom ? 64 : 20;
  const defaultX = window.innerWidth - dockRight - 34;
  const defaultY = window.innerHeight - dockBottom - 34;
  if (Math.hypot(x - defaultX, y - defaultY) <= 56) {
    return null;
  }
  return {
    rx: Math.max(0, Math.min(1, x / Math.max(1, window.innerWidth))),
    ry: Math.max(0, Math.min(1, y / Math.max(1, window.innerHeight))),
  };
}

export function saveVoicePos(pos: VoiceSavedPos | null): void {
  try {
    if (pos) {
      localStorage.setItem(VOICE_POS_KEY, JSON.stringify(pos));
    } else {
      localStorage.removeItem(VOICE_POS_KEY);
      localStorage.removeItem('suiji-voice-pos-v2');
      localStorage.removeItem('suiji-voice-btn-pos');
    }
    window.dispatchEvent(new CustomEvent('suiji:voice-pos-sync', { detail: pos }));
  } catch {
    // ignore
  }
}

/**
 * Global floating microphone button docked cleanly right beside 「AI 助手」 by default,
 * and freely 60fps-draggable anywhere in the window across non-OutlineEditor views!
 */
export const GlobalVoiceButton: React.FC<{
  elevatedBottom?: boolean;
}> = ({ elevatedBottom = false }) => {
  const { aiAssistantOpen, addStickyNote } = useWorkspaceStore();
  const isTablet = useIsTablet();
  const [pos, setPos] = useState<VoiceSavedPos | null>(readSavedVoicePos);
  const [, setViewportTick] = useState(0);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const lastInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
    curX: number;
    curY: number;
  } | null>(null);
  const didDragRef = useRef(false);

  const flashMsg = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2200);
  };

  // Track last focused input/textarea anywhere in the window
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target as HTMLElement | null;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) {
        if (t.type !== 'color' && t.type !== 'checkbox' && t.type !== 'radio' && t.type !== 'range') {
          lastInputRef.current = t;
        }
      }
    };
    window.addEventListener('focusin', onFocusIn, true);
    return () => window.removeEventListener('focusin', onFocusIn, true);
  }, []);

  // Sync position across views & re-clamp smoothly on window resize
  useEffect(() => {
    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<VoiceSavedPos | null>).detail ?? null;
      setPos(detail);
    };
    const onResize = () => setViewportTick((t) => t + 1);
    window.addEventListener('suiji:voice-pos-sync', onSync);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('suiji:voice-pos-sync', onSync);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const voice = useSharedVoiceInput({
    onText: (seg) => {
      const target = lastInputRef.current;
      if (target && document.body.contains(target)) {
        appendTextToHtmlInput(target, seg);
      } else {
        addStickyNote(seg, 'yellow', { style: 'memo', title: '语音速记' });
        flashMsg(`已语音新建便利贴：「${seg.slice(0, 18)}」`);
      }
    },
    onStatus: (msg) => flashMsg(msg),
  });

  // 60fps zero-jank PointerEvent dragging (mutates DOM directly during move, commits once on pointerup)
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (e.buttons === 0) {
        dragRef.current = null;
        return;
      }
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        d.moved = true;
        didDragRef.current = true;
      }
      if (!d.moved) return;
      const nx = Math.max(12, Math.min(window.innerWidth - 52, d.origX + dx));
      const ny = Math.max(52, Math.min(window.innerHeight - 52, d.origY + dy));
      d.curX = nx;
      d.curY = ny;
      const el = wrapRef.current;
      if (el) {
        el.style.left = `${nx}px`;
        el.style.top = `${ny}px`;
        el.style.right = 'auto';
        el.style.bottom = 'auto';
      }
    };

    const onPointerUp = () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      if (d.moved) {
        const next = toVoiceSavedPos(d.curX, d.curY, aiAssistantOpen, elevatedBottom);
        if (!next && wrapRef.current) {
          wrapRef.current.style.left = '';
          wrapRef.current.style.top = '';
          wrapRef.current.style.right = '';
          wrapRef.current.style.bottom = '';
        }
        setPos(next);
        saveVoicePos(next);
      }
      window.setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [aiAssistantOpen, elevatedBottom]);

  const pixelPos = resolveVoicePixelPos(pos);

  const resetToDefault = () => {
    if (wrapRef.current) {
      wrapRef.current.style.left = '';
      wrapRef.current.style.top = '';
      wrapRef.current.style.right = '';
      wrapRef.current.style.bottom = '';
    }
    setPos(null);
    saveVoicePos(null);
    setMenu(null);
    flashMsg('已恢复到 AI 助手左侧');
  };

  return (
    <>
      <div
        ref={wrapRef}
        style={
          pixelPos
            ? {
                left: pixelPos.x,
                top: pixelPos.y,
                right: 'auto',
                bottom: 'auto',
              }
            : undefined
        }
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ox = pixelPos?.x ?? rect.left;
          const oy = pixelPos?.y ?? rect.top;
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: ox,
            origY: oy,
            curX: ox,
            curY: oy,
            moved: false,
          };
        }}
        onDoubleClick={resetToDefault}
        className={`fixed z-30 ${isTablet ? 'size-11' : 'size-[34px]'} select-none ${
          pixelPos
            ? ''
            : `${
                elevatedBottom
                  ? isTablet
                    ? 'bottom-32'
                    : 'bottom-16'
                  : isTablet
                  ? 'bottom-20'
                  : 'bottom-5'
              } transition-all ${
                aiAssistantOpen ? 'right-[400px]' : isTablet ? 'right-4' : 'right-[144px]'
              }`
        }`}
      >
        {(voice.active || toast) && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`absolute top-1/2 -translate-y-1/2 ${
              pixelPos && pixelPos.x < 310 ? 'left-[calc(100%+10px)]' : 'right-[calc(100%+10px)]'
            } rounded-full border border-slate-200 dark:border-slate-700 bg-[var(--app-bg)] dark:bg-[#252933] px-3 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 shadow-lg flex items-center gap-1.5 w-max max-w-[300px] whitespace-nowrap animate-pop pointer-events-none`}
          >
            {voice.active && <span className="size-2 rounded-full bg-rose-500 animate-pulse shrink-0" />}
            <span className="truncate">
              {voice.active
                ? voice.interim
                  ? `实时听写：${voice.interim}`
                  : '正在聆听（点进任意输入框即写入）…'
                : toast}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            if (didDragRef.current) return;
            void voice.toggle();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void voice.refreshMics();
            setMenu({ x: e.clientX, y: e.clientY });
          }}
          title={
            voice.active
              ? '点击停止语音输入（按住自由拖动 · 双击归位到 AI 助手旁 · 右键设置）'
              : '点击实时语音输入（默认停靠 AI 助手旁 · 按住自由拖动 · 右键设置）'
          }
          className={`size-[34px] rounded-full border flex items-center justify-center shadow-lg hover:shadow-xl transition cursor-grab active:cursor-grabbing ${
            voice.active
              ? 'border-rose-400 bg-rose-600 text-white ring-4 ring-rose-500/20'
              : 'border-[var(--ui-accent-border)] bg-[var(--app-bg)] dark:bg-slate-800 text-[var(--ui-accent-text)] hover:bg-[var(--ui-accent-soft)]'
          }`}
        >
          {voice.active ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
        </button>
      </div>

      {menu && (
        <>
          <div
            className="fixed inset-0 z-[9985]"
            onClick={() => setMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setMenu(null);
            }}
          />
          <div
            style={{
              left: Math.max(16, Math.min(menu.x - 140, window.innerWidth - 280)),
              top: Math.max(16, menu.y - 240),
              backgroundColor: 'var(--app-bg)',
            }}
            className="fixed z-[9990] w-[260px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-3 space-y-2.5 text-[11px] animate-pop"
          >
            <div className="font-bold text-slate-800 dark:text-slate-100">语音输入引擎</div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'whisper', label: '本地模型' },
                  { id: 'system', label: '系统离线' },
                  { id: 'api', label: '云端 API' },
                ] as Array<{ id: SharedAsrEngine; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => voice.setEngine(opt.id)}
                  className={`rounded-lg border py-1.5 font-medium transition ${
                    voice.engine === opt.id
                      ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {pos && (
              <button
                type="button"
                onClick={resetToDefault}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <RotateCcw className="size-3" /> 恢复默认位置（AI 助手旁边）
              </button>
            )}
          </div>
        </>
      )}
    </>
  );
};
