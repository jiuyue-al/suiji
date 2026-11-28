import React, { useState } from 'react';
import { Sparkles, Check, Trash2, Search } from 'lucide-react';
import { DOCUMENT_TEMPLATES, DocumentTemplate } from '../data/templates';
import { SavedTemplate, TagColor } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { cloneTree } from '../utils/tree';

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
  const { customTemplates, createDocument, deleteCustomTemplate, setAiModalOpen } = useWorkspaceStore();
  const [selectedCat, setSelectedCat] = useState<string>('全部');
  const [q, setQ] = useState('');
  const matchQ = (t: { title: string; subtitle: string }) =>
    !q.trim() || `${t.title}${t.subtitle}`.toLowerCase().includes(q.trim().toLowerCase());

  const allCategories = [
    '全部',
    ...(customTemplates.length > 0 ? ['AI 定制模板'] : []),
    ...Array.from(
      new Set([
        ...DOCUMENT_TEMPLATES.map((t) => t.category),
        ...customTemplates.map((t) => t.category),
      ])
    ),
  ];

  const filteredCustom =
    selectedCat === '全部' || selectedCat === 'AI 定制模板'
      ? customTemplates
      : customTemplates.filter((t) => t.category === selectedCat);

  const filteredBuiltin =
    selectedCat === 'AI 定制模板'
      ? []
      : selectedCat === '全部'
      ? DOCUMENT_TEMPLATES
      : DOCUMENT_TEMPLATES.filter((t) => t.category === selectedCat);

  const useBuiltinTemplate = (tpl: DocumentTemplate) => {
    createDocument(tpl.title, null, {
      nodes: tpl.buildNodes(),
      category: tpl.category,
      colorTag: tpl.colorTag,
    });
  };

  const useSavedTemplate = (tpl: SavedTemplate) => {
    createDocument(tpl.title, null, {
      nodes: cloneTree(tpl.nodes),
      category: tpl.category,
      colorTag: tpl.colorTag,
    });
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[var(--app-bg)] animate-fade-slide">
      <div className="mx-auto max-w-6xl px-10 py-8 pb-24">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50 text-balance">
              精选模板中心
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 text-pretty">
              包含结构化折叠块、内嵌思维导图与专属 AI 定制模板，点击即可套用
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAiModalOpen(true, 'template')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700 dark:bg-slate-200 text-white dark:text-slate-900 px-4 py-2 text-xs font-medium shadow-xs hover:bg-slate-600 dark:hover:bg-slate-100"
          >
            <Sparkles className="size-3.5" /> AI 智能创建模板
          </button>
        </div>

        {/* Category pills + Search */}
        <div className="flex flex-wrap items-center gap-2 mb-8">
          {allCategories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setSelectedCat(c)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                selectedCat === c
                  ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white font-semibold'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700'
              }`}
            >
              {c}
            </button>
          ))}
          <div className="relative ml-auto flex items-center">
            <Search className="size-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索模板..."
              className="w-48 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 outline-none focus:border-slate-400"
            />
          </div>
        </div>

        {/* Editorial Stationery Template Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCustom.filter(matchQ).map((tpl) => {
            const pal = CARD_PALETTE[tpl.colorTag] ?? CARD_PALETTE.purple;
            return (
              <div
                key={tpl.id}
                onClick={() => useSavedTemplate(tpl)}
                className="card-interactive group relative cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className={`h-1 w-full ${pal.bar}`} />
                <div className={`relative px-5 pt-4 pb-5 ${pal.surface}`}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${pal.badge}`}>
                      <span className="size-1.5 rounded-full" style={{ backgroundColor: pal.dot }} />
                      {tpl.category} · AI 定制
                    </span>
                    <button
                      type="button"
                      aria-label={`删除自定义模板 ${tpl.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteCustomTemplate(tpl.id);
                      }}
                      title="删除此自定义模板"
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-lg bg-white/70 dark:bg-slate-800/70 text-slate-400 hover:text-red-600 transition"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className={`text-[15px] font-semibold leading-snug text-balance ${pal.title}`}>
                      {tpl.title}
                    </h3>
                    <span className="text-xl shrink-0 opacity-85" aria-hidden>
                      {categoryEmoji(tpl.category)}
                    </span>
                  </div>
                </div>
                <div className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2 text-pretty">
                    {tpl.subtitle}
                  </p>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 group-hover:bg-slate-800 dark:group-hover:bg-slate-100 group-hover:text-white dark:group-hover:text-slate-900 group-hover:border-transparent px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition">
                    <Check className="size-3" /> 使用
                  </span>
                </div>
              </div>
            );
          })}

          {filteredBuiltin.filter(matchQ).map((tpl) => {
            const pal = CARD_PALETTE[tpl.colorTag] ?? CARD_PALETTE.gray;
            return (
              <div
                key={tpl.id}
                onClick={() => useBuiltinTemplate(tpl)}
                className="card-interactive group cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className={`h-1 w-full ${pal.bar}`} />
                <div className={`relative px-5 pt-4 pb-5 ${pal.surface}`}>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${pal.badge}`}>
                      <span className="size-1.5 rounded-full" style={{ backgroundColor: pal.dot }} />
                      {tpl.category}
                    </span>
                    <span className="text-xl opacity-85 transition-transform duration-200 group-hover:scale-110" aria-hidden>
                      {tpl.emoji ?? categoryEmoji(tpl.category)}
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
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 group-hover:bg-slate-800 dark:group-hover:bg-slate-100 group-hover:text-white dark:group-hover:text-slate-900 group-hover:border-transparent px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 transition">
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
