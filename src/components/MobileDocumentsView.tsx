import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  MoreHorizontal,
  Star,
  Pencil,
  Copy,
  Trash2,
  RotateCcw,
  Share2,
  FolderInput,
  Network,
  FileText,
  X,
  Check,
  Plus,
  CheckSquare,
  Square,
  FolderOpen,
  Tag,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  ArrowLeft,
  FilePlus2,
  FolderPlus,
  Palette,
  SlidersHorizontal,
} from 'lucide-react';
import { DocumentItem, FolderItem } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { MORANDI_TAG_COLORS, resolveTagVisual } from '../utils/colors';
import { ConfirmDialog } from './ConfirmDialog';

interface MobileDocumentsViewProps {
  visibleFolders: FolderItem[];
  visibleDocs: DocumentItem[];
  currentFolder: FolderItem | null;
  activeCategory: string;
  setActiveCategory: (cat: string) => void;
}

function formatMobileTime(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${day} ${hh}:${mm}`;
}

export const MobileDocumentsView: React.FC<MobileDocumentsViewProps> = ({
  visibleFolders,
  visibleDocs,
  currentFolder,
  activeCategory,
  setActiveCategory,
}) => {
  const {
    folders,
    documents,
    categories,
    addCategory,
    deleteCategory,
    renameCategory,
    sidebarFilter,
    setSidebarFilter,
    settings,
    updateSettings,
    selectDocument,
    setViewMode,
    toggleStarDocument,
    renameDocument,
    updateDocumentPatch,
    categorizeFolder,
    duplicateDocument,
    moveDocumentToFolder,
    softDeleteDocument,
    restoreDocument,
    permanentlyDeleteDocument,
    batchRestoreDocuments,
    batchPermanentlyDeleteDocuments,
    emptyTrash,
    renameFolder,
    updateFolderPatch,
    moveFolderToParent,
    createFolder,
    createDocument,
    deleteFolder,
    setShareDocId,
  } = useWorkspaceStore();

  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [actionItem, setActionItem] = useState<{ kind: 'doc' | 'folder'; id: string } | null>(null);
  const [sheetSubMode, setSheetSubMode] = useState<'menu' | 'rename' | 'move' | 'category'>('menu');
  const [renameText, setRenameText] = useState('');
  const [catManagerOpen, setCatManagerOpen] = useState(false);
  const [catExpandAll, setCatExpandAll] = useState(false);
  const [newCatInput, setNewCatInput] = useState('');
  const [editingCat, setEditingCat] = useState<{ orig: string; text: string } | null>(null);
  const catNavRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const activeBtn = catNavRef.current?.querySelector<HTMLElement>('[data-cat-active="true"]');
    activeBtn?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [activeCategory, catExpandAll]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description?: string;
    confirmLabel?: string;
    onConfirm: () => void;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const flash = (msg: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  useEffect(() => {
    const onToggleMulti = () => {
      setMultiSelect((prev) => {
        if (prev) setSelectedDocIds([]);
        return !prev;
      });
    };
    const onMobileToast = (e: Event) => {
      const msg = (e as CustomEvent<string>).detail;
      if (msg) flash(msg);
    };
    window.addEventListener('suiji:toggle-mobile-multiselect', onToggleMulti);
    window.addEventListener('suiji:mobile-toast', onMobileToast);
    return () => {
      window.removeEventListener('suiji:toggle-mobile-multiselect', onToggleMulti);
      window.removeEventListener('suiji:mobile-toast', onMobileToast);
    };
  }, []);

  useEffect(() => {
    setMultiSelect(false);
    setSelectedDocIds([]);
  }, [sidebarFilter]);

  const overviewMode = settings.mobileOverviewMode ?? 'list';
  const compact = settings.mobileListDensity === 'compact';
  const isTrash = sidebarFilter === 'trash';

  const activeDocForSheet =
    actionItem?.kind === 'doc' ? documents.find((d) => d.id === actionItem.id) ?? null : null;
  const activeFolderForSheet =
    actionItem?.kind === 'folder' ? folders.find((f) => f.id === actionItem.id) ?? null : null;

  const openActionSheet = (e: React.MouseEvent, kind: 'doc' | 'folder', id: string) => {
    e.stopPropagation();
    setSheetSubMode('menu');
    setActionItem({ kind, id });
  };

  const closeSheet = () => {
    setActionItem(null);
    setSheetSubMode('menu');
  };

  const toggleSelectDoc = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const getFolderDocCount = (folderId: string) =>
    documents.filter((d) => !d.deleted && d.folderId === folderId).length;

  const getFolderUpdatedAt = (folder: FolderItem) => {
    const childDocs = documents.filter((d) => !d.deleted && d.folderId === folder.id);
    if (childDocs.length === 0) return folder.createdAt;
    return Math.max(folder.createdAt, ...childDocs.map((d) => d.updatedAt));
  };

  const isEmpty = visibleFolders.length === 0 && visibleDocs.length === 0;

  return (
    <div className="relative flex-1 min-w-0 h-full overflow-y-auto bg-[var(--app-bg)]">
      {toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-[150] whitespace-nowrap rounded-full bg-slate-900/95 dark:bg-slate-100/95 text-white dark:text-slate-900 px-4 py-1.5 text-xs font-medium shadow-lg animate-pop">
          {toast}
        </div>
      )}

      {/* Multi-select Bar */}
      {multiSelect && (
        <div className="sticky top-0 z-20 flex items-center justify-between gap-2 px-4 py-2.5 bg-[var(--ui-accent-soft)] border-b border-[var(--ui-accent-border)] text-xs">
          <div className="flex items-center gap-2 font-semibold text-[var(--ui-accent-text)]">
            <button
              type="button"
              onClick={() =>
                setSelectedDocIds(
                  selectedDocIds.length === visibleDocs.length ? [] : visibleDocs.map((d) => d.id)
                )
              }
              className="px-2 py-1 rounded-lg bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200"
            >
              {selectedDocIds.length === visibleDocs.length && visibleDocs.length > 0 ? '取消全选' : '全选'}
            </button>
            <span>已选 {selectedDocIds.length} 篇</span>
          </div>
          <div className="flex items-center gap-1.5">
            {isTrash && selectedDocIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  batchRestoreDocuments(selectedDocIds);
                  flash(`已恢复 ${selectedDocIds.length} 篇文档`);
                  setSelectedDocIds([]);
                  setMultiSelect(false);
                }}
                className="px-2.5 py-1 rounded-lg bg-[var(--ui-accent)] text-white font-medium"
              >
                恢复
              </button>
            )}
            {selectedDocIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (isTrash) {
                    setConfirmState({
                      title: `彻底删除选中的 ${selectedDocIds.length} 篇文档？`,
                      description: '删除后无法恢复。',
                      confirmLabel: '永久删除',
                      onConfirm: () => {
                        batchPermanentlyDeleteDocuments(selectedDocIds);
                        setSelectedDocIds([]);
                        setMultiSelect(false);
                        setConfirmState(null);
                        flash('已彻底删除');
                      },
                    });
                  } else {
                    selectedDocIds.forEach((id) => softDeleteDocument(id));
                    flash(`已移入回收站 (${selectedDocIds.length})`);
                    setSelectedDocIds([]);
                    setMultiSelect(false);
                  }
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-500 text-white font-medium"
              >
                删除
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMultiSelect(false);
                setSelectedDocIds([]);
              }}
              className="px-2 py-1 rounded-lg text-slate-600 dark:text-slate-300"
            >
              完成
            </button>
          </div>
        </div>
      )}

      {/* Trash quick bar */}
      {isTrash && visibleDocs.length > 0 && !multiSelect && (
        <div className="flex items-center justify-between px-4 pt-3 pb-1 text-xs text-slate-500">
          <span>回收站文档 ({visibleDocs.length})</span>
          <button
            type="button"
            onClick={() =>
              setConfirmState({
                title: `清空回收站（共 ${visibleDocs.length} 篇）？`,
                description: '清空后所有回收站文档将被永久删除，无法恢复。',
                confirmLabel: '清空回收站',
                onConfirm: () => {
                  emptyTrash();
                  setConfirmState(null);
                  flash('已清空回收站');
                },
              })
            }
            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 px-2.5 py-1 font-medium"
          >
            <Trash2 className="size-3.5" /> 清空
          </button>
        </div>
      )}

      {/* Collapsible Horizontal Category Pills + Create / Manage */}
      {!isTrash && (
        settings.mobileCategoriesCollapsed ? (
          <div className="flex items-center justify-between px-4 pt-2 pb-0.5 text-xs">
            <button
              type="button"
              onClick={() => updateSettings({ mobileCategoriesCollapsed: false })}
              className={`mobile-spring-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition ${
                activeCategory !== '全部'
                  ? 'bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent-text)]'
                  : 'bg-slate-100/80 dark:bg-slate-800/70 border border-transparent text-slate-500 dark:text-slate-400'
              }`}
            >
              <Tag className="size-3" />
              <span>{activeCategory !== '全部' ? `分类：${activeCategory}` : '分类标签 · 全部'}</span>
              <ChevronDown className="size-3.5" />
            </button>
            {activeCategory !== '全部' ? (
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('全部');
                  flash('已清除分类筛选，显示全部文档');
                }}
                className="mobile-spring-btn rounded-full px-2.5 py-1 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                清除筛选
              </button>
            ) : (
              <button
                type="button"
                onClick={() => updateSettings({ mobileCategoriesCollapsed: false })}
                className="mobile-spring-btn px-2 py-1 text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              >
                展开标签
              </button>
            )}
          </div>
        ) : (
          <div className="px-4 pt-2.5 pb-1 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1 min-w-0">
                {catExpandAll ? (
                  <div className="flex flex-wrap items-center gap-1.5 animate-pop">
                    {['全部', ...categories].map((cat) => {
                      const active = activeCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setActiveCategory(cat);
                            setCatExpandAll(false);
                          }}
                          className={`mobile-spring-btn rounded-full px-3 py-1 text-xs font-medium transition ${
                            active
                              ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent)] shadow-xs'
                              : 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-transparent'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setCatManagerOpen(true)}
                      className="mobile-spring-btn inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border border-dashed border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400"
                    >
                      <SlidersHorizontal className="size-3" />
                      <span>管理</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <div
                      ref={catNavRef}
                      onWheel={(e) => {
                        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                          e.currentTarget.scrollLeft += e.deltaY;
                        }
                      }}
                      className="flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-pan-x pr-6 py-0.5"
                    >
                      {['全部', ...categories].map((cat) => {
                        const active = activeCategory === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            data-cat-active={active ? 'true' : undefined}
                            onClick={() => setActiveCategory(cat)}
                            className={`mobile-spring-btn shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                              active
                                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent)] shadow-xs'
                                : 'bg-slate-100/90 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-transparent'
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        aria-label="新建或管理分类标签"
                        onClick={() => setCatManagerOpen(true)}
                        className="mobile-spring-btn shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border border-dashed border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400"
                      >
                        <SlidersHorizontal className="size-3" />
                        <span>管理</span>
                      </button>
                    </div>
                    <div className="pointer-events-none absolute top-0 right-0 bottom-0 w-7 bg-gradient-to-l from-[var(--app-bg)] to-transparent" />
                  </>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0 self-start pt-0.5">
                <button
                  type="button"
                  onClick={() => setCatExpandAll((v) => !v)}
                  className={`mobile-spring-btn rounded-full px-2 py-1 text-[11px] font-medium border transition ${
                    catExpandAll
                      ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {catExpandAll ? '收起' : '全部'}
                </button>
                <button
                  type="button"
                  aria-label="折叠分类标签栏"
                  onClick={() => {
                    setCatExpandAll(false);
                    updateSettings({ mobileCategoriesCollapsed: true });
                    flash('已收起分类标签栏，点击标签胶囊可重新展开');
                  }}
                  className="mobile-spring-btn size-6 rounded-full flex items-center justify-center bg-slate-100/80 dark:bg-slate-800 text-slate-400"
                >
                  <ChevronUp className="size-3.5" />
                </button>
              </div>
            </div>
          </div>
        )
      )}

      {/* Content List / Grid */}
      <div className="px-4 pt-2 pb-28">
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="size-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
              <FolderOpen className="size-7" />
            </div>
            <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
              {isTrash
                ? '回收站是空的'
                : activeCategory !== '全部'
                ? `「${activeCategory}」分类下暂无文档`
                : currentFolder
                ? `「${currentFolder.name}」里还没有内容`
                : '还没有文档'}
            </div>
            {!isTrash && (
              <div className="mt-4 flex items-center gap-2">
                {activeCategory !== '全部' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory('全部');
                      flash('已清除分类筛选，显示全部文档');
                    }}
                    className="mobile-spring-btn inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-[var(--app-bg)] text-slate-700 dark:text-slate-200 px-4 py-2.5 text-xs font-medium"
                  >
                    查看全部文档
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('suiji:open-mobile-create'))}
                  className="mobile-spring-btn inline-flex items-center gap-1.5 rounded-full bg-[var(--ui-accent)] text-white px-5 py-2.5 text-xs font-semibold shadow-sm"
                >
                  <Plus className="size-4" /> 新建一篇笔记
                </button>
              </div>
            )}
          </div>
        ) : overviewMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-3 pt-1">
            {visibleFolders.map((folder) => {
              const fill = resolveTagVisual(folder.colorTag ?? 'none', folder.customColor).folderFill;
              const count = getFolderDocCount(folder.id);
              return (
                <div
                  key={folder.id}
                  onClick={() => setSidebarFilter(folder.id)}
                  className="relative rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-[var(--app-bg)] dark:bg-slate-900/60 p-3.5 active:scale-[0.98] transition shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
                >
                  <div className="flex items-start justify-between mb-2.5">
                    <svg viewBox="0 0 64 52" fill="none" className="w-10 h-8">
                      <path
                        d="M4 11C4 7.68629 6.68629 5 10 5H22.8C24.5 5 26.1 5.8 27.1 7.2L30 11H54C57.3137 11 60 13.6863 60 17V41C60 44.3137 57.3137 47 54 47H10C6.68629 47 4 44.3137 4 41V11Z"
                        fill={fill}
                        fillOpacity="0.82"
                      />
                      <path
                        d="M4 16H60V41C60 44.3137 57.3137 47 54 47H10C6.68629 47 4 44.3137 4 41V16Z"
                        fill={fill}
                      />
                    </svg>
                    <button
                      type="button"
                      aria-label="文件夹操作"
                      onClick={(e) => openActionSheet(e, 'folder', folder.id)}
                      className="size-7 -mr-1 -mt-1 rounded-full flex items-center justify-center text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                    >
                      <MoreHorizontal className="size-4" />
                    </button>
                  </div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {folder.name}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {count} 篇文档
                  </div>
                </div>
              );
            })}

            {visibleDocs.map((doc) => {
              const selected = selectedDocIds.includes(doc.id);
              const visual = resolveTagVisual(doc.colorTag ?? 'none', doc.customColor);
              return (
                <div
                  key={doc.id}
                  onClick={() => {
                    if (multiSelect) {
                      toggleSelectDoc(doc.id);
                    } else if (!isTrash) {
                      selectDocument(doc.id);
                    }
                  }}
                  className={`relative rounded-2xl border p-3.5 active:scale-[0.98] transition shadow-[0_1px_3px_rgba(15,23,42,0.04)] ${
                    selected
                      ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                      : 'border-slate-200/80 dark:border-slate-800 bg-[var(--app-bg)] dark:bg-slate-900/60'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2.5">
                    <div
                      className="size-9 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center"
                      style={visual.hasColor ? { borderTopColor: visual.hex, borderTopWidth: 3 } : undefined}
                    >
                      <FileText className="size-4 text-slate-500 dark:text-slate-400" />
                    </div>
                    {multiSelect ? (
                      selected ? (
                        <CheckSquare className="size-4 text-[var(--ui-accent)]" />
                      ) : (
                        <Square className="size-4 text-slate-300" />
                      )
                    ) : (
                      <button
                        type="button"
                        aria-label="文档操作"
                        onClick={(e) => openActionSheet(e, 'doc', doc.id)}
                        className="size-7 -mr-1 -mt-1 rounded-full flex items-center justify-center text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <MoreHorizontal className="size-4" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {doc.starred && <Star className="size-3 fill-amber-400 text-amber-400 shrink-0" />}
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {doc.title || '无标题文档'}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 truncate">
                    {formatMobileTime(doc.updatedAt)}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Clean Mobile List Mode (inspired by native note apps) */
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {visibleFolders.map((folder) => {
              const fill = resolveTagVisual(folder.colorTag ?? 'none', folder.customColor).folderFill;
              const updatedTs = getFolderUpdatedAt(folder);
              return (
                <div
                  key={folder.id}
                  onClick={() => setSidebarFilter(folder.id)}
                  className={`flex items-center gap-3.5 ${
                    compact ? 'py-2.5' : 'py-3.5'
                  } active:bg-slate-100/70 dark:active:bg-slate-800/50 -mx-2 px-2 rounded-xl transition`}
                >
                  <svg viewBox="0 0 64 52" fill="none" className="w-8 h-7 shrink-0">
                    <path
                      d="M4 11C4 7.68629 6.68629 5 10 5H22.8C24.5 5 26.1 5.8 27.1 7.2L30 11H54C57.3137 11 60 13.6863 60 17V41C60 44.3137 57.3137 47 54 47H10C6.68629 47 4 44.3137 4 41V11Z"
                      fill={fill}
                      fillOpacity="0.82"
                    />
                    <path
                      d="M4 16H60V41C60 44.3137 57.3137 47 54 47H10C6.68629 47 4 44.3137 4 41V16Z"
                      fill={fill}
                    />
                  </svg>

                  <div className="flex-1 min-w-0">
                    <div className="text-[15px] font-medium text-slate-900 dark:text-slate-100 truncate">
                      {folder.name}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 truncate">
                      编辑于 {formatMobileTime(updatedTs)}
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label="文件夹更多操作"
                    onClick={(e) => openActionSheet(e, 'folder', folder.id)}
                    className="size-9 rounded-full flex items-center justify-center text-slate-400 active:bg-slate-200/70 dark:active:bg-slate-700 shrink-0"
                  >
                    <MoreHorizontal className="size-4" />
                  </button>
                </div>
              );
            })}

            {visibleDocs.map((doc) => {
              const selected = selectedDocIds.includes(doc.id);
              const visual = resolveTagVisual(doc.colorTag ?? 'none', doc.customColor);
              return (
                <div
                  key={doc.id}
                  onClick={() => {
                    if (multiSelect) {
                      toggleSelectDoc(doc.id);
                    } else if (!isTrash) {
                      selectDocument(doc.id);
                    }
                  }}
                  className={`flex items-center gap-3.5 ${
                    compact ? 'py-2.5' : 'py-3.5'
                  } -mx-2 px-2 rounded-xl transition ${
                    selected
                      ? 'bg-[var(--ui-accent-soft)]'
                      : 'active:bg-slate-100/70 dark:active:bg-slate-800/50'
                  }`}
                >
                  {multiSelect ? (
                    <div className="w-8 flex items-center justify-center shrink-0">
                      {selected ? (
                        <CheckSquare className="size-5 text-[var(--ui-accent)]" />
                      ) : (
                        <Square className="size-5 text-slate-300 dark:text-slate-600" />
                      )}
                    </div>
                  ) : (
                    <div
                      className="w-8 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 flex items-center justify-center shrink-0"
                      style={visual.hasColor ? { borderTopColor: visual.hex, borderTopWidth: 3 } : undefined}
                    >
                      <FileText className="size-4 text-slate-400 dark:text-slate-500" />
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {doc.starred && <Star className="size-3.5 fill-amber-400 text-amber-400 shrink-0" />}
                      <span className="text-[15px] font-medium text-slate-900 dark:text-slate-100 truncate">
                        {doc.title || '无标题文档'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 truncate">
                      编辑于 {formatMobileTime(doc.updatedAt)}
                    </div>
                  </div>

                  {!multiSelect && (
                    <button
                      type="button"
                      aria-label="文档更多操作"
                      onClick={(e) => openActionSheet(e, 'doc', doc.id)}
                      className="size-9 rounded-full flex items-center justify-center text-slate-400 active:bg-slate-200/70 dark:active:bg-slate-700 shrink-0"
                    >
                      <MoreHorizontal className="size-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mobile Item Action Sheet (Block + Row structured UI, pure dim backdrop without blur) */}
      {actionItem &&
        (activeDocForSheet || activeFolderForSheet) &&
        createPortal(
          <div
            data-floating-panel="true"
            onClick={closeSheet}
            className="fixed inset-0 z-[130] flex flex-col justify-end bg-slate-900/45"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 18px)' }}
              className="w-full rounded-t-3xl bg-[var(--app-bg)] border-t border-slate-200/80 dark:border-slate-700/80 shadow-2xl px-4 pt-3 animate-sheet-up"
            >
              <div className="mx-auto w-10 h-1 rounded-full bg-slate-300/80 dark:bg-slate-600/80 mb-3" />

              <div className="flex items-center justify-between mb-3.5 px-1">
                <div className="flex items-center gap-2 min-w-0 pr-3">
                  {sheetSubMode !== 'menu' && (
                    <button
                      type="button"
                      aria-label="返回"
                      onClick={() => setSheetSubMode('menu')}
                      className="size-8 -ml-1 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0"
                    >
                      <ArrowLeft className="size-4" />
                    </button>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {sheetSubMode === 'rename'
                        ? activeDocForSheet
                          ? '重命名文档'
                          : '重命名文件夹'
                        : sheetSubMode === 'move'
                        ? '移动到文件夹'
                        : sheetSubMode === 'category'
                        ? '设置分类标签'
                        : activeDocForSheet
                        ? activeDocForSheet.title || '无标题文档'
                        : activeFolderForSheet?.name}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {activeDocForSheet
                        ? `编辑于 ${formatMobileTime(activeDocForSheet.updatedAt)}`
                        : `${getFolderDocCount(activeFolderForSheet!.id)} 篇文档`}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="关闭操作面板"
                  onClick={closeSheet}
                  className="size-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0"
                >
                  <X className="size-4" />
                </button>
              </div>

              {sheetSubMode === 'menu' && activeDocForSheet && (
                <div className="space-y-3 text-sm">
                  {isTrash ? (
                    <div className="rounded-2xl border border-slate-200/75 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/45 divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          restoreDocument(activeDocForSheet.id);
                          flash('已恢复文档');
                          closeSheet();
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3.5 text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <RotateCcw className="size-4 text-emerald-500" /> 恢复到我的文档
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = activeDocForSheet.id;
                          const targetTitle = activeDocForSheet.title || '无标题文档';
                          closeSheet();
                          setConfirmState({
                            title: `永久删除《${targetTitle}》？`,
                            description: '永久删除后无法恢复。',
                            confirmLabel: '永久删除',
                            onConfirm: () => {
                              permanentlyDeleteDocument(targetId);
                              setConfirmState(null);
                              flash('已永久删除');
                            },
                          });
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3.5 text-rose-600 dark:text-rose-400 active:bg-rose-50 dark:active:bg-rose-950/30"
                      >
                        <Trash2 className="size-4" /> 永久删除
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Top Block Grid: High-frequency quick actions */}
                      <div className="grid grid-cols-4 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRenameText(activeDocForSheet.title);
                            setSheetSubMode('rename');
                          }}
                          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200/75 dark:border-slate-700/75 bg-slate-50/85 dark:bg-slate-800/65 py-3 px-1 active:scale-95 transition"
                        >
                          <Pencil className="size-[18px] text-slate-700 dark:text-slate-200" />
                          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            重命名
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSheetSubMode('move')}
                          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200/75 dark:border-slate-700/75 bg-slate-50/85 dark:bg-slate-800/65 py-3 px-1 active:scale-95 transition"
                        >
                          <FolderInput className="size-[18px] text-slate-700 dark:text-slate-200" />
                          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            移动
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            toggleStarDocument(activeDocForSheet.id);
                            flash(activeDocForSheet.starred ? '已取消收藏' : '已添加到收藏');
                            closeSheet();
                          }}
                          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200/75 dark:border-slate-700/75 bg-slate-50/85 dark:bg-slate-800/65 py-3 px-1 active:scale-95 transition"
                        >
                          <Star
                            className={`size-[18px] ${
                              activeDocForSheet.starred
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-700 dark:text-slate-200'
                            }`}
                          />
                          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {activeDocForSheet.starred ? '已收藏' : '收藏'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            duplicateDocument(activeDocForSheet.id);
                            flash('已创建文档副本');
                            closeSheet();
                          }}
                          className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200/75 dark:border-slate-700/75 bg-slate-50/85 dark:bg-slate-800/65 py-3 px-1 active:scale-95 transition"
                        >
                          <Copy className="size-[18px] text-slate-700 dark:text-slate-200" />
                          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            复制副本
                          </span>
                        </button>
                      </div>

                      {/* Middle Row Group: Structured settings & actions */}
                      <div className="rounded-2xl border border-slate-200/75 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/45 divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => {
                            setViewMode('mindmap');
                            selectDocument(activeDocForSheet.id);
                            closeSheet();
                          }}
                          className="w-full flex items-center justify-between px-4 py-3 text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                        >
                          <span className="flex items-center gap-3">
                            <Network className="size-4 text-[var(--ui-accent)]" />
                            <span>以思维导图打开</span>
                          </span>
                          <ChevronRight className="size-4 text-slate-400" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSheetSubMode('category')}
                          className="w-full flex items-center justify-between px-4 py-3 text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                        >
                          <span className="flex items-center gap-3">
                            <Tag className="size-4 text-slate-500 dark:text-slate-400" />
                            <span>设置分类标签</span>
                          </span>
                          <span className="flex items-center gap-1.5">
                            {activeDocForSheet.category && (
                              <span className="text-xs text-[var(--ui-accent-text)] bg-[var(--ui-accent-soft)] px-2 py-0.5 rounded-full">
                                {activeDocForSheet.category}
                              </span>
                            )}
                            <ChevronRight className="size-4 text-slate-400" />
                          </span>
                        </button>
                        <div className="flex items-center justify-between px-4 py-2.5 text-slate-700 dark:text-slate-200">
                          <span className="flex items-center gap-3">
                            <Palette className="size-4 text-slate-500 dark:text-slate-400" />
                            <span>文档色标</span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            {MORANDI_TAG_COLORS.slice(0, 6).map((meta) => {
                              const active = !activeDocForSheet.customColor && (activeDocForSheet.colorTag ?? 'none') === meta.id;
                              return (
                                <button
                                  key={meta.id}
                                  type="button"
                                  aria-label={`色标：${meta.label}`}
                                  onClick={() => {
                                    updateDocumentPatch(activeDocForSheet.id, { colorTag: meta.id, customColor: undefined });
                                    flash(meta.id === 'none' ? '已清除色标' : `已设为${meta.label}`);
                                  }}
                                  style={{ backgroundColor: meta.hex }}
                                  className={`size-5 rounded-full transition ${
                                    active ? 'ring-2 ring-slate-700 dark:ring-slate-200 ring-offset-1 dark:ring-offset-slate-900 scale-110' : 'opacity-80'
                                  }`}
                                />
                              );
                            })}
                            <label
                              aria-label="自定义文档色标颜色"
                              title="自定义取色"
                              style={{
                                background: activeDocForSheet.customColor
                                  ? activeDocForSheet.customColor
                                  : 'conic-gradient(from 0deg, #e07a7a, #e2b86b, #7ab58d, #6b9ec9, #9c7ec9, #e07a7a)',
                              }}
                              className={`relative size-5 rounded-full cursor-pointer transition flex items-center justify-center ${
                                activeDocForSheet.customColor
                                  ? 'ring-2 ring-slate-700 dark:ring-slate-200 ring-offset-1 dark:ring-offset-slate-900 scale-110'
                                  : 'opacity-90'
                              }`}
                            >
                              <input
                                type="color"
                                value={activeDocForSheet.customColor || '#637d96'}
                                onChange={(e) => {
                                  updateDocumentPatch(activeDocForSheet.id, {
                                    colorTag: 'none',
                                    customColor: e.target.value,
                                  });
                                }}
                                className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                              />
                            </label>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShareDocId(activeDocForSheet.id);
                            closeSheet();
                          }}
                          className="w-full flex items-center justify-between px-4 py-3 text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                        >
                          <span className="flex items-center gap-3">
                            <Share2 className="size-4 text-slate-500 dark:text-slate-400" />
                            <span>分享与导出</span>
                          </span>
                          <ChevronRight className="size-4 text-slate-400" />
                        </button>
                      </div>

                      {/* Danger Row */}
                      <button
                        type="button"
                        onClick={() => {
                          softDeleteDocument(activeDocForSheet.id);
                          flash('已移入回收站');
                          closeSheet();
                        }}
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl border border-rose-200/70 dark:border-rose-900/50 bg-rose-50/60 dark:bg-rose-950/25 text-rose-600 dark:text-rose-400 font-medium active:bg-rose-100/70 dark:active:bg-rose-950/40"
                      >
                        <Trash2 className="size-4" /> 移入回收站
                      </button>
                    </>
                  )}
                </div>
              )}

              {sheetSubMode === 'menu' && activeFolderForSheet && (
                <div className="space-y-3 text-sm">
                  {/* Top Block Grid: Folder quick actions */}
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRenameText(activeFolderForSheet.name);
                        setSheetSubMode('rename');
                      }}
                      className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200/75 dark:border-slate-700/75 bg-slate-50/85 dark:bg-slate-800/65 py-3 px-1 active:scale-95 transition"
                    >
                      <Pencil className="size-[18px] text-slate-700 dark:text-slate-200" />
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        重命名
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSheetSubMode('move')}
                      className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200/75 dark:border-slate-700/75 bg-slate-50/85 dark:bg-slate-800/65 py-3 px-1 active:scale-95 transition"
                    >
                      <FolderInput className="size-[18px] text-slate-700 dark:text-slate-200" />
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        移动
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        createDocument('', activeFolderForSheet.id, undefined, false);
                        flash(`已在「${activeFolderForSheet.name}」内新建文档`);
                        closeSheet();
                      }}
                      className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200/75 dark:border-slate-700/75 bg-slate-50/85 dark:bg-slate-800/65 py-3 px-1 active:scale-95 transition"
                    >
                      <FilePlus2 className="size-[18px] text-[var(--ui-accent)]" />
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        新建文档
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        createFolder('新建子文件夹', activeFolderForSheet.id);
                        flash(`已在「${activeFolderForSheet.name}」内新建子文件夹`);
                        closeSheet();
                      }}
                      className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-slate-200/75 dark:border-slate-700/75 bg-slate-50/85 dark:bg-slate-800/65 py-3 px-1 active:scale-95 transition"
                    >
                      <FolderPlus className="size-[18px] text-slate-700 dark:text-slate-200" />
                      <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                        子文件夹
                      </span>
                    </button>
                  </div>

                  {/* Middle Row Group: Folder attributes */}
                  <div className="rounded-2xl border border-slate-200/75 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/45 divide-y divide-slate-200/60 dark:divide-slate-800 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setSheetSubMode('category')}
                      className="w-full flex items-center justify-between px-4 py-3 text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                    >
                      <span className="flex items-center gap-3">
                        <Tag className="size-4 text-slate-500 dark:text-slate-400" />
                        <span>设置文件夹分类</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        {activeFolderForSheet.category && (
                          <span className="text-xs text-[var(--ui-accent-text)] bg-[var(--ui-accent-soft)] px-2 py-0.5 rounded-full">
                            {activeFolderForSheet.category}
                          </span>
                        )}
                        <ChevronRight className="size-4 text-slate-400" />
                      </span>
                    </button>
                    <div className="flex items-center justify-between px-4 py-2.5 text-slate-700 dark:text-slate-200">
                      <span className="flex items-center gap-3">
                        <Palette className="size-4 text-slate-500 dark:text-slate-400" />
                        <span>文件夹配色</span>
                      </span>
                      <div className="flex items-center gap-1.5">
                        {MORANDI_TAG_COLORS.slice(0, 6).map((meta) => {
                          const active = !activeFolderForSheet.customColor && (activeFolderForSheet.colorTag ?? 'none') === meta.id;
                          return (
                            <button
                              key={meta.id}
                              type="button"
                              aria-label={`文件夹颜色：${meta.label}`}
                              onClick={() => {
                                updateFolderPatch(activeFolderForSheet.id, { colorTag: meta.id, customColor: undefined });
                                flash(meta.id === 'none' ? '已恢复默认配色' : `已设为${meta.label}`);
                              }}
                              style={{ backgroundColor: meta.hex }}
                              className={`size-5 rounded-full transition ${
                                active ? 'ring-2 ring-slate-700 dark:ring-slate-200 ring-offset-1 dark:ring-offset-slate-900 scale-110' : 'opacity-80'
                              }`}
                            />
                          );
                        })}
                        <label
                          aria-label="自定义文件夹颜色"
                          title="自定义取色"
                          style={{
                            background: activeFolderForSheet.customColor
                              ? activeFolderForSheet.customColor
                              : 'conic-gradient(from 0deg, #e07a7a, #e2b86b, #7ab58d, #6b9ec9, #9c7ec9, #e07a7a)',
                          }}
                          className={`relative size-5 rounded-full cursor-pointer transition flex items-center justify-center ${
                            activeFolderForSheet.customColor
                              ? 'ring-2 ring-slate-700 dark:ring-slate-200 ring-offset-1 dark:ring-offset-slate-900 scale-110'
                              : 'opacity-90'
                          }`}
                        >
                          <input
                            type="color"
                            value={activeFolderForSheet.customColor || '#637d96'}
                            onChange={(e) => {
                              updateFolderPatch(activeFolderForSheet.id, {
                                colorTag: 'none',
                                customColor: e.target.value,
                              });
                            }}
                            className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Danger Row */}
                  <button
                    type="button"
                    onClick={() => {
                      const fid = activeFolderForSheet.id;
                      const fname = activeFolderForSheet.name;
                      closeSheet();
                      setConfirmState({
                        title: `删除文件夹「${fname}」？`,
                        description: '文件夹内的文档将保留并移至根目录。',
                        confirmLabel: '删除文件夹',
                        onConfirm: () => {
                          deleteFolder(fid);
                          setConfirmState(null);
                          flash('已删除文件夹');
                        },
                      });
                    }}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl border border-rose-200/70 dark:border-rose-900/50 bg-rose-50/60 dark:bg-rose-950/25 text-rose-600 dark:text-rose-400 font-medium active:bg-rose-100/70 dark:active:bg-rose-950/40"
                  >
                    <Trash2 className="size-4" /> 删除文件夹
                  </button>
                </div>
              )}

              {sheetSubMode === 'rename' && (
                <div className="space-y-3 pb-1">
                  <input
                    type="text"
                    autoFocus
                    value={renameText}
                    onChange={(e) => setRenameText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      if (e.key === 'Enter') {
                        const trimmed = renameText.trim();
                        if (trimmed) {
                          if (activeDocForSheet) renameDocument(activeDocForSheet.id, trimmed);
                          if (activeFolderForSheet) renameFolder(activeFolderForSheet.id, trimmed);
                          flash('已重命名');
                        }
                        closeSheet();
                      }
                    }}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-[15px] text-slate-900 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = renameText.trim();
                      if (trimmed) {
                        if (activeDocForSheet) renameDocument(activeDocForSheet.id, trimmed);
                        if (activeFolderForSheet) renameFolder(activeFolderForSheet.id, trimmed);
                        flash('已重命名');
                      }
                      closeSheet();
                    }}
                    className="w-full py-3 rounded-2xl bg-[var(--ui-accent)] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Check className="size-4" /> 保存名称
                  </button>
                </div>
              )}

              {sheetSubMode === 'category' && (activeDocForSheet || activeFolderForSheet) && (
                <div className="max-h-64 overflow-y-auto space-y-1 text-sm pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeDocForSheet) updateDocumentPatch(activeDocForSheet.id, { category: undefined });
                      if (activeFolderForSheet) categorizeFolder(activeFolderForSheet.id, '');
                      flash('已清除分类标签');
                      closeSheet();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-slate-500 dark:text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                  >
                    <span>无分类</span>
                    {!(activeDocForSheet?.category || activeFolderForSheet?.category) && (
                      <Check className="size-4 text-[var(--ui-accent)]" />
                    )}
                  </button>
                  {categories.map((cat) => {
                    const currentCat = activeDocForSheet?.category || activeFolderForSheet?.category;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          if (activeDocForSheet) updateDocumentPatch(activeDocForSheet.id, { category: cat });
                          if (activeFolderForSheet) categorizeFolder(activeFolderForSheet.id, cat);
                          flash(`已归入「${cat}」`);
                          closeSheet();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span className="truncate">{cat}</span>
                        {currentCat === cat && <Check className="size-4 text-[var(--ui-accent)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {sheetSubMode === 'move' && (activeDocForSheet || activeFolderForSheet) && (() => {
                // Prevent moving a folder into itself or any of its descendants
                const forbiddenIds = new Set<string>();
                if (activeFolderForSheet) {
                  const stack = [activeFolderForSheet.id];
                  while (stack.length > 0) {
                    const cur = stack.pop()!;
                    forbiddenIds.add(cur);
                    folders.forEach((f) => {
                      if (f.parentId === cur && !forbiddenIds.has(f.id)) stack.push(f.id);
                    });
                  }
                }
                const targetFolders = folders.filter((f) => !forbiddenIds.has(f.id));
                const currentParentId = activeDocForSheet
                  ? activeDocForSheet.folderId ?? null
                  : activeFolderForSheet?.parentId ?? null;

                return (
                  <div className="max-h-64 overflow-y-auto space-y-1 text-sm pb-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (activeDocForSheet) moveDocumentToFolder(activeDocForSheet.id, null);
                        if (activeFolderForSheet) moveFolderToParent(activeFolderForSheet.id, null);
                        flash('已移至根目录');
                        closeSheet();
                      }}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                    >
                      <span>根目录（我的文档）</span>
                      {!currentParentId && <Check className="size-4 text-[var(--ui-accent)]" />}
                    </button>
                    {targetFolders.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          if (activeDocForSheet) moveDocumentToFolder(activeDocForSheet.id, f.id);
                          if (activeFolderForSheet) moveFolderToParent(activeFolderForSheet.id, f.id);
                          flash(`已移至「${f.name}」`);
                          closeSheet();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-slate-700 dark:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
                      >
                        <span className="truncate">{f.name}</span>
                        {currentParentId === f.id && (
                          <Check className="size-4 text-[var(--ui-accent)] shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>,
          document.body
        )}

      {/* Mobile Category Tag Manager Bottom Sheet (pure dim backdrop without blur) */}
      {catManagerOpen &&
        createPortal(
          <div
            data-floating-panel="true"
            onClick={() => {
              setCatManagerOpen(false);
              setEditingCat(null);
            }}
            className="fixed inset-0 z-[130] flex flex-col justify-end bg-slate-900/45"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 18px)' }}
              className="w-full md:max-w-lg md:mx-auto md:mb-6 rounded-t-3xl md:rounded-3xl bg-[var(--app-bg)] border-t md:border border-slate-200/80 dark:border-slate-700/80 shadow-2xl px-5 pt-3 space-y-4 animate-sheet-up text-xs"
            >
              <div className="mx-auto w-10 h-1 rounded-full bg-slate-300/80 dark:bg-slate-600/80" />
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-slate-900 dark:text-slate-100">管理分类标签</span>
                <button
                  type="button"
                  onClick={() => {
                    setCatManagerOpen(false);
                    setEditingCat(null);
                  }}
                  className="size-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Add New Category */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCatInput}
                  onChange={(e) => setNewCatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newCatInput.trim()) {
                      addCategory(newCatInput.trim());
                      setNewCatInput('');
                      flash('已新建分类标签');
                    }
                  }}
                  placeholder="输入新分类名称..."
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)]"
                />
                <button
                  type="button"
                  disabled={!newCatInput.trim()}
                  onClick={() => {
                    if (!newCatInput.trim()) return;
                    addCategory(newCatInput.trim());
                    setNewCatInput('');
                    flash('已新建分类标签');
                  }}
                  className="mobile-spring-btn h-10 px-4 rounded-xl bg-[var(--ui-accent)] text-white text-xs font-semibold disabled:opacity-40 shrink-0"
                >
                  + 添加
                </button>
              </div>

              {/* Category List */}
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                {categories.length === 0 ? (
                  <div className="py-6 text-center text-slate-400">暂无自定义分类标签</div>
                ) : (
                  categories.map((cat) => {
                    const isEditing = editingCat?.orig === cat;
                    const count = documents.filter((d) => !d.deleted && d.category === cat).length;
                    return (
                      <div key={cat} className="flex items-center justify-between gap-2 py-2.5">
                        {isEditing ? (
                          <div className="flex-1 flex items-center gap-1.5">
                            <input
                              autoFocus
                              value={editingCat.text}
                              onChange={(e) => setEditingCat({ orig: cat, text: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  const next = editingCat.text.trim();
                                  if (next && next !== cat) {
                                    renameCategory(cat, next);
                                    if (activeCategory === cat) setActiveCategory(next);
                                    flash('已重命名标签');
                                  }
                                  setEditingCat(null);
                                }
                              }}
                              className="flex-1 rounded-lg border border-[var(--ui-accent)] bg-white dark:bg-slate-800 px-2.5 py-1.5 text-sm outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = editingCat.text.trim();
                                if (next && next !== cat) {
                                  renameCategory(cat, next);
                                  if (activeCategory === cat) setActiveCategory(next);
                                  flash('已重命名标签');
                                }
                                setEditingCat(null);
                              }}
                              className="p-2 rounded-lg bg-[var(--ui-accent)] text-white"
                            >
                              <Check className="size-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2 min-w-0">
                              <Tag className="size-3.5 text-slate-400 shrink-0" />
                              <span className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                                {cat}
                              </span>
                              <span className="text-[11px] text-slate-400">({count})</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label="重命名标签"
                                onClick={() => setEditingCat({ orig: cat, text: cat })}
                                className="p-2 rounded-lg text-slate-400 active:bg-slate-100 dark:active:bg-slate-800"
                              >
                                <Pencil className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="删除标签"
                                onClick={() => {
                                  if (activeCategory === cat) setActiveCategory('全部');
                                  deleteCategory(cat);
                                  flash(`已删除标签「${cat}」`);
                                }}
                                className="p-2 rounded-lg text-rose-500 active:bg-rose-50 dark:active:bg-rose-950/30"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => confirmState?.onConfirm()}
      />
    </div>
  );
};
