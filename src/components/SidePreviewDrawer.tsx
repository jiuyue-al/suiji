import React, { useState } from 'react';
import {
  X,
  Maximize2,
  Share2,
  Star,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  ChevronRight,
  ChevronDown,
  CornerDownRight,
  Indent,
  Outdent,
  MoreHorizontal,
} from 'lucide-react';
import { BlockBgColor, HeadingLevel, OutlineNode } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { ThemedSelect } from './ThemedSelect';
import {
  createNode,
  findNodeLocation,
  mutateTree,
  stripHtml,
  updateNodeInTree,
} from '../utils/tree';
import { MediaEmbedCard } from './MediaEmbedCard';
import { InteractiveNodeImage } from './InteractiveNodeImage';
import { useResizablePanel } from '../utils/useResizablePanel';

const SIDE_BG_STYLES: Record<BlockBgColor, { cls: string; dot: string }> = {
  none: { cls: '', dot: '#e2e8f0' },
  yellow: { cls: 'bg-amber-50/90 dark:bg-amber-950/30 rounded-lg px-2 py-1 my-0.5', dot: '#fde68a' },
  blue: { cls: 'bg-sky-50/90 dark:bg-sky-950/30 rounded-lg px-2 py-1 my-0.5', dot: '#bae6fd' },
  green: { cls: 'bg-emerald-50/90 dark:bg-emerald-950/30 rounded-lg px-2 py-1 my-0.5', dot: '#a7f3d0' },
  pink: { cls: 'bg-rose-50/90 dark:bg-rose-950/30 rounded-lg px-2 py-1 my-0.5', dot: '#fecdd3' },
  purple: { cls: 'bg-violet-50/90 dark:bg-violet-950/30 rounded-lg px-2 py-1 my-0.5', dot: '#ddd6fe' },
  gray: { cls: 'bg-slate-100/90 dark:bg-slate-800/60 rounded-lg px-2 py-1 my-0.5', dot: '#cbd5e1' },
};

interface EditableTreeProps {
  nodes: OutlineNode[];
  depth?: number;
  openMenuNodeId: string | null;
  setOpenMenuNodeId: (id: string | null) => void;
  onUpdateNode: (nodeId: string, patch: Partial<OutlineNode>) => void;
  onAddSibling: (nodeId: string) => void;
  onAddChild: (nodeId: string) => void;
  onIndent: (nodeId: string) => void;
  onOutdent: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
}

const EditableSideTree: React.FC<EditableTreeProps> = ({
  nodes,
  depth = 0,
  openMenuNodeId,
  setOpenMenuNodeId,
  onUpdateNode,
  onAddSibling,
  onAddChild,
  onIndent,
  onOutdent,
  onDeleteNode,
}) => (
  <div
    className={
      depth > 0
        ? 'ml-4 pl-3 border-l border-slate-200/80 dark:border-slate-700/80 space-y-1 mt-1'
        : 'space-y-1.5'
    }
  >
    {nodes.map((n) => {
      const hasChildren = n.children.length > 0;
      const bgCls = SIDE_BG_STYLES[n.blockBg ?? 'none']?.cls ?? '';
      const allImages = n.images && n.images.length > 0 ? n.images : n.image ? [n.image] : [];

      return (
        <div key={n.id} className={`relative ${bgCls}`}>
          <div className="group flex items-start gap-1 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
            {/* Collapse chevron */}
            <button
              type="button"
              onClick={() => hasChildren && onUpdateNode(n.id, { collapsed: !n.collapsed })}
              className={`mt-1.5 w-4 h-4 flex items-center justify-center rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-400 shrink-0 ${
                hasChildren ? 'opacity-80' : 'opacity-0 pointer-events-none'
              }`}
            >
              {n.collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>

            {/* Completion toggle */}
            <button
              type="button"
              onClick={() => onUpdateNode(n.id, { completed: !n.completed })}
              title="切换完成状态"
              className="mt-1.5 shrink-0 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {n.completed ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Circle className="w-3 h-3 opacity-60" />
              )}
            </button>

            <div className="flex-1 min-w-0">
              <input
                value={stripHtml(n.content)}
                onChange={(e) => onUpdateNode(n.id, { content: e.target.value })}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onAddSibling(n.id);
                  } else if (e.key === 'Tab') {
                    e.preventDefault();
                    if (e.shiftKey) onOutdent(n.id);
                    else onIndent(n.id);
                  } else if (e.key === 'Backspace' && !stripHtml(n.content)) {
                    e.preventDefault();
                    onDeleteNode(n.id);
                  }
                }}
                placeholder="输入内容，回车新建 · Tab 缩进子级..."
                className={`w-full bg-transparent outline-none focus:bg-slate-100/70 dark:focus:bg-slate-800/60 rounded px-1.5 py-0.5 transition ${
                  n.completed ? 'line-through opacity-50' : ''
                } ${
                  n.heading === 1
                    ? 'text-lg font-bold text-slate-900 dark:text-white'
                    : n.heading === 2
                    ? 'text-[15px] font-semibold text-slate-800 dark:text-slate-100'
                    : n.heading === 3
                    ? 'text-sm font-semibold text-slate-800 dark:text-slate-200'
                    : 'text-[13px]'
                }`}
              />
              {n.note && (
                <input
                  value={n.note}
                  onChange={(e) => onUpdateNode(n.id, { note: e.target.value })}
                  placeholder="备注..."
                  className="w-full bg-transparent text-[11px] text-slate-400 px-1.5 outline-none"
                />
              )}
              {allImages.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-start gap-2 px-1">
                  {allImages.map((src, idx) => (
                    <InteractiveNodeImage
                      key={idx}
                      src={src}
                      width={n.imageWidths?.[idx]}
                      maxHeightClass="max-h-56"
                      onResize={(nextW) => {
                        const nextWidths = { ...(n.imageWidths || {}) };
                        if (nextW === undefined) delete nextWidths[idx];
                        else nextWidths[idx] = nextW;
                        onUpdateNode(n.id, {
                          imageWidths: Object.keys(nextWidths).length > 0 ? nextWidths : undefined,
                        });
                      }}
                      onReplace={(nextSrc) => {
                        const nextList = allImages.map((item, i) => (i === idx ? nextSrc : item));
                        onUpdateNode(n.id, {
                          image: nextList[0],
                          images: nextList.length > 1 ? nextList : undefined,
                        });
                      }}
                      onDelete={() => {
                        const rest = allImages.filter((_, i) => i !== idx);
                        const nextWidths: Record<number, number> = {};
                        if (n.imageWidths) {
                          Object.entries(n.imageWidths).forEach(([k, v]) => {
                            const ki = Number(k);
                            if (ki < idx) nextWidths[ki] = v;
                            else if (ki > idx) nextWidths[ki - 1] = v;
                          });
                        }
                        onUpdateNode(n.id, {
                          image: rest[0],
                          images: rest.length > 1 ? rest : undefined,
                          imageWidths: Object.keys(nextWidths).length > 0 ? nextWidths : undefined,
                        });
                      }}
                    />
                  ))}
                </div>
              )}
              {n.embeds && n.embeds.length > 0 && (
                <div className="mt-1 space-y-2">
                  {n.embeds.map((em) => (
                    <MediaEmbedCard key={em.id} embed={em} compact />
                  ))}
                </div>
              )}
            </div>

            {/* Inline node quick controls */}
            <div className="relative flex items-center gap-0.5 opacity-0 group-hover:opacity-100 mt-1 shrink-0">
              <button
                type="button"
                onClick={() => onAddChild(n.id)}
                title="添加子节点"
                className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700"
              >
                <CornerDownRight className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setOpenMenuNodeId(openMenuNodeId === n.id ? null : n.id)}
                title="标题 / 颜色 / 缩进 / 删除"
                className="p-1 rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {openMenuNodeId === n.id && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setOpenMenuNodeId(null)} />
                  <div className="absolute right-0 top-7 z-40 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl text-xs animate-pop space-y-1">
                    <div className="flex items-center gap-1">
                      {([0, 1, 2, 3] as HeadingLevel[]).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => {
                            onUpdateNode(n.id, { heading: lvl });
                            setOpenMenuNodeId(null);
                          }}
                          className={`flex-1 py-1 rounded text-[11px] font-semibold ${
                            (n.heading ?? 0) === lvl
                              ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {lvl === 0 ? '正文' : `H${lvl}`}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 px-1 py-1">
                      {(Object.keys(SIDE_BG_STYLES) as BlockBgColor[]).map((bg) => (
                        <button
                          key={bg}
                          type="button"
                          onClick={() => {
                            onUpdateNode(n.id, { blockBg: bg });
                            setOpenMenuNodeId(null);
                          }}
                          className="w-4 h-4 rounded-full border border-black/10"
                          style={{ backgroundColor: SIDE_BG_STYLES[bg].dot }}
                        />
                      ))}
                    </div>
                    <div className="h-px bg-slate-100 dark:bg-slate-800" />
                    <button
                      type="button"
                      onClick={() => {
                        onIndent(n.id);
                        setOpenMenuNodeId(null);
                      }}
                      className="flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Indent className="w-3 h-3" /> 缩进为子级 (Tab)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onOutdent(n.id);
                        setOpenMenuNodeId(null);
                      }}
                      className="flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Outdent className="w-3 h-3" /> 提升层级 (Shift+Tab)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateNode(n.id, { note: n.note ?? ' ' });
                        setOpenMenuNodeId(null);
                      }}
                      className="flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Plus className="w-3 h-3" /> 添加备注
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteNode(n.id);
                        setOpenMenuNodeId(null);
                      }}
                      className="flex w-full items-center gap-2 rounded px-2 py-1 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                    >
                      <Trash2 className="w-3 h-3" /> 删除节点
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {!n.collapsed && hasChildren && (
            <EditableSideTree
              nodes={n.children}
              depth={depth + 1}
              openMenuNodeId={openMenuNodeId}
              setOpenMenuNodeId={setOpenMenuNodeId}
              onUpdateNode={onUpdateNode}
              onAddSibling={onAddSibling}
              onAddChild={onAddChild}
              onIndent={onIndent}
              onOutdent={onOutdent}
              onDeleteNode={onDeleteNode}
            />
          )}
        </div>
      );
    })}
  </div>
);

export const SidePreviewDrawer: React.FC = () => {
  const {
    sidePreviewDocId,
    setSidePreviewDocId,
    documents,
    folders,
    categories,
    kanbanColumns,
    selectDocument,
    renameDocument,
    updateDocumentPatch,
    updateDocumentNodes,
    toggleStarDocument,
    setShareDocId,
  } = useWorkspaceStore();

  const [openMenuNodeId, setOpenMenuNodeId] = useState<string | null>(null);
  const drawerPanel = useResizablePanel({
    storageKey: 'suiji-side-preview-width',
    defaultWidth: 460,
    minWidth: 320,
    maxWidth: 860,
    side: 'right',
    reserve: 420,
  });

  const lastDocIdRef = React.useRef<string | null>(null);
  if (sidePreviewDocId) {
    lastDocIdRef.current = sidePreviewDocId;
  }
  const activeId = sidePreviewDocId ?? lastDocIdRef.current;
  const doc = activeId ? documents.find((d) => d.id === activeId) : undefined;
  const isOpen = Boolean(sidePreviewDocId && doc);

  if (!doc) return null;

  const folder = folders.find((f) => f.id === doc.folderId);

  const handleUpdateNode = (nodeId: string, patch: Partial<OutlineNode>) => {
    const next = updateNodeInTree(doc.nodes, nodeId, (n) => ({ ...n, ...patch }));
    updateDocumentNodes(doc.id, next, false);
  };

  const handleAddSibling = (nodeId: string) => {
    const newNode = createNode('');
    const next = mutateTree(doc.nodes, (draft) => {
      const loc = findNodeLocation(draft, nodeId);
      if (!loc) return;
      if (!loc.node.collapsed && loc.node.children.length > 0) {
        loc.node.children.unshift(newNode);
      } else {
        loc.list.splice(loc.index + 1, 0, newNode);
      }
    });
    updateDocumentNodes(doc.id, next, true);
  };

  const handleAddChild = (parentId: string) => {
    const newNode = createNode('');
    const next = mutateTree(doc.nodes, (draft) => {
      const loc = findNodeLocation(draft, parentId);
      if (!loc) return;
      loc.node.collapsed = false;
      loc.node.children.push(newNode);
    });
    updateDocumentNodes(doc.id, next, true);
  };

  const handleIndent = (nodeId: string) => {
    const next = mutateTree(doc.nodes, (draft) => {
      const loc = findNodeLocation(draft, nodeId);
      if (!loc || loc.index === 0) return;
      const prevSibling = loc.list[loc.index - 1];
      const [removed] = loc.list.splice(loc.index, 1);
      prevSibling.collapsed = false;
      prevSibling.children.push(removed);
    });
    updateDocumentNodes(doc.id, next, true);
  };

  const handleOutdent = (nodeId: string) => {
    const next = mutateTree(doc.nodes, (draft) => {
      const loc = findNodeLocation(draft, nodeId);
      if (!loc || !loc.parent) return;
      const parentLoc = findNodeLocation(draft, loc.parent.id);
      if (!parentLoc) return;
      const [removed] = loc.list.splice(loc.index, 1);
      parentLoc.list.splice(parentLoc.index + 1, 0, removed);
    });
    updateDocumentNodes(doc.id, next, true);
  };

  const handleDeleteNode = (nodeId: string) => {
    const next = mutateTree(doc.nodes, (draft) => {
      const loc = findNodeLocation(draft, nodeId);
      if (!loc) return;
      if (draft.length === 1 && !loc.parent && loc.node.children.length === 0) {
        loc.node.content = '';
        return;
      }
      loc.list.splice(loc.index, 1);
    });
    updateDocumentNodes(doc.id, next, true);
  };

  const handleAppendRootNode = () => {
    updateDocumentNodes(doc.id, [...doc.nodes, createNode('')], true);
  };

  return (
    <div
      aria-hidden={!isOpen}
      style={{
        display: 'grid',
        gridTemplateColumns: isOpen ? '1fr' : '0fr',
        opacity: isOpen ? 1 : 0,
        transition: drawerPanel.dragging
          ? 'none'
          : 'grid-template-columns 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease',
      }}
      className={`shrink-0 h-full overflow-hidden ${isOpen ? '' : 'pointer-events-none'}`}
    >
      <div className="min-w-0 h-full overflow-hidden flex">
    <aside
      style={{ width: drawerPanel.width }}
      className="relative shrink-0 h-full border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shadow-xl"
    >
      {/* 左边缘拖拽调整侧边栏编辑宽度（双击恢复默认） */}
      <div
        onPointerDown={drawerPanel.onPointerDown}
        onDoubleClick={drawerPanel.reset}
        title="拖动调整侧边编辑宽度，双击恢复默认"
        className="group/resize absolute top-0 -left-[3px] z-50 h-full w-[6px] cursor-col-resize"
      >
        <div
          className={`mx-auto h-full w-[2px] rounded-full transition-colors ${
            drawerPanel.dragging ? 'bg-slate-400/70' : 'bg-transparent group-hover/resize:bg-slate-300/80'
          }`}
        />
      </div>
      {drawerPanel.dragging && <div className="fixed inset-0 z-[60] cursor-col-resize" />}
      {/* Drawer Header */}
      <div className="h-11 px-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
        <span className="text-slate-400 truncate">
          侧边栏编辑 {folder ? `· 📁 ${folder.name}` : ''}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => toggleStarDocument(doc.id)}
            title="收藏"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Star className={`w-3.5 h-3.5 ${doc.starred ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
          </button>
          <button
            type="button"
            onClick={() => setShareDocId(doc.id)}
            title="分享"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              selectDocument(doc.id);
              setSidePreviewDocId(null);
            }}
            title="全屏打开编辑"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-200/90 dark:bg-slate-700 text-slate-800 dark:text-slate-100 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-300 dark:hover:bg-slate-600"
          >
            <Maximize2 className="w-3 h-3" /> 全屏编辑
          </button>
          <button
            type="button"
            onClick={() => setSidePreviewDocId(null)}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Drawer Full Hierarchical Editable Content */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
        <input
          value={doc.title}
          onChange={(e) => renameDocument(doc.id, e.target.value)}
          placeholder="无标题文档"
          className="w-full bg-transparent text-2xl font-bold text-slate-900 dark:text-slate-50 outline-none"
        />

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 pb-3 border-b border-slate-100 dark:border-slate-800">
          <ThemedSelect
            size="xs"
            value={doc.category || ''}
            onChange={(val) => updateDocumentPatch(doc.id, { category: val || undefined })}
            options={[
              { value: '', label: '未分类' },
              ...categories.map((c) => ({ value: c, label: c })),
            ]}
          />

          <ThemedSelect
            size="xs"
            value={doc.projectStatus || 'none'}
            onChange={(next) => {
              const today = new Date().toISOString().slice(0, 10);
              updateDocumentPatch(doc.id, {
                projectStatus: next,
                startDate: next !== 'none' ? doc.startDate ?? today : doc.startDate,
                endDate: next !== 'none' ? doc.endDate ?? today : doc.endDate,
              });
            }}
            options={[
              { value: 'none', label: '未排期' },
              ...kanbanColumns.map((col) => ({ value: col.id, label: col.label })),
            ]}
          />

          <span className="ml-auto text-[10px]">
            Tab 缩进 · Shift+Tab 升级
          </span>
        </div>

        <EditableSideTree
          nodes={doc.nodes}
          openMenuNodeId={openMenuNodeId}
          setOpenMenuNodeId={setOpenMenuNodeId}
          onUpdateNode={handleUpdateNode}
          onAddSibling={handleAddSibling}
          onAddChild={handleAddChild}
          onIndent={handleIndent}
          onOutdent={handleOutdent}
          onDeleteNode={handleDeleteNode}
        />

        <button
          type="button"
          onClick={handleAppendRootNode}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Plus className="w-3.5 h-3.5" /> 添加大纲节点
        </button>
      </div>
    </aside>
      </div>
    </div>
  );
};
