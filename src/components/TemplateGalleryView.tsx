import React, { useMemo, useState } from 'react';
import { confirmDialog } from './ConfirmDialog';
import {
  Sparkles,
  Check,
  Trash2,
  Search,
  Tags,
  Plus,
  Pencil,
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { DOCUMENT_TEMPLATES, DocumentTemplate } from '../data/templates';
import { SavedTemplate, TagColor } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { cloneTree } from '../utils/tree';

const DEFAULT_TEMPLATE_TAGS = Array.from(new Set(DOCUMENT_TEMPLATES.map((t) => t.category)));

const CATEGORY_EMOJI: Record<string, string> = {
  内容创作: '🎨',
  视频制作: '🎬',
  学习笔记: '📖',
  生活规划: '🌿',
  'AI 创作': '✨',
  工作协作: '📋',
};
const categoryEmoji = (c: string) => CATEGORY_EMOJI[c] ?? '✦';

// Harmonious, refined editorial stationery palette per tagColor (zero harsh neon gradients!)
const CARD_PALETTE: Record<
  TagColor,
  { surface: string; bar: string; badge: string; title: string; dot: string }
> = {
  none: {
    surface: 'bg-[#f6f6f7] dark:bg-slate-800/80',
    bar: 'bg-[#8f959e]',
    badge: 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700',
    title: 'text-slate-800 dark:text-slate-100',
    dot: '#8f959e',
  },
  gray: {
    surface: 'bg-[#f4f5f7] dark:bg-slate-800/80',
    bar: 'bg-[#64748b]',
    badge: 'bg-white/80 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700',
    title: 'text-slate-800 dark:text-slate-100',
    dot: '#64748b',
  },
  blue: {
    surface: 'bg-[#eef3f8] dark:bg-[#1e2733]',
    bar: 'bg-[#5c7fa3]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#3c5a78] dark:text-[#9ec0e2] border-[#d3e1ef] dark:border-[#32455a]',
    title: 'text-[#243b53] dark:text-[#e2ecf6]',
    dot: '#5c7fa3',
  },
  green: {
    surface: 'bg-[#edf5f0] dark:bg-[#1c2924]',
    bar: 'bg-[#578c70]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#34614a] dark:text-[#95c9ad] border-[#cde3d6] dark:border-[#2e483d]',
    title: 'text-[#214232] dark:text-[#e0f0e8]',
    dot: '#578c70',
  },
  yellow: {
    surface: 'bg-[#faf5e8] dark:bg-[#2b261b]',
    bar: 'bg-[#bfa054]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#7a6024] dark:text-[#dfd09e] border-[#ebe0c0] dark:border-[#4b422c]',
    title: 'text-[#4a3914] dark:text-[#f5eedc]',
    dot: '#bfa054',
  },
  orange: {
    surface: 'bg-[#faf1ea] dark:bg-[#2c221c]',
    bar: 'bg-[#c48158]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#804b2b] dark:text-[#e3b193] border-[#edd8c8] dark:border-[#4e3b30]',
    title: 'text-[#522e19] dark:text-[#f5e7de]',
    dot: '#c48158',
  },
  red: {
    surface: 'bg-[#f8efef] dark:bg-[#2b2023]',
    bar: 'bg-[#b87178]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#7d4147] dark:text-[#dfa5ab] border-[#ebd5d7] dark:border-[#4d3538]',
    title: 'text-[#50252a] dark:text-[#f3e3e5]',
    dot: '#b87178',
  },
  purple: {
    surface: 'bg-[#f3f0f8] dark:bg-[#24202e]',
    bar: 'bg-[#8271a6]',
    badge: 'bg-white/80 dark:bg-slate-900/50 text-[#534475] dark:text-[#beb1dc] border-[#dfd8ee] dark:border-[#3e3752]',
    title: 'text-[#352a4d] dark:text-[#eae5f5]',
    dot: '#8271a6',
  },
};

export const TemplateGalleryView: React.FC = () => {
  const { customTemplates, settings, updateSettings, createDocument, deleteCustomTemplate, setAiModalOpen } =
    useWorkspaceStore();
  const [selectedCat, setSelectedCat] = useState<string>('全部');
  const [q, setQ] = useState('');
  const [managingTags, setManagingTags] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [renamingTag, setRenamingTag] = useState<{ oldName: string; value: string } | null>(null);
  const [editingCardTagId, setEditingCardTagId] = useState<string | null>(null);

  const tagOverrides = settings.templateTagOverrides ?? {};
  const managedTags = useMemo(() => {
    const base = settings.templateTags && settings.templateTags.length > 0 ? settings.templateTags : DEFAULT_TEMPLATE_TAGS;
    const extras = customTemplates.map((t) => tagOverrides[t.id] ?? t.category).filter((c) => !base.includes(c));
    return Array.from(new Set([...base, ...extras]));
  }, [settings.templateTags, customTemplates, tagOverrides]);

  const getTemplateTag = (id: string, fallback: string) => tagOverrides[id] ?? fallback;

  const matchQ = (t: { title: string; subtitle: string; category: string; id: string }) => {
    if (!q.trim()) return true;
    const kw = q.trim().toLowerCase();
    const tag = getTemplateTag(t.id, t.category);
    return `${t.title}${t.subtitle}${tag}`.toLowerCase().includes(kw);
  };

  const allCategories = [
    '全部',
    ...(customTemplates.length > 0 ? ['AI 定制模板'] : []),
    ...managedTags,
  ];

  const countForCategory = (cat: string) => {
    if (cat === '全部') return DOCUMENT_TEMPLATES.length + customTemplates.length;
    if (cat === 'AI 定制模板') return customTemplates.length;
    const builtinCount = DOCUMENT_TEMPLATES.filter((t) => getTemplateTag(t.id, t.category) === cat).length;
    const customCount = customTemplates.filter((t) => getTemplateTag(t.id, t.category) === cat).length;
    return builtinCount + customCount;
  };

  const filteredCustom =
    selectedCat === '全部' || selectedCat === 'AI 定制模板'
      ? customTemplates
      : customTemplates.filter((t) => getTemplateTag(t.id, t.category) === selectedCat);

  const filteredBuiltin =
    selectedCat === 'AI 定制模板'
      ? []
      : selectedCat === '全部'
        ? DOCUMENT_TEMPLATES
        : DOCUMENT_TEMPLATES.filter((t) => getTemplateTag(t.id, t.category) === selectedCat);

  const saveTags = (nextTags: string[], nextOverrides?: Record<string, string>) => {
    updateSettings({
      templateTags: nextTags,
      ...(nextOverrides ? { templateTagOverrides: nextOverrides } : {}),
    });
  };

  const handleAddTag = () => {
    const trimmed = newTagInput.trim();
    if (!trimmed || managedTags.includes(trimmed)) {
      setNewTagInput('');
      return;
    }
    saveTags([...managedTags, trimmed]);
    setNewTagInput('');
  };

  const handleRenameTag = (oldName: string, nextNameRaw: string) => {
    const nextName = nextNameRaw.trim();
    setRenamingTag(null);
    if (!nextName || nextName === oldName || managedTags.includes(nextName)) return;
    const nextTags = managedTags.map((t) => (t === oldName ? nextName : t));
    const nextOverrides: Record<string, string> = { ...tagOverrides };
    for (const tpl of DOCUMENT_TEMPLATES) {
      if (getTemplateTag(tpl.id, tpl.category) === oldName) nextOverrides[tpl.id] = nextName;
    }
    for (const tpl of customTemplates) {
      if (getTemplateTag(tpl.id, tpl.category) === oldName) nextOverrides[tpl.id] = nextName;
    }
    saveTags(nextTags, nextOverrides);
    if (selectedCat === oldName) setSelectedCat(nextName);
  };

  const handleDeleteTag = (tagName: string) => {
    const nextTags = managedTags.filter((t) => t !== tagName);
    saveTags(nextTags);
    if (selectedCat === tagName) setSelectedCat('全部');
  };

  const handleMoveTag = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= managedTags.length) return;
    const next = [...managedTags];
    [next[index], next[target]] = [next[target], next[index]];
    saveTags(next);
  };

  const handleAssignTemplateTag = (tplId: string, nextTag: string) => {
    updateSettings({
      templateTagOverrides: { ...tagOverrides, [tplId]: nextTag },
    });
    setEditingCardTagId(null);
  };

  const useBuiltinTemplate = (tpl: DocumentTemplate) => {
    createDocument(tpl.title, null, {
      nodes: tpl.buildNodes(),
      category: getTemplateTag(tpl.id, tpl.category),
      colorTag: tpl.colorTag,
    });
  };

  const useSavedTemplate = (tpl: SavedTemplate) => {
    createDocument(tpl.title, null, {
      nodes: cloneTree(tpl.nodes),
      category: getTemplateTag(tpl.id, tpl.category),
      colorTag: tpl.colorTag,
    });
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[var(--app-bg)] animate-fade-slide">
      <div className="mx-auto w-full max-w-[2200px] px-6 sm:px-10 py-8 pb-24">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50 text-balance">
              精选模板中心
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 text-pretty">
              包含结构化折叠块、内嵌思维导图与专属 AI 定制模板，点击卡片标签可随时梳理归类
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setManagingTags((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                managingTags
                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
            >
              <Tags className="size-3.5" /> {managingTags ? '完成标签整理' : '自定义与梳理标签'}
            </button>
            <button
              type="button"
              onClick={() => setAiModalOpen(true, 'template')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-medium shadow-xs hover:opacity-90 transition"
            >
              <Sparkles className="size-3.5" /> AI 智能创建模板
            </button>
          </div>
        </div>

        {/* Category pills + Search */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {allCategories.map((c) => {
            const count = countForCategory(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCat(c)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  selectedCat === c
                    ? 'bg-[var(--ui-accent)] text-white font-semibold shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                <span>{c}</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    selectedCat === c ? 'opacity-80' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
          <div className="relative ml-auto flex items-center">
            <Search className="size-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索模板或标签..."
              className="w-48 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 outline-none focus:border-slate-400"
            />
          </div>
        </div>

        {/* Inline Custom Tag Manager Drawer */}
        {managingTags && (
          <div className="mb-6 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/85 dark:bg-slate-900/70 p-4 space-y-3 animate-pop">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                标签梳理与自定义（支持新建、改名、排序、删除；点击下方任意模板卡片左上角标签可直接重新归类）
              </div>
              <button
                type="button"
                onClick={async () => {
                  const ok = await confirmDialog({
                    title: '恢复默认模板标签',
                    message: '确定要恢复默认模板标签与归类吗？（按 Ctrl+Z 可撤回）',
                    confirmText: '恢复默认',
                    tone: 'accent',
                  });
                  if (!ok) return;
                  updateSettings({ templateTags: undefined, templateTagOverrides: undefined });
                  setSelectedCat('全部');
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="size-3" /> 恢复默认标签
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {managedTags.map((tag, idx) => {
                const isRenaming = renamingTag?.oldName === tag;
                return (
                  <div
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 shadow-2xs"
                  >
                    {isRenaming ? (
                      <input
                        autoFocus
                        value={renamingTag.value}
                        onChange={(e) => setRenamingTag({ oldName: tag, value: e.target.value })}
                        onBlur={() => handleRenameTag(tag, renamingTag.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameTag(tag, renamingTag.value);
                          if (e.key === 'Escape') setRenamingTag(null);
                        }}
                        className="w-24 rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 text-xs outline-none"
                      />
                    ) : (
                      <span className="font-medium">{tag}</span>
                    )}
                    <button
                      type="button"
                      title="左移"
                      disabled={idx === 0}
                      onClick={() => handleMoveTag(idx, -1)}
                      className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25"
                    >
                      <ChevronLeft className="size-3" />
                    </button>
                    <button
                      type="button"
                      title="右移"
                      disabled={idx === managedTags.length - 1}
                      onClick={() => handleMoveTag(idx, 1)}
                      className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25"
                    >
                      <ChevronRight className="size-3" />
                    </button>
                    <button
                      type="button"
                      title="重命名"
                      onClick={() => setRenamingTag({ oldName: tag, value: tag })}
                      className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <Pencil className="size-3" />
                    </button>
                    <button
                      type="button"
                      title="移除标签"
                      onClick={() => handleDeleteTag(tag)}
                      className="p-0.5 text-slate-400 hover:text-[var(--ui-danger)]"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                );
              })}

              <div className="inline-flex items-center gap-1 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-800/80 px-2 py-0.5">
                <input
                  value={newTagInput}
                  onChange={(e) => setNewTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddTag();
                  }}
                  placeholder="输入新标签名..."
                  className="w-28 bg-transparent px-1 py-1 text-xs text-slate-700 dark:text-slate-200 outline-none placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="inline-flex items-center gap-0.5 rounded-lg bg-[var(--ui-accent)] text-white px-2 py-1 text-[11px] font-medium hover:opacity-90"
                >
                  <Plus className="size-3" /> 添加
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Editorial Stationery Template Cards */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-5 mt-4">
          {filteredCustom.filter(matchQ).map((tpl) => {
            const pal = CARD_PALETTE[tpl.colorTag] ?? CARD_PALETTE.purple;
            const currentTag = getTemplateTag(tpl.id, tpl.category);
            return (
              <div
                key={tpl.id}
                onClick={() => useSavedTemplate(tpl)}
                className="card-interactive group relative cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className={`h-1 w-full ${pal.bar}`} />
                <div className={`relative px-5 pt-4 pb-5 ${pal.surface}`}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {editingCardTagId === tpl.id ? (
                      <select
                        autoFocus
                        value={currentTag}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={() => setEditingCardTagId(null)}
                        onChange={(e) => handleAssignTemplateTag(tpl.id, e.target.value)}
                        className="rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 outline-none"
                      >
                        {managedTags.map((tag) => (
                          <option key={tag} value={tag}>
                            {tag}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <button
                        type="button"
                        title="点击修改此模板所属标签"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingCardTagId(tpl.id);
                        }}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium hover:brightness-95 transition ${pal.badge}`}
                      >
                        <span className="size-1.5 rounded-full" style={{ backgroundColor: pal.dot }} />
                        {currentTag} · AI 定制
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`删除自定义模板 ${tpl.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteCustomTemplate(tpl.id);
                      }}
                      title="删除此自定义模板"
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-lg bg-white/70 dark:bg-slate-800/70 text-slate-400 hover:text-[var(--ui-danger)] transition"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className={`text-[15px] font-semibold leading-snug text-balance ${pal.title}`}>
                      {tpl.title}
                    </h3>
                    <span className="text-xl shrink-0 opacity-85" aria-hidden>
                      {categoryEmoji(currentTag)}
                    </span>
                  </div>
                </div>
                <div className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2 text-pretty">
                    {tpl.subtitle}
                  </p>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 group-hover:bg-[var(--ui-accent)] group-hover:text-white group-hover:border-transparent px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition">
                    <Check className="size-3" /> 使用
                  </span>
                </div>
              </div>
            );
          })}

          {filteredBuiltin.filter(matchQ).map((tpl) => {
            const pal = CARD_PALETTE[tpl.colorTag] ?? CARD_PALETTE.gray;
            const currentTag = getTemplateTag(tpl.id, tpl.category);
            return (
              <div
                key={tpl.id}
                onClick={() => useBuiltinTemplate(tpl)}
                className="card-interactive group cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className={`h-1 w-full ${pal.bar}`} />
                <div className={`relative px-5 pt-4 pb-5 ${pal.surface}`}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {editingCardTagId === tpl.id ? (
                      <select
                        autoFocus
                        value={currentTag}
                        onClick={(e) => e.stopPropagation()}
                        onBlur={() => setEditingCardTagId(null)}
                        onChange={(e) => handleAssignTemplateTag(tpl.id, e.target.value)}
                        className="rounded-full border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 outline-none"
                      >
                        {managedTags.map((tag) => (
                          <option key={tag} value={tag}>
                            {tag}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <button
                        type="button"
                        title="点击修改此模板所属标签"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingCardTagId(tpl.id);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium hover:brightness-95 transition ${pal.badge}`}
                      >
                        <span className="size-1.5 rounded-full" style={{ backgroundColor: pal.dot }} />
                        {currentTag}
                      </button>
                    )}
                    <span className="text-xl opacity-85 transition-transform duration-200 group-hover:scale-110" aria-hidden>
                      {tpl.emoji ?? categoryEmoji(currentTag)}
                    </span>
                  </div>
                  <h3 className={`text-[15px] font-semibold leading-snug text-balance ${pal.title}`}>
                    {tpl.title}
                  </h3>
                </div>
                <div className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2 text-pretty">
                    {tpl.subtitle}
                  </p>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 group-hover:bg-[var(--ui-accent)] group-hover:text-white group-hover:border-transparent px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition">
                    <Check className="size-3" /> 使用
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
