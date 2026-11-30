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
  HardDrive,
  RefreshCw,
  SlidersHorizontal,
  Keyboard,
  ShieldCheck,
  Palette,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { AppSettings, EditorFontFamily, ViewMode } from '../types';
import { pageBgStyle } from './DocSettingsPopover';
import { UI_THEME_PALETTES } from '../utils/colors';

type PageBg = NonNullable<AppSettings['pageBackground']>;

const STEP_META = [
  { title: '欢迎使用「随记」', subtitle: '1 分钟了解核心用法与高频快捷键，随时可跳过' },
  { title: '外观与美学配色偏好', subtitle: '挑选最顺眼的明暗模式与全局视觉配色，实时生效' },
  { title: '写作纸张与默认视图', subtitle: '设定纸张质感、字体与你最习惯的思考视图' },
  { title: '备份、更新与安全指引', subtitle: '了解本地数据备份与版本更新方式，安心长期使用' },
];

export const OnboardingWizard: React.FC = () => {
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

  if (!hydrated || settings.onboardingCompleted) return null;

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

  const finish = () => {
    updateSettings({ onboardingCompleted: true });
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

  const meta = STEP_META[step];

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
                {meta.title}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{meta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {STEP_META.map((_, i) => (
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    icon: ListTree,
                    title: '一份笔记，四种视角',
                    desc: '大纲写作、实时分屏、思维导图、自由画板与项目看板无缝联动，无需重复整理。',
                  },
                  {
                    icon: HardDrive,
                    title: '100% 本地隐私存储',
                    desc: '文档、图片与设置全部留在你的设备本地，断网可用、零广告、不绑定云账号。',
                  },
                  {
                    icon: Sparkles,
                    title: 'AI 整理与模板中心',
                    desc: '支持接入 DeepSeek / OpenAI / Gemini / Ollama，一键规整提纲或套用结构模板。',
                  },
                  {
                    icon: Palette,
                    title: '自由配色与专属背景图',
                    desc: '内置多套美学配色规范，支持给每篇笔记单独导入背景图（模糊衬底 / 材质拼贴）。',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 p-3.5"
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <Icon className="size-4 text-[var(--ui-accent)] shrink-0" />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">{item.title}</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{item.desc}</p>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/40 px-4 py-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-2">
                  <Keyboard className="size-3.5 text-[var(--ui-accent)]" /> 4 个最顺手的高频快捷键
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {[
                    { key: 'Shift + Enter', label: '新建子节点' },
                    { key: 'Tab', label: '节点缩进 / 层级图' },
                    { key: 'Ctrl + K', label: '全局搜索与跳转' },
                    { key: 'Ctrl + Space', label: '桌面聚光灯速记' },
                  ].map((s) => (
                    <div
                      key={s.key}
                      className="rounded-lg bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 border border-slate-200/70 dark:border-slate-700"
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
        <div className="px-7 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 flex items-center justify-between">
          <button
            type="button"
            onClick={finish}
            className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
          >
            跳过引导
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <ArrowLeft className="size-3.5" /> 上一步
              </button>
            )}
            {step < STEP_META.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-medium hover:opacity-90 transition shadow-xs"
              >
                下一步 <ArrowRight className="size-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finish}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-accent)] text-white px-4 py-2 text-xs font-semibold hover:opacity-90 transition shadow-xs"
              >
                <Check className="size-3.5" /> 开始使用随记
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
