import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Folder,
  FolderOpen,
  FolderPlus,
  Plus,
  Star,
  Trash2,
  Search,
  Settings,
  ChevronRight,
  ChevronDown,
  FileText,
  Sparkles,
  Kanban,
  StickyNote,
  ListTodo,
  Share2,
  LayoutTemplate,
  MoreHorizontal,
  FolderInput,
  Copy,
  Pencil,
  PanelRightOpen,
  Tag,
  Bot,
  Palette,
  ArrowUpDown,
  Upload,
  GitMerge,
  Disc3,
  KeyRound,
} from 'lucide-react';
import { FolderItem } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { useResizablePanel } from '../utils/useResizablePanel';
import { getTagColorsForScheme, getTagSchemeLabel, resolveTagVisual } from '../utils/colors';
import { AnchoredMenu } from './AnchoredMenu';
import { CloverAIIcon } from './CloverAIIcon';
import { createDocumentFromImport } from '../utils/importExport';
import { useIsMobile } from '../utils/platform';

export const Sidebar: React.FC = () => {
  const isMobile = useIsMobile();
  const sidebarPanel = useResizablePanel({
    storageKey: 'suiji-sidebar-width',
    defaultWidth: 240,
    minWidth: 190,
    maxWidth: 420,
    side: 'left',
    reserve: 520,
  });
  const {
    folders,
    documents,
    stickyNotes,
    categories,
    theme,
    settings,
    activeDocumentId,
    mainView,
    sidebarFilter,
    aiAssistantOpen,
    secretCodeUnlocked,
    setSidebarFilter,
    setMainView,
    setCommandPaletteOpen,
    setSettingsOpen,
    updateBadgeVisible,
    availableUpdate,
    setAiModalOpen,
    setAiAssistantOpen,
    setSidePreviewDocId,
    setShareDocId,
    selectDocument,
    createDocument,
    importDocument,
    importSharePackage,
    createFolder,
    renameFolder,
    updateFolderPatch,
    moveFolderToParent,
    reorderFolder,
    mergeFolders,
    categorizeFolder,
    deleteFolder,
    renameDocument,
    updateDocumentPatch,
    moveDocumentToFolder,
    reorderDocument,
    mergeDocuments,
    duplicateDocument,
    toggleStarDocument,
    softDeleteDocument,
    updateSettings,
  } = useWorkspaceStore();

  const isDark = theme === 'dark';
  const sortMode = settings.sidebarSortMode ?? 'manual';

  const treeScrollRef = useRef<HTMLDivElement>(null);
  const [addingFolder, setAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [dropTarget, setDropTarget] = useState<{
    kind: 'folder' | 'doc' | 'root';
    id: string;
    zone: 'before' | 'inside' | 'after';
  } | null>(null);

  // Context menu for both folders and documents (raw mouse coordinates -> AnchoredMenu clamps cleanly)
  const [contextMenu, setContextMenu] = useState<{
    kind: 'folder' | 'doc';
    id: string;
    x: number;
    y: number;
  } | null>(null);
  // Blank-area right-click / quick "+" creation menu
  const [blankMenu, setBlankMenu] = useState<{ x: number; y: number } | null>(null);
  const [moveSubmenuOpen, setMoveSubmenuOpen] = useState(false);
  const [mergeSubmenuOpen, setMergeSubmenuOpen] = useState(false);
  const [catSubmenuOpen, setCatSubmenuOpen] = useState(false);

  // Inline rename state
  const [renaming, setRenaming] = useState<{ kind: 'folder' | 'doc'; id: string; text: string } | null>(null);

  const activeDocs = documents.filter((d) => !d.deleted);
  const trashedDocs = documents.filter((d) => d.deleted);
  const passwordCount = useWorkspaceStore((s) => s.passwordEntries.length);
  const pendingTodoCount = useWorkspaceStore(
    (s) => s.todoItems.filter((t) => (t.status ? t.status === 'todo' : !t.completed)).length
  );

  const sortFoldersList = (list: FolderItem[]) => {
    const arr = [...list];
    if (sortMode === 'name-asc') return arr.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    if (sortMode === 'name-desc') return arr.sort((a, b) => b.name.localeCompare(a.name, 'zh-CN'));
    if (sortMode === 'created' || sortMode === 'updated') return arr.sort((a, b) => b.createdAt - a.createdAt);
    return arr.sort(
      (a, b) =>
        (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
        b.createdAt - a.createdAt
    );
  };

  const sortDocsList = (list: typeof activeDocs) => {
    const arr = [...list];
    if (sortMode === 'name-asc') return arr.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'));
    if (sortMode === 'name-desc') return arr.sort((a, b) => b.title.localeCompare(a.title, 'zh-CN'));
    if (sortMode === 'created') return arr.sort((a, b) => b.createdAt - a.createdAt);
    if (sortMode === 'updated') return arr.sort((a, b) => b.updatedAt - a.updatedAt);
    return arr.sort(
      (a, b) =>
        (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
        b.updatedAt - a.updatedAt
    );
  };

  const rootDocs = sortDocsList(activeDocs.filter((d) => !d.folderId));
  const projectCount = activeDocs.filter((d) => d.projectStatus && d.projectStatus !== 'none').length;

  const activeDoc = activeDocs.find((d) => d.id === activeDocumentId);
  const activeDocFolderId = mainView === 'editor' ? activeDoc?.folderId ?? null : null;

  const foldersRef = useRef(folders);
  foldersRef.current = folders;
  const lastAutoScrollKeyRef = useRef<string | null>(null);
  const pendingScrollTargetRef = useRef<{ kind: 'doc' | 'folder'; id: string; folderId: string | null } | null>(null);

  // Automatically expand the folder chain containing the active document ONLY when active doc / its folder changes
  useEffect(() => {
    if (!activeDocFolderId) return;
    const toExpand: Record<string, boolean> = {};
    let cur: string | null = activeDocFolderId;
    const allFolders = foldersRef.current;
    while (cur) {
      toExpand[cur] = true;
      cur = allFolders.find((f) => f.id === cur)?.parentId ?? null;
    }
    setExpandedFolders((prev) => {
      for (const k of Object.keys(toExpand)) {
        if (!prev[k]) return { ...prev, ...toExpand };
      }
      return prev;
    });
  }, [activeDocumentId, activeDocFolderId]);

  // Queue an auto-scroll ONLY when the selected document / folder / mainView actually changes
  useEffect(() => {
    let key: string | null = null;
    let target: { kind: 'doc' | 'folder'; id: string; folderId: string | null } | null = null;
    if (mainView === 'editor' && activeDocumentId) {
      key = `doc:${activeDocumentId}`;
      target = { kind: 'doc', id: activeDocumentId, folderId: activeDocFolderId };
    } else if (
      mainView === 'home' &&
      sidebarFilter &&
      !['all', 'recent', 'starred', 'trash'].includes(sidebarFilter)
    ) {
      key = `folder:${sidebarFilter}`;
      target = { kind: 'folder', id: sidebarFilter, folderId: null };
    }
    if (key !== lastAutoScrollKeyRef.current) {
      lastAutoScrollKeyRef.current = key;
      pendingScrollTargetRef.current = target;
    }
  }, [activeDocumentId, activeDocFolderId, sidebarFilter, mainView]);

  // Run the queued auto-scroll once the target element is mounted, then clear it so
  // expanding/collapsing other folders never snaps the sidebar back to the active document.
  useEffect(() => {
    const target = pendingScrollTargetRef.current;
    if (!target) return;
    const timer = setTimeout(() => {
      const container = treeScrollRef.current;
      if (!container) return;
      const selector =
        target.kind === 'doc'
          ? `[data-sidebar-doc-id="${CSS.escape(target.id)}"]`
          : `[data-sidebar-folder-id="${CSS.escape(target.id)}"]`;
      const el = container.querySelector<HTMLElement>(selector);
      if (el) {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        pendingScrollTargetRef.current = null;
      } else if (!target.folderId || expandedFolders[target.folderId]) {
        // Parent is already expanded (or root) and element still absent: don't linger
        pendingScrollTargetRef.current = null;
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [activeDocumentId, sidebarFilter, mainView, expandedFolders]);

  const openCategory = (filter: string) => {
    setSidebarFilter(filter);
  };

  const handleCreateDoc = (folderId?: string | null) => {
    const targetFolder =
      folderId !== undefined
        ? folderId
        : sidebarFilter !== 'all' &&
          sidebarFilter !== 'root' &&
          sidebarFilter !== 'recent' &&
          sidebarFilter !== 'starred' &&
          sidebarFilter !== 'trash' &&
          folders.some((f) => f.id === sidebarFilter)
        ? sidebarFilter
        : null;
    createDocument('', targetFolder);
  };

  const handleCreateFolder = () => {
    if (newFolderName.trim()) {
      const id = createFolder(newFolderName.trim());
      setSidebarFilter(id);
    }
    setNewFolderName('');
    setAddingFolder(false);
  };

  const handleImportFile = async () => {
    const targetFolder =
      sidebarFilter !== 'all' &&
      sidebarFilter !== 'root' &&
      sidebarFilter !== 'recent' &&
      sidebarFilter !== 'starred' &&
      sidebarFilter !== 'trash'
        ? sidebarFilter
        : null;
    if (window.electronAPI?.importFile) {
      const res = await window.electronAPI.importFile();
      if (res.ok && res.content && res.fileName) {
        if (res.ext === '.suiji' || res.ext === '.json') {
          try {
            const parsed = JSON.parse(res.content);
            if (parsed && parsed.kind === 'suiji-share-v1' && Array.isArray(parsed.documents)) {
              importSharePackage(parsed.folders ?? [], parsed.documents, targetFolder);
              return;
            }
          } catch {
            // fall through
          }
        }
        importDocument(createDocumentFromImport(res.fileName, res.ext ?? '.md', res.content, targetFolder));
      }
    }
  };

  const openMenuAt = (e: React.MouseEvent, kind: 'folder' | 'doc', id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setMoveSubmenuOpen(false);
    setMergeSubmenuOpen(false);
    setCatSubmenuOpen(false);
    setBlankMenu(null);
    setContextMenu({ kind, id, x: e.clientX, y: e.clientY });
  };

  const cycleSortMode = () => {
    const order: Array<'manual' | 'name-asc' | 'name-desc' | 'updated' | 'created'> = [
      'manual',
      'name-asc',
      'name-desc',
      'updated',
      'created',
    ];
    const next = order[(order.indexOf(sortMode) + 1) % order.length];
    updateSettings({ sidebarSortMode: next });
  };

  const sortModeLabel: Record<string, string> = {
    manual: '自由排序',
    'name-asc': 'A→Z',
    'name-desc': 'Z→A',
    updated: '最近更新',
    created: '创建时间',
  };

  const menuFolder = contextMenu?.kind === 'folder' ? folders.find((f) => f.id === contextMenu.id) : null;
  const menuDoc = contextMenu?.kind === 'doc' ? activeDocs.find((d) => d.id === contextMenu.id) : null;

  // Theme-adaptive sidebar active highlight (follows current palette or custom sidebarHighlight!)
  const activeRowClass =
    'bg-[var(--ui-sidebar-active-bg)] text-[var(--ui-sidebar-active-text)] ring-1 ring-inset ring-[var(--ui-sidebar-active-border)] font-semibold';
  const inactiveHoverClass =
    'text-slate-600 dark:text-slate-300 hover:bg-slate-200/85 dark:hover:bg-slate-700/75';

  const renderDocRow = (doc: typeof activeDocs[number], indented: boolean) => {
    const visual = resolveTagVisual(doc.colorTag, doc.customColor, isDark);
    const isActive = mainView === 'editor' && activeDocumentId === doc.id;
    const isRenamingThis = renaming?.kind === 'doc' && renaming.id === doc.id;

    const isDocDropBefore =
      dropTarget?.kind === 'doc' && dropTarget.id === doc.id && dropTarget.zone === 'before';
    const isDocDropInside =
      dropTarget?.kind === 'doc' && dropTarget.id === doc.id && dropTarget.zone === 'inside';
    const isDocDropAfter =
      dropTarget?.kind === 'doc' && dropTarget.id === doc.id && dropTarget.zone === 'after';

    return (
      <div
        key={doc.id}
        data-sidebar-doc-id={doc.id}
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.setData('text/plain', doc.id);
          e.dataTransfer.setData('application/x-mubu-doc', doc.id);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = (e.clientY - rect.top) / Math.max(1, rect.height);
          const zone: 'before' | 'inside' | 'after' =
            ratio < 0.28 ? 'before' : ratio > 0.72 ? 'after' : 'inside';
          setDropTarget({ kind: 'doc', id: doc.id, zone });
        }}
        onDragLeave={() => setDropTarget((cur) => (cur?.kind === 'doc' && cur.id === doc.id ? null : cur))}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const draggedDocId =
            e.dataTransfer.getData('application/x-mubu-doc') || e.dataTransfer.getData('text/plain');
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = (e.clientY - rect.top) / Math.max(1, rect.height);
          const zone: 'before' | 'inside' | 'after' =
            ratio < 0.28 ? 'before' : ratio > 0.72 ? 'after' : 'inside';
          setDropTarget(null);
          if (draggedDocId && draggedDocId !== doc.id) {
            if (zone === 'inside') {
              mergeDocuments(draggedDocId, doc.id);
            } else {
              reorderDocument(draggedDocId, doc.id, zone);
            }
          }
        }}
        onContextMenu={(e) => openMenuAt(e, 'doc', doc.id)}
        onClick={() => !isRenamingThis && selectDocument(doc.id)}
        style={
          !isActive && visual.hasColor
            ? { backgroundColor: visual.bg, color: visual.text }
            : undefined
        }
        title={isDocDropInside ? '松手可将拖入文档合并到此文档末尾' : undefined}
        className={`relative group flex items-center justify-between ${
          isMobile ? 'rounded-xl px-3 py-2 text-[14px]' : 'rounded-lg px-2 py-1 text-xs'
        } cursor-pointer transition ${
          indented ? '' : 'mt-0.5'
        } ${
          isDocDropBefore
            ? 'border-t-2 border-[var(--ui-accent)]'
            : isDocDropAfter
            ? 'border-b-2 border-[var(--ui-accent)]'
            : isDocDropInside
            ? 'ring-2 ring-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
            : ''
        } ${isActive ? activeRowClass : visual.hasColor ? 'font-medium' : inactiveHoverClass}`}
      >
        <div className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-1.5'} min-w-0 flex-1`}>
          <FileText
            className={`${isMobile ? 'w-4 h-4' : 'w-3.5 h-3.5'} shrink-0`}
            style={{
              color: isActive ? undefined : visual.hasColor ? visual.hex : undefined,
            }}
          />
          {isRenamingThis ? (
            <input
              autoFocus
              value={renaming.text}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setRenaming({ ...renaming, text: e.target.value })}
              onBlur={() => {
                if (renaming.text.trim()) renameDocument(doc.id, renaming.text.trim());
                setRenaming(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (renaming.text.trim()) renameDocument(doc.id, renaming.text.trim());
                  setRenaming(null);
                }
                if (e.key === 'Escape') setRenaming(null);
              }}
              className="flex-1 bg-white dark:bg-slate-900 rounded border border-neutral-400 px-1 py-0.5 text-xs outline-none text-slate-900 dark:text-slate-100"
            />
          ) : (
            <span className="truncate" data-no-i18n={doc.title ? 'true' : undefined}>{doc.title || '无标题文档'}</span>
          )}
          {isActive && visual.hasColor && (
            <span
              className="w-2 h-2 rounded-full shrink-0 ring-1 ring-white/50"
              style={{ backgroundColor: visual.hex }}
            />
          )}
        </div>

        <button
          type="button"
          onClick={(e) => openMenuAt(e, 'doc', doc.id)}
          title="颜色 / 分类 / 移动 / 重命名 / 删除"
          className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-black/15 dark:hover:bg-white/15 shrink-0"
        >
          <MoreHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  const renderFolderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const childFolders = sortFoldersList(folders.filter((f) => (f.parentId ?? null) === parentId));
    return childFolders.map((folder: FolderItem) => {
      const folderDocs = sortDocsList(activeDocs.filter((d) => d.folderId === folder.id));
      const subFolders = sortFoldersList(folders.filter((f) => f.parentId === folder.id));
      const isExpanded = !!expandedFolders[folder.id];
      const isDirectSelected = mainView === 'home' && sidebarFilter === folder.id;
      const containsActiveDoc = activeDocFolderId === folder.id;
      const isSelected = isDirectSelected || containsActiveDoc;
      const visual = resolveTagVisual(folder.colorTag, folder.customColor, isDark);
      const isRenamingThis = renaming?.kind === 'folder' && renaming.id === folder.id;
      const isDropBefore =
        dropTarget?.kind === 'folder' && dropTarget.id === folder.id && dropTarget.zone === 'before';
      const isDropInside =
        dropTarget?.kind === 'folder' && dropTarget.id === folder.id && dropTarget.zone === 'inside';
      const isDropAfter =
        dropTarget?.kind === 'folder' && dropTarget.id === folder.id && dropTarget.zone === 'after';

      return (
        <div key={folder.id} style={{ marginLeft: depth > 0 ? 12 : 0 }}>
          <div
            data-sidebar-folder-id={folder.id}
            draggable
            onDragStart={(e) => {
              e.stopPropagation();
              e.dataTransfer.setData('application/x-mubu-folder', folder.id);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientY - rect.top) / Math.max(1, rect.height);
              const isFolderDrag = e.dataTransfer.types.includes('application/x-mubu-folder');
              const zone: 'before' | 'inside' | 'after' = !isFolderDrag
                ? 'inside'
                : ratio < 0.25
                ? 'before'
                : ratio > 0.75
                ? 'after'
                : 'inside';
              setDropTarget({ kind: 'folder', id: folder.id, zone });
            }}
            onDragLeave={() => setDropTarget((cur) => (cur?.kind === 'folder' && cur.id === folder.id ? null : cur))}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientY - rect.top) / Math.max(1, rect.height);
              const draggedFolderId = e.dataTransfer.getData('application/x-mubu-folder');
              setDropTarget(null);
              if (draggedFolderId && draggedFolderId !== folder.id) {
                if (ratio < 0.25) {
                  reorderFolder(draggedFolderId, folder.id, 'before');
                } else if (ratio > 0.75) {
                  reorderFolder(draggedFolderId, folder.id, 'after');
                } else {
                  moveFolderToParent(draggedFolderId, folder.id);
                  setExpandedFolders((prev) => ({ ...prev, [folder.id]: true }));
                }
                return;
              }
              const multiDocsRaw = e.dataTransfer.getData('application/x-mubu-docs');
              if (multiDocsRaw) {
                try {
                  const ids: string[] = JSON.parse(multiDocsRaw);
                  if (Array.isArray(ids) && ids.length > 0) {
                    ids.forEach((id) => moveDocumentToFolder(id, folder.id));
                    setExpandedFolders((prev) => ({ ...prev, [folder.id]: true }));
                    return;
                  }
                } catch {
                  // ignore
                }
              }
              const docId =
                e.dataTransfer.getData('application/x-mubu-doc') ||
                e.dataTransfer.getData('text/plain');
              if (docId) {
                moveDocumentToFolder(docId, folder.id);
                setExpandedFolders((prev) => ({ ...prev, [folder.id]: true }));
              }
            }}
            onContextMenu={(e) => openMenuAt(e, 'folder', folder.id)}
            onClick={() => !isRenamingThis && openCategory(folder.id)}
            style={
              !isSelected && visual.hasColor
                ? { backgroundColor: visual.bg, color: visual.text }
                : undefined
            }
            className={`group flex items-center justify-between ${
              isMobile ? 'rounded-xl px-2.5 py-2.5 text-[15px]' : 'rounded-lg px-1.5 py-1.5'
            } cursor-pointer transition ${
              isDropBefore
                ? 'border-t-2 border-[var(--ui-accent)]'
                : isDropAfter
                ? 'border-b-2 border-[var(--ui-accent)]'
                : isDropInside
                ? 'ring-2 ring-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                : isDirectSelected
                ? activeRowClass
                : containsActiveDoc
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                : visual.hasColor
                ? 'font-medium'
                : inactiveHoverClass
            }`}
          >
            <div className={`flex items-center ${isMobile ? 'gap-1.5' : 'gap-1'} min-w-0 flex-1`}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedFolders((prev) => ({ ...prev, [folder.id]: !prev[folder.id] }));
                }}
                className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 opacity-70"
              >
                {isExpanded ? (
                  <ChevronDown className={isMobile ? 'w-4 h-4' : 'w-3 h-3'} />
                ) : (
                  <ChevronRight className={isMobile ? 'w-4 h-4' : 'w-3 h-3'} />
                )}
              </button>
              <Folder
                className={`${isMobile ? 'w-[18px] h-[18px]' : 'w-3.5 h-3.5'} shrink-0`}
                style={{
                  color: isDirectSelected ? undefined : visual.hasColor ? visual.hex : '#949ca6',
                }}
              />
              {isRenamingThis ? (
                <input
                  autoFocus
                  value={renaming.text}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setRenaming({ ...renaming, text: e.target.value })}
                  onBlur={() => {
                    if (renaming.text.trim()) renameFolder(folder.id, renaming.text.trim());
                    setRenaming(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (renaming.text.trim()) renameFolder(folder.id, renaming.text.trim());
                      setRenaming(null);
                    }
                    if (e.key === 'Escape') setRenaming(null);
                  }}
                  className="flex-1 bg-white dark:bg-slate-900 rounded border border-neutral-400 px-1 py-0.5 text-xs outline-none text-slate-900 dark:text-slate-100"
                />
              ) : (
                <span className="truncate ml-1" data-no-i18n="true">{folder.name}</span>
              )}
              {isDirectSelected && visual.hasColor && (
                <span
                  className="w-2 h-2 rounded-full shrink-0 ring-1 ring-white/50"
                  style={{ backgroundColor: visual.hex }}
                />
              )}
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <span className="text-[11px] opacity-60 group-hover:hidden">{folderDocs.length}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedFolders((prev) => ({ ...prev, [folder.id]: true }));
                  createDocument('', folder.id);
                }}
                title="在此文件夹新建文档"
                className="hidden group-hover:inline-flex p-0.5 rounded hover:bg-black/15 dark:hover:bg-white/15"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => openMenuAt(e, 'folder', folder.id)}
                title="文件夹操作（标色 / 分类 / 移动 / 重命名 / 删除）"
                className="hidden group-hover:inline-flex p-0.5 rounded hover:bg-black/15 dark:hover:bg-white/15"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {isExpanded && (
            <div className="ml-4 pl-2 border-l border-neutral-200 dark:border-neutral-800 space-y-0.5 my-0.5">
              {subFolders.length > 0 && renderFolderTree(folder.id, depth + 1)}
              {folderDocs.length === 0 && subFolders.length === 0 ? (
                <div className="px-2 py-1 text-[11px] text-slate-400">空文件夹（可拖入文档）</div>
              ) : (
                folderDocs.map((doc) => renderDocRow(doc, true))
              )}
            </div>
          )}
        </div>
      );
    });
  };

  const iconCls = isMobile ? 'w-[18px] h-[18px]' : 'w-3.5 h-3.5';
  const rowPad = isMobile ? 'rounded-xl px-3 py-2.5' : 'rounded-lg px-2.5 py-1.5';
  const countCls = isMobile ? 'text-[13px] opacity-65 tabular-nums' : 'text-[11px] opacity-60 tabular-nums';

  return (
    <aside
      style={{ width: isMobile ? 284 : sidebarPanel.width }}
      className="relative shrink-0 h-full flex flex-col border-r border-slate-200/80 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] select-none"
    >
      {/* 右边缘拖拽调整侧边栏宽度（双击恢复默认） */}
      {!isMobile && (
        <div
          onPointerDown={sidebarPanel.onPointerDown}
          onDoubleClick={sidebarPanel.reset}
          title="拖动调整侧边栏宽度，双击恢复默认"
          className={`group/resize absolute top-0 -right-[3px] z-30 h-full w-[6px] cursor-col-resize`}
        >
          <div
            className={`mx-auto h-full w-[2px] rounded-full transition-colors ${
              sidebarPanel.dragging ? 'bg-slate-400/70' : 'bg-transparent group-hover/resize:bg-slate-300/80'
            }`}
          />
        </div>
      )}
      {sidebarPanel.dragging && <div className="fixed inset-0 z-[60] cursor-col-resize" />}
      {/* Search + Quick Add */}
      <div className={`${isMobile ? 'p-3.5' : 'p-3'} flex items-center gap-2`}>
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className={`flex-1 flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${
            isMobile ? 'px-3.5 py-2.5 text-[14px]' : 'px-2.5 py-1.5 text-xs'
          } text-slate-400 hover:border-slate-300 dark:hover:border-slate-700`}
        >
          <Search className={`${isMobile ? 'w-4 h-4' : 'w-3.5 h-3.5'} shrink-0`} />
          <span className="truncate">{isMobile ? '搜索文档或笔记...' : '搜索 Ctrl+K'}</span>
        </button>

        <button
          type="button"
          data-tour="new-doc"
          onClick={() => handleCreateDoc()}
          title="新建大纲文档"
          aria-label="新建大纲文档"
          className={`${
            isMobile ? 'size-10 rounded-xl' : 'size-7 rounded-lg'
          } shrink-0 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center shadow-xs`}
        >
          <Plus className={isMobile ? 'size-5' : 'size-4'} />
        </button>
      </div>

      {/* Creative Suite Shortcuts */}
      <div
        className={`${
          isMobile ? 'px-2.5 space-y-1 text-[15px] pb-3' : 'px-2 space-y-0.5 text-[13px] pb-2'
        } border-b border-slate-200/70 dark:border-slate-800/80`}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMainView('ai-create')}
            className={`flex-1 flex items-center justify-between ${rowPad} font-medium transition ${
              mainView === 'ai-create'
                ? activeRowClass
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/85 dark:hover:bg-slate-700/75'
            }`}
          >
            <span className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-2'}`}>
              <CloverAIIcon className={`${iconCls} text-[var(--ui-accent)]`} /> 智能创建
            </span>
          </button>
          <button
            type="button"
            onClick={() => setAiAssistantOpen(!aiAssistantOpen)}
            title="AI 智能助手"
            className={`inline-flex items-center gap-1 ${
              isMobile ? 'rounded-xl px-3 py-2.5 text-[13px]' : 'rounded-lg px-2 py-1.5 text-[11px]'
            } font-semibold transition ${
              aiAssistantOpen
                ? activeRowClass
                : 'bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <CloverAIIcon className={`${isMobile ? 'w-4 h-4' : 'w-3.5 h-3.5'} text-[var(--ui-accent)]`} /> 助手
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMainView('notes')}
          className={`w-full flex items-center justify-between ${rowPad} font-medium ${
            mainView === 'notes' ? activeRowClass : inactiveHoverClass
          }`}
        >
          <span className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-2'}`}>
            {isMobile ? (
              <>
                <ListTodo className={`${iconCls} opacity-80`} /> 待办清单
              </>
            ) : (
              <>
                <StickyNote className={`${iconCls} opacity-80`} /> 便利贴速记
              </>
            )}
          </span>
          <span className={countCls}>{isMobile ? pendingTodoCount : stickyNotes.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setMainView('kanban')}
          className={`w-full flex items-center justify-between ${rowPad} font-medium ${
            mainView === 'kanban' ? activeRowClass : inactiveHoverClass
          }`}
        >
          <span className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-2'}`}>
            <Kanban className={`${iconCls} opacity-80`} /> 项目看板与排期
          </span>
          {projectCount > 0 && <span className={countCls}>{projectCount}</span>}
        </button>

        <button
          type="button"
          onClick={() => setMainView('graph')}
          className={`w-full flex items-center justify-between ${rowPad} font-medium ${
            mainView === 'graph' ? activeRowClass : inactiveHoverClass
          }`}
        >
          <span className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-2'}`}>
            <Share2 className={`${iconCls} opacity-80`} /> 页面关系图
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMainView('templates')}
          className={`w-full flex items-center justify-between ${rowPad} font-medium ${
            mainView === 'templates' ? activeRowClass : inactiveHoverClass
          }`}
        >
          <span className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-2'}`}>
            <LayoutTemplate className={`${iconCls} opacity-80`} /> 模板中心
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMainView('passwords')}
          className={`w-full flex items-center justify-between ${rowPad} font-medium ${
            mainView === 'passwords' ? activeRowClass : inactiveHoverClass
          }`}
        >
          <span className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-2'}`}>
            <KeyRound className={`${iconCls} opacity-80`} /> 密码管理
          </span>
          {passwordCount > 0 && (
            <span className="text-[11px] opacity-55 tabular-nums">{passwordCount}</span>
          )}
        </button>

        {secretCodeUnlocked && (
          <button
            type="button"
            onClick={() => setMainView('vinyl')}
            className={`w-full flex items-center justify-between ${rowPad} font-medium ${
              mainView === 'vinyl' ? activeRowClass : inactiveHoverClass
            }`}
          >
            <span className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-2'}`}>
              <Disc3 className={`${iconCls} text-[var(--ui-accent)]`} /> 黑胶唱片工坊
            </span>
          </button>
        )}
      </div>

      {/* Document navigation */}
      <div className={isMobile ? 'px-2.5 pt-2.5 space-y-1 text-[15px]' : 'px-2 pt-2 space-y-0.5 text-[13px]'}>
        <button
          type="button"
          onClick={() => openCategory('recent')}
          className={`w-full flex items-center justify-between ${rowPad} font-medium ${
            mainView === 'home' && sidebarFilter === 'recent' ? activeRowClass : inactiveHoverClass
          }`}
        >
          <span className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-2'}`}>
            <Clock className={`${iconCls} opacity-75`} /> 最近编辑
          </span>
        </button>

        <button
          type="button"
          onClick={() => openCategory('starred')}
          className={`w-full flex items-center justify-between ${rowPad} font-medium ${
            mainView === 'home' && sidebarFilter === 'starred' ? activeRowClass : inactiveHoverClass
          }`}
        >
          <span className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-2'}`}>
            <Star className={`${iconCls} opacity-75`} /> 星标收藏
          </span>
          <span className={countCls}>{activeDocs.filter((d) => d.starred).length}</span>
        </button>

        <div
          className={`${
            isMobile ? 'pt-3 pb-1.5 px-2.5 text-[13px]' : 'pt-2 pb-1 px-2 text-[11px]'
          } flex items-center justify-between font-semibold text-slate-400`}
        >
          <span className="truncate">我的文档</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={cycleSortMode}
              title={`当前排序：${sortModeLabel[sortMode]}（点击切换：自由排序 / A-Z / Z-A / 最近更新 / 创建时间）`}
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 ${
                isMobile ? 'text-[12px]' : 'text-[10px]'
              } font-normal text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition`}
            >
              <ArrowUpDown className={isMobile ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} />
              <span>{sortModeLabel[sortMode]}</span>
            </button>
            <button
              type="button"
              onClick={() => setAddingFolder(true)}
              title="新建文件夹"
              className="p-1 rounded hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <FolderPlus className={isMobile ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
            </button>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDropTarget({ kind: 'root', id: '__root__', zone: 'inside' });
          }}
          onDragLeave={() => setDropTarget((cur) => (cur?.kind === 'root' ? null : cur))}
          onDrop={(e) => {
            e.preventDefault();
            setDropTarget(null);
            const draggedFolderId = e.dataTransfer.getData('application/x-mubu-folder');
            if (draggedFolderId) {
              moveFolderToParent(draggedFolderId, null);
              return;
            }
            const multiDocsRaw = e.dataTransfer.getData('application/x-mubu-docs');
            if (multiDocsRaw) {
              try {
                const ids: string[] = JSON.parse(multiDocsRaw);
                if (Array.isArray(ids) && ids.length > 0) {
                  ids.forEach((id) => moveDocumentToFolder(id, null));
                  return;
                }
              } catch {
                // ignore
              }
            }
            const docId =
              e.dataTransfer.getData('application/x-mubu-doc') || e.dataTransfer.getData('text/plain');
            if (docId) moveDocumentToFolder(docId, null);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setContextMenu(null);
            setBlankMenu({ x: e.clientX, y: e.clientY });
          }}
          onClick={() => openCategory('all')}
          className={`group/all w-full flex items-center justify-between ${rowPad} font-semibold cursor-pointer transition ${
            dropTarget?.kind === 'root'
              ? 'ring-2 ring-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
              : mainView === 'home' && sidebarFilter === 'all'
              ? activeRowClass
              : 'text-neutral-700 dark:text-neutral-200 hover:bg-slate-200/85 dark:hover:bg-slate-700/75'
          }`}
        >
          <span className={`flex items-center ${isMobile ? 'gap-2.5' : 'gap-2'}`}>
            <FolderOpen className={iconCls} /> 全部文档
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              title="新建文档 / 文件夹 / 导入 / 模板"
              onClick={(e) => {
                e.stopPropagation();
                const rect = e.currentTarget.getBoundingClientRect();
                setContextMenu(null);
                setBlankMenu({ x: rect.left, y: rect.bottom + 4 });
              }}
              className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 text-slate-500 hover:text-slate-900 dark:hover:text-white transition"
            >
              <Plus className={isMobile ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
            </button>
            <span className={countCls}>{activeDocs.length}</span>
          </div>
        </div>
      </div>

      {/* Folder & Root Docs Tree (right-clicking empty space opens creation & sort menu!) */}
      <div
        ref={treeScrollRef}
        onContextMenu={(e) => {
          if (e.target !== e.currentTarget && (e.target as HTMLElement).closest('[data-sidebar-doc-id],[data-sidebar-folder-id]')) {
            return;
          }
          e.preventDefault();
          setContextMenu(null);
          setBlankMenu({ x: e.clientX, y: e.clientY });
        }}
        className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5 text-[13px]"
      >
        {addingFolder && (
          <div className="px-2 py-1">
            <input
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateFolder();
                if (e.key === 'Escape') setAddingFolder(false);
              }}
              onBlur={handleCreateFolder}
              placeholder="输入文件夹名..."
              className="w-full rounded-md border border-neutral-400 bg-white dark:bg-slate-900 px-2 py-1 text-xs outline-none text-slate-800 dark:text-slate-100"
            />
          </div>
        )}

        {renderFolderTree(null, 0)}

        {/* Root-level documents directly visible in sidebar */}
        {rootDocs.length > 0 && (
          <div className="pt-2 mt-2 border-t border-slate-200/70 dark:border-slate-800/70">
            <button
              type="button"
              onClick={() => openCategory('root')}
              className={`w-full flex items-center justify-between rounded-lg px-2 py-1 mb-0.5 text-[11px] font-semibold transition ${
                mainView === 'home' && sidebarFilter === 'root'
                  ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                  : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              <span>根目录文档</span>
              <span className="text-[10px] tabular-nums opacity-80">{rootDocs.length}</span>
            </button>
            {rootDocs.map((doc) => renderDocRow(doc, false))}
          </div>
        )}
      </div>

      {/* Bottom Bar */}
      <div
        className={`${
          isMobile
            ? 'p-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-[14px]'
            : 'p-2 text-xs'
        } border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-1`}
      >
        <button
          type="button"
          onClick={() => {
            setSettingsOpen(true);
            if (updateBadgeVisible) {
              setTimeout(() => window.dispatchEvent(new CustomEvent('suiji:open-data-tab')), 0);
            }
          }}
          title={
            updateBadgeVisible && availableUpdate
              ? `发现新版本 v${availableUpdate.latest}，点击查看更新`
              : '偏好设置'
          }
          className={`relative flex-1 flex items-center justify-center gap-1.5 rounded-xl ${
            isMobile ? 'py-2.5' : 'py-1.5'
          } text-slate-600 dark:text-slate-300 hover:bg-slate-200/85 dark:hover:bg-slate-700/75 font-medium`}
        >
          <Settings className={isMobile ? 'w-[17px] h-[17px]' : 'w-3.5 h-3.5'} />
          <span>设置</span>
          {updateBadgeVisible && (
            <span className="inline-flex items-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white tracking-wide shadow-xs animate-pulse">
              NEW
            </span>
          )}
        </button>
        <div className={`w-px ${isMobile ? 'h-5' : 'h-4'} bg-slate-200 dark:bg-slate-800`} />
        <button
          type="button"
          onClick={() => openCategory('trash')}
          className={`flex-1 flex items-center justify-center gap-2 rounded-xl ${
            isMobile ? 'py-2.5' : 'py-1.5'
          } font-medium ${
            mainView === 'home' && sidebarFilter === 'trash'
              ? activeRowClass
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/85 dark:hover:bg-slate-700/75'
          }`}
        >
          <Trash2 className={isMobile ? 'w-[17px] h-[17px]' : 'w-3.5 h-3.5'} /> 回收站{' '}
          {trashedDocs.length > 0 ? `(${trashedDocs.length})` : ''}
        </button>
      </div>

      {/* Floating Sidebar Context Menu anchored tightly to cursor */}
      <AnchoredMenu
        anchor={contextMenu && (menuFolder || menuDoc) ? { x: contextMenu.x, y: contextMenu.y } : null}
        onClose={() => setContextMenu(null)}
        className="w-56"
      >
            {/* Low-saturation Morandi Color Tagging + Custom Picker */}
            <div className="px-2 py-1 flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>标注颜色（{getTagSchemeLabel(settings.tagColorScheme)}）</span>
              <label
                title="自定义取色"
                className="inline-flex items-center gap-1 cursor-pointer text-[10px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <Palette className="w-3 h-3" />
                <input
                  type="color"
                  value={
                    (menuFolder?.customColor || menuDoc?.customColor) ||
                    resolveTagVisual(menuFolder?.colorTag ?? menuDoc?.colorTag, undefined, isDark).hex
                  }
                  onChange={(e) => {
                    const hex = e.target.value;
                    if (menuFolder) updateFolderPatch(menuFolder.id, { customColor: hex, colorTag: 'none' });
                    if (menuDoc) updateDocumentPatch(menuDoc.id, { customColor: hex, colorTag: 'none' });
                  }}
                  className="sr-only"
                />
                自选
              </label>
            </div>
            <div className="flex items-center gap-1.5 px-2 pb-2 flex-wrap">
              {getTagColorsForScheme(settings.tagColorScheme).map((c) => {
                const activeColor = menuFolder
                  ? !menuFolder.customColor && (menuFolder.colorTag ?? 'none') === c.id
                  : !menuDoc?.customColor && (menuDoc?.colorTag ?? 'none') === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    title={c.label}
                    onClick={() => {
                      if (menuFolder) updateFolderPatch(menuFolder.id, { colorTag: c.id, customColor: undefined });
                      if (menuDoc) updateDocumentPatch(menuDoc.id, { colorTag: c.id, customColor: undefined });
                      setContextMenu(null);
                    }}
                    className={`w-4 h-4 rounded-full border transition ${
                      activeColor
                        ? 'ring-2 ring-neutral-700 dark:ring-neutral-200 border-white scale-110'
                        : 'border-black/10 dark:border-white/15 hover:scale-110'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>

            <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />

            {/* Categorize submenu for BOTH folders and documents */}
            <button
              type="button"
              onClick={() => {
                setCatSubmenuOpen((v) => !v);
                setMoveSubmenuOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-200/80 dark:hover:bg-slate-700/75 text-slate-700 dark:text-slate-200"
            >
              <span className="flex items-center gap-2">
                <Tag className="w-3.5 h-3.5" /> 分类到...
              </span>
              <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition ${catSubmenuOpen ? 'rotate-90' : ''}`} />
            </button>

            {catSubmenuOpen && (
              <div className="my-1 ml-2 max-h-36 overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    if (menuFolder) categorizeFolder(menuFolder.id, undefined);
                    if (menuDoc) updateDocumentPatch(menuDoc.id, { category: undefined });
                    setContextMenu(null);
                  }}
                  className="w-full text-left rounded-md px-2 py-1 text-[11px] text-slate-400 hover:bg-white dark:hover:bg-slate-800"
                >
                  清除分类标签
                </button>
                {categories.map((cat) => {
                  const isCurrent = (menuFolder?.category ?? menuDoc?.category) === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        if (menuFolder) categorizeFolder(menuFolder.id, cat);
                        if (menuDoc) updateDocumentPatch(menuDoc.id, { category: cat });
                        setContextMenu(null);
                      }}
                      className={`w-full text-left truncate rounded-md px-2 py-1 text-[11px] ${
                        isCurrent
                          ? 'bg-neutral-800 text-white dark:bg-neutral-200 dark:text-neutral-900 font-medium'
                          : 'hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      # {cat}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Move submenu for BOTH folders and documents */}
            <button
              type="button"
              onClick={() => {
                setMoveSubmenuOpen((v) => !v);
                setCatSubmenuOpen(false);
              }}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-200/80 dark:hover:bg-slate-700/75 text-slate-700 dark:text-slate-200"
            >
              <span className="flex items-center gap-2">
                <FolderInput className="w-3.5 h-3.5" /> 移动到...
              </span>
              <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition ${moveSubmenuOpen ? 'rotate-90' : ''}`} />
            </button>

            {moveSubmenuOpen && (
              <div className="my-1 ml-2 max-h-40 overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-1 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    if (menuFolder) moveFolderToParent(menuFolder.id, null);
                    if (menuDoc) moveDocumentToFolder(menuDoc.id, null);
                    setContextMenu(null);
                  }}
                  className="w-full text-left rounded-md px-2 py-1 text-[11px] hover:bg-white dark:hover:bg-slate-800"
                >
                  📂 根目录（全部文档）
                </button>
                {folders
                  .filter((f) => !menuFolder || f.id !== menuFolder.id)
                  .map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        if (menuFolder) moveFolderToParent(menuFolder.id, f.id);
                        if (menuDoc) moveDocumentToFolder(menuDoc.id, f.id);
                        setExpandedFolders((prev) => ({ ...prev, [f.id]: true }));
                        setContextMenu(null);
                      }}
                      className="w-full text-left truncate rounded-md px-2 py-1 text-[11px] hover:bg-white dark:hover:bg-slate-800"
                    >
                      📁 {f.name}
                    </button>
                  ))}
              </div>
            )}

            <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />

            {menuFolder && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    handleCreateDoc(menuFolder.id);
                    setExpandedFolders((prev) => ({ ...prev, [menuFolder.id]: true }));
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Plus className="w-3.5 h-3.5" /> 在此文件夹新建文档
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenaming({ kind: 'folder', id: menuFolder.id, text: menuFolder.name });
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Pencil className="w-3.5 h-3.5" /> 重命名文件夹
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMergeSubmenuOpen((v) => !v);
                    setMoveSubmenuOpen(false);
                    setCatSubmenuOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-200/80 dark:hover:bg-slate-700/75 text-slate-700 dark:text-slate-200"
                >
                  <span className="flex items-center gap-2">
                    <GitMerge className="w-3.5 h-3.5" /> 合并到文件夹…
                  </span>
                  <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition ${mergeSubmenuOpen ? 'rotate-90' : ''}`} />
                </button>
                {mergeSubmenuOpen && (
                  <div className="my-1 ml-2 max-h-36 overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-1 space-y-0.5">
                    {folders
                      .filter((f) => f.id !== menuFolder.id)
                      .map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            mergeFolders(menuFolder.id, f.id);
                            setContextMenu(null);
                          }}
                          className="w-full text-left truncate rounded-md px-2 py-1 text-[11px] hover:bg-white dark:hover:bg-slate-800"
                        >
                          📁 合并进「{f.name}」
                        </button>
                      ))}
                  </div>
                )}
                <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    deleteFolder(menuFolder.id);
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" /> 删除文件夹
                </button>
              </>
            )}

            {menuDoc && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSidePreviewDocId(menuDoc.id);
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-900 dark:text-neutral-100 font-medium"
                >
                  <PanelRightOpen className="w-3.5 h-3.5" /> 在右侧边栏编辑
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRenaming({ kind: 'doc', id: menuDoc.id, text: menuDoc.title });
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Pencil className="w-3.5 h-3.5" /> 重命名
                </button>
                <button
                  type="button"
                  onClick={() => {
                    duplicateDocument(menuDoc.id);
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Copy className="w-3.5 h-3.5" /> 拷贝副本
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleStarDocument(menuDoc.id);
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Star className={`w-3.5 h-3.5 ${menuDoc.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                  {menuDoc.starred ? '取消星标收藏' : '加入星标收藏'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShareDocId(menuDoc.id);
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Share2 className="w-3.5 h-3.5" /> 分享 / 导出
                </button>
                <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    softDeleteDocument(menuDoc.id);
                    setContextMenu(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" /> 移入回收站
                </button>
              </>
            )}
      </AnchoredMenu>

      {/* Blank area right-click / "+" Quick-Create Menu */}
      <AnchoredMenu anchor={blankMenu} onClose={() => setBlankMenu(null)} className="w-48">
        <button
          type="button"
          onClick={() => {
            setBlankMenu(null);
            handleCreateDoc();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <FileText className="w-3.5 h-3.5 text-slate-500" /> 新建文档
        </button>
        <button
          type="button"
          onClick={() => {
            setBlankMenu(null);
            setAddingFolder(true);
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <FolderPlus className="w-3.5 h-3.5 text-slate-500" /> 新建文件夹
        </button>
        <button
          type="button"
          onClick={() => {
            setBlankMenu(null);
            void handleImportFile();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Upload className="w-3.5 h-3.5 text-slate-500" /> 导入文件
        </button>
        <button
          type="button"
          onClick={() => {
            setBlankMenu(null);
            setMainView('templates');
          }}
          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-slate-500" /> 从模板创建
        </button>
        <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
        <div className="px-2.5 pt-0.5 pb-1 text-[10px] text-slate-400">排序方式</div>
        {(
          [
            { id: 'manual', label: '自由排序（支持拖拽）' },
            { id: 'name-asc', label: '按名称 A → Z' },
            { id: 'name-desc', label: '按名称 Z → A' },
            { id: 'updated', label: '按最近修改' },
            { id: 'created', label: '按创建时间' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              updateSettings({ sidebarSortMode: opt.id });
              setBlankMenu(null);
            }}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1 text-[11px] transition ${
              sortMode === opt.id
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] font-medium'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <span>{opt.label}</span>
          </button>
        ))}
      </AnchoredMenu>
    </aside>
  );
};
