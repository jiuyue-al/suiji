import React, { useState } from 'react';
import { Plus, Trash2, Copy, Check, X } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { confirmDialog } from './ConfirmDialog';

export interface NodeTableData {
  headers: string[];
  rows: string[][];
}

interface InlineTableBlockProps {
  nodeId: string;
  table: NodeTableData;
}

export const InlineTableBlock: React.FC<InlineTableBlockProps> = ({ nodeId, table }) => {
  const { updateNodePatch } = useWorkspaceStore();
  const [copied, setCopied] = useState(false);

  const commit = (next: NodeTableData) => {
    updateNodePatch(nodeId, { tableData: next });
  };

  const updateHeader = (colIdx: number, val: string) => {
    const headers = table.headers.map((h, i) => (i === colIdx ? val : h));
    commit({ ...table, headers });
  };

  const updateCell = (rowIdx: number, colIdx: number, val: string) => {
    const rows = table.rows.map((r, ri) =>
      ri === rowIdx ? r.map((c, ci) => (ci === colIdx ? val : c)) : r
    );
    commit({ ...table, rows });
  };

  const addRow = () => {
    const emptyRow = Array.from({ length: table.headers.length }, () => '');
    commit({ ...table, rows: [...table.rows, emptyRow] });
  };

  const removeRow = (rowIdx: number) => {
    if (table.rows.length <= 1) return;
    commit({ ...table, rows: table.rows.filter((_, i) => i !== rowIdx) });
  };

  const addColumn = () => {
    commit({
      headers: [...table.headers, ''],
      rows: table.rows.map((r) => [...r, '']),
    });
  };

  const removeColumn = (colIdx: number) => {
    if (table.headers.length <= 1) return;
    commit({
      headers: table.headers.filter((_, i) => i !== colIdx),
      rows: table.rows.map((r) => r.filter((_, i) => i !== colIdx)),
    });
  };

  const copyMarkdown = () => {
    const hdr = `| ${table.headers.map((h, i) => h.trim() || `标题 ${i + 1}`).join(' | ')} |`;
    const sep = `| ${table.headers.map(() => '---').join(' | ')} |`;
    const body = table.rows
      .map((r) => `| ${r.map((c) => c.trim() || ' ').join(' | ')} |`)
      .join('\n');
    void navigator.clipboard?.writeText(`${hdr}\n${sep}\n${body}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const removeTable = async () => {
    const ok = await confirmDialog({
      title: '删除表格',
      message: '确定移除此互动表格吗？（按 Ctrl+Z 可随时撤回）',
      confirmText: '确认删除',
      tone: 'danger',
    });
    if (!ok) return;
    updateNodePatch(nodeId, { tableData: undefined });
  };

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="group/tbl relative my-2.5 rounded-xl border border-slate-200/90 dark:border-slate-700/85 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden"
    >
      {/* Subtle Top Action Bar */}
      <div className="flex items-center justify-between px-3 py-1 bg-slate-50/90 dark:bg-slate-800/75 border-b border-slate-200/70 dark:border-slate-700/70 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-medium">
          表格 · {table.rows.length} 行 × {table.headers.length} 列
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={addColumn}
            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-[var(--ui-accent-text)] transition"
            title="新增一列"
          >
            <Plus className="size-3" /> 加列
          </button>
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-[var(--ui-accent-text)] transition"
            title="新增一行"
          >
            <Plus className="size-3" /> 加行
          </button>
          <button
            type="button"
            onClick={copyMarkdown}
            className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition"
            title="复制为 Markdown 表格"
          >
            {copied ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
            {copied ? '已复制' : 'MD'}
          </button>
          <button
            type="button"
            onClick={() => void removeTable()}
            className="p-1 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-500 transition"
            title="删除表格"
          >
            <Trash2 className="size-3" />
          </button>
        </div>
      </div>

      {/* Scrollable Table Grid */}
      <div className="overflow-x-auto flex">
        <table className="flex-1 w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="bg-slate-50/75 dark:bg-slate-800/55">
              {table.headers.map((h, ci) => (
                <th
                  key={`h-${ci}`}
                  className="group/col relative border-b border-r last:border-r-0 border-slate-200/80 dark:border-slate-700/80 p-0 min-w-[110px]"
                >
                  <input
                    type="text"
                    value={h}
                    onChange={(e) => updateHeader(ci, e.target.value)}
                    placeholder={`标题 ${ci + 1}`}
                    className="w-full bg-transparent px-3 py-2 text-[13px] font-semibold text-slate-800 dark:text-slate-100 placeholder:text-slate-400/75 dark:placeholder:text-slate-500 placeholder:font-normal outline-none focus:bg-[var(--ui-accent-soft)]/40 transition-colors"
                  />
                  {table.headers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeColumn(ci)}
                      title="删除此列"
                      className="opacity-0 group-hover/col:opacity-100 absolute right-1 top-1/2 -translate-y-1/2 p-0.5 rounded bg-white/90 dark:bg-slate-800 text-slate-400 hover:text-rose-500 shadow-2xs transition"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, ri) => (
              <tr
                key={`r-${ri}`}
                className="group/row hover:bg-slate-50/40 dark:hover:bg-slate-800/25 transition-colors"
              >
                {table.headers.map((_, ci) => (
                  <td
                    key={`c-${ri}-${ci}`}
                    className="relative border-b border-r last:border-r-0 border-slate-200/70 dark:border-slate-700/70 p-0"
                  >
                    <input
                      type="text"
                      value={row[ci] ?? ''}
                      onChange={(e) => updateCell(ri, ci, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && ri === table.rows.length - 1) {
                          e.preventDefault();
                          addRow();
                        }
                      }}
                      placeholder="输入内容..."
                      className="w-full bg-transparent px-3 py-2 text-[13px] font-normal text-slate-700 dark:text-slate-200 placeholder:text-slate-400/60 dark:placeholder:text-slate-600 outline-none focus:bg-[var(--ui-accent-soft)]/35 transition-colors"
                    />
                    {ci === table.headers.length - 1 && table.rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(ri)}
                        title="删除此行"
                        className="opacity-0 group-hover/row:opacity-100 absolute right-1 top-1/2 -translate-y-1/2 p-0.5 rounded bg-white/90 dark:bg-slate-800 text-slate-400 hover:text-rose-500 shadow-2xs transition"
                      >
                        <X className="size-3" />
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {/* Right Edge Quick Add Column Strip */}
        <button
          type="button"
          onClick={addColumn}
          title="点击新增一列"
          className="shrink-0 w-7 border-l border-slate-200/75 dark:border-slate-700/75 bg-slate-50/40 dark:bg-slate-800/30 hover:bg-[var(--ui-accent-soft)] text-slate-400 hover:text-[var(--ui-accent-text)] flex items-center justify-center transition-colors"
        >
          <Plus className="size-3.5" />
        </button>
      </div>

      {/* Bottom Quick Add Row Bar */}
      <button
        type="button"
        onClick={addRow}
        className="w-full py-1.5 text-[11.5px] font-medium text-slate-400 hover:text-[var(--ui-accent-text)] hover:bg-[var(--ui-accent-soft)]/60 flex items-center justify-center gap-1 transition-colors"
      >
        <Plus className="size-3" /> 新增一行
      </button>
    </div>
  );
};
