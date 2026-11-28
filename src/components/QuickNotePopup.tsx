import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pin, X, Plus, ExternalLink, Search, Trash2, Check } from 'lucide-react';
import { StickyNote } from '../types';
import { applyGlobalFontSettings } from '../utils/fonts';

const QUICK_PAPER_COLORS: { id: StickyNote['color']; label: string; dot: string; tint: string }[] = [
  { id: 'yellow', label: '奶油米白', dot: '#efe7d2', tint: '#fcfaf4' },
  { id: 'green', label: '青瓷鼠尾草', dot: '#cfe2d8', tint: '#f5faf7' },
  { id: 'blue', label: '雾霭浅蓝', dot: '#d4e2ee', tint: '#f5f9fc' },
  { id: 'pink', label: '干枯玫瑰', dot: '#ebd6d9', tint: '#fbf6f7' },
  { id: 'purple', label: '香芋燕麦', dot: '#dfd8eb', tint: '#f8f6fb' },
];

export const QuickNotePopup: React.FC = () => {
  const [tab, setTab] = useState<'edit' | 'list'>('edit');
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState<StickyNote['color']>('yellow');
  const [pinned, setPinned] = useState(true);
  const [isDark, setIsDark] = useState(false);
  const [savedFlag, setSavedFlag] = useState<'idle' | 'saved' | 'dirty'>('idle');
  const [search, setSearch] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Hydrate initial sticky notes & theme directly from workspace storage + subscribe to live sync
  useEffect(() => {
    const loadInitial = async () => {
      try {
        const res = await window.electronAPI?.loadWorkspace?.();
        if (res?.ok && res.data) {
          const dark = res.data.theme === 'dark';
          setIsDark(dark);
          document.documentElement.classList.toggle('dark', dark);
          applyGlobalFontSettings(res.data.settings);
          if (Array.isArray(res.data.stickyNotes)) {
            setNotes(res.data.stickyNotes);
          }
        }
      } catch {
        // ignore
      }
    };
    void loadInitial();

    const offSync = window.electronAPI?.onStickyNotesSynced?.((synced) => {
      if (Array.isArray(synced)) {
        setNotes(synced);
      }
    });
    const offTheme = window.electronAPI?.onThemeChanged?.((dark) => {
      setIsDark(Boolean(dark));
      document.documentElement.classList.toggle('dark', Boolean(dark));
    });
    const onFocus = () => {
      setTimeout(() => {
        if (tab === 'edit') textareaRef.current?.focus();
      }, 40);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      if (offSync) offSync();
      if (offTheme) offTheme();
      window.removeEventListener('focus', onFocus);
    };
  }, [tab]);

  const handleSave = async () => {
    const trimmedContent = content.trim();
    const trimmedTitle = title.trim();
    if (!trimmedContent && !trimmedTitle) return;

    if (editingId) {
      await window.electronAPI?.quickNoteCommit?.({
        action: 'update',
        id: editingId,
        title: trimmedTitle,
        content,
        color,
      });
    } else {
      await window.electronAPI?.quickNoteCommit?.({
        action: 'create',
        title: trimmedTitle,
        content,
        color,
        style: 'memo',
      });
    }
    setSavedFlag('saved');
    setTimeout(() => setSavedFlag('idle'), 1800);
  };

  // Global keyboard shortcuts inside the popup: Ctrl+Enter save, Esc hide
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        void window.electronAPI?.hideQuickNote?.();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleNewDraft = () => {
    setEditingId(null);
    setTitle('');
    setContent('');
    setSavedFlag('idle');
    setTab('edit');
    setTimeout(() => textareaRef.current?.focus(), 30);
  };

  const handleSelectExisting = (note: StickyNote) => {
    setEditingId(note.id);
    setTitle(note.title ?? '');
    setContent(note.content ?? '');
    setColor(note.color ?? 'yellow');
    setSavedFlag('idle');
    setTab('edit');
    setTimeout(() => textareaRef.current?.focus(), 30);
  };

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter(
      (n) => !q || (n.title ?? '').toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  }, [notes, search]);

  const charCount = (title + content).replace(/\s+/g, '').length;
  const activePaper = QUICK_PAPER_COLORS.find((c) => c.id === color) ?? QUICK_PAPER_COLORS[0];

  return (
    <div
      style={{ backgroundColor: isDark ? '#1d2028' : activePaper.tint }}
      className="h-full w-full flex flex-col text-slate-800 dark:text-slate-100 border border-slate-200/90 dark:border-slate-700/90 overflow-hidden select-none"
    >
      {/* Draggable Header Bar */}
      <div className="app-drag h-11 shrink-0 px-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between bg-white/75 dark:bg-slate-900/75 backdrop-blur">
        {/* Left Tabs: 编辑 / 打开 */}
        <div className="app-no-drag flex items-center gap-4 h-full text-xs">
          <button
            type="button"
            onClick={() => setTab('edit')}
            className={`relative h-full px-0.5 font-medium transition ${
              tab === 'edit'
                ? 'text-[#3d5a4a] dark:text-[#9ec2b0] font-semibold'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
            }`}
          >
            编辑
            {tab === 'edit' && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#3d5a4a] dark:bg-[#9ec2b0]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('list')}
            className={`relative h-full px-0.5 font-medium transition ${
              tab === 'list'
                ? 'text-[#3d5a4a] dark:text-[#9ec2b0] font-semibold'
                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
            }`}
          >
            打开{notes.length > 0 ? ` (${notes.length})` : ''}
            {tab === 'list' && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#3d5a4a] dark:bg-[#9ec2b0]" />
            )}
          </button>
        </div>

        {/* Right Controls: Paper Swatches + Pin + Open Main + Hide */}
        <div className="app-no-drag flex items-center gap-1.5">
          {tab === 'edit' && (
            <div className="flex items-center gap-1 mr-1">
              {QUICK_PAPER_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onClick={() => {
                    setColor(c.id);
                    setSavedFlag('dirty');
                  }}
                  style={{ backgroundColor: c.dot }}
                  className={`size-3.5 rounded-full border transition ${
                    color === c.id
                      ? 'ring-2 ring-slate-600 dark:ring-slate-200 ring-offset-1 border-slate-400 scale-110'
                      : 'border-black/15 opacity-75 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={handleNewDraft}
            title="新建一张空白速记"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <Plus className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={async () => {
              const next = !pinned;
              setPinned(next);
              await window.electronAPI?.setQuickNotePinned?.(next);
            }}
            title={pinned ? '已置顶（点击取消置顶，失焦自动隐藏）' : '点击置顶窗口'}
            className={`p-1 rounded-lg transition ${
              pinned
                ? 'bg-[#e7efe9] dark:bg-slate-700 text-[#3d5a4a] dark:text-[#9ec2b0]'
                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Pin className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void window.electronAPI?.quickNoteCommit?.({ action: 'open-main' })}
            title="在主窗口打开便利贴墙"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <ExternalLink className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={() => void window.electronAPI?.hideQuickNote?.()}
            title="隐藏浮动速记窗 (Esc)"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Tab 1: Edit Mode */}
      {tab === 'edit' ? (
        <div className="flex-1 flex flex-col min-h-0 px-4 pt-3 pb-2 select-text">
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setSavedFlag('dirty');
            }}
            placeholder="标题(可选)"
            className="w-full bg-transparent text-sm font-semibold text-slate-800 dark:text-slate-100 placeholder:text-slate-400/80 outline-none pb-2"
          />
          <textarea
            ref={textareaRef}
            autoFocus
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setSavedFlag('dirty');
            }}
            placeholder="随时记下闪现的灵感、待办或临时剪贴内容...&#10;（Ctrl + Enter 快速保存 · Esc 隐藏）"
            className="flex-1 w-full resize-none bg-transparent text-[13px] leading-relaxed text-slate-700 dark:text-slate-200 placeholder:text-slate-400/70 outline-none"
          />
        </div>
      ) : (
        /* Tab 2: Open / Browse Saved Notes */
        <div className="flex-1 flex flex-col min-h-0 px-3.5 py-2.5 gap-2">
          <div className="relative flex items-center">
            <Search className="size-3.5 text-slate-400 absolute left-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索已保存的便利贴..."
              className="w-full rounded-lg border border-black/10 dark:border-white/10 bg-white/80 dark:bg-slate-800/80 pl-8 pr-3 py-1.5 text-xs outline-none"
            />
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {filteredNotes.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                暂无匹配的便利贴
              </div>
            ) : (
              filteredNotes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleSelectExisting(n)}
                  className={`group flex items-start justify-between gap-2 rounded-xl border px-3 py-2 cursor-pointer transition ${
                    editingId === n.id
                      ? 'border-[#5c8a72] bg-white dark:bg-slate-800'
                      : 'border-black/[0.06] dark:border-white/[0.08] bg-white/70 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {n.title || n.content.split('\n')[0] || '无标题速记'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                      {n.content}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void window.electronAPI?.quickNoteCommit?.({ action: 'delete', id: n.id });
                      if (editingId === n.id) handleNewDraft();
                    }}
                    title="删除"
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/10 text-slate-400 hover:text-red-500 transition"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Clean Footer Bar */}
      <div className="h-12 shrink-0 px-4 border-t border-black/[0.06] dark:border-white/[0.08] bg-white/70 dark:bg-slate-900/70 flex items-center justify-between text-xs">
        <div className="text-[11px] text-slate-400 tabular-nums flex items-center gap-1.5">
          <span>{charCount} 字</span>
          <span>·</span>
          {savedFlag === 'saved' ? (
            <span className="inline-flex items-center gap-0.5 text-[#3d5a4a] dark:text-[#9ec2b0] font-medium">
              <Check className="size-3" /> 已保存到便利贴墙
            </span>
          ) : editingId ? (
            <span>已打开便利贴</span>
          ) : (
            <span>快速新建</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTitle('');
              setContent('');
              setSavedFlag('idle');
              textareaRef.current?.focus();
            }}
            className="rounded-lg px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 transition"
          >
            清空
          </button>
          <button
            type="button"
            disabled={!title.trim() && !content.trim()}
            onClick={() => void handleSave()}
            className="rounded-xl bg-[#3d5a4a] hover:bg-[#334c3e] dark:bg-[#4c6b5a] dark:hover:bg-[#597d69] text-white px-4 py-1.5 text-xs font-medium shadow-xs disabled:opacity-40 transition"
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
};
