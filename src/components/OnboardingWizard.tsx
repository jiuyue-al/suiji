import React, { useState } from 'react';
import {
  Sun,
  Moon,
  Check,
  ArrowRight,
  ArrowLeft,
  ListTree,
  Columns2,
  Network,
  Upload,
  Sparkles,
  RefreshCw,
  SlidersHorizontal,
  Keyboard,
  ShieldCheck,
  Compass,
  Plus,
  IndentIncrease,
  IndentDecrease,
  CheckCircle2,
  Play,
  Globe,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { AppSettings, EditorFontFamily, ViewMode } from '../types';
import { pageBgStyle } from './DocSettingsPopover';
import { UI_THEME_PALETTES } from '../utils/colors';
import { APP_LANGUAGE_OPTIONS, useI18n } from '../utils/i18n';

type PageBg = NonNullable<AppSettings['pageBackground']>;

interface PracticeNode {
  id: string;
  text: string;
  level: number;
}

const STEP_META_KEYS = [
  { titleKey: 'onboarding.s0.title' as const, subtitleKey: 'onboarding.s0.sub' as const },
  { titleKey: 'onboarding.s1.title' as const, subtitleKey: 'onboarding.s1.sub' as const },
  { titleKey: 'onboarding.s2.title' as const, subtitleKey: 'onboarding.s2.sub' as const },
  { titleKey: 'onboarding.s3.title' as const, subtitleKey: 'onboarding.s3.sub' as const },
];

export const OnboardingWizard: React.FC = () => {
  const { lang, setLang, t } = useI18n();
  const {
    hydrated,
    settings,
    theme,
    viewMode,
    setTheme,
    setViewMode,
    updateSettings,
    hydrate,
  } = useWorkspaceStore();

  const [step, setStep] = useState(0);
  const [importing, setImporting] = useState(false);

  // Interactive mini-practice state for Step 0
  const [practiceNodes, setPracticeNodes] = useState<PracticeNode[]>([
    { id: 'p1', text: '本周工作与灵感清单', level: 0 },
    { id: 'p2', text: '按 Tab 或点右侧缩进按钮，把我变成子层级', level: 0 },
    { id: 'p3', text: '按 Enter 或点 + 新建同级条目', level: 1 },
  ]);
  const [activePracticeId, setActivePracticeId] = useState<string>('p2');
  const [doneOutline, setDoneOutline] = useState(false);
  const [doneViewSwitch, setDoneViewSwitch] = useState(false);
  const [previewMode, setPreviewMode] = useState<'outline' | 'split' | 'mindmap'>('outline');
  const [doneQuickDemo, setDoneQuickDemo] = useState(false);

  if (!hydrated || settings.onboardingCompleted) return null;

  const indentPracticeNode = (id: string, delta: 1 | -1) => {
    setPracticeNodes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, level: Math.max(0, Math.min(2, n.level + delta)) } : n))
    );
    setDoneOutline(true);
  };

  const addPracticeNodeAfter = (id: string) => {
    const idx = practiceNodes.findIndex((n) => n.id === id);
    const cur = practiceNodes[idx];
    const nextId = `p_${Date.now()}`;
    const nextNode: PracticeNode = {
      id: nextId,
      text: '新记录的灵感条目',
      level: cur ? cur.level : 0,
    };
    const nextList = [...practiceNodes];
    nextList.splice(idx + 1, 0, nextNode);
    setPracticeNodes(nextList.slice(0, 6));
    setActivePracticeId(nextId);
    setDoneOutline(true);
  };

  const practiceDoneCount = (doneOutline ? 1 : 0) + (doneViewSwitch ? 1 : 0) + (doneQuickDemo ? 1 : 0);

  const papers: { id: PageBg; label: string }[] = [
    { id: 'default', label: '纯净白' },
    { id: 'paper', label: '暖米纸' },
    { id: 'cream-grid', label: '奶油格' },
    { id: 'vintage', label: '复古格' },
    { id: 'dots', label: '手账点阵' },
  ];

  const fonts: { id: EditorFontFamily; label: string; preview: string }[] = [
    { id: 'sans', label: '系统黑体', preview: '清晰耐看，适合日常记录' },
    { id: 'modern-sans', label: '现代无衬线', preview: '俐落精致，适合长文阅读' },
    { id: 'serif', label: '优雅宋体', preview: '书卷质感，适合写作灵感' },
    { id: 'mono', label: '等宽字体', preview: '结构严谨，适合技术笔记' },
  ];

  const featuredPalettes = UI_THEME_PALETTES.slice(0, 6);

  const finish = (startTour = false) => {
    updateSettings({ onboardingCompleted: true });
    if (startTour) {
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent('suiji:start-interactive-tour'));
      }, 180);
    }
  };

  const handleImportMigration = async () => {
    if (!window.electronAPI?.importMigrationPack) return;
    setImporting(true);
    try {
      const res = await window.electronAPI.importMigrationPack();
      if (res?.ok) {
        await hydrate();
        updateSettings({ onboardingCompleted: true });
      }
    } finally {
      setImporting(false);
    }
  };

  const metaKey = STEP_META_KEYS[step];

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-pop">
        {/* Progress header */}
        <div className="px-7 pt-6 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] flex items-center justify-center shrink-0">
              <Sparkles className="size-4 text-[var(--ui-accent-text)]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 text-balance">
                {t(metaKey.titleKey)}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{t(metaKey.subtitleKey)}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {STEP_META_KEYS.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`第 ${i + 1} 步`}
                onClick={() => setStep(i)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  i === step
                    ? 'w-6 bg-[var(--ui-accent)]'
                    : i < step
                      ? 'w-2.5 bg-slate-400 dark:bg-slate-500'
                      : 'w-2 bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step Body */}
        <div className="p-7 space-y-5 max-h-[68dvh] overflow-y-auto">
          {step === 0 && (
            <>
              {/* First-Launch Language Picker */}
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Globe className="size-3.5 text-[var(--ui-accent)]" />
                    <span>{t('lang.title')}</span>
                  </div>
                  <span className="text-[10px] text-slate-400">{t('lang.desc')}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {APP_LANGUAGE_OPTIONS.map((opt) => {
                    const active = lang === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLang(opt.id)}
                        className={`rounded-xl border px-2.5 py-2 text-left transition ${
                          active
                            ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] ring-1 ring-[var(--ui-accent)]'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {opt.label}
                          </span>
                          {active && <Check className="size-3.5 text-[var(--ui-accent-text)] shrink-0" />}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5 truncate">{opt.sample}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interactive progress banner */}
              <div className="flex items-center justify-between rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)]/70 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ui-accent-text)]">
                  <Play className="size-3.5 shrink-0" />
                  <span>{t('onboarding.practiceBanner')}</span>
                </div>
                <span className="text-[11px] font-bold tabular-nums text-[var(--ui-accent-text)] shrink-0">
                  {practiceDoneCount} / 3
                </span>
              </div>

              {/* Practice 1: Interactive Mini Outline */}
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`size-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                        doneOutline
                          ? 'bg-emerald-500 text-white'
                          : 'bg-[var(--ui-accent)] text-white'
                      }`}
                    >
                      {doneOutline ? <Check className="size-3" /> : '1'}
                    </span>
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      试一试大纲层级（点按钮或按 Tab / Enter）
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => indentPracticeNode(activePracticeId, -1)}
                      title="左移升级 (Shift+Tab)"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent)] transition"
                    >
                      <IndentDecrease className="size-3" /> 升级
                    </button>
                    <button
                      type="button"
                      onClick={() => indentPracticeNode(activePracticeId, 1)}
                      title="右移缩进 (Tab)"
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--ui-accent-text)] hover:opacity-90 transition"
                    >
                      <IndentIncrease className="size-3" /> 缩进
                    </button>
                    <button
                      type="button"
                      onClick={() => addPracticeNodeAfter(activePracticeId)}
                      title="新建同级 (Enter)"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent)] transition"
                    >
                      <Plus className="size-3" /> 新建
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900/80 p-2.5 space-y-1">
                  {practiceNodes.map((node) => {
                    const isActive = node.id === activePracticeId;
                    return (
                      <div
                        key={node.id}
                        onClick={() => setActivePracticeId(node.id)}
                        style={{ paddingLeft: `${node.level * 22 + 8}px` }}
                        className={`flex items-center gap-2 rounded-lg py-1.5 pr-2 transition-all cursor-text ${
                          isActive
                            ? 'bg-[var(--ui-accent-soft)]/70 ring-1 ring-[var(--ui-accent-border)]'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <span className="size-1.5 rounded-full bg-[var(--ui-accent)] shrink-0" />
                        <input
                          type="text"
                          value={node.text}
                          onFocus={() => setActivePracticeId(node.id)}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPracticeNodes((prev) =>
                              prev.map((n) => (n.id === node.id ? { ...n, text: val } : n))
                            );
                            setDoneOutline(true);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Tab') {
                              e.preventDefault();
                              indentPracticeNode(node.id, e.shiftKey ? -1 : 1);
                            } else if (e.key === 'Enter') {
                              e.preventDefault();
                              addPracticeNodeAfter(node.id);
                            }
                          }}
                          className="flex-1 bg-transparent text-xs text-slate-800 dark:text-slate-100 outline-none"
                        />
                        <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                          L{node.level + 1}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Practice 2: Live View Switcher Preview */}
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`size-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                        doneViewSwitch
                          ? 'bg-emerald-500 text-white'
                          : 'bg-[var(--ui-accent)] text-white'
                      }`}
                    >
                      {doneViewSwitch ? <Check className="size-3" /> : '2'}
                    </span>
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      试一试一份内容秒切多种视角
                    </span>
                  </div>
                  <div className="inline-flex items-center rounded-lg bg-slate-200/80 dark:bg-slate-800 p-0.5 text-[11px] font-medium">
                    {(
                      [
                        { id: 'outline', label: '大纲', icon: ListTree },
                        { id: 'split', label: '实时分屏', icon: Columns2 },
                        { id: 'mindmap', label: '思维导图', icon: Network },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      const active = previewMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setPreviewMode(m.id);
                            setViewMode(m.id);
                            setDoneViewSwitch(true);
                          }}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                            active
                              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                          }`}
                        >
                          <Icon className="size-3" />
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mini visual preview reflecting current mode */}
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900/80 p-3">
                  {previewMode === 'outline' && (
                    <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">• 本周核心计划</div>
                      <div className="pl-4">• 整理选题大纲与参考资料</div>
                      <div className="pl-8 text-slate-400">• 勾选待办 / 插入互动表格</div>
                    </div>
                  )}
                  {previewMode === 'split' && (
                    <div className="grid grid-cols-2 gap-3 items-center text-[11px]">
                      <div className="space-y-1 border-r border-slate-200 dark:border-slate-700 pr-3 text-slate-600 dark:text-slate-300">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">• 左侧写大纲</div>
                        <div className="pl-3">• 结构自动同步 →</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-[var(--ui-accent)] text-white px-2 py-1 text-[10px] font-semibold">
                          核心主题
                        </span>
                        <span className="h-px w-4 bg-slate-300 dark:bg-slate-600" />
                        <div className="space-y-1">
                          <div className="rounded-md border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] px-2 py-0.5 text-[10px] text-[var(--ui-accent-text)]">
                            右侧导图实时生长
                          </div>
                          <div className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[10px] text-slate-500">
                            支持拖线新建
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                  {previewMode === 'mindmap' && (
                    <div className="flex items-center justify-center gap-3 py-1">
                      <span className="rounded-lg bg-[var(--ui-accent)] text-white px-3 py-1.5 text-[11px] font-semibold shadow-2xs">
                        中心主题
                      </span>
                      <div className="flex flex-col gap-1.5">
                        <span className="rounded-lg border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--ui-accent-text)]">
                          分支 A · 向右/双向/鱼骨 6 套布局
                        </span>
                        <span className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-0.5 text-[10px] text-slate-600 dark:text-slate-300">
                          分支 B · 滚轮/双指缩放与原地编辑
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Practice 3: Quick Shortcuts & Demo */}
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/40 px-3.5 py-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <span
                      className={`size-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                        doneQuickDemo
                          ? 'bg-emerald-500 text-white'
                          : 'bg-[var(--ui-accent)] text-white'
                      }`}
                    >
                      {doneQuickDemo ? <Check className="size-3" /> : '3'}
                    </span>
                    <Keyboard className="size-3.5 text-[var(--ui-accent)]" />
                    <span>记住 4 个高频效率快捷键</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDoneQuickDemo(true)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                      doneQuickDemo
                        ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25'
                        : 'border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[var(--ui-accent)]'
                    }`}
                  >
                    <CheckCircle2 className="size-3" />
                    {doneQuickDemo ? '已记住' : '我记住了'}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {[
                    { key: 'Shift + Enter', label: '新建子节点' },
                    { key: 'Tab', label: '缩进 / 层级图' },
                    { key: 'Ctrl + K', label: '全局搜索跳转' },
                    { key: 'Ctrl + Space', label: '聚光灯智能速记' },
                  ].map((s) => (
                    <div
                      key={s.key}
                      onClick={() => setDoneQuickDemo(true)}
                      className="rounded-lg bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-700 hover:border-[var(--ui-accent-border)] cursor-pointer transition"
                    >
                      <div className="font-mono text-[10px] font-semibold text-slate-800 dark:text-slate-100">
                        {s.key}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  1. 明暗主题
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      theme === 'light'
                        ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] ring-1 ring-[var(--ui-accent)]'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <Sun className="size-4 text-amber-500" />
                      {theme === 'light' && <Check className="size-4 text-[var(--ui-accent-text)]" />}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">随记纯净浅色</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">干净通透的中性纸白</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      theme === 'dark'
                        ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] ring-1 ring-[var(--ui-accent)]'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <Moon className="size-4 text-slate-500 dark:text-slate-300" />
                      {theme === 'dark' && <Check className="size-4 text-[var(--ui-accent-text)]" />}
                    </div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">深邃炭灰夜间</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">低眩光层次护眼暗色</div>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">2. 整体美学配色方案</span>
                  <span className="text-[10px] text-slate-400">设置中可查看完整视觉规范并自由定制</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {featuredPalettes.map((p) => {
                    const active = (settings.uiPalette ?? 'morandi-slate') === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          updateSettings({
                            uiPalette: p.id,
                            ...(p.recommendedSurface ? { uiSurface: p.recommendedSurface } : {}),
                          })
                        }
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                          active
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-xs'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium truncate">{p.label}</div>
                          <div className="text-[10px] opacity-70 truncate">{p.tag}</div>
                        </div>
                        <div className="flex items-center -space-x-1 shrink-0">
                          {p.swatches.map((hex, i) => (
                            <span
                              key={i}
                              className="size-3 rounded-full border border-white dark:border-slate-900"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">3. 界面缩放比例</span>
                  <span className="tabular-nums text-slate-500">{Math.round((settings.uiScale ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.9}
                  max={1.2}
                  step={0.05}
                  value={settings.uiScale ?? 1}
                  onChange={(e) => updateSettings({ uiScale: Number(e.target.value) })}
                  className="w-full accent-[var(--ui-accent)]"
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  1. 默认写作纸张质感
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {papers.map((p) => {
                    const active = (settings.pageBackground ?? 'default') === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => updateSettings({ pageBackground: p.id })}
                        className="flex flex-col items-center gap-1.5 text-center"
                      >
                        <span
                          style={pageBgStyle(p.id, false)}
                          className={`block w-full h-12 rounded-xl border-2 transition ${
                            active
                              ? 'border-[var(--ui-accent)] shadow-xs'
                              : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                          }`}
                        />
                        <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                          {p.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  2. 默认写作字体
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {fonts.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => updateSettings({ fontFamily: f.id })}
                      className={`rounded-xl border px-3.5 py-2 text-left transition ${
                        settings.fontFamily === f.id
                          ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">{f.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{f.preview}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  3. 最常用的编辑视图
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'outline', label: '极简大纲', desc: '专注条目层级思考', icon: ListTree },
                      { id: 'split', label: '实时分屏', desc: '左大纲右导图同步', icon: Columns2 },
                      { id: 'mindmap', label: '思维导图', desc: '发散式结构可视化', icon: Network },
                    ] as { id: ViewMode; label: string; desc: string; icon: React.ElementType }[]
                  ).map((v) => {
                    const Icon = v.icon;
                    const active = viewMode === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setViewMode(v.id)}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <Icon className="size-4 text-[var(--ui-accent)] mb-1.5" />
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{v.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{v.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="space-y-2.5">
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 flex items-start gap-3">
                  <div className="size-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                    <ShieldCheck className="size-4 text-[var(--ui-accent)]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      数据导出、定期备份与换机迁移
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 mt-0.5">
                      在左下角「设置 → 数据与备份」中，可随时一键导出「完整迁移包 (.zip)」（含全部笔记、图片与偏好）或将存储目录改到同步盘，换电脑或重装系统也不怕丢数据。
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 flex items-start gap-3">
                  <div className="size-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                    <RefreshCw className="size-4 text-[var(--ui-accent)]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      自动检查更新与版本升级
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 mt-0.5">
                      软件启动时会自动检查新版本，有新版时会在左下角「设置」图标旁显示红点；你也可以随时在「设置 → 关于与更新」中手动检查更新，新版覆盖安装会自动保留所有本地笔记。
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 flex items-start gap-3">
                  <div className="size-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                    <SlidersHorizontal className="size-4 text-[var(--ui-accent)]" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      个性化偏好随时微调
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 mt-0.5">
                      编辑页右上角「页面设置」可给单篇笔记导入背景图与调整排版；「设置」里可随时切换美学配色、快捷键、AI 模型与语音转写，也可一键重新打开本引导。
                    </p>
                  </div>
                </div>
              </div>

              {window.electronAPI?.importMigrationPack && (
                <div className="rounded-xl border border-dashed border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">已有旧电脑的随记数据？</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      可现在一键导入之前导出的「随记换机迁移包 (.zip)」
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => void handleImportMigration()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 shrink-0 transition"
                  >
                    <Upload className="size-3.5" /> {importing ? '导入中...' : '导入迁移包'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-7 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => finish(false)}
            className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
          >
            {t('common.skip')}
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <ArrowLeft className="size-3.5" /> {t('common.prev')}
              </button>
            )}
            {step < STEP_META_KEYS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-medium hover:opacity-90 transition shadow-xs"
              >
                {t('common.next')} <ArrowRight className="size-3.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => finish(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  {t('common.startDirect')}
                </button>
                <button
                  type="button"
                  onClick={() => finish(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-semibold hover:opacity-90 transition shadow-xs"
                >
                  <Compass className="size-3.5" /> {t('common.startTour')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
