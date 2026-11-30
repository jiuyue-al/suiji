import React from 'react';
import {
  ListTree,
  Columns2,
  Network,
  PenTool,
  FileText,
  Sparkles,
  Trash2,
  Plus,
} from 'lucide-react';
import { buildTonalRamp, resolveActivePaletteSpec } from '../utils/colors';

interface DesignSpecCardProps {
  paletteId?: string;
  saturation?: number;
  customPalette?: {
    accent: string;
    secondary?: string;
    danger?: string;
    softBg?: string;
    surfaceBg?: string;
  };
}

/**
 * 随记统一配色视觉规范预览：基于随记真实控件（视图切换、文档列表、AI 按钮、警示操作）实时呈现当前配色方案。
 */
export const DesignSpecCard: React.FC<DesignSpecCardProps> = ({ paletteId, saturation, customPalette }) => {
  const spec = resolveActivePaletteSpec(paletteId, customPalette, saturation);

  const colorCards = [
    { name: '主色', hex: spec.primary.toUpperCase() },
    { name: '次色', hex: spec.secondary.toUpperCase() },
    { name: '深墨', hex: spec.tertiary.toUpperCase() },
    { name: '警示', hex: spec.danger.toUpperCase() },
  ];

  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-700/90 bg-slate-100/75 dark:bg-slate-900/70 p-3 space-y-2.5 overflow-hidden">
      <div className="flex items-center px-0.5">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
          配色视觉规范 · {spec.label}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
        {/* 左侧：4 组 10 阶色带 */}
        <div className="md:col-span-5 grid grid-cols-2 gap-2 min-w-0">
          {colorCards.map((c) => {
            const ramp = buildTonalRamp(c.hex, 10);
            return (
              <div
                key={c.name}
                className="overflow-hidden rounded-xl border border-black/10 dark:border-white/10 shadow-2xs"
              >
                <div
                  style={{ backgroundColor: c.hex }}
                  className="flex items-center justify-between gap-1 px-2 py-1.5 text-[11px] font-semibold text-white"
                >
                  <span className="shrink-0 whitespace-nowrap drop-shadow-xs">{c.name}</span>
                  <span className="font-mono text-[9.5px] opacity-90 truncate drop-shadow-xs">{c.hex}</span>
                </div>
                <div className="grid grid-cols-10 h-2.5">
                  {ramp.map((shade, idx) => (
                    <span key={idx} style={{ backgroundColor: shade }} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* 右侧：随记真实微缩界面预览 */}
        <div className="md:col-span-7 flex flex-col gap-2 min-w-0">
          {/* 顶栏四视角切换预览 */}
          <div className="rounded-xl border border-slate-200/85 dark:border-slate-700/80 bg-white dark:bg-slate-800/90 p-2 flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-slate-900/70 p-0.5 text-[10px] font-medium">
              <span
                style={{ backgroundColor: spec.primary }}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-white shadow-2xs whitespace-nowrap"
              >
                <ListTree className="size-3" /> 大纲
              </span>
              <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-slate-500 dark:text-slate-300 whitespace-nowrap">
                <Columns2 className="size-3" /> 分屏
              </span>
              <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-slate-500 dark:text-slate-300 whitespace-nowrap">
                <Network className="size-3" /> 导图
              </span>
              <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-slate-500 dark:text-slate-300 whitespace-nowrap">
                <PenTool className="size-3" /> 画板
              </span>
            </div>
            <span
              style={{ backgroundColor: spec.primary }}
              className="size-6 rounded-lg text-white flex items-center justify-center shrink-0 shadow-2xs"
              title="新建笔记"
            >
              <Plus className="size-3.5" />
            </span>
          </div>

          {/* 随记文档行 + 常用操作按钮预览 */}
          <div className="rounded-xl border border-slate-200/85 dark:border-slate-700/80 bg-white dark:bg-slate-800/90 p-2.5 space-y-2 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-100/90 dark:bg-slate-700/60 px-2.5 py-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <FileText className="size-3.5 shrink-0" style={{ color: spec.primary }} />
                <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                  创意灵感与分镜大纲
                </span>
              </div>
              <span
                style={{ backgroundColor: `${spec.primary}1a`, color: spec.primary }}
                className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold"
              >
                内容创作
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-semibold">
              <span
                style={{ backgroundColor: spec.primary }}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-white whitespace-nowrap"
              >
                <Sparkles className="size-3" /> AI 整理
              </span>
              <span
                style={{ borderColor: `${spec.secondary}55`, color: spec.secondary }}
                className="rounded-lg border px-2 py-1 whitespace-nowrap"
              >
                一键规整
              </span>
              <span
                style={{ backgroundColor: spec.danger }}
                className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-white whitespace-nowrap"
              >
                <Trash2 className="size-3" /> 删除
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
