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
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { AppSettings, EditorFontFamily, ViewMode } from '../types';
import { pageBgStyle } from './DocSettingsPopover';

type PageBg = NonNullable<AppSettings['pageBackground']>;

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

  const papers: { id: PageBg; label: string; desc: string }[] = [
    { id: 'default', label: '随记纯净白', desc: '清爽简洁无干扰' },
    { id: 'paper', label: '暖米纸纹', desc: '柔和护眼纸张肌理' },
    { id: 'cream-grid', label: '日系奶油格', desc: '精致手账方格' },
    { id: 'vintage', label: '复古纹理格', desc: '复古细格纤维纸' },
    { id: 'dots', label: '手账点阵', desc: '清爽点阵引导' },
  ];

  const fonts: { id: EditorFontFamily; label: string; preview: string }[] = [
    { id: 'sans', label: '系统黑体', preview: '清晰耐看，适合日常记录' },
    { id: 'modern-sans', label: '现代无衬线', preview: '俐落精致，适合长文阅读' },
    { id: 'serif', label: '优雅宋体', preview: '书卷质感，适合写作灵感' },
    { id: 'mono', label: '等宽字体', preview: '结构严谨，适合技术笔记' },
  ];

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

  return (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/45 p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-pop">
        {/* Progress header */}
        <div className="px-7 pt-6 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center">
              <Sparkles className="size-4 text-slate-700 dark:text-slate-200" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50 text-balance">
                欢迎使用「随记」
              </h2>
              <p className="text-[11px] text-slate-400">
                花 15 秒挑选你喜欢的写作氛围，随时可在设置中更改
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === step
                    ? 'w-6 bg-slate-800 dark:bg-slate-100'
                    : i < step
                    ? 'w-2 bg-slate-400'
                    : 'w-2 bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step Body */}
        <div className="p-7 space-y-5">
          {step === 0 && (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
                  1. 选择外观主题
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`rounded-xl border p-4 text-left transition ${
                      theme === 'light'
                        ? 'border-slate-800 dark:border-slate-200 bg-slate-50 dark:bg-slate-800 ring-1 ring-slate-800 dark:ring-slate-200'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Sun className="size-4 text-amber-500" />
                      {theme === 'light' && <Check className="size-4 text-slate-800 dark:text-slate-100" />}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">随记纯净浅色</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">干净通透的中性纸白</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`rounded-xl border p-4 text-left transition ${
                      theme === 'dark'
                        ? 'border-slate-800 dark:border-slate-200 bg-slate-50 dark:bg-slate-800 ring-1 ring-slate-800 dark:ring-slate-200'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Moon className="size-4 text-slate-500 dark:text-slate-300" />
                      {theme === 'dark' && <Check className="size-4 text-slate-800 dark:text-slate-100" />}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">深邃炭灰夜间</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">低眩光层次护眼暗色</div>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">界面缩放比例</span>
                  <span className="tabular-nums text-slate-500">{Math.round((settings.uiScale ?? 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.9}
                  max={1.2}
                  step={0.05}
                  value={settings.uiScale ?? 1}
                  onChange={(e) => updateSettings({ uiScale: Number(e.target.value) })}
                  className="w-full accent-slate-700 dark:accent-slate-300"
                />
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
                  2. 选择默认纸张质感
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
                          className={`block w-full h-14 rounded-xl border-2 transition ${
                            active
                              ? 'border-slate-800 dark:border-slate-100 shadow-xs'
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
                  默认写作字体
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {fonts.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => updateSettings({ fontFamily: f.id })}
                      className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
                        settings.fontFamily === f.id
                          ? 'border-slate-800 dark:border-slate-200 bg-slate-50 dark:bg-slate-800'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">{f.label}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{f.preview}</div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2.5">
                  3. 选择最常用的编辑视图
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
                        className={`rounded-xl border p-3.5 text-left transition ${
                          active
                            ? 'border-slate-800 dark:border-slate-200 bg-slate-50 dark:bg-slate-800'
                            : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <Icon className="size-4 text-slate-700 dark:text-slate-200 mb-2" />
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{v.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{v.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {window.electronAPI?.importMigrationPack && (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-slate-700 dark:text-slate-200">从旧电脑迁移数据？</div>
                    <div className="text-[11px] text-slate-400">可一键导入之前导出的「随记换机迁移包 (.zip)」</div>
                  </div>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => void handleImportMigration()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 shrink-0"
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
            className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            跳过引导
          </button>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="size-3.5" /> 上一步
              </button>
            )}
            {step < 2 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2 text-xs font-medium hover:opacity-90"
              >
                下一步 <ArrowRight className="size-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finish}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 px-5 py-2 text-xs font-medium hover:opacity-90"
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
