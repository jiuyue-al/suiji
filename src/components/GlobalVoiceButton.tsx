import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, RotateCcw } from 'lucide-react';
import {
  SharedAsrEngine,
  appendTextToHtmlInput,
  useSharedVoiceInput,
} from '../utils/useVoiceInput';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

export const VOICE_POS_KEY = 'suiji-voice-pos-v2';

export function readSavedVoicePos(): { x: number; y: number } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(VOICE_POS_KEY) || 'null');
    if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
      return {
        x: Math.max(12, Math.min(window.innerWidth - 52, saved.x)),
        y: Math.max(52, Math.min(window.innerHeight - 52, saved.y)),
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveVoicePos(pos: { x: number; y: number } | null): void {
  try {
    if (pos) {
      localStorage.setItem(VOICE_POS_KEY, JSON.stringify(pos));
    } else {
      localStorage.removeItem(VOICE_POS_KEY);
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
  const [pos, setPos] = useState<{ x: number; y: number } | null>(readSavedVoicePos);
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

  // Sync position across views & clamp on window resize
  useEffect(() => {
    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<{ x: number; y: number } | null>).detail ?? null;
      setPos(detail);
    };
    const onResize = () => {
      setPos((prev) => {
        if (!prev) return null;
        const nx = Math.max(12, Math.min(window.innerWidth - 52, prev.x));
        const ny = Math.max(52, Math.min(window.innerHeight - 52, prev.y));
        return nx === prev.x && ny === prev.y ? prev : { x: nx, y: ny };
      });
    };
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
        const next = { x: d.curX, y: d.curY };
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
  }, []);

  const resetToDefault = () => {
    setPos(null);
    saveVoicePos(null);
    setMenu(null);
    flashMsg('已恢复到 AI 助手旁边');
  };

  return (
    <>
      <div
        ref={wrapRef}
        style={
          pos
            ? {
                left: Math.max(12, Math.min(window.innerWidth - 52, pos.x)),
                top: Math.max(52, Math.min(window.innerHeight - 52, pos.y)),
                right: 'auto',
                bottom: 'auto',
              }
            : undefined
        }
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ox = pos?.x ?? rect.left;
          const oy = pos?.y ?? rect.top;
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
        className={`fixed z-30 size-[34px] select-none ${
          pos
            ? ''
            : `${elevatedBottom ? 'bottom-16' : 'bottom-5'} ${
                aiAssistantOpen ? 'right-[400px]' : 'right-[120px]'
              }`
        }`}
      >
        {(voice.active || toast) && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`absolute top-1/2 -translate-y-1/2 ${
              pos && pos.x < 310 ? 'left-[calc(100%+10px)]' : 'right-[calc(100%+10px)]'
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
