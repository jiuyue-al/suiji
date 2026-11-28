import React, { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, Heart, Infinity as InfinityIcon } from 'lucide-react';

const STAGE1_QUOTES = [
  '把一闪而过的灵感留下来，它们总有一天会连成星图 ✦',
  '好记性不如随手记，每一行大纲都是思想的脚印 ✎',
  '恭喜发现「随记」隐藏彩蛋！今天也祝你创作顺利 ✨',
  '从零散碎片到清晰脉络，慢慢写，一切都会发光 ✿',
  '灵感偏爱有准备的笔记本，继续探索你的知识宇宙吧 ★',
];

const STAGE1_DOODLES = ['✦', '★', '✿', '♥', '✎', '❀', '✧', '☀', '⚡', '♪'];
const STAGE1_COLORS = ['#5265ff', '#f59f00', '#e03160', '#12b886', '#ff6a00', '#7950f2', '#00a2ff'];

const STAGE2_ITEMS = ['🍜', '🌾', '🥢', '🍜', '✦', '🌾', '🍜', '✧', '🥢', '🌾'];
const STAGE2_COLORS = ['#d97706', '#f59e0b', '#b45309', '#eab308', '#fb923c', '#fcd34d'];

const STAGE3_ITEMS = ['♥', '✦', '♡', '❀', '♥', '✧', '♡', '✿', '♥', '✦'];
const STAGE3_COLORS = ['#f43f5e', '#fb7185', '#ec4899', '#f472b6', '#fda4af', '#f59e0b', '#c084fc'];

const ZHUYIN_TOKENS = ['ㄌㄧㄠˋ', 'ㄩˋ', 'ㄊㄧㄥˊ', 'ㄨㄛˇ', 'ㄞˋ', 'ㄋㄧˇ'];

interface FallingParticle {
  id: number;
  char: string;
  color: string;
  left: number;
  delay: number;
  duration: number;
  size: number;
  drift: number;
}

interface RisingParticle {
  id: number;
  char: string;
  color: string;
  left: number;
  delay: number;
  duration: number;
  size: number;
  sway: number;
}

const SobaBowlIllustration: React.FC = () => (
  <div className="relative size-14 shrink-0 rounded-2xl bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100 dark:from-amber-950/70 dark:via-orange-950/50 dark:to-slate-800 border border-amber-200/90 dark:border-amber-700/60 flex items-center justify-center shadow-inner overflow-hidden">
    {/* Rising warm steam */}
    <span
      style={{ animationDelay: '0s' }}
      className="suiji-steam-wisp absolute top-1.5 left-4 w-1 h-3 rounded-full bg-amber-400/50 dark:bg-amber-300/40"
    />
    <span
      style={{ animationDelay: '0.55s' }}
      className="suiji-steam-wisp absolute top-1 left-7 w-1 h-3.5 rounded-full bg-orange-400/50 dark:bg-orange-300/40"
    />
    <span
      style={{ animationDelay: '1.1s' }}
      className="suiji-steam-wisp absolute top-1.5 left-9.5 w-1 h-3 rounded-full bg-amber-400/50 dark:bg-amber-300/40"
    />
    <svg viewBox="0 0 48 48" className="size-11 relative z-10" fill="none">
      {/* Chopsticks */}
      <path d="M18 9L41 5" stroke="#92400e" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M18 13L41 10.5" stroke="#b45309" strokeWidth="2.2" strokeLinecap="round" />
      {/* Endless lifted soba strands */}
      <g className="suiji-noodle-lift">
        <path
          d="M21 10C20 16 22.5 20 21 26"
          stroke="#d97706"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M25 10.5C24 16.5 26.5 20.5 25 26"
          stroke="#f59e0b"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M29 11C28 17 30.5 20.5 29 26"
          stroke="#b45309"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </g>
      {/* Noodle mound in bowl */}
      <path
        d="M11 26C14 22.5 34 22.5 37 26"
        stroke="#f59e0b"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Ceramic bowl */}
      <path
        d="M8 26H40C39 35.2 33 40 24 40C15 40 9 35.2 8 26Z"
        fill="#dc2626"
        stroke="#991b1b"
        strokeWidth="1.5"
      />
      <path d="M10.5 29.5H37.5" stroke="#fde68a" strokeWidth="1.4" strokeLinecap="round" opacity="0.85" />
      <rect x="18" y="40" width="12" height="2.6" rx="1.3" fill="#7f1d1d" />
    </svg>
  </div>
);

export const SuijiEasterEgg: React.FC<{
  triggerCount: number;
  onDone: () => void;
}> = ({ triggerCount, onDone }) => {
  // Cycle cleanly across 1 -> 2 -> 3 -> 1 -> 2 -> 3
  const stage = (((Math.max(1, triggerCount) - 1) % 3) + 1) as 1 | 2 | 3;

  const durationMs = stage === 3 ? 6500 : stage === 2 ? 5800 : 4600;

  useEffect(() => {
    const t = window.setTimeout(onDone, durationMs);
    return () => window.clearTimeout(t);
  }, [onDone, durationMs, triggerCount]);

  const fallingParticles = useMemo<FallingParticle[]>(() => {
    const count = stage === 2 ? 34 : stage === 3 ? 30 : 28;
    const chars = stage === 2 ? STAGE2_ITEMS : stage === 3 ? STAGE3_ITEMS : STAGE1_DOODLES;
    const palette = stage === 2 ? STAGE2_COLORS : stage === 3 ? STAGE3_COLORS : STAGE1_COLORS;
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      char: chars[i % chars.length],
      color: palette[i % palette.length],
      left: 3 + ((i * 31 + stage * 11) % 94),
      delay: (i % 9) * 0.14,
      duration: (stage === 3 ? 3.1 : 2.6) + (i % 5) * 0.48,
      size: stage === 2 ? 17 + (i % 4) * 5 : 15 + (i % 4) * 6,
      drift: (i % 2 === 0 ? 1 : -1) * (18 + (i % 4) * 15),
    }));
  }, [stage, triggerCount]);

  const risingParticles = useMemo<RisingParticle[]>(() => {
    if (stage === 1) return [];
    const count = stage === 3 ? 22 : 16;
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      char: stage === 3 ? (i % 3 === 0 ? '✦' : '♥') : i % 2 === 0 ? '🌾' : '✦',
      color:
        stage === 3
          ? STAGE3_COLORS[i % STAGE3_COLORS.length]
          : STAGE2_COLORS[i % STAGE2_COLORS.length],
      left: 6 + ((i * 41 + 9) % 88),
      delay: (i % 8) * 0.22,
      duration: 2.8 + (i % 4) * 0.55,
      size: stage === 3 ? 14 + (i % 4) * 5 : 13 + (i % 3) * 4,
      sway: (i % 2 === 0 ? 1 : -1) * (14 + (i % 3) * 12),
    }));
  }, [stage, triggerCount]);

  const stage1Quote =
    STAGE1_QUOTES[Math.floor((Math.max(1, triggerCount) - 1) / 3) % STAGE1_QUOTES.length];

  return createPortal(
    // pointer-events-none on the outer layer so clicks never block the workspace or interrupt animation
    <div className="fixed inset-0 z-[1300] pointer-events-none overflow-hidden select-none">
      {/* Ambient soft screen glow for Stage 2 & Stage 3 */}
      {stage === 2 && (
        <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_18%,rgba(251,191,36,0.16),transparent_62%)] animate-fade-slide" />
      )}
      {stage === 3 && (
        <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_24%,rgba(244,63,94,0.18),rgba(192,132,252,0.08)_42%,transparent_68%)] animate-fade-slide" />
      )}

      {/* Falling particles */}
      {fallingParticles.map((p) => (
        <span
          key={`fall-${triggerCount}-${p.id}`}
          style={{
            left: `${p.left}%`,
            top: '-40px',
            color: p.color,
            fontSize: `${p.size}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            ['--egg-drift' as string]: `${p.drift}px`,
          }}
          className="suiji-egg-fall pointer-events-none fixed font-bold select-none drop-shadow-xs"
        >
          {p.char}
        </span>
      ))}

      {/* Rising particles (warm golden sparkles for Stage 2 / floating hearts & stars for Stage 3) */}
      {risingParticles.map((p) => (
        <span
          key={`rise-${triggerCount}-${p.id}`}
          style={{
            left: `${p.left}%`,
            bottom: '-36px',
            color: p.color,
            fontSize: `${p.size}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            ['--egg-sway' as string]: `${p.sway}px`,
          }}
          className="suiji-egg-rise pointer-events-none fixed font-bold select-none"
        >
          {p.char}
        </span>
      ))}

      {/* Stage 1: Classic Inspiration Star-Map Card */}
      {stage === 1 && (
        <div className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 w-[380px] max-w-[90vw] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 p-4 shadow-xl animate-pop">
          <div className="flex items-start gap-3">
            <div className="size-10 shrink-0 rounded-xl bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] flex items-center justify-center">
              <Sparkles className="size-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  随记 · 隐藏彩蛋 I
                </span>
                <span className="rounded-full bg-slate-100 dark:bg-slate-700 px-2 py-0.5 text-[10px] text-slate-500 dark:text-slate-300 tabular-nums">
                  第 1 / 3 重
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-pretty">
                {stage1Quote}
              </p>
              <p className="mt-1.5 text-[10px] text-slate-400 dark:text-slate-500">
                提示：再次连点 5 次「随记」可解锁第二重彩蛋 ✦
              </p>
            </div>
            <button
              type="button"
              aria-label="关闭彩蛋提示"
              onClick={onDone}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Stage 2: Endless Soba Noodles Wish Card + Golden Shimmer & Bowl Animation */}
      {stage === 2 && (
        <div className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 w-[430px] max-w-[92vw]">
          {/* Expanding golden aura ring */}
          <div className="suiji-aura-ring pointer-events-none absolute -inset-2 rounded-3xl border border-amber-400/50" />
          <div className="relative rounded-2xl border border-amber-300/90 dark:border-amber-700/80 bg-gradient-to-br from-white via-amber-50/90 to-orange-50/80 dark:from-slate-900 dark:via-slate-800 dark:to-amber-950/40 p-4.5 shadow-2xl animate-pop overflow-hidden">
            {/* Subtle golden light sweep */}
            <div className="suiji-shimmer-sweep pointer-events-none absolute inset-0" />

            <div className="relative flex items-center gap-3.5">
              <SobaBowlIllustration />

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    随记 · 隐藏彩蛋 II
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/80 dark:border-amber-700 bg-amber-100/80 dark:bg-amber-900/50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                    <InfinityIcon className="size-3" /> 无限续面 Buff
                  </span>
                </div>

                <p className="mt-2 text-[15px] font-bold tracking-wide text-slate-900 dark:text-amber-50 leading-snug">
                  我希望我的荞麦面永远吃不完。
                </p>

                <p className="mt-1.5 text-[10px] text-amber-700/80 dark:text-amber-300/70">
                  热气常在，麦香满碗 · 再连点 5 次解锁终极彩蛋 🍜
                </p>
              </div>

              <button
                type="button"
                aria-label="关闭彩蛋提示"
                onClick={onDone}
                className="self-start rounded-lg p-1 text-amber-700/60 dark:text-amber-200/60 hover:bg-amber-100/80 dark:hover:bg-slate-700"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stage 3: Romantic Zhuyin Secret Confession + Heartbeat Ripples & Staggered Reveal */}
      {stage === 3 && (
        <div className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 w-[460px] max-w-[94vw]">
          {/* Concentric heartbeat ripples */}
          <div className="suiji-heart-ripple pointer-events-none absolute -inset-3 rounded-3xl border border-rose-400/45" />
          <div
            style={{ animationDelay: '0.6s' }}
            className="suiji-heart-ripple pointer-events-none absolute -inset-5 rounded-3xl border border-pink-400/30"
          />

          <div className="relative rounded-2xl border border-rose-200/95 dark:border-rose-800/80 bg-gradient-to-br from-white via-rose-50/95 to-pink-50/90 dark:from-slate-900 dark:via-rose-950/45 dark:to-slate-900 p-5 shadow-2xl animate-pop overflow-hidden">
            <div className="suiji-shimmer-sweep pointer-events-none absolute inset-0" />

            <div className="relative flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-1.5">
                <span className="size-6 rounded-lg bg-rose-100 dark:bg-rose-900/60 border border-rose-200 dark:border-rose-700/70 flex items-center justify-center text-rose-500 dark:text-rose-300">
                  <Heart className="size-3.5 fill-current suiji-heartbeat" />
                </span>
                <span className="text-xs font-bold text-rose-900 dark:text-rose-100">
                  随记 · 终极隐藏彩蛋 III
                </span>
              </div>

              <button
                type="button"
                aria-label="关闭彩蛋提示"
                onClick={onDone}
                className="rounded-lg p-1 text-rose-400 hover:bg-rose-100/80 dark:hover:bg-slate-800"
              >
                <X className="size-3.5" />
              </button>
            </div>

            {/* Staggered Zhuyin Syllable Capsules + Copyable Full Text */}
            <div
              style={{
                fontFamily:
                  '"Microsoft JhengHei", "PingFang TC", "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif',
              }}
              className="relative rounded-xl border border-rose-200/80 dark:border-rose-800/60 bg-white/85 dark:bg-slate-900/70 px-3.5 py-3.5 text-center shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-center gap-2">
                {ZHUYIN_TOKENS.map((tok, idx) => (
                  <span
                    key={idx}
                    style={{ animationDelay: `${idx * 0.11}s` }}
                    className={`suiji-zhuyin-pop inline-flex items-center justify-center rounded-xl px-2.5 py-1.5 text-base font-bold tracking-wider shadow-2xs border ${
                      idx >= 3
                        ? 'border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/70 text-rose-600 dark:text-rose-200'
                        : 'border-pink-200/90 dark:border-slate-700 bg-pink-50/60 dark:bg-slate-800 text-slate-800 dark:text-pink-100'
                    }`}
                  >
                    {tok}
                  </span>
                ))}
              </div>
              <div className="sr-only">ㄌㄧㄠˋ ㄩˋ ㄊㄧㄥˊ ㄨㄛˇ ㄞˋ ㄋㄧˇ</div>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
