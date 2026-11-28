import React from 'react';
import { Plus } from 'lucide-react';
import { OutlineNode } from '../types';
import { stripHtml } from '../utils/tree';
import { useWorkspaceStore } from '../store/useWorkspaceStore';

interface InlineMindMapBlockProps {
  node: OutlineNode;
}

export const InlineMindMapBlock: React.FC<InlineMindMapBlockProps> = ({ node }) => {
  const { insertChildNode } = useWorkspaceStore();

  const rootLabel = stripHtml(node.content).trim() || '中心主题';
  const children = node.children.slice(0, 8);

  const rowH = 44;
  const totalH = Math.max(120, children.length * rowH + 36);
  const rootX = 24;
  const rootW = Math.min(180, Math.max(96, rootLabel.length * 13 + 28));
  const rootH = 38;
  const rootY = totalH / 2 - rootH / 2;

  return (
    <div className="my-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/75 p-3 shadow-xs animate-pop">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[11px] font-semibold text-[#5a7896] dark:text-[#98b4d0]">内嵌思维导图 · 实时同步子节点</span>
        <button
          type="button"
          onClick={() => insertChildNode(node.id, '新分支主题')}
          className="inline-flex items-center gap-1 rounded-md bg-[#eef3f8] dark:bg-slate-800 text-[#4c6b8a] dark:text-[#a8c1d8] px-2 py-0.5 text-[11px] font-medium hover:bg-[#e2eaf3]"
        >
          <Plus className="w-3 h-3" /> 添加分支
        </button>
      </div>

      <div className="overflow-x-auto">
        <svg width={640} height={totalH} className="block">
          {/* Root box */}
          <rect x={rootX} y={rootY} width={rootW} height={rootH} rx={10} fill="#5a7896" />
          <text
            x={rootX + rootW / 2}
            y={rootY + rootH / 2 + 4.5}
            textAnchor="middle"
            fill="#ffffff"
            fontSize="13"
            fontWeight="700"
          >
            {rootLabel.slice(0, 14)}
          </text>

          {/* Children branches */}
          {children.map((c, idx) => {
            const label = stripHtml(c.content).trim() || '未命名分支';
            const cx = rootX + rootW + 56;
            const cy = 18 + idx * rowH;
            const cw = Math.min(200, Math.max(90, label.length * 12 + 24));
            const ch = 32;

            const x1 = rootX + rootW;
            const y1 = rootY + rootH / 2;
            const x2 = cx;
            const y2 = cy + ch / 2;
            const mx = (x1 + x2) / 2;

            return (
              <g key={c.id}>
                <path
                  d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                  fill="none"
                  stroke="#90a9c2"
                  strokeWidth={1.8}
                />
                <rect
                  x={cx}
                  y={cy}
                  width={cw}
                  height={ch}
                  rx={8}
                  fill="#eef3f8"
                  stroke="#c5d5e6"
                  strokeWidth={1.4}
                />
                <text
                  x={cx + cw / 2}
                  y={cy + ch / 2 + 4}
                  textAnchor="middle"
                  fill="#374f69"
                  fontSize="12"
                  fontWeight="500"
                >
                  {label.slice(0, 16)}
                </text>

                {/* Grandchildren preview */}
                {c.children.slice(0, 1).map((gc) => {
                  const gl = stripHtml(gc.content).trim() || '子项';
                  const gx = cx + cw + 34;
                  const gy = cy + ch / 2;
                  return (
                    <g key={gc.id}>
                      <line x1={cx + cw} y1={gy} x2={gx} y2={gy} stroke="#c5d5e6" strokeWidth={1.4} />
                      <text x={gx + 6} y={gy + 4} fill="#64748b" fontSize="11.5">
                        {gl.slice(0, 18)}
                        {c.children.length > 1 ? ` (+${c.children.length - 1})` : ''}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
