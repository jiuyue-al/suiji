import React, { useEffect, useRef, useState } from 'react';
import {
  PanelLeft,
  ListTree,
  Network,
  Columns2,
  Undo2,
  Redo2,
  Download,
  Moon,
  Sun,
  Search,
  Presentation,
  Check,
  PenTool,
  Settings,
  ChevronLeft,
  Minus,
  Square,
  Copy,
  X,
  Sparkles,
  Pin,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { CloverAIIcon } from './CloverAIIcon';
import { exportToHtml, exportToMarkdown, exportToOpml, exportToWord } from '../utils/importExport';
import { SuijiEasterEgg } from './SuijiEasterEgg';
import { isMacDesktop } from '../utils/platform';

const BrandIcon: React.FC = () => (
  <svg viewBox="0 0 32 32" className="size-6 shrink-0" fill="none">
    <rect x="2" y="2" width="28" height="28" rx="7" className="fill-white dark:fill-slate-800 stroke-slate-200 dark:stroke-slate-700" strokeWidth="1.5" />
    <circle cx="9.5" cy="10.5" r="1.7" className="fill-slate-900 dark:fill-slate-100" />
    <rect x="13" y="9.2" width="11" height="2.6" rx="1.3" className="fill-slate-900 dark:fill-slate-100" />
    <path d="M9.5 13V21.5" className="stroke-slate-300 dark:stroke-slate-600" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="14" cy="16.5" r="1.4" className="fill-slate-600 dark:fill-slate-300" />
    <rect x="17" y="15.5" width="7" height="2.1" rx="1.05" className="fill-slate-500 dark:fill-slate-400" />
    <circle cx="14" cy="21.5" r="1.4" fill="#5265ff" />
    <rect x="17" y="20.5" width="5.5" height="2.1" rx="1.05" className="fill-slate-400 dark:fill-slate-500" />
    <path d="M24.2 5.2L24.8 6.8L26.4 7.4L24.8 8L24.2 9.6L23.6 8L22 7.4L23.6 6.8Z" fill="#5265ff" />
  </svg>
);

export const TopBar: React.FC = () => {
  const {
    documents,
    activeDocumentId,
    sidebarOpen,
    setSidebarOpen,
    mainView,
    setMainView,
    viewMode,
    setViewMode,
    theme,
    toggleTheme,
    saveStatus,
    undo,
    redo,
    undoStack,
    redoStack,
    setCommandPaletteOpen,
    setSettingsOpen,
    aiAssistantOpen,
    setAiAssistantOpen,
    presentationMode,
    setPresentationMode,
  } = useWorkspaceStore();

  const [exportOpen, setExportOpen] = useState(false);
  const [showSlowSaving, setShowSlowSaving] = useState(false);

  // Only show "保存中..." if a save genuinely takes > 2.5s; prevents distracting flicker during autosave
  useEffect(() => {
    if (saveStatus !== 'saving') {
      setShowSlowSaving(false);
      return;
    }
    const t = window.setTimeout(() => setShowSlowSaving(true), 2500);
    return () => window.clearTimeout(t);
  }, [saveStatus]);
  const [isMaximized, setIsMaximized] = useState(false);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const [eggOpen, setEggOpen] = useState(false);
  const [eggCount, setEggCount] = useState(() => Number(localStorage.getItem('suiji-egg-count') || 0));
  const brandClicksRef = useRef<number[]>([]);
  const eggCooldownUntilRef = useRef<number>(0);
  const doc = documents.find((d) => d.id === activeDocumentId);

  const handleEggDone = () => {
    setEggOpen(false);
    // 2-second cooldown after Easter egg finishes playing before rapid clicks can trigger again
    eggCooldownUntilRef.current = Date.now() + 2000;
    brandClicksRef.current = [];
  };

  const handleBrandClick = () => {
    setMainView('home');
    const now = Date.now();
    // Ignore trigger counting while currently playing or within 2s post-playback cooldown
    if (eggOpen || now < eggCooldownUntilRef.current) return;
    const recent = [...brandClicksRef.current.filter((ts) => now - ts < 2200), now];
    brandClicksRef.current = recent;
    if (recent.length >= 5) {
      brandClicksRef.current = [];
      const next = eggCount + 1;
      setEggCount(next);
      localStorage.setItem('suiji-egg-count', String(next));
      setEggOpen(true);
    }
  };

  useEffect(() => {
    window.electronAPI?.isMaximized?.().then(setIsMaximized);
    window.electronAPI?.getAlwaysOnTop?.().then(setAlwaysOnTop);
    const off = window.electronAPI?.onMaximizedChanged?.(setIsMaximized);
    const offPin = window.electronAPI?.onAlwaysOnTopChanged?.(setAlwaysOnTop);
    return () => {
      if (off) off();
      if (offPin) offPin();
    };
  }, []);

  const triggerExport = async (type: 'word' | 'pdf' | 'png' | 'md' | 'opml' | 'html' | 'json') => {
    setExportOpen(false);
    if (!doc) return;
    const baseName = (doc.title || 'suiji-outline').replace(/[\\/:*?"<>|]/g, '_');

    if (type === 'pdf') {
      const html = exportToHtml(doc);
      if (window.electronAPI?.exportPdf) {
        await window.electronAPI.exportPdf({ defaultName: `${baseName}.pdf`, html });
      } else {
        window.print();
      }
      return;
    }

    if (type === 'png') {
      const html = exportToHtml(doc, { cardMode: true });
      if (window.electronAPI?.exportPng) {
        await window.electronAPI.exportPng({ defaultName: `${baseName}.png`, html, width: 840 });
      }
      return;
    }

    let content = '';
    let ext = '';
    let filterName = '';

    if (type === 'word') {
      content = exportToWord(doc);
      ext = 'doc';
      filterName = 'Word 文档 (.doc)';
    } else if (type === 'md') {
      content = exportToMarkdown(doc);
      ext = 'md';
      filterName = 'Markdown 文档';
    } else if (type === 'opml') {
      content = exportToOpml(doc);
      ext = 'opml';
      filterName = 'OPML 标准大纲 (兼容主流导图)';
    } else if (type === 'html') {
      content = exportToHtml(doc);
      ext = 'html';
      filterName = 'HTML 网页';
    } else {
      content = JSON.stringify(doc, null, 2);
      ext = 'json';
      filterName = 'JSON 数据';
    }

    if (window.electronAPI) {
      await window.electronAPI.exportFile({
        defaultName: `${baseName}.${ext}`,
        filters: [{ name: filterName, extensions: [ext] }],
        content,
      });
    } else {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${baseName}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const macDesktop = isMacDesktop();

  return (
    <header
      style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      className={`app-drag min-h-11 shrink-0 flex items-center justify-between ${
        macDesktop ? 'pl-[76px]' : 'pl-2.5 sm:pl-3'
      } border-b border-slate-200/80 dark:border-slate-800 bg-[var(--ui-chrome-bg)] select-none`}
    >
      {/* Left controls */}
      <div className="app-no-drag flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          title="展开/收起侧边栏"
          className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleBrandClick}
          title="返回文档总览（连续多点试试？）"
          className="flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 hover:bg-slate-200/60 dark:hover:bg-slate-800"
        >
          <BrandIcon />
          <span className="font-semibold text-sm text-slate-800 dark:text-slate-100">
            随记
          </span>
        </button>

        {mainView === 'editor' && (
          <>
            <button
              type="button"
              onClick={() => setMainView('home')}
              className="ml-1 inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> 全部文档
            </button>

            <div className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />

            <button
              type="button"
              onClick={undo}
              disabled={undoStack.length === 0}
              title="撤销 (Ctrl+Z)"
              className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-30"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={redoStack.length === 0}
              title="重做 (Ctrl+Shift+Z)"
              className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-30"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <span
              title="所有改动都会实时自动保存到本地"
              className="ml-1 hidden lg:inline-flex items-center gap-1 text-[11px] text-slate-400"
            >
              {saveStatus === 'error' ? (
                <span className="text-rose-500">保存失败</span>
              ) : null}
            </span>
          </>
        )}
      </div>

      {/* Center view switcher */}
      {mainView === 'editor' ? (
        <div className="app-no-drag flex items-center rounded-xl bg-slate-200/75 dark:bg-slate-800 p-0.5 text-xs font-medium gap-0.5">
          <button
            type="button"
            onClick={() => setViewMode('outline')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
              viewMode === 'outline'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-700/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ListTree className="w-3.5 h-3.5" /> 大纲
          </button>
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
              viewMode === 'split'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-700/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" /> 实时分屏
          </button>
          <button
            type="button"
            onClick={() => setViewMode('mindmap')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
              viewMode === 'mindmap'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-700/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Network className="w-3.5 h-3.5" /> 思维导图
          </button>
          <button
            type="button"
            onClick={() => setViewMode('whiteboard')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
              viewMode === 'whiteboard'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-slate-700/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" /> 自由画板
          </button>
        </div>
      ) : (
        <div />
      )}

      {/* Right actions + crisp custom frameless window controls (zero DWM smear or modal white box!) */}
      <div className="app-no-drag flex items-center h-full">
        <div className="flex items-center gap-1 pr-2">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title="全局搜索 (Ctrl+K)"
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <Search className="w-3.5 h-3.5" />
          </button>

          {mainView === 'editor' && (
            <>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setExportOpen((v) => !v)}
                  title="导出文档"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" /> 导出
                </button>
                {exportOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setExportOpen(false)} />
                    <div className="absolute right-0 top-9 z-40 w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3.5 shadow-xl text-xs animate-pop">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">导出为</span>
                        <button
                          type="button"
                          aria-label="关闭导出菜单"
                          onClick={() => setExportOpen(false)}
                          className="p-0.5 rounded text-slate-400 hover:text-slate-600"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'word', badge: 'W', label: 'Word' },
                            { id: 'pdf', badge: 'PDF', label: 'PDF' },
                            { id: 'png', badge: 'PNG', label: '长图片' },
                            { id: 'md', badge: 'MD', label: 'Markdown' },
                            { id: 'html', badge: '</>', label: 'HTML' },
                            { id: 'opml', badge: 'OPML', label: 'OPML' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => void triggerExport(opt.id)}
                            className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 py-3 hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                          >
                            <span className="inline-flex items-center justify-center h-7 min-w-8 px-1.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-[10px] font-bold text-slate-700 dark:text-slate-200">
                              {opt.badge}
                            </span>
                            <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                              {opt.label}
                            </span>
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => void triggerExport('json')}
                        className="mt-2 w-full rounded-lg border border-dashed border-slate-200 dark:border-slate-700 py-1.5 text-[11px] text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700/60"
                      >
                        导出 JSON 完整备份
                      </button>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPresentationMode(!presentationMode)}
                title="沉浸演示模式 (Esc 退出)"
                className={`p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 ${
                  presentationMode ? 'text-blue-600' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Presentation className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setAiAssistantOpen(!aiAssistantOpen)}
            title="打开/收起 AI 智能助手"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
              aiAssistantOpen
                ? 'bg-slate-200/90 dark:bg-slate-700 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <CloverAIIcon className="size-3.5 text-[var(--ui-accent)]" /> AI 助手
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="偏好设置 (Ctrl+,)"
            className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            title="切换明暗主题"
            className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {window.electronAPI?.setAlwaysOnTop && (
            <button
              type="button"
              onClick={async () => {
                const next = await window.electronAPI?.setAlwaysOnTop?.(!alwaysOnTop);
                if (typeof next === 'boolean') setAlwaysOnTop(next);
              }}
              title={alwaysOnTop ? '取消窗口置顶' : '窗口置顶'}
              className={`p-1.5 rounded-lg transition ${
                alwaysOnTop
                  ? 'bg-[#e6edf4] dark:bg-slate-700 text-[#456280] dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <Pin className={`w-4 h-4 transition-transform ${alwaysOnTop ? 'rotate-45' : ''}`} />
            </button>
          )}
        </div>

        {/* Custom frameless window controls (Windows/Linux desktop only; macOS uses native traffic lights, mobile/web hides them) */}
        {window.electronAPI && !macDesktop && (
          <div className="flex items-center h-full border-l border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              aria-label="最小化"
              title="最小化"
              onClick={() => void window.electronAPI?.minimizeWindow?.()}
              className="h-full w-11 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label={isMaximized ? '还原窗口' : '最大化'}
              title={isMaximized ? '还原窗口' : '最大化'}
              onClick={async () => {
                const next = await window.electronAPI?.toggleMaximizeWindow?.();
                if (typeof next === 'boolean') setIsMaximized(next);
              }}
              className="h-full w-11 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition"
            >
              {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
            </button>
            <button
              type="button"
              aria-label="关闭窗口"
              title="关闭窗口"
              onClick={() => void window.electronAPI?.closeWindow?.()}
              className="h-full w-11 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-[#d96c6c] hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
      {eggOpen && <SuijiEasterEgg triggerCount={eggCount} onDone={handleEggDone} />}
    </header>
  );
};
