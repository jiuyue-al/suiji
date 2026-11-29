import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, FolderOpen, ShieldCheck, Sparkles, Layers, Cpu, User, Trophy, Github, Copy, Check, ExternalLink } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { TOTAL_ACHIEVEMENTS } from '../data/achievements';

declare const __APP_VERSION__: string | undefined;
const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.5.5';
const GITHUB_REPO_URL = 'https://github.com/jiuyue-al/suiji.git';
const GITHUB_WEB_URL = 'https://github.com/jiuyue-al/suiji';

export const AboutModal: React.FC = () => {
  const {
    aboutOpen,
    setAboutOpen,
    setSettingsOpen,
    triggerEasterEgg,
    easterEggOpen,
    unlockedAchievements,
  } = useWorkspaceStore();
  const logoClicksRef = useRef<number[]>([]);
  const cooldownRef = useRef<number>(0);
  const [copiedRepo, setCopiedRepo] = useState(false);

  useEffect(() => {
    if (!aboutOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAboutOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [aboutOpen, setAboutOpen]);

  if (!aboutOpen) return null;

  const handleLogoSecretClick = () => {
    const now = Date.now();
    if (easterEggOpen || now < cooldownRef.current) return;
    const recent = [...logoClicksRef.current.filter((t) => now - t < 2200), now];
    logoClicksRef.current = recent;
    if (recent.length >= 5) {
      logoClicksRef.current = [];
      cooldownRef.current = now + 800;
      triggerEasterEgg();
    }
  };

  return createPortal(
    <div
      onClick={() => setAboutOpen(false)}
      className="fixed inset-0 z-[1150] flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] rounded-2xl border border-slate-200 dark:border-slate-700/90 bg-[var(--app-bg)] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden animate-pop"
      >
        {/* Header / Brand Hero */}
        <div className="relative px-6 pt-6 pb-5 border-b border-slate-200/80 dark:border-slate-800 bg-[var(--ui-sidebar-bg)]">
          <button
            type="button"
            aria-label="关闭关于窗口"
            onClick={() => setAboutOpen(false)}
            className="absolute right-4 top-4 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition"
          >
            <X className="size-4" />
          </button>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleLogoSecretClick}
              title="随记 SuiJi（连点 5 次试试？）"
              className="group relative size-14 shrink-0 rounded-2xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center hover:border-[var(--ui-accent-border)] transition"
            >
              <svg viewBox="0 0 32 32" className="size-9" fill="none">
                <circle cx="8.5" cy="9.5" r="2" className="fill-slate-900 dark:fill-slate-100" />
                <rect x="12.5" y="8" width="12.5" height="3" rx="1.5" className="fill-slate-900 dark:fill-slate-100" />
                <path
                  d="M8.5 12.5V22.5"
                  className="stroke-slate-300 dark:stroke-slate-600"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <circle cx="13.5" cy="16.2" r="1.6" className="fill-slate-600 dark:fill-slate-300" />
                <rect x="17" y="15" width="8" height="2.4" rx="1.2" className="fill-slate-500 dark:fill-slate-400" />
                <circle cx="13.5" cy="22.2" r="1.6" fill="var(--ui-accent)" />
                <rect x="17" y="21" width="6.2" height="2.4" rx="1.2" className="fill-slate-400 dark:fill-slate-500" />
                <path
                  d="M25 4.2L25.7 6L27.5 6.7L25.7 7.4L25 9.2L24.3 7.4L22.5 6.7L24.3 6Z"
                  fill="var(--ui-accent)"
                  className="group-hover:scale-110 origin-center transition-transform"
                />
              </svg>
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  随记
                </h2>
                <span className="inline-flex items-center rounded-full border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ui-accent-text)] tabular-nums">
                  v{APP_VERSION}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAboutOpen(false);
                    window.dispatchEvent(new CustomEvent('suiji:open-achievements-tab'));
                    setSettingsOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-[var(--ui-accent-border)] transition tabular-nums"
                >
                  <Trophy className="size-3 text-amber-500" />
                  成就 {Object.keys(unlockedAchievements).length}/{TOTAL_ACHIEVEMENTS}
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                大纲笔记 · 思维导图 · 知识图谱 · 美学手账画板
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {/* Developer & Architecture Highlight Card */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)]/70 px-3.5 py-2.5 flex items-center gap-2.5">
              <div className="size-8 shrink-0 rounded-lg bg-white/90 dark:bg-slate-800 border border-[var(--ui-accent-border)] flex items-center justify-center text-[var(--ui-accent-text)]">
                <User className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  开发者
                </div>
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  九月
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 px-3.5 py-2.5 flex items-center gap-2.5">
              <div className="size-8 shrink-0 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-[var(--ui-accent-text)]">
                <ShieldCheck className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  数据隐私
                </div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                  纯本地优先存储
                </div>
              </div>
            </div>
          </div>

          {/* GitHub Repository Link */}
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="size-8 shrink-0 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200">
                <Github className="size-4" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  GitHub 开源仓库
                </div>
                <a
                  href={GITHUB_WEB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-[var(--ui-accent-text)] hover:underline truncate block select-text"
                >
                  {GITHUB_REPO_URL}
                </a>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                title="复制仓库链接"
                onClick={() => {
                  void navigator.clipboard?.writeText?.(GITHUB_REPO_URL);
                  setCopiedRepo(true);
                  setTimeout(() => setCopiedRepo(false), 1800);
                }}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
              >
                {copiedRepo ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
              </button>
              <a
                href={GITHUB_WEB_URL}
                target="_blank"
                rel="noreferrer"
                title="在浏览器打开 GitHub"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-100"
              >
                <ExternalLink className="size-3.5" />
              </a>
            </div>
          </div>

          {/* Feature Summary */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3.5 space-y-2.5 text-xs">
            <div className="flex items-start gap-2.5">
              <Layers className="size-3.5 shrink-0 mt-0.5 text-[var(--ui-accent-text)]" />
              <span className="text-slate-600 dark:text-slate-300 leading-relaxed">
                多维知识空间：大纲与导图实时分屏、25 套手账自由画板、项目排期日历与高帧率关系图谱。
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Cpu className="size-3.5 shrink-0 mt-0.5 text-[var(--ui-accent-text)]" />
              <span className="text-slate-600 dark:text-slate-300 leading-relaxed">
                桌面常驻中枢：支持全局快捷键呼出浮动速记窗与智能调板，内置高精度离线语音输入与托盘常驻。
              </span>
            </div>
            <div className="flex items-start gap-2.5">
              <Sparkles className="size-3.5 shrink-0 mt-0.5 text-[var(--ui-accent-text)]" />
              <span className="text-slate-600 dark:text-slate-300 leading-relaxed">
                零云端绑定，所有笔记与图片均保存在本机目录，支持一键换机迁移与多格式导出。
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200/80 dark:border-slate-800 bg-[var(--ui-sidebar-bg)] flex items-center justify-between gap-3">
          {window.electronAPI?.openDataDir ? (
            <button
              type="button"
              onClick={() => void window.electronAPI?.openDataDir?.()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              <FolderOpen className="size-3.5" /> 本地数据目录
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">Crafted by 九月</span>
          )}

          <button
            type="button"
            onClick={() => setAboutOpen(false)}
            className="inline-flex items-center justify-center rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] hover:bg-[var(--ui-accent-hover)] text-[var(--ui-accent-text)] px-5 py-1.5 text-xs font-semibold transition"
          >
            知道了
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
