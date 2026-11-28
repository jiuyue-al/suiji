import React, { useMemo, useState } from 'react';
import { Search, FileText, CornerDownLeft, X } from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { OutlineNode } from '../types';
import { stripHtml } from '../utils/tree';

interface SearchHit {
  docId: string;
  docTitle: string;
  nodeId?: string;
  snippet: string;
}

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    documents,
    selectDocument,
    setFocusedNodeId,
    setViewMode,
  } = useWorkspaceStore();

  const [query, setQuery] = useState('');

  const hits = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    const results: SearchHit[] = [];
    const activeDocs = documents.filter((d) => !d.deleted);

    for (const doc of activeDocs) {
      if (!q || doc.title.toLowerCase().includes(q)) {
        results.push({ docId: doc.id, docTitle: doc.title || '无标题文档', snippet: '打开文档' });
      }
      if (!q) continue;

      const walk = (nodes: OutlineNode[]) => {
        for (const n of nodes) {
          const text = stripHtml(n.content);
          if (text.toLowerCase().includes(q) || (n.note && n.note.toLowerCase().includes(q))) {
            results.push({
              docId: doc.id,
              docTitle: doc.title || '无标题文档',
              nodeId: n.id,
              snippet: text || n.note || '',
            });
          }
          if (results.length < 40) walk(n.children);
        }
      };
      walk(doc.nodes);
    }
    return results.slice(0, 30);
  }, [query, documents]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-900/40 backdrop-blur-xs"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCommandPaletteOpen(false);
            }}
            placeholder="搜索所有文档标题或大纲节点内容..."
            className="flex-1 bg-transparent text-sm text-slate-800 dark:text-slate-100 outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-0.5">
          {hits.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">没有找到匹配的内容</div>
          ) : (
            hits.map((hit, idx) => (
              <button
                key={`${hit.docId}-${hit.nodeId ?? 'doc'}-${idx}`}
                type="button"
                onClick={() => {
                  selectDocument(hit.docId);
                  if (hit.nodeId) {
                    setViewMode('outline');
                    setTimeout(() => setFocusedNodeId(hit.nodeId!), 40);
                  }
                  setCommandPaletteOpen(false);
                }}
                className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-blue-50 dark:hover:bg-blue-950/50 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span className="truncate">{hit.docTitle}</span>
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400 mt-0.5 pl-5">
                    {hit.snippet}
                  </div>
                </div>
                <CornerDownLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
