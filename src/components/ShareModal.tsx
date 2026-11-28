import React, { useState } from 'react';
import {
  X,
  Copy,
  Check,
  FileCode2,
  FileText,
  Share2,
  Image as ImageIcon,
  Download,
  Package,
  Loader2,
} from 'lucide-react';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { exportToHtml, exportToMarkdown, exportToOpml, exportToWord } from '../utils/importExport';

export const ShareModal: React.FC = () => {
  const { shareDocId, setShareDocId, documents } = useWorkspaceStore();
  const [copied, setCopied] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  if (!shareDocId) return null;
  const doc = documents.find((d) => d.id === shareDocId);
  if (!doc) return null;

  const baseName = (doc.title || 'suiji-share').replace(/[\\/:*?"<>|]/g, '_');

  const markCopied = (key: string) => {
    setCopied(key);
    setTimeout(() => setCopied(null), 2200);
  };

  const copyMarkdown = () => {
    navigator.clipboard.writeText(exportToMarkdown(doc));
    markCopied('md');
  };

  const copyPlain = () => {
    const text = exportToMarkdown(doc).replace(/^#+\s*/gm, '').replace(/^\s*-\s*/gm, '• ');
    navigator.clipboard.writeText(text);
    markCopied('txt');
  };

  const handleImageAction = async (copyOnly: boolean) => {
    const key = copyOnly ? 'png-copy' : 'png-save';
    setBusyKey(key);
    try {
      const html = exportToHtml(doc, { cardMode: true });
      if (window.electronAPI?.exportPng) {
        const res = await window.electronAPI.exportPng({
          defaultName: `${baseName}.png`,
          html,
          copyOnly,
          width: 820,
        });
        if (res.ok) markCopied(key);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const exportSharePackage = async () => {
    setBusyKey('pkg');
    try {
      if (window.electronAPI?.exportSharePackage) {
        const res = await window.electronAPI.exportSharePackage({
          defaultName: `${baseName}.suiji`,
          payload: {
            kind: 'suiji-share-v1',
            exportedAt: Date.now(),
            folders: [],
            documents: [doc],
          },
        });
        if (res.ok) markCopied('pkg');
      } else if (window.electronAPI?.exportFile) {
        const res = await window.electronAPI.exportFile({
          defaultName: `${baseName}.suiji`,
          filters: [{ name: '随记分享包 (.suiji)', extensions: ['suiji', 'json'] }],
          content: JSON.stringify({ kind: 'suiji-share-v1', exportedAt: Date.now(), folders: [], documents: [doc] }, null, 2),
        });
        if (res.ok) markCopied('pkg');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const exportShareWord = async () => {
    if (window.electronAPI) {
      const res = await window.electronAPI.exportFile({
        defaultName: `${baseName}.doc`,
        filters: [{ name: 'Word 文档 (.doc)', extensions: ['doc'] }],
        content: exportToWord(doc),
      });
      if (res.ok) markCopied('word');
    }
  };

  const exportShareHtml = async () => {
    const html = exportToHtml(doc);
    if (window.electronAPI) {
      const res = await window.electronAPI.exportFile({
        defaultName: `${baseName}.html`,
        filters: [{ name: '独立可分享 HTML 网页', extensions: ['html'] }],
        content: html,
      });
      if (res.ok) markCopied('html');
    }
  };

  const exportShareOpml = async () => {
    const opml = exportToOpml(doc);
    if (window.electronAPI) {
      const res = await window.electronAPI.exportFile({
        defaultName: `${baseName}.opml`,
        filters: [{ name: 'OPML 通用大纲文件', extensions: ['opml'] }],
        content: opml,
      });
      if (res.ok) markCopied('opml');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={() => setShareDocId(null)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden animate-pop"
      >
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Share2 className="size-4 text-slate-600 dark:text-slate-300 shrink-0" />
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              分享「{doc.title || '无标题文档'}」
            </span>
          </div>
          <button
            type="button"
            aria-label="关闭分享弹窗"
            onClick={() => setShareDocId(null)}
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-5 space-y-2 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleImageAction(true)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-3 font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              {busyKey === 'png-copy' ? (
                <Loader2 className="size-4 animate-spin" />
              ) : copied === 'png-copy' ? (
                <Check className="size-4 text-emerald-500" />
              ) : (
                <ImageIcon className="size-4 text-slate-500" />
              )}
              {copied === 'png-copy' ? '已复制图片' : '复制为长图 PNG'}
            </button>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() => void handleImageAction(false)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-3 font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
            >
              {busyKey === 'png-save' ? (
                <Loader2 className="size-4 animate-spin" />
              ) : copied === 'png-save' ? (
                <Check className="size-4 text-emerald-500" />
              ) : (
                <Download className="size-4 text-slate-500" />
              )}
              {copied === 'png-save' ? '已保存图片' : '导出精美长图 (.png)'}
            </button>
          </div>

          <button
            type="button"
            disabled={busyKey !== null}
            onClick={() => void exportSharePackage()}
            className="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <span className="flex items-center gap-2.5 font-medium text-slate-700 dark:text-slate-200">
              {busyKey === 'pkg' ? <Loader2 className="size-4 animate-spin" /> : <Package className="size-4 text-slate-500" />}
              打包为随记分享文件 (.suiji，含内嵌图片，他人一键导入)
            </span>
            {copied === 'pkg' && <Check className="size-4 text-emerald-500 shrink-0" />}
          </button>

          <button
            type="button"
            onClick={copyMarkdown}
            className="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <span className="flex items-center gap-2.5 font-medium text-slate-700 dark:text-slate-200">
              <Copy className="size-4 text-slate-500" /> 复制 Markdown 全文（发微信 / 飞书 / Notion）
            </span>
            {copied === 'md' && <Check className="size-4 text-emerald-500 shrink-0" />}
          </button>

          <button
            type="button"
            onClick={copyPlain}
            className="w-full flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            <span className="flex items-center gap-2.5 font-medium text-slate-700 dark:text-slate-200">
              <FileText className="size-4 text-slate-500" /> 复制带层级纯文本
            </span>
            {copied === 'txt' && <Check className="size-4 text-emerald-500 shrink-0" />}
          </button>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={() => void exportShareWord()}
              className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 py-2 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copied === 'word' ? <Check className="size-3.5 text-emerald-500" /> : <FileText className="size-3.5" />}
              Word
            </button>
            <button
              type="button"
              onClick={() => void exportShareHtml()}
              className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 py-2 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copied === 'html' ? <Check className="size-3.5 text-emerald-500" /> : <FileCode2 className="size-3.5" />}
              HTML
            </button>
            <button
              type="button"
              onClick={() => void exportShareOpml()}
              className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 py-2 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copied === 'opml' ? <Check className="size-3.5 text-emerald-500" /> : <Share2 className="size-3.5" />}
              OPML
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
