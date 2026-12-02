import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  FileText,
  Network,
  PenTool,
  FolderPlus,
  ClipboardPaste,
  ListTodo,
  Upload,
  ChevronRight,
  Check,
  ArrowLeft,
  ScanLine,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { createDocumentFromImport, parseMarkdown } from '../utils/importExport';
import { openMobileScanner } from '../utils/documentScanner';
import { CloverAIIcon } from './CloverAIIcon';

interface MobileCreateSheetProps {
  open: boolean;
  onClose: () => void;
}

type DocCreateKind = 'outline' | 'mindmap' | 'whiteboard';

function notifyMobileToast(msg: string) {
  window.dispatchEvent(new CustomEvent('suiji:mobile-toast', { detail: msg }));
}

export const MobileCreateSheet: React.FC<MobileCreateSheetProps> = ({ open, onClose }) => {
  const {
    folders,
    sidebarFilter,
    createDocument,
    createFolder,
    importDocument,
    importSharePackage,
    addStickyNote,
    setMainView,
    setViewMode,
    setAiAssistantOpen,
  } = useWorkspaceStore();

  const [subMode, setSubMode] = useState<'grid' | 'doc' | 'folder' | 'paste'>('grid');
  const [docKind, setDocKind] = useState<DocCreateKind>('outline');
  const [docTitle, setDocTitle] = useState('');
  const [folderName, setFolderName] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setSubMode('grid');
      setDocKind('outline');
      setDocTitle('');
      setFolderName('');
      setPasteText('');
      setFeedback(null);
    }
  }, [open]);

  if (!open) return null;

  const currentFolder = folders.find((f) => f.id === sidebarFilter) ?? null;
  const targetFolderId = currentFolder ? currentFolder.id : null;

  const closeAndReset = () => {
    setAiAssistantOpen(false);
    onClose();
  };

  const openDocNameModal = (kind: DocCreateKind) => {
    setDocKind(kind);
    setDocTitle('');
    setSubMode('doc');
  };

  const handleConfirmCreateDoc = () => {
    const trimmed = docTitle.trim();
    const defaultTitle =
      docKind === 'mindmap' ? '新建思维导图' : docKind === 'whiteboard' ? '新建自由画板' : '无标题文档';
    const finalTitle = trimmed || defaultTitle;
    setViewMode(docKind);
    // openEditor = false -> stay in current list so the user immediately sees the newly created document
    createDocument(finalTitle, targetFolderId, undefined, false);
    setMainView('home');
    closeAndReset();
  };

  const handleCreateFolder = () => {
    const trimmed = folderName.trim() || '新建文件夹';
    createFolder(trimmed, targetFolderId);
    // Stay in current folder list instead of jumping inside so the user sees the newly created folder
    setMainView('home');
    closeAndReset();
  };

  const handleQuickPaste = async () => {
    try {
      const clip = await navigator.clipboard?.readText?.();
      if (clip && clip.trim()) {
        const lines = clip.trim().split(/\r?\n/);
        const inferredTitle = lines[0].replace(/^#+\s*/, '').trim().slice(0, 32) || '剪贴板笔记';
        const parsed = parseMarkdown(clip, inferredTitle);
        setViewMode('outline');
        createDocument(parsed.title || inferredTitle, targetFolderId, { nodes: parsed.nodes }, false);
        setMainView('home');
        closeAndReset();
        return;
      }
    } catch {
      // Clipboard permission denied on mobile WebView/browser -> fall back to inline textarea
    }
    setSubMode('paste');
  };

  const handleCommitPaste = () => {
    const raw = pasteText.trim();
    if (!raw) return;
    const lines = raw.split(/\r?\n/);
    const inferredTitle = lines[0].replace(/^#+\s*/, '').trim().slice(0, 32) || '粘贴笔记';
    const parsed = parseMarkdown(raw, inferredTitle);
    setViewMode('outline');
    createDocument(parsed.title || inferredTitle, targetFolderId, { nodes: parsed.nodes }, false);
    setMainView('home');
    closeAndReset();
  };

  const handleNewSticky = () => {
    setMainView('notes');
    closeAndReset();
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('suiji:open-mobile-todo-add'));
    }, 90);
  };

  const handleAICreate = () => {
    setMainView('ai-create');
    closeAndReset();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      if (file.name.toLowerCase().endsWith('.suiji')) {
        try {
          const parsed = JSON.parse(content);
          if (parsed?.kind === 'suiji-share-v1' && Array.isArray(parsed.documents)) {
            importSharePackage(parsed.folders ?? [], parsed.documents, targetFolderId);
            setMainView('home');
            closeAndReset();
            notifyMobileToast('已导入分享包');
            return;
          }
        } catch {
          setFeedback('分享包格式无法识别');
          return;
        }
      }
      const ext = file.name.split('.').pop()?.toLowerCase() || 'txt';
      const doc = createDocumentFromImport(file.name, ext, content, targetFolderId);
      importDocument(doc);
      closeAndReset();
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const actions = [
    {
      id: 'outline',
      label: '大纲笔记',
      icon: FileText,
      tone: 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)]/70',
      onClick: () => openDocNameModal('outline'),
    },
    {
      id: 'mindmap',
      label: '思维导图',
      icon: Network,
      tone: 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)]/70',
      onClick: () => openDocNameModal('mindmap'),
    },
    {
      id: 'folder',
      label: '文件夹',
      icon: FolderPlus,
      tone: 'bg-slate-100/90 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70',
      onClick: () => setSubMode('folder'),
    },
    {
      id: 'import',
      label: '导入文件',
      icon: Upload,
      tone: 'bg-slate-100/90 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70',
      onClick: () => fileInputRef.current?.click(),
    },
    {
      id: 'scan',
      label: '拍照扫描',
      icon: ScanLine,
      tone: 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)]/70',
      onClick: () => {
        closeAndReset();
        openMobileScanner({ targetDocId: null });
      },
    },
    {
      id: 'paste',
      label: '粘贴文字',
      icon: ClipboardPaste,
      tone: 'bg-slate-100/90 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70',
      onClick: () => void handleQuickPaste(),
    },
    {
      id: 'whiteboard',
      label: '自由画板',
      icon: PenTool,
      tone: 'bg-slate-100/90 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70',
      onClick: () => openDocNameModal('whiteboard'),
    },
    {
      id: 'sticky',
      label: '待办清单',
      icon: ListTodo,
      tone: 'bg-slate-100/90 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700/70',
      onClick: handleNewSticky,
    },
  ];

  const docModalTitle =
    docKind === 'mindmap' ? '新建思维导图' : docKind === 'whiteboard' ? '新建自由画板' : '新建大纲笔记';

  return createPortal(
    <div
      data-floating-panel="true"
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center p-5 bg-slate-900/45"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".md,.markdown,.opml,.txt,.json,.suiji"
        onChange={handleFileChange}
        className="hidden"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[368px] rounded-3xl bg-[var(--app-bg)] border border-slate-200/85 dark:border-slate-700/85 shadow-2xl p-5 animate-pop"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 min-w-0">
            {subMode !== 'grid' && (
              <button
                type="button"
                aria-label="返回"
                onClick={() => setSubMode('grid')}
                className="p-1.5 -ml-1.5 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="size-4" />
              </button>
            )}
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {subMode === 'grid' && '新建'}
                {subMode === 'doc' && docModalTitle}
                {subMode === 'folder' && '新建文件夹'}
                {subMode === 'paste' && '粘贴文字生成大纲'}
              </h3>
              {currentFolder && (
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  位置：{currentFolder.name}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            aria-label="关闭新建窗口"
            onClick={onClose}
            className="size-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400 active:scale-95 transition shrink-0"
          >
            <X className="size-4" />
          </button>
        </div>

        {feedback && (
          <div className="mb-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
            {feedback}
          </div>
        )}

        {subMode === 'grid' && (
          <>
            <div className="grid grid-cols-4 gap-y-4 gap-x-2 py-1">
              {actions.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    style={{ animationDelay: `${idx * 24}ms` }}
                    className="mobile-spring-btn animate-card-in flex flex-col items-center gap-1.5"
                  >
                    <div
                      className={`size-12 rounded-2xl flex items-center justify-center shadow-xs ${item.tone}`}
                    >
                      <Icon className="size-5" />
                    </div>
                    <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <button
                type="button"
                onClick={handleAICreate}
                className="mobile-spring-btn w-full py-2.5 px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-[var(--ui-accent-text)] bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)]/70 active:scale-[0.99] transition"
              >
                <span className="inline-flex items-center gap-2">
                  <CloverAIIcon className="size-4 text-[var(--ui-accent)]" />
                  <span>AI 创作 · 一键生成大纲</span>
                </span>
                <ChevronRight className="size-4 opacity-75" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setMainView('templates');
                  closeAndReset();
                }}
                className="w-full py-2.5 rounded-2xl flex items-center justify-center gap-1 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100/80 dark:hover:bg-slate-800 active:scale-[0.99] transition"
              >
                <span>从模板库创建</span>
                <ChevronRight className="size-4 text-slate-400" />
              </button>
            </div>
          </>
        )}

        {subMode === 'doc' && (
          <div className="space-y-3.5">
            <input
              type="text"
              autoFocus
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter') handleConfirmCreateDoc();
              }}
              placeholder={`输入${docModalTitle.replace('新建', '')}名称（可留空）...`}
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-[15px] text-slate-900 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubMode('grid')}
                className="flex-1 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmCreateDoc}
                className="flex-[1.5] py-2.5 rounded-2xl bg-[var(--ui-accent)] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99] transition"
              >
                <Check className="size-4" />
                确认创建
              </button>
            </div>
          </div>
        )}

        {subMode === 'folder' && (
          <div className="space-y-3.5">
            <input
              type="text"
              autoFocus
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter') handleCreateFolder();
              }}
              placeholder="输入文件夹名称..."
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-4 py-3 text-[15px] text-slate-900 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubMode('grid')}
                className="flex-1 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300 active:bg-slate-100 dark:active:bg-slate-800"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleCreateFolder}
                className="flex-[1.5] py-2.5 rounded-2xl bg-[var(--ui-accent)] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99] transition"
              >
                <Check className="size-4" />
                确认创建
              </button>
            </div>
          </div>
        )}

        {subMode === 'paste' && (
          <div className="space-y-3">
            <textarea
              autoFocus
              rows={5}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="长按粘贴文章、大纲或 Markdown 内容，随记将自动解析为结构化笔记..."
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-3 text-[15px] text-slate-900 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] resize-none"
            />
            <button
              type="button"
              disabled={!pasteText.trim()}
              onClick={handleCommitPaste}
              className="w-full py-2.5 rounded-2xl bg-[var(--ui-accent)] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-40 active:scale-[0.99] transition"
            >
              <Check className="size-4" />
              生成大纲文档
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
