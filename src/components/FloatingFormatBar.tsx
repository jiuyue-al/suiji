import React, { useEffect, useState } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Highlighter,
  Code,
  RemoveFormatting,
} from 'lucide-react';
import {
  applyHighlightToSelection,
  clearAllFormatFromSelection,
  isSelectionHighlighted,
  removeHighlightFromSelection,
} from '../utils/inlineFormat';

const TEXT_COLORS = [
  { label: '默认', value: '' },
  { label: '陶土红', value: '#b86b6b' },
  { label: '暖杏橘', value: '#bd8456' },
  { label: '鼠尾草绿', value: '#5c8a72' },
  { label: '雾霾蓝', value: '#5a7d9e' },
  { label: '烟熏紫', value: '#7e6c9e' },
  { label: '燕麦灰', value: '#78736b' },
];

export const FloatingFormatBar: React.FC = () => {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [showColors, setShowColors] = useState(false);
  const [isHighlighted, setIsHighlighted] = useState(false);

  useEffect(() => {
    const clearBar = () => {
      setPos(null);
      setShowColors(false);
      setIsHighlighted(false);
    };

    const getEditableHost = (node: Node | null): HTMLElement | null => {
      if (!node) return null;
      const el = node instanceof HTMLElement ? node : node.parentElement;
      if (!el) return null;
      const editable = el.closest('.outline-editable') as HTMLElement | null;
      if (!editable || !editable.isContentEditable) return null;
      return editable;
    };

    const updatePosition = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !sel.toString().trim()) {
        clearBar();
        return;
      }
      const range = sel.getRangeAt(0);
      const anchorEditable = getEditableHost(sel.anchorNode);
      const focusEditable = getEditableHost(sel.focusNode);
      const commonEditable = getEditableHost(range.commonAncestorContainer);
      // Only show format bar when the entire selection stays strictly inside an editable outline node
      if (!anchorEditable || !focusEditable || !commonEditable || anchorEditable !== focusEditable) {
        clearBar();
        return;
      }
      const rect = range.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) {
        clearBar();
        return;
      }
      setIsHighlighted(isSelectionHighlighted(sel));
      setPos({
        top: Math.max(52, Math.round(rect.top - 48)),
        left: Math.round(Math.min(window.innerWidth - 220, Math.max(120, rect.left + rect.width / 2))),
      });
    };

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-floating-format-bar="true"]')) return;
      clearBar();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearBar();
      }
    };

    document.addEventListener('selectionchange', updatePosition);
    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('blur', clearBar);
    return () => {
      document.removeEventListener('selectionchange', updatePosition);
      document.removeEventListener('mousedown', onMouseDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('blur', clearBar);
    };
  }, []);

  if (!pos) return null;

  const notifyEditableInput = () => {
    const sel = window.getSelection();
    const anchorEl =
      sel?.anchorNode instanceof HTMLElement ? sel.anchorNode : sel?.anchorNode?.parentElement;
    const editable = anchorEl?.closest('.outline-editable') || document.activeElement;
    if (editable) {
      editable.dispatchEvent(new Event('input', { bubbles: true }));
    }
  };

  const exec = (cmd: string, value?: string) => {
    if (cmd === 'removeFormat') {
      clearAllFormatFromSelection(window.getSelection());
      setIsHighlighted(false);
      notifyEditableInput();
      return;
    }
    document.execCommand(cmd, false, value);
    notifyEditableInput();
  };

  const wrapCode = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const text = sel.toString();
    document.execCommand('insertHTML', false, `<code>${text}</code>`);
    notifyEditableInput();
  };

  const toggleHighlight = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    if (isSelectionHighlighted(sel)) {
      removeHighlightFromSelection(sel);
      setIsHighlighted(false);
    } else {
      applyHighlightToSelection(sel);
      setIsHighlighted(true);
    }
    notifyEditableInput();
  };

  return (
    <div
      data-floating-format-bar="true"
      style={{ top: pos.top, left: pos.left }}
      onMouseDown={(e) => e.preventDefault()}
      className="fixed z-50 -translate-x-1/2 flex items-center gap-0.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#252933] px-1.5 py-1 shadow-xl"
    >
      <button
        type="button"
        onClick={() => exec('bold')}
        title="加粗 (Ctrl+B)"
        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
      >
        <Bold className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => exec('italic')}
        title="斜体 (Ctrl+I)"
        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
      >
        <Italic className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => exec('underline')}
        title="下划线 (Ctrl+U)"
        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
      >
        <Underline className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => exec('strikeThrough')}
        title="删除线"
        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
      >
        <Strikethrough className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={toggleHighlight}
        title={isHighlighted ? '取消高亮标记' : '高亮标记'}
        className={`p-1.5 rounded-lg transition ${
          isHighlighted
            ? 'bg-amber-100 dark:bg-amber-500/25 text-amber-600 dark:text-amber-300 ring-1 ring-amber-400/50'
            : 'hover:bg-slate-100 dark:hover:bg-slate-700 text-amber-500'
        }`}
      >
        <Highlighter className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={wrapCode}
        title="行内代码"
        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
      >
        <Code className="w-3.5 h-3.5" />
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => setShowColors((v) => !v)}
          title="文字颜色"
          className="px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-blue-600 dark:text-blue-400"
        >
          A
        </button>
        {showColors && (
          <div className="absolute left-1/2 -translate-x-1/2 top-9 flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 shadow-lg">
            {TEXT_COLORS.map((c) => (
              <button
                key={c.label}
                type="button"
                title={c.label}
                onClick={() => {
                  if (c.value) {
                    exec('foreColor', c.value);
                  } else {
                    exec('removeFormat');
                  }
                  setShowColors(false);
                }}
                className="w-5 h-5 shrink-0 rounded-full border border-slate-300 dark:border-slate-600 flex items-center justify-center leading-none text-[11px]"
                style={{ backgroundColor: c.value || 'transparent' }}
              >
                {!c.value && '×'}
              </button>
            ))}
            <label
              title="自定义文字颜色"
              className="inline-flex items-center justify-center shrink-0 whitespace-nowrap h-6 px-2.5 rounded-full border border-dashed border-slate-300 dark:border-slate-600 text-[11px] leading-none text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent)] hover:text-[var(--ui-accent-text)] cursor-pointer transition"
            >
              调色
              <input
                type="color"
                defaultValue="#5a7d9e"
                onChange={(e) => {
                  exec('foreColor', e.target.value);
                  setShowColors(false);
                }}
                className="sr-only"
              />
            </label>
          </div>
        )}
      </div>

      <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
      <button
        type="button"
        onClick={() => exec('removeFormat')}
        title="清除格式"
        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500"
      >
        <RemoveFormatting className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
