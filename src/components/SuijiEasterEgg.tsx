import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X, Heart, Check, Copy } from 'lucide-react';
import { SECRET_ZHUYIN_CODE } from '../data/achievements';

const STAGE1_QUOTES = [
  '把一闪而过的灵感留下来，它们总有一天会连成星图 ✦',
  '好记性不如随手记，每一行大纲都是思想的脚印 ✎',
  '从零散碎片到清晰脉络，慢慢写，一切都会发光 ✿',
  '灵感偏爱有准备的笔记本，继续探索你的知识宇宙吧 ★',
];

// Low-saturation Morandi stationery palette matching src/utils/colors.ts!
const MORANDI_PARTICLE_COLORS = ['#7b97b4', '#cbb474', '#c48686', '#7fa68f', '#9a8ab3', '#cc9d7a'];
const STAGE1_DOODLES = ['✦', '★', '✿', '✎', '❀', '✧'];
const STAGE2_ITEMS = ['✦', '✧', '❀', '✦'];
const STAGE3_ITEMS = ['♥', '✦', '♡', '❀'];

const ZHUYIN_LEFT = ['ㄌㄧㄠˋ', 'ㄩˋ', 'ㄊㄧㄥˊ'];
const ZHUYIN_RIGHT = ['ㄨㄛˇ', 'ㄞˋ', 'ㄋㄧˇ'];

interface Particle {
  id: number;
  char: string;
  color: string;
  left: number;
  delay: number;
  duration: number;
  size: number;
  drift: number;
}

const MorandiSobaIcon: React.FC = () => (
  <div className="relative size-11 shrink-0 rounded-xl bg-[#f6f2e4] dark:bg-amber-950/35 border border-[#e5dec6] dark:border-amber-800/40 flex items-center justify-center overflow-hidden">
    <span
      style={{ animationDelay: '0s' }}
      className="suiji-steam-wisp absolute top-1 left-3.5 w-0.5 h-2.5 rounded-full bg-[#cbb474]/70"
    />
    <span
      style={{ animationDelay: '0.6s' }}
      className="suiji-steam-wisp absolute top-0.5 left-5.5 w-0.5 h-3 rounded-full bg-[#cbb474]/85"
    />
    <span
      style={{ animationDelay: '1.1s' }}
      className="suiji-steam-wisp absolute top-1 left-7.5 w-0.5 h-2.5 rounded-full bg-[#cbb474]/70"
    />
    <svg viewBox="0 0 40 40" className="size-8 relative z-10" fill="none">
      <path d="M14 8.5L34 5.5" stroke="#8c6d46" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M14 11.8L34 10" stroke="#a68458" strokeWidth="1.8" strokeLinecap="round" />
      <g className="suiji-noodle-lift">
        <path d="M17.5 9.5C16.8 14.5 18.8 17.5 17.5 22" stroke="#cbb474" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M21 10C20.3 15 22.3 18 21 22" stroke="#d9c489" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M24.5 10.5C23.8 15.2 25.8 18 24.5 22" stroke="#b89f5d" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <path d="M9 22.2C12 19.2 28 19.2 31 22.2" stroke="#cbb474" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M7 22.2H33C32.2 29.8 27.5 33.5 20 33.5C12.5 33.5 7.8 29.8 7 22.2Z" fill="#b86b6b" />
      <path d="M9.5 25H30.5" stroke="#f6f2e4" strokeWidth="1.1" strokeLinecap="round" opacity="0.85" />
    </svg>
  </div>
);

export const SuijiEasterEgg: React.FC<{
  triggerCount: number;
  onDone: () => void;
}> = ({ triggerCount, onDone }) => {
  const stage = (((Math.max(1, triggerCount) - 1) % 3) + 1) as 1 | 2 | 3;
  const durationMs = stage === 3 ? 6800 : stage === 2 ? 5600 : 4600;
  const [copied, setCopied] = useState(false);
  const pressTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCopied(false);
    const t = window.setTimeout(onDone, durationMs);
    return () => window.clearTimeout(t);
  }, [onDone, durationMs, triggerCount]);

  const fallingParticles = useMemo<Particle[]>(() => {
    const count = 20;
    const chars = stage === 2 ? STAGE2_ITEMS : stage === 3 ? STAGE3_ITEMS : STAGE1_DOODLES;
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      char: chars[i % chars.length],
      color:
        stage === 2
          ? i % 2 === 0
            ? '#cbb474'
            : '#cc9d7a'
          : stage === 3
          ? i % 2 === 0
            ? '#c48686'
            : '#d9a7a7'
          : MORANDI_PARTICLE_COLORS[i % MORANDI_PARTICLE_COLORS.length],
      left: 5 + ((i * 37 + stage * 13) % 90),
      delay: (i % 8) * 0.16,
      duration: 2.9 + (i % 5) * 0.45,
      size: 12 + (i % 4) * 4,
      drift: (i % 2 === 0 ? 1 : -1) * (16 + (i % 4) * 12),
    }));
  }, [stage, triggerCount]);

  const stage1Quote =
    STAGE1_QUOTES[Math.floor((Math.max(1, triggerCount) - 1) / 3) % STAGE1_QUOTES.length];

  const copyZhuyin = () => {
    try {
      void navigator.clipboard.writeText(SECRET_ZHUYIN_CODE);
      setCopied(true);
    } catch {
      // ignore
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[1300] pointer-events-none overflow-hidden select-none">
      {/* Gentle Morandi stationery particles */}
      {fallingParticles.map((p) => (
        <span
          key={`egg-${triggerCount}-${p.id}`}
          style={{
            left: `${p.left}%`,
            top: '-32px',
            color: p.color,
            fontSize: `${p.size}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            ['--egg-drift' as string]: `${p.drift}px`,
          }}
          className="suiji-egg-fall pointer-events-none fixed font-semibold select-none opacity-80"
        >
          {p.char}
        </span>
      ))}

      {/* Unified Solid Opaque Suiji Surface Card (100% crisp legibility, zero background bleed-through!) */}
      <div className="pointer-events-auto fixed top-14 left-1/2 -translate-x-1/2 max-w-[92vw] animate-pop">
        {stage === 1 && (
          <div
            style={{ backgroundColor: 'var(--app-bg)' }}
            className="w-[388px] max-w-[92vw] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#222631] text-slate-900 dark:text-slate-100 px-4 py-3.5 shadow-[0_14px_38px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.58)] flex items-center gap-3.5"
          >
            <div className="size-10 shrink-0 rounded-xl bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent-text)] flex items-center justify-center">
              <Sparkles className="size-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-[var(--ui-accent-text)]">
                  随记彩蛋 I · 星图寄语
                </span>
                <span className="rounded-full bg-[var(--ui-sidebar-bg)] border border-slate-200/80 dark:border-slate-700 px-2 py-0.5 text-[10px] font-mono text-slate-400">
                  1 / 3
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {stage1Quote}
              </p>
            </div>
            <button
              type="button"
              aria-label="关闭彩蛋提示"
              onClick={onDone}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {stage === 2 && (
          <div
            style={{ backgroundColor: 'var(--app-bg)' }}
            className="relative w-[424px] max-w-[92vw] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#222631] text-slate-900 dark:text-slate-100 px-4 py-3.5 shadow-[0_14px_38px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.58)] overflow-hidden flex items-center gap-3.5"
          >
            <div className="suiji-shimmer-sweep pointer-events-none absolute inset-0" />
            <MorandiSobaIcon />
            <div className="relative flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-[#786532] dark:text-[#e0cfa0]">
                  随记彩蛋 II · 无限续面愿望
                </span>
                <span className="rounded-full bg-[#f6f2e4] dark:bg-amber-950/40 border border-[#e5dec6] dark:border-amber-800/40 px-2 py-0.5 text-[10px] font-medium text-[#786532] dark:text-[#e0cfa0]">
                  2 / 3
                </span>
              </div>
              <p className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-50 whitespace-nowrap">
                我希望我的荞麦面永远吃不完。
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-400">
                热气常在，麦香满碗 · 再连点 5 次解锁第 3 重彩蛋
              </p>
            </div>
            <button
              type="button"
              aria-label="关闭彩蛋提示"
              onClick={onDone}
              className="relative p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {stage === 3 && (
          <div
            onClick={copyZhuyin}
            onPointerDown={() => {
              pressTimerRef.current = window.setTimeout(copyZhuyin, 420);
            }}
            onPointerUp={() => {
              if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
            }}
            onPointerLeave={() => {
              if (pressTimerRef.current) window.clearTimeout(pressTimerRef.current);
            }}
            title="点击或长按即可复制这串注音代码"
            style={{ backgroundColor: 'var(--app-bg)' }}
            className="cursor-pointer relative rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#222631] text-slate-900 dark:text-slate-100 px-5 py-4 shadow-[0_14px_38px_rgba(15,23,42,0.14)] dark:shadow-[0_18px_44px_rgba(0,0,0,0.58)] overflow-hidden"
          >
            <div className="suiji-shimmer-sweep pointer-events-none absolute inset-0" />
            <div className="relative flex items-center justify-between gap-4 mb-2.5">
              <div className="inline-flex items-center gap-1.5">
                <Heart className="size-3.5 text-[#c48686] fill-[#c48686] suiji-heartbeat" />
                <span className="text-[11px] font-bold text-[#7d4646] dark:text-[#ddb0b0]">
                  随记彩蛋 III · 专属注音密语
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#f6ebeb] dark:bg-rose-950/35 border border-[#ead6d6] dark:border-rose-800/40 px-2 py-0.5 text-[10px] font-medium text-[#7d4646] dark:text-[#ddb0b0]">
                  {copied ? (
                    <>
                      <Check className="size-2.5" /> 已复制代码
                    </>
                  ) : (
                    <>
                      <Copy className="size-2.5" /> 点击或长按复制
                    </>
                  )}
                </span>
              </div>
              <button
                type="button"
                aria-label="关闭彩蛋提示"
                onClick={(e) => {
                  e.stopPropagation();
                  onDone();
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <X className="size-3.5" />
              </button>
            </div>

            <div
              style={{
                fontFamily:
                  '"Microsoft JhengHei", "PingFang TC", "PingFang SC", "Microsoft YaHei UI", system-ui, sans-serif',
              }}
              className="relative flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap rounded-xl bg-[var(--ui-sidebar-bg)] border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5"
            >
              {ZHUYIN_LEFT.map((tok, i) => (
                <span
                  key={tok}
                  style={{ animationDelay: `${i * 0.09}s` }}
                  className="suiji-zhuyin-pop inline-flex items-center justify-center rounded-lg bg-[var(--app-bg)] dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 px-2.5 py-1 text-sm font-bold tracking-wider text-slate-800 dark:text-slate-100"
                >
                  {tok}
                </span>
              ))}

              <span className="px-0.5 text-[#c48686] text-xs">✦</span>

              {ZHUYIN_RIGHT.map((tok, i) => (
                <span
                  key={tok}
                  style={{ animationDelay: `${(i + 3) * 0.09}s` }}
                  className="suiji-zhuyin-pop inline-flex items-center justify-center rounded-lg bg-[#f6ebeb] dark:bg-rose-950/40 border border-[#e6cece] dark:border-rose-800/50 px-2.5 py-1 text-sm font-bold tracking-wider text-[#7d4646] dark:text-[#ddb0b0]"
                >
                  {tok}
                </span>
              ))}
            </div>
            <p className="mt-2 text-center text-[10px] text-slate-400">
              在「偏好设置 → 成就与典藏」中点击或长按该成就同样可随时复制此代码兑换 CD
            </p>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
