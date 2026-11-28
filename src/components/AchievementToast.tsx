import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Trophy } from 'lucide-react';
import {
  ACHIEVEMENTS,
  AchievementDef,
  TOTAL_ACHIEVEMENTS,
  playAchievementChime,
} from '../data/achievements';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { AchievementIcon } from './AchievementIcon';

/**
 * Steam-inspired bottom-right slide-in achievement toast, unified 100% with
 * 「随记」's semantic theme variables (--app-bg, --ui-sidebar-bg, --ui-accent*)
 * and low-saturation Morandi accents across both Light and Dark modes.
 */
const RARITY_ACCENT: Record<
  AchievementDef['rarity'],
  { label: string; dot: string }
> = {
  common: { label: '解锁成就', dot: 'var(--ui-accent)' },
  rare: { label: '稀有成就', dot: '#7fa68f' },
  epic: { label: '珍藏成就', dot: '#c48686' },
  legendary: { label: '传奇成就', dot: '#cbb474' },
};

export const AchievementToast: React.FC = () => {
  const {
    achievementQueue,
    shiftAchievementToast,
    unlockedAchievements,
    setSettingsOpen,
  } = useWorkspaceStore();

  const [current, setCurrent] = useState<AchievementDef | null>(null);
  const [exiting, setExiting] = useState(false);

  const currentId = achievementQueue[0] ?? null;

  useEffect(() => {
    if (!currentId) {
      setCurrent(null);
      return;
    }
    const def = ACHIEVEMENTS.find((a) => a.id === currentId);
    if (!def) {
      shiftAchievementToast();
      return;
    }
    setExiting(false);
    setCurrent(def);
    playAchievementChime(def.rarity);

    const exitTimer = window.setTimeout(() => {
      setExiting(true);
    }, 3900);
    const nextTimer = window.setTimeout(() => {
      shiftAchievementToast();
    }, 4250);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(nextTimer);
    };
  }, [currentId, shiftAchievementToast]);

  if (!current) return null;

  const meta = RARITY_ACCENT[current.rarity];
  const unlockedCount = Object.keys(unlockedAchievements).length;
  const pct = Math.min(100, Math.round((unlockedCount / TOTAL_ACHIEVEMENTS) * 100));

  return createPortal(
    <div className="fixed right-5 bottom-5 z-[1450] pointer-events-none select-none">
      <div
        onClick={() => {
          window.dispatchEvent(new CustomEvent('suiji:open-achievements-tab'));
          setSettingsOpen(true);
          shiftAchievementToast();
        }}
        title="点击打开「偏好设置 → 成就与典藏」查看或复制线索"
        style={{ backgroundColor: 'var(--app-bg)' }}
        className={`pointer-events-auto cursor-pointer relative w-[336px] max-w-[90vw] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#222631] text-slate-900 dark:text-slate-100 shadow-[0_14px_38px_rgba(15,23,42,0.14)] dark:shadow-[0_16px_42px_rgba(0,0,0,0.58)] overflow-hidden ${
          exiting ? 'suiji-steam-out' : 'suiji-steam-in'
        }`}
      >
        {/* Subtle 2px top Morandi/Theme accent line */}
        <div
          style={{ backgroundColor: meta.dot }}
          className="h-[2px] w-full opacity-85"
        />

        <div className="p-3.5 flex items-center gap-3">
          {/* Unified Vector Emblem Box */}
          <div className="relative size-11 shrink-0 rounded-xl bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] flex items-center justify-center overflow-hidden">
            <div className="suiji-shimmer-sweep pointer-events-none absolute inset-0" />
            <AchievementIcon iconKey={current.iconKey} className="size-5 relative z-10" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[var(--ui-accent-text)]">
                <Trophy className="size-3" />
                {meta.label}
              </span>
              <span className="text-[10px] font-mono tabular-nums text-slate-400">
                {unlockedCount} / {TOTAL_ACHIEVEMENTS}
              </span>
            </div>

            <div className="mt-0.5 text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
              {current.title}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {current.description}
            </div>
          </div>
        </div>

        {/* Bottom Progress Hairline */}
        <div className="h-1 w-full bg-slate-100 dark:bg-slate-800">
          <div
            style={{ width: `${pct}%`, backgroundColor: meta.dot }}
            className="h-full transition-all duration-500 opacity-80"
          />
        </div>
      </div>
    </div>,
    document.body
  );
};
