import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronRight,
  ChevronDown,
  GripVertical,
  CheckCircle2,
  CheckSquare,
  Square,
  MessageSquarePlus,
  ImagePlus,
  Trash2,
  Plus,
  ZoomIn,
  X,
  Camera,
  Network,
  Video,
  Music,
  Tv,
  Globe,
  Bookmark,
  Sparkles,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Smile,
  Table2,
  Copy,
  Link2,
  Download,
  Highlighter,
} from 'lucide-react';
import { BlockBgColor, HeadingLevel, MediaEmbedType, OutlineNode } from '../types';
import { sanitizePastedHtml, stripHtmlHighlights } from '../utils/inlineFormat';
import { InteractiveNodeImage } from './InteractiveNodeImage';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { nodeMatchesFilter, stripHtml } from '../utils/tree';
import { parseMediaEmbed } from '../utils/mediaEmbed';
import { isElectronEnv, useDeviceMode } from '../utils/platform';
import { computePopupPosition } from '../utils/colors';
import { InlineMindMapBlock } from './InlineMindMapBlock';
import { InlineTableBlock } from './InlineTableBlock';
import { MediaEmbedCard } from './MediaEmbedCard';

const NODE_TEXT_COLORS = [
  { label: '默认', value: '' },
  { label: '陶土红', value: '#b56565' },
  { label: '暖杏橘', value: '#b88255' },
  { label: '麦穗金', value: '#a68d4a' },
  { label: '鼠尾草绿', value: '#56826c' },
  { label: '雾霾蓝', value: '#567899' },
  { label: '烟熏紫', value: '#7a6999' },
  { label: '暖岩灰', value: '#757069' },
];

const NODE_QUICK_ICONS = ['📌', '⭐', '✅', '💡', '🔥', '🎯', '📝', '🎬', '🎵', '🌿', '⚡', '❤️'];

const BLOCK_BG_STYLES: Record<BlockBgColor, { wrap: string; dot: string; label: string }> = {
  none: { wrap: '', dot: 'transparent', label: '无底色' },
  yellow: {
    wrap: 'bg-[#f8f4e8] dark:bg-[#2c2820] border border-[#e9e0c9] dark:border-[#423b2c] rounded-xl px-3 py-2 my-1.5',
    dot: '#efe4c6',
    label: '麦穗暖黄',
  },
  blue: {
    wrap: 'bg-[#eef3f8] dark:bg-[#1f2933] border border-[#dce6f0] dark:border-[#303f4d] rounded-xl px-3 py-2 my-1.5',
    dot: '#d4e2ef',
    label: '雾霾浅蓝',
  },
  green: {
    wrap: 'bg-[#edf4f0] dark:bg-[#1f2d26] border border-[#d9e7df] dark:border-[#2f453a] rounded-xl px-3 py-2 my-1.5',
    dot: '#cfe3d7',
    label: '鼠尾草绿',
  },
  pink: {
    wrap: 'bg-[#f7eff0] dark:bg-[#2f2325] border border-[#eadbde] dark:border-[#473437] rounded-xl px-3 py-2 my-1.5',
    dot: '#ebd4d8',
    label: '干枯玫瑰',
  },
  purple: {
    wrap: 'bg-[#f2eff7] dark:bg-[#282433] border border-[#e3ddf0] dark:border-[#3c364d] rounded-xl px-3 py-2 my-1.5',
    dot: '#dfd7ec',
    label: '烟熏香芋',
  },
  gray: {
    wrap: 'bg-[#f3f2ef] dark:bg-[#282a30] border border-[#e5e3de] dark:border-[#3a3d45] rounded-xl px-3 py-2 my-1.5',
    dot: '#e3e1dc',
    label: '燕麦暖灰',
  },
};

interface OutlineItemProps {
  node: OutlineNode;
  depth: number;
  visibleIds: string[];
  searchQuery: string;
  activeTag: string | null;
}

export const OutlineItem: React.FC<OutlineItemProps> = ({
  node,
  depth,
  visibleIds,
  searchQuery,
  activeTag,
}) => {
  const {
    activeDocumentId,
    focusedNodeId,
    selectedNodeIds,
    setFocusedNodeId,
    setSelectedNodeIds,
    toggleSelectNodeId,
    setZoomNodeId,
    updateNodeContent,
    updateNodePatch,
    insertSiblingAfter,
    insertChildNode,
    deleteNode,
    indentNode,
    outdentNode,
    moveNodeVertical,
    moveNodeByDrag,
    settings,
  } = useWorkspaceStore();

  const deviceMode = useDeviceMode();
  const isTouch = deviceMode === 'mobile' || deviceMode === 'tablet';
  const editorRef = useRef<HTMLDivElement>(null);
  // 中文输入法组字期间不要回写节点内容：受控重渲染会把未上屏的拼音冲掉，
  // 表现就是「输入法里有字、输入框里没有」。等 compositionend 再提交。
  const isComposingRef = useRef(false);
  const [leftMenuPos, setLeftMenuPos] = useState<{ left: number; top: number } | null>(null);
  const [leftSubPanel, setLeftSubPanel] = useState<'none' | 'textColor' | 'highlight' | 'icon'>('none');
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const [embedDialog, setEmbedDialog] = useState<{ type: MediaEmbedType; placeholder: string; label: string } | null>(null);
  const [embedUrlInput, setEmbedUrlInput] = useState('');
  const [editingNote, setEditingNote] = useState(false);
  const [dragOverPos, setDragOverPos] = useState<'before' | 'after' | 'inside' | null>(null);
  const closeLeftMenu = () => {
    setLeftMenuPos(null);
    setLeftSubPanel('none');
  };

  const matches = nodeMatchesFilter(node, searchQuery, activeTag);

  useLayoutEffect(() => {
    if (!matches) return;
    const el = editorRef.current;
    if (!el) return;
    if (el.innerHTML !== node.content) {
      el.innerHTML = node.content;
    }
  }, [node.content, matches]);

  useEffect(() => {
    if (!matches) return;
    if (focusedNodeId === node.id && editorRef.current) {
      const el = editorRef.current;
      el.focus();
      const range = document.createRange();
      const sel = window.getSelection();
      range.selectNodeContents(el);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }, [focusedNodeId, node.id, matches]);

  if (!matches) {
    return null;
  }

  const plainSelf = stripHtml(node.content);
  const selfMatchesTag = Boolean(activeTag && plainSelf.includes(`#${activeTag}`));
  const selfMatchesSearch = Boolean(
    searchQuery.trim() && plainSelf.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const hasChildren = node.children.length > 0;
  const isSelected = selectedNodeIds.includes(node.id);
  const plainText = stripHtml(node.content);
  const detectedEmbedLink =
    /(?:bilibili\.com\/video\/|youtube\.com\/watch|youtu\.be\/|music\.163\.com\/(?:#\/)?(?:song|playlist)\?id=)/i.test(
      plainText
    );

  const headingClass =
    node.heading === 1
      ? 'text-[1.35em] font-bold tracking-tight text-slate-900 dark:text-slate-50 py-1'
      : node.heading === 2
      ? 'text-[1.18em] font-semibold text-slate-800 dark:text-slate-100 py-0.5'
      : node.heading === 3
      ? 'text-[1.06em] font-semibold text-slate-800 dark:text-slate-200'
      : 'text-slate-700 dark:text-slate-200';

  const appendEmbed = (rawUrl: string, preferredType?: MediaEmbedType, title?: string) => {
    const item = parseMediaEmbed(rawUrl, preferredType, title);
    updateNodePatch(node.id, { embeds: [...(node.embeds ?? []), item] });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const plain = stripHtml(editorRef.current?.innerHTML ?? '');

    // Two-stage Ctrl+A: first selects text inside node; if already all selected or empty -> selects ALL visible nodes!
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
      const sel = window.getSelection();
      const selectedLen = sel ? sel.toString().length : 0;
      if (!plain.trim() || selectedLen >= plain.length) {
        e.preventDefault();
        setSelectedNodeIds(visibleIds);
      }
      return;
    }

    if (e.key === '/' && plain === '') {
      e.preventDefault();
      setInsertMenuOpen(true);
      return;
    }

    if (e.key === 'Enter' && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      insertChildNode(node.id, '');
      return;
    }

    if (e.key === 'Enter' && e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      document.execCommand('insertLineBreak');
      if (editorRef.current) updateNodeContent(node.id, editorRef.current.innerHTML);
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (plain.trim() === '' && depth > 0) {
        outdentNode(node.id);
        return;
      }
      insertSiblingAfter(node.id, '');
      return;
    }

    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      updateNodePatch(node.id, { isTodo: true, completed: !node.completed });
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) outdentNode(node.id);
      else indentNode(node.id);
      return;
    }

    if (e.key === 'Backspace' && plain === '' && !node.note && !node.image && (!node.embeds || node.embeds.length === 0)) {
      e.preventDefault();
      deleteNode(node.id);
      return;
    }

    if (e.key === '.' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (hasChildren) updateNodePatch(node.id, { collapsed: !node.collapsed });
      return;
    }

    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      moveNodeVertical(node.id, e.key === 'ArrowUp' ? 'up' : 'down');
      return;
    }

    if (!e.altKey && !e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      const idx = visibleIds.indexOf(node.id);
      if (idx === -1) return;
      const targetIdx = e.key === 'ArrowUp' ? idx - 1 : idx + 1;
      if (targetIdx >= 0 && targetIdx < visibleIds.length) {
        e.preventDefault();
        setFocusedNodeId(visibleIds[targetIdx]);
      }
    }
  };

  const handlePickImage = async () => {
    setInsertMenuOpen(false);
    closeLeftMenu();
    if (window.electronAPI) {
      const res = await window.electronAPI.pickImage();
      if (res.ok && res.dataUrl) {
        const existing = node.images && node.images.length > 0 ? node.images : node.image ? [node.image] : [];
        const nextImgs = [...existing, res.dataUrl];
        updateNodePatch(node.id, {
          image: nextImgs[0],
          images: nextImgs.length > 1 ? nextImgs : undefined,
        });
      }
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const existing = node.images && node.images.length > 0 ? node.images : node.image ? [node.image] : [];
          const nextImgs = [...existing, reader.result];
          updateNodePatch(node.id, {
            image: nextImgs[0],
            images: nextImgs.length > 1 ? nextImgs : undefined,
          });
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const applyNodeInlineStyle = (cmd: 'bold' | 'italic' | 'underline' | 'strikeThrough') => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    const hasSelectionInside =
      sel && !sel.isCollapsed && el.contains(sel.anchorNode);
    if (!hasSelectionInside) {
      const range = document.createRange();
      range.selectNodeContents(el);
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    document.execCommand(cmd, false);
    updateNodeContent(node.id, el.innerHTML);
  };

  const handleInsertTable = () => {
    closeLeftMenu();
    setInsertMenuOpen(false);
    updateNodePatch(node.id, {
      tableData: node.tableData ?? {
        headers: ['', '', ''],
        rows: [
          ['', '', ''],
          ['', '', ''],
        ],
      },
      collapsed: false,
    });
  };

  const serializeNodeMarkdown = (n: OutlineNode, indent = 0): string => {
    const pad = '  '.repeat(indent);
    const prefix = n.isTodo ? (n.completed ? '- [x] ' : '- [ ] ') : '- ';
    const line = `${pad}${prefix}${n.icon ? `${n.icon} ` : ''}${stripHtml(n.content).trim()}`;
    const childrenText = n.children.map((c) => serializeNodeMarkdown(c, indent + 1)).join('\n');
    return childrenText ? `${line}\n${childrenText}` : line;
  };

  const handleCopyNodeText = () => {
    navigator.clipboard.writeText(serializeNodeMarkdown(node));
    closeLeftMenu();
  };

  const handleCopyNodeLink = () => {
    const label = stripHtml(node.content).trim().slice(0, 28) || '未命名主题';
    navigator.clipboard.writeText(`suiji://doc/${activeDocumentId || 'current'}#${node.id} (${label})`);
    closeLeftMenu();
  };

  const handleExportSingleNode = async () => {
    closeLeftMenu();
    const md = serializeNodeMarkdown(node);
    const base = (stripHtml(node.content).trim().slice(0, 24) || 'topic').replace(/[\\/:*?"<>|]/g, '_');
    if (window.electronAPI?.exportFile) {
      await window.electronAPI.exportFile({
        defaultName: `${base}.md`,
        filters: [{ name: 'Markdown 文件', extensions: ['md'] }],
        content: md,
      });
    } else {
      navigator.clipboard.writeText(md);
    }
  };

  const handlePickLocalMedia = async (kind: 'video' | 'audio') => {
    setInsertMenuOpen(false);
    if (!window.electronAPI?.pickMedia) return;
    const res = await window.electronAPI.pickMedia(kind);
    if (res.ok && res.fileUrl) {
      appendEmbed(res.fileUrl, kind === 'video' ? 'video-file' : 'audio-file', res.fileName);
    }
  };

  const handleCaptureScreen = async () => {
    setInsertMenuOpen(false);
    closeLeftMenu();
    if (!window.electronAPI?.captureScreen) return;
    const res = await window.electronAPI.captureScreen();
    if (res.ok && res.dataUrl) updateNodePatch(node.id, { image: res.dataUrl });
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') updateNodePatch(node.id, { image: reader.result });
        };
        reader.readAsDataURL(file);
        return;
      }
    }

    // Sanitize pasted HTML/text so light-mode white backgrounds or page styles never pollute Dark Mode
    const html = e.clipboardData.getData('text/html');
    const plain = e.clipboardData.getData('text/plain');
    if (html) {
      e.preventDefault();
      const cleaned = sanitizePastedHtml(html);
      const hasSemanticTags = /<(b|strong|i|em|u|s|del|strike|a|code|mark)\b/i.test(cleaned);
      if (hasSemanticTags) {
        document.execCommand('insertHTML', false, cleaned);
      } else if (plain) {
        document.execCommand('insertText', false, plain);
      } else {
        document.execCommand('insertHTML', false, cleaned);
      }
      updateNodeContent(node.id, e.currentTarget.innerHTML);
    }
  };

  const blockBgClass = node.customBlockBg
    ? 'border border-black/10 dark:border-white/15 rounded-xl px-3 py-2 my-1.5'
    : BLOCK_BG_STYLES[node.blockBg ?? 'none']?.wrap ?? '';

  return (
    <div
      data-outline-node-id={node.id}
      style={node.customBlockBg ? { backgroundColor: node.customBlockBg } : undefined}
      className={`relative select-text transition-colors ${blockBgClass}`}
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          const hasFiles = Array.from(e.dataTransfer.types || []).includes('Files');
          if (hasFiles) {
            e.dataTransfer.dropEffect = 'copy';
            setDragOverPos('inside');
            return;
          }
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = (e.clientY - rect.top) / rect.height;
          if (ratio < 0.28) setDragOverPos('before');
          else if (ratio > 0.72) setDragOverPos('after');
          else setDragOverPos('inside');
        }}
        onDragLeave={() => setDragOverPos(null)}
        onDrop={(e) => {
          e.preventDefault();
          const files = Array.from(e.dataTransfer.files || []).filter(
            (f) => f.type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(f.name)
          );
          if (files.length > 0) {
            e.stopPropagation();
            setDragOverPos(null);
            Promise.all(
              files.map(
                (file) =>
                  new Promise<string | null>((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
                    reader.onerror = () => resolve(null);
                    reader.readAsDataURL(file);
                  })
              )
            ).then((results) => {
              const valid = results.filter((u): u is string => Boolean(u));
              if (valid.length === 0) return;
              const existing =
                node.images && node.images.length > 0 ? node.images : node.image ? [node.image] : [];
              const nextImgs = [...existing, ...valid];
              updateNodePatch(node.id, {
                image: nextImgs[0],
                images: nextImgs.length > 1 ? nextImgs : undefined,
              });
            });
            return;
          }
          const sourceId = e.dataTransfer.getData('text/plain');
          if (sourceId && dragOverPos) moveNodeByDrag(sourceId, node.id, dragOverPos);
          setDragOverPos(null);
        }}
        className={`group relative flex items-start gap-1 rounded-lg px-1.5 py-0.5 transition-colors ${
          isSelected
            ? 'bg-blue-100/80 dark:bg-blue-900/45 ring-1 ring-blue-400/70'
            : dragOverPos === 'inside'
            ? 'bg-blue-50 dark:bg-blue-950/40 ring-1 ring-blue-400'
            : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/45'
        }`}
      >
        {dragOverPos === 'before' && (
          <div className="pointer-events-none absolute left-10 right-2 top-0 h-0.5 rounded-full bg-blue-500" />
        )}
        {dragOverPos === 'after' && (
          <div className="pointer-events-none absolute left-10 right-2 bottom-0 h-0.5 rounded-full bg-blue-500" />
        )}

        {/* ALL NODE CONTROLS ON THE LEFT (Stacked vertically on mobile/tablet; always horizontal on Electron desktop) */}
        <div
          className={`relative flex ${
            isElectronEnv() ? 'items-center' : 'items-start lg:items-center'
          } shrink-0 mt-[2px] gap-0.5`}
        >
          {/* Vertical stack of + and drag handle on mobile/tablet; horizontal on desktop */}
          <div
            className={`flex ${
              isElectronEnv() ? 'flex-row' : 'flex-col lg:flex-row'
            } items-center gap-0.5`}
          >
            {/* Quick '+' Insert Media/Embed Menu */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeLeftMenu();
                setInsertMenuOpen((v) => !v);
              }}
              title={isTouch ? undefined : '插入多媒体 / 嵌入视频·音乐·导图 (或输入 /)'}
              className="w-6 h-6 flex items-center justify-center rounded-md opacity-65 lg:opacity-25 group-hover:opacity-90 hover:!opacity-100 hover:bg-slate-200/90 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white transition"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            {/* Drag handle + Click to open Heading / Color / Node Settings Menu ON THE LEFT */}
            <button
              type="button"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', node.id);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (e.ctrlKey || e.metaKey || e.shiftKey) {
                  toggleSelectNodeId(node.id);
                  return;
                }
                setInsertMenuOpen(false);
                if (leftMenuPos) {
                  closeLeftMenu();
                } else {
                  const r = e.currentTarget.getBoundingClientRect();
                  const pos = computePopupPosition(r.left, r.bottom + 4, 224, 460);
                  setLeftMenuPos(pos);
                  setLeftSubPanel('none');
                }
              }}
              title={isTouch ? undefined : '点击设置标题/样式/待办/颜色/操作 · 拖拽排序 · Ctrl+点击多选'}
              className="w-6 h-6 flex items-center justify-center rounded-md cursor-grab active:cursor-grabbing opacity-65 lg:opacity-25 group-hover:opacity-90 hover:!opacity-100 hover:bg-slate-200/90 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white transition"
            >
              <GripVertical className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>

          {/* Collapse toggle: collapse dead width on mobile/tablet when node has no children */}
          <button
            type="button"
            onClick={() => hasChildren && updateNodePatch(node.id, { collapsed: !node.collapsed })}
            className={`h-4 flex items-center justify-center rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 transition-opacity ${
              hasChildren
                ? 'w-4 opacity-75 group-hover:opacity-100'
                : isTouch
                ? 'w-0 overflow-hidden opacity-0 pointer-events-none'
                : 'w-4 opacity-0 pointer-events-none'
            }`}
            title={isTouch ? undefined : node.collapsed ? '展开 (Ctrl+.)' : '折叠 (Ctrl+.)'}
          >
            {node.collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {/* Bullet OR Interactive Todo Checkbox */}
          {node.isTodo ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                updateNodePatch(node.id, { completed: !node.completed });
              }}
              title={isTouch ? undefined : node.completed ? '取消完成' : '勾选完成待办 (Ctrl+Enter)'}
              className="w-4 h-5 sm:w-5 flex items-center justify-center rounded hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
            >
              {node.completed ? (
                <CheckSquare className="w-4 h-4 text-[#5c8a72] dark:text-[#86b89d]" />
              ) : (
                <Square className="w-4 h-4 text-slate-400 hover:text-[#5a7d9e]" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setZoomNodeId(node.id)}
              title={isTouch ? undefined : '点击聚焦此节点 (Zoom-in)'}
              className={`w-4 h-5 sm:w-5 flex items-center justify-center rounded-full transition-colors ${
                node.collapsed && hasChildren
                  ? 'bg-slate-200/90 dark:bg-slate-700 ring-2 ring-slate-300 dark:ring-slate-600'
                  : 'hover:bg-slate-200/80 dark:hover:bg-slate-700/70'
              }`}
            >
              <span
                className={`block rounded-full ${
                  node.completed
                    ? 'w-2 h-2 bg-[#6d9880]'
                    : 'w-1.5 h-1.5 bg-slate-500 dark:bg-slate-400 group-hover:bg-slate-700 dark:group-hover:bg-slate-200'
                }`}
              />
            </button>
          )}

          {/* LEFT POPOVER 1 (Portal): Rich Mubu-Style Node Options Menu */}
          {leftMenuPos &&
            createPortal(
              <>
                <div className="fixed inset-0 z-[990]" onClick={closeLeftMenu} />
                <div
                  style={{ left: leftMenuPos.left, top: leftMenuPos.top }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="fixed z-[1000] w-56 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs animate-pop select-none"
                >
                  {/* Row 1: Heading Level H1 H2 H3 T */}
                  <div className="grid grid-cols-4 gap-1 px-1 pt-0.5 pb-1">
                    {([1, 2, 3, 0] as HeadingLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => updateNodePatch(node.id, { heading: lvl })}
                        title={lvl === 0 ? '正文' : `标题 ${lvl}`}
                        className={`py-1.5 rounded-lg text-center font-semibold transition ${
                          (node.heading ?? 0) === lvl
                            ? 'bg-[#e8edf4] dark:bg-slate-700 text-[#476482] dark:text-slate-100'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {lvl === 0 ? 'T' : `H${lvl}`}
                      </button>
                    ))}
                  </div>

                  {/* Row 2: Text Style B I U S */}
                  <div className="grid grid-cols-4 gap-1 px-1 pb-1.5 border-b border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyNodeInlineStyle('bold')}
                      title="加粗 (Ctrl+B)"
                      className="py-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyNodeInlineStyle('italic')}
                      title="斜体 (Ctrl+I)"
                      className="py-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyNodeInlineStyle('underline')}
                      title="下划线 (Ctrl+U)"
                      className="py-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      <Underline className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => applyNodeInlineStyle('strikeThrough')}
                      title="删除线"
                      className="py-1.5 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    >
                      <Strikethrough className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Expandable Sub-selectors: Font Color & Highlighter / BlockBg */}
                  <div className="pt-1 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => setLeftSubPanel((p) => (p === 'textColor' ? 'none' : 'textColor'))}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="w-3.5 text-center font-bold border-b-2" style={{ borderColor: node.color || '#b56565' }}>A</span>
                        字体颜色
                      </span>
                      <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${leftSubPanel === 'textColor' ? 'rotate-90' : ''}`} />
                    </button>
                    {leftSubPanel === 'textColor' && (
                      <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg mx-1">
                        {NODE_TEXT_COLORS.map((c) => (
                          <button
                            key={c.label}
                            type="button"
                            title={c.label}
                            onClick={() => {
                              updateNodePatch(node.id, { color: c.value || undefined });
                              closeLeftMenu();
                            }}
                            className={`size-5 rounded-full border flex items-center justify-center text-[10px] transition ${
                              (node.color || '') === c.value
                                ? 'ring-2 ring-slate-600 dark:ring-slate-300 scale-110'
                                : 'border-slate-300 dark:border-slate-600 hover:scale-110'
                            }`}
                            style={{ backgroundColor: c.value || 'transparent' }}
                          >
                            {!c.value && '×'}
                          </button>
                        ))}
                        <label
                          title="自定义字体颜色"
                          className="inline-flex items-center h-5 px-1.5 rounded-full border border-dashed border-slate-300 dark:border-slate-600 text-[10px] text-slate-500 hover:border-slate-500 cursor-pointer"
                        >
                          调色
                          <input
                            type="color"
                            value={node.color || '#567899'}
                            onChange={(e) => updateNodePatch(node.id, { color: e.target.value })}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setLeftSubPanel((p) => (p === 'highlight' ? 'none' : 'highlight'))}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Highlighter className="w-3.5 h-3.5 text-[#b89b52]" />
                        荧光笔 / 色块背景
                      </span>
                      <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${leftSubPanel === 'highlight' ? 'rotate-90' : ''}`} />
                    </button>
                    {leftSubPanel === 'highlight' && (
                      <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg mx-1">
                        {(Object.keys(BLOCK_BG_STYLES) as BlockBgColor[]).map((bg) => (
                          <button
                            key={bg}
                            type="button"
                            title={bg === 'none' ? '清除底色与行内高亮' : BLOCK_BG_STYLES[bg].label}
                            onClick={() => {
                              if (bg === 'none') {
                                const cleaned = stripHtmlHighlights(node.content);
                                updateNodePatch(node.id, {
                                  blockBg: 'none',
                                  customBlockBg: undefined,
                                  ...(cleaned !== node.content ? { content: cleaned } : {}),
                                });
                              } else {
                                updateNodePatch(node.id, { blockBg: bg, customBlockBg: undefined });
                              }
                              closeLeftMenu();
                            }}
                            className={`size-5 rounded-full border flex items-center justify-center text-[10px] transition ${
                              !node.customBlockBg && (node.blockBg ?? 'none') === bg
                                ? 'ring-2 ring-slate-600 dark:ring-slate-300 scale-110'
                                : 'border-slate-300 dark:border-slate-600 hover:scale-110'
                            }`}
                            style={{ backgroundColor: BLOCK_BG_STYLES[bg].dot }}
                          >
                            {bg === 'none' && '×'}
                          </button>
                        ))}
                        <label
                          title="自定义色块背景色"
                          className="inline-flex items-center h-5 px-1.5 rounded-full border border-dashed border-slate-300 dark:border-slate-600 text-[10px] text-slate-500 hover:border-slate-500 cursor-pointer"
                        >
                          调色
                          <input
                            type="color"
                            value={node.customBlockBg || '#eef3f8'}
                            onChange={(e) => updateNodePatch(node.id, { blockBg: 'none', customBlockBg: e.target.value })}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingNote(true);
                        if (node.note === undefined) updateNodePatch(node.id, { note: '' });
                        closeLeftMenu();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <MessageSquarePlus className="w-3.5 h-3.5 text-slate-500" /> 编辑描述 / 备注
                    </button>

                    <button
                      type="button"
                      onClick={handlePickImage}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-slate-500" /> 添加图片
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        updateNodePatch(node.id, {
                          isTodo: !node.isTodo,
                          completed: node.isTodo ? false : node.completed,
                        });
                        closeLeftMenu();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <CheckSquare className="w-3.5 h-3.5 text-[#5c8a72]" />
                      {node.isTodo ? '取消待办事项' : '转为待办事项'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        updateNodePatch(node.id, { completed: !node.completed });
                        closeLeftMenu();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />
                      {node.completed ? '取消完成标记' : '标记为已完成'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setLeftSubPanel((p) => (p === 'icon' ? 'none' : 'icon'))}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Smile className="w-3.5 h-3.5 text-slate-500" /> 添加图标
                      </span>
                      <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${leftSubPanel === 'icon' ? 'rotate-90' : ''}`} />
                    </button>
                    {leftSubPanel === 'icon' && (
                      <div className="flex flex-wrap items-center gap-1 px-2 py-1.5 bg-slate-50 dark:bg-slate-800/60 rounded-lg mx-1">
                        {NODE_QUICK_ICONS.map((ic) => (
                          <button
                            key={ic}
                            type="button"
                            onClick={() => {
                              updateNodePatch(node.id, { icon: ic });
                              closeLeftMenu();
                            }}
                            className="w-6 h-6 rounded hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-sm"
                          >
                            {ic}
                          </button>
                        ))}
                        {node.icon && (
                          <button
                            type="button"
                            onClick={() => {
                              updateNodePatch(node.id, { icon: undefined });
                              closeLeftMenu();
                            }}
                            className="px-1.5 h-6 rounded text-[10px] text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            移除
                          </button>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleInsertTable}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Table2 className="w-3.5 h-3.5 text-slate-500" /> 添加表格
                    </button>

                    <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />

                    <button
                      type="button"
                      onClick={() => {
                        insertChildNode(node.id);
                        closeLeftMenu();
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Plus className="w-3.5 h-3.5 text-slate-500" /> 添加下一层级
                      </span>
                      <span className="text-[10px] text-slate-400">Shift+↵</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        updateNodePatch(node.id, { embedMindMap: !node.embedMindMap, collapsed: false });
                        closeLeftMenu();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Network className="w-3.5 h-3.5 text-[#7b97b4]" /> {node.embedMindMap ? '关闭内嵌导图' : '内嵌思维导图'}
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyNodeText}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Copy className="w-3.5 h-3.5 text-slate-500" /> 复制主题
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyNodeLink}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Link2 className="w-3.5 h-3.5 text-slate-500" /> 复制主题链接
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setZoomNodeId(node.id);
                        closeLeftMenu();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <ZoomIn className="w-3.5 h-3.5 text-slate-500" /> 聚焦查看此节点
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleExportSingleNode()}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-500" /> 导出此主题
                    </button>

                    <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />
                    <button
                      type="button"
                      onClick={() => {
                        deleteNode(node.id);
                        closeLeftMenu();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[#f7ecec] dark:hover:bg-red-950/40 text-[#b05a5a] dark:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> 删除
                    </button>
                  </div>
                </div>
              </>,
              document.body
            )}

          {/* LEFT POPOVER 2: Rich Media & Embed Menu (Wolai Figure 2 Style!) */}
          {insertMenuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setInsertMenuOpen(false)} />
              <div className="absolute left-0 top-7 z-40 w-52 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-xs animate-pop">
                <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">插入多媒体与嵌入</div>
                <button
                  type="button"
                  onClick={handlePickImage}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-emerald-500" /> 本地图片
                </button>
                {window.electronAPI?.captureScreen && (
                  <button
                    type="button"
                    onClick={handleCaptureScreen}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    <Camera className="w-3.5 h-3.5 text-sky-500" /> 截取当前屏幕
                  </button>
                )}
                {window.electronAPI?.pickMedia && (
                  <>
                    <button
                      type="button"
                      onClick={() => handlePickLocalMedia('video')}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Video className="w-3.5 h-3.5 text-blue-500" /> 本地视频
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePickLocalMedia('audio')}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <Music className="w-3.5 h-3.5 text-teal-500" /> 本地音频
                    </button>
                  </>
                )}

                <div className="my-1 h-px bg-slate-100 dark:bg-slate-800" />

                <button
                  type="button"
                  onClick={() => {
                    setInsertMenuOpen(false);
                    setEmbedDialog({
                      type: 'bilibili',
                      label: '嵌入哔哩哔哩视频',
                      placeholder: '粘贴 B站视频链接，如 https://www.bilibili.com/video/BV...',
                    });
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Tv className="w-3.5 h-3.5 text-pink-500" /> 哔哩哔哩视频
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInsertMenuOpen(false);
                    setEmbedDialog({
                      type: 'netease-music',
                      label: '嵌入网易云音乐',
                      placeholder: '粘贴网易云单曲或歌单链接，如 https://music.163.com/#/song?id=...',
                    });
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Music className="w-3.5 h-3.5 text-red-500" /> 网易云音乐
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInsertMenuOpen(false);
                    setEmbedDialog({
                      type: 'youtube',
                      label: '嵌入 YouTube 视频',
                      placeholder: '粘贴 YouTube 链接，如 https://www.youtube.com/watch?v=...',
                    });
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Video className="w-3.5 h-3.5 text-red-600" /> YouTube 视频
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInsertMenuOpen(false);
                    setEmbedDialog({
                      type: 'iframe',
                      label: '嵌入网页内容',
                      placeholder: '粘贴任意支持嵌入的网址 (https://...)',
                    });
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Globe className="w-3.5 h-3.5 text-indigo-500" /> 嵌入网页内容
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInsertMenuOpen(false);
                    setEmbedDialog({
                      type: 'bookmark',
                      label: '添加网址书签',
                      placeholder: '粘贴网页链接生成精美书签卡片...',
                    });
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Bookmark className="w-3.5 h-3.5 text-amber-500" /> 网址书签
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateNodePatch(node.id, { embedMindMap: true, collapsed: false });
                    setInsertMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-[#7d5860] dark:text-[#d4aeb5] font-medium"
                >
                  <Network className="w-3.5 h-3.5" /> 内嵌思维导图
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateNodePatch(node.id, { isTodo: true });
                    setInsertMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-[#5c8a72]" /> 待办事项
                </button>
                <button
                  type="button"
                  onClick={handleInsertTable}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <Table2 className="w-3.5 h-3.5 text-[#5a7d9e]" /> 插入表格
                </button>
              </div>
            </>
          )}
        </div>

        {/* Main editable content + note + image + media embeds */}
        <div className="flex-1 min-w-0 py-0.5">
          <div className="flex items-start gap-1.5">
            {node.icon && (
              <span
                onClick={() => updateNodePatch(node.id, { icon: undefined })}
                title="点击移除图标"
                className="shrink-0 cursor-pointer select-none leading-relaxed"
              >
                {node.icon}
              </span>
            )}
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              data-placeholder={
                depth === 0
                  ? isTouch
                    ? '输入大纲内容，输入 / 插入图片或待办...'
                    : '输入大纲主题，Shift+Enter 下一层级，输入 / 嵌入媒体...'
                  : '输入内容...'
              }
              onInput={(e) => {
                if (isComposingRef.current) return;
                updateNodeContent(node.id, e.currentTarget.innerHTML);
              }}
              onCompositionStart={() => {
                isComposingRef.current = true;
              }}
              onCompositionEnd={(e) => {
                isComposingRef.current = false;
                updateNodeContent(node.id, e.currentTarget.innerHTML);
              }}
              onFocus={() => setFocusedNodeId(node.id)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              style={node.color ? { color: node.color } : undefined}
              className={`outline-editable flex-1 min-w-0 outline-none break-words ${headingClass} ${
                node.completed ? 'line-through text-slate-400 dark:text-slate-500' : ''
              }`}
            />
          </div>

          {/* Smart one-click convert when user pastes a Bilibili/YouTube/Netease URL in text */}
          {detectedEmbedLink && (!node.embeds || node.embeds.length === 0) && (
            <button
              type="button"
              onClick={() => appendEmbed(plainText)}
              className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#f5eff0] dark:bg-[#2d2527] border border-[#e5d6d9] dark:border-[#46363a] px-2.5 py-0.5 text-[11px] font-medium text-[#8a5d66] dark:text-[#d4aeb5] hover:bg-[#ede3e5] dark:hover:bg-[#382d30] animate-pop"
            >
              <Sparkles className="w-3 h-3" /> 检测到视频/音乐链接 · 一键转为可播放嵌入卡片
            </button>
          )}

          {/* Inline embed URL input popover (Figure 4 Wolai style!) */}
          {embedDialog && (
            <div className="my-2 flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 shadow-lg max-w-lg animate-pop">
              <input
                autoFocus
                value={embedUrlInput}
                onChange={(e) => setEmbedUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && embedUrlInput.trim()) {
                    appendEmbed(embedUrlInput.trim(), embedDialog.type);
                    setEmbedUrlInput('');
                    setEmbedDialog(null);
                  }
                  if (e.key === 'Escape') setEmbedDialog(null);
                }}
                placeholder={embedDialog.placeholder}
                className="flex-1 bg-transparent text-xs outline-none px-1.5 text-slate-800 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => {
                  if (embedUrlInput.trim()) {
                    appendEmbed(embedUrlInput.trim(), embedDialog.type);
                    setEmbedUrlInput('');
                  }
                  setEmbedDialog(null);
                }}
                className="rounded-lg bg-slate-700 hover:bg-slate-600 dark:bg-slate-200 dark:text-slate-900 text-white px-3 py-1 text-xs font-semibold"
              >
                嵌入
              </button>
              <button
                type="button"
                onClick={() => setEmbedDialog(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Secondary note */}
          {(node.note !== undefined || editingNote) && (
            <textarea
              rows={1}
              value={node.note ?? ''}
              autoFocus={editingNote}
              placeholder="添加备注说明..."
              onChange={(e) => updateNodePatch(node.id, { note: e.target.value })}
              onBlur={() => {
                setEditingNote(false);
                if (!node.note?.trim()) updateNodePatch(node.id, { note: undefined });
              }}
              className="mt-0.5 w-full resize-none bg-transparent text-xs leading-relaxed text-slate-500 dark:text-slate-400 outline-none placeholder:text-slate-400"
            />
          )}

          {/* Embedded image(s) */}
          {(node.image || (node.images && node.images.length > 0)) && (() => {
            const imgList =
              node.images && node.images.length > 0 ? node.images : node.image ? [node.image] : [];
            return (
              <div className="mt-2 flex flex-wrap items-start gap-2">
                {imgList.map((src, idx) => (
                  <InteractiveNodeImage
                    key={idx}
                    src={src}
                    width={node.imageWidths?.[idx]}
                    maxHeightClass="max-h-72"
                    onResize={(nextW) => {
                      const nextWidths = { ...(node.imageWidths || {}) };
                      if (nextW === undefined) delete nextWidths[idx];
                      else nextWidths[idx] = nextW;
                      updateNodePatch(node.id, {
                        imageWidths: Object.keys(nextWidths).length > 0 ? nextWidths : undefined,
                      });
                    }}
                    onReplace={(nextSrc) => {
                      const nextList = imgList.map((item, i) => (i === idx ? nextSrc : item));
                      updateNodePatch(node.id, {
                        image: nextList[0],
                        images: nextList.length > 1 ? nextList : undefined,
                      });
                    }}
                    onDelete={() => {
                      const rest = imgList.filter((_, i) => i !== idx);
                      const nextWidths: Record<number, number> = {};
                      if (node.imageWidths) {
                        Object.entries(node.imageWidths).forEach(([k, v]) => {
                          const ki = Number(k);
                          if (ki < idx) nextWidths[ki] = v;
                          else if (ki > idx) nextWidths[ki - 1] = v;
                        });
                      }
                      updateNodePatch(node.id, {
                        image: rest[0],
                        images: rest.length > 1 ? rest : undefined,
                        imageWidths: Object.keys(nextWidths).length > 0 ? nextWidths : undefined,
                      });
                    }}
                  />
                ))}
              </div>
            );
          })()}

          {/* Embedded media players (Bilibili, Netease Music, YouTube, Local Video/Audio, Bookmarks) */}
          {node.embeds && node.embeds.length > 0 && (
            <div className="mt-1 space-y-2 max-w-2xl">
              {node.embeds.map((em) => (
                <MediaEmbedCard
                  key={em.id}
                  embed={em}
                  onRemove={() =>
                    updateNodePatch(node.id, {
                      embeds: (node.embeds ?? []).filter((x) => x.id !== em.id),
                    })
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Table Block */}
      {node.tableData && !node.collapsed && (
        <div className="ml-8">
          <InlineTableBlock nodeId={node.id} table={node.tableData} />
        </div>
      )}

      {/* Inline Embedded Mind Map */}
      {node.embedMindMap && !node.collapsed && (
        <div className="ml-8">
          <InlineMindMapBlock node={node} />
        </div>
      )}

      {/* Children */}
      {hasChildren && !node.collapsed && (
        <div
          className={`ml-7 pl-3 ${
            settings.showGuideLines ? 'border-l border-slate-200/80 dark:border-slate-700/70' : ''
          }`}
        >
          {node.children.map((child) => (
            <OutlineItem
              key={child.id}
              node={child}
              depth={depth + 1}
              visibleIds={visibleIds}
              searchQuery={selfMatchesSearch ? '' : searchQuery}
              activeTag={selfMatchesTag ? null : activeTag}
            />
          ))}
        </div>
      )}
    </div>
  );
};
