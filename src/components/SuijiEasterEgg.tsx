import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X } from 'lucide-react';

const QUOTES = [
  '把一闪而过的灵感留下来，它们总有一天会连成星图 ✦',
  '好记性不如随手记，每一行大纲都是思想的脚印 ✎',
  '恭喜发现「随记」隐藏彩蛋！今天也祝你创作顺利 ✨',
  '从零散碎片到清晰脉络，慢慢写，一切都会发光 ✿',
  '灵感偏爱有准备的笔记本，继续探索你的知识宇宙吧 ★',
];

const DOODLES = ['✦', '★', '✿', '♥', '✎', '❀', '✧', '☀', '⚡', '♪'];
const COLORS = ['#5265ff', '#f59f00', '#e03160', '#12b886', '#ff6a00', '#7950f2', '#00a2ff'];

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

export const SuijiEasterEgg: React.FC<{
  triggerCount: number;
  onDone: () => void;
}> = ({ triggerCount, onDone }) => {
  const [particles] = useState<Particle[]>(() =>
    Array.from({ length: 28 }, (_, i) => ({
      id: i,
      char: DOODLES[i % DOODLES.length],
      color: COLORS[i % COLORS.length],
      left: 5 + ((i * 37) % 90),
      delay: (i % 7) * 0.12,
      duration: 2.6 + (i % 5) * 0.45,
      size: 16 + (i % 4) * 6,
      drift: (i % 2 === 0 ? 1 : -1) * (18 + (i % 4) * 14),
    }))
  );

  useEffect(() => {
    const t = window.setTimeout(onDone, 4400);
    return () => window.clearTimeout(t);
  }, [onDone]);

  const quote = QUOTES[(triggerCount - 1) % QUOTES.length];

  return createPortal(
    // pointer-events-none on the container so repeated logo clicks NEVER prematurely cancel the animation!
    <div className="fixed inset-0 z-50 pointer-events-none overflow-hidden">
      {particles.map((p) => (
        <span
          key={p.id}
          style={{
            left: `${p.left}%`,
            top: '-36px',
            color: p.color,
            fontSize: `${p.size}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            ['--egg-drift' as string]: `${p.drift}px`,
          }}
          className="suiji-egg-fall pointer-events-none fixed font-bold select-none"
        >
          {p.char}
        </span>
      ))}

      {/* Secret Toast Card (only the card close button is interactive) */}
      <div className="pointer-events-auto fixed top-16 left-1/2 -translate-x-1/2 w-[360px] max-w-[90vw] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 p-4 shadow-xl animate-pop">
        <div className="flex items-start gap-3">
          <div className="size-9 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-800 dark:text-slate-100 flex items-center justify-center">
            <Sparkles className="size-4" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                随记 · 隐藏彩蛋
              </span>
              <span className="rounded-full bg-slate-100 dark:bg-slate-700 px-2 py-0.5 text-[10px] text-slate-500 dark:text-slate-300 tabular-nums">
                已触发 {triggerCount} 次
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-pretty">
              {quote}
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
    </div>,
    document.body
  );
};
