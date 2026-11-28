import React, { useEffect, useState } from 'react';
import { ChevronRight, GitBranch, GripHorizontal, X } from 'lucide-react';
import { applyGlobalFontSettings } from '../utils/fonts';

export interface LayerNavSyncedState {
  docTitle: string;
  isDark?: boolean;
  breadcrumb: Array<{ id: string | null; label: string }>;
  children: Array<{ id: string; label: string; childCount: number }>;
}

/**
 * Independent native always-on-top desktop floating window for 「节点层级导航」.
 * Can be dragged freely anywhere outside the main Suiji window (even onto a second monitor!).
 */
export const LayerNavPopup: React.FC = () => {
  const [state, setState] = useState<LayerNavSyncedState>({
    docTitle: '当前文档',
    breadcrumb: [{ id: null, label: '文档根目录' }],
    children: [],
  });

  useEffect(() => {
    void window.electronAPI?.loadWorkspace?.().then((res) => {
      if (res?.ok && res.data) {
        if (typeof (res.data as { theme?: string }).theme === 'string') {
          document.documentElement.classList.toggle('dark', (res.data as { theme?: string }).theme === 'dark');
        }
        applyGlobalFontSettings((res.data as { settings?: Record<string, unknown> }).settings);
      }
    });
    const offSync = window.electronAPI?.onLayerNavSynced?.((raw) => {
      const st = raw as LayerNavSyncedState;
      if (st && Array.isArray(st.breadcrumb)) {
        setState(st);
        document.documentElement.classList.toggle('dark', Boolean(st.isDark));
      }
    });
    const offTheme = window.electronAPI?.onThemeChanged?.((isDark) => {
      document.documentElement.classList.toggle('dark', Boolean(isDark));
    });
    void window.electronAPI?.requestLayerNavSync?.();
    return () => {
      if (offSync) offSync();
      if (offTheme) offTheme();
    };
  }, []);

  const navigate = (nodeId: string | null, focusOnly = false) => {
    void window.electronAPI?.selectLayerNavNode?.({ nodeId, focusOnly });
  };

  return (
    <div className="w-full h-full flex flex-col bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 select-none overflow-hidden border border-slate-200/85 dark:border-slate-700/85">
      {/* Native draggable titlebar — drags smoothly anywhere on desktop! */}
      <div className="app-drag px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] bg-slate-50/90 dark:bg-slate-950/70 shrink-0">
        <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 min-w-0">
          <GripHorizontal className="size-3.5 text-slate-400 shrink-0" />
          <GitBranch className="size-3.5 text-[var(--ui-accent)] shrink-0" />
          <span className="truncate">节点层级导航（独立悬浮窗）</span>
        </div>
        <button
          type="button"
          onClick={() => void window.electronAPI?.closeLayerNavWindow?.()}
          title="关闭独立悬浮窗"
          className="app-no-drag p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {/* Breadcrumb Chain */}
      <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-1 text-xs shrink-0">
        {state.breadcrumb.map((b, idx) => (
          <React.Fragment key={b.id ?? 'root'}>
            {idx > 0 && <ChevronRight className="size-3 text-slate-400 shrink-0" />}
            <button
              type="button"
              onClick={() => navigate(b.id, false)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 border transition max-w-[200px] truncate ${
                idx === state.breadcrumb.length - 1
                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-semibold'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent-border)]'
              }`}
            >
              <span className="size-1.5 rounded-full bg-[var(--ui-accent)] shrink-0" />
              <span className="truncate">{b.label}</span>
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Next-level Node Chips */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-2">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>下一层级节点 ({state.children.length} 个)</span>
          <span>单击进入层级 · 双击定位节点</span>
        </div>
        {state.children.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">当前节点暂无子级，点击上方路径可返回上一层</div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {state.children.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => navigate(ch.id, false)}
                onDoubleClick={() => navigate(ch.id, true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 hover:border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 transition max-w-[260px]"
              >
                <span className="size-1.5 rounded-full bg-slate-400 shrink-0" />
                <span className="truncate">{ch.label || '（空节点）'}</span>
                {ch.childCount > 0 && (
                  <span className="text-[10px] opacity-65 shrink-0">{ch.childCount} →</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
