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
  Link2,
  Import,
} from 'lucide-react';
import { DocumentItem, OutlineNode } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { exportToHtml, exportToMarkdown, exportToOpml, exportToWord } from '../utils/importExport';

function pruneForShareLink(nodes: OutlineNode[]): OutlineNode[] {
  return nodes.map((n) => ({
    ...n,
    // Strip large inline data-URI images to keep share URLs concise
    image: n.image && n.image.length > 2048 ? undefined : n.image,
    images: n.images?.filter((im) => im.length <= 2048),
    children: pruneForShareLink(n.children || []),
  }));
}

async function encodeDocToShareToken(doc: DocumentItem): Promise<string> {
  const payload = JSON.stringify({
    v: 1,
    t: doc.title || '无标题文档',
    c: doc.category || '默认',
    n: pruneForShareLink(doc.nodes),
  });
  const bytes = new TextEncoder().encode(payload);
  let outBytes = bytes;
  let prefix = 'u_';
  if (typeof CompressionStream !== 'undefined') {
    try {
      const compressedStream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
      const buf = await new Response(compressedStream).arrayBuffer();
      outBytes = new Uint8Array(buf);
      prefix = 'g_';
    } catch {
      // fallback uncompressed
    }
  }
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < outBytes.length; i += chunk) {
    bin += String.fromCharCode(...outBytes.subarray(i, i + chunk));
  }
  const b64 = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${prefix}${b64}`;
}

export async function decodeShareTokenToDoc(rawInput: string): Promise<{
  title: string;
  category?: string;
  nodes: OutlineNode[];
} | null> {
  try {
    const trimmed = rawInput.trim();
    const match = trimmed.match(/(?:#share=|suiji-share:\/\/)([gu]_[A-Za-z0-9_-]+)/);
    const token = match ? match[1] : /^[gu]_[A-Za-z0-9_-]+$/.test(trimmed) ? trimmed : null;
    if (!token) return null;
    const isGzip = token.startsWith('g_');
    const b64 = token.slice(2).replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    let jsonStr = '';
    if (isGzip && typeof DecompressionStream !== 'undefined') {
      const decompressedStream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      jsonStr = await new Response(decompressedStream).text();
    } else {
      jsonStr = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(jsonStr);
    if (!parsed || !Array.isArray(parsed.n)) return null;
    return {
      title: String(parsed.t || '分享导入的笔记'),
      category: typeof parsed.c === 'string' ? parsed.c : undefined,
      nodes: parsed.n as OutlineNode[],
    };
  } catch {
    return null;
  }
}

export const ShareModal: React.FC = () => {
  const { shareDocId, setShareDocId, documents, createDocument, updateNodes, selectDocument } =
    useWorkspaceStore();
  const [copied, setCopied] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [shareLinkUrl, setShareLinkUrl] = useState<string>('');
  const [importInput, setImportInput] = useState<string>('');
  const [importMsg, setImportMsg] = useState<string | null>(null);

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

        <div className="p-5 space-y-2.5 text-xs">
          {/* One-Click Shareable Collaboration Link */}
          <div className="rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)]/60 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ui-accent-text)]">
                <Link2 className="size-3.5" /> 生成笔记分享链接（方便好友一键导入协作）
              </span>
              <button
                type="button"
                onClick={async () => {
                  setBusyKey('link');
                  try {
                    const token = await encodeDocToShareToken(doc);
                    const origin =
                      typeof window !== 'undefined' && /^https?:/.test(window.location.protocol)
                        ? `${window.location.origin}${window.location.pathname}`
                        : 'https://suiji-notes.pages.dev/';
                    const url = `${origin}#share=${token}`;
                    setShareLinkUrl(url);
                    await navigator.clipboard?.writeText(url);
                    markCopied('link');
                  } finally {
                    setBusyKey(null);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white px-2.5 py-1 font-semibold hover:brightness-95 transition shrink-0"
              >
                {busyKey === 'link' ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : copied === 'link' ? (
                  <Check className="size-3" />
                ) : (
                  <Link2 className="size-3" />
                )}
                {copied === 'link' ? '已复制链接' : '生成并复制链接'}
              </button>
            </div>
            {shareLinkUrl && (
              <input
                type="text"
                readOnly
                value={shareLinkUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 outline-none"
              />
            )}
          </div>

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

          {/* Import From Colleague's Share Link */}
          <div className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              收到他人的随记分享链接？粘贴即可一键导入协作：
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={importInput}
                onChange={(e) => setImportInput(e.target.value)}
                placeholder="粘贴 #share=... 或 suiji-share://... 链接"
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] outline-none focus:border-[var(--ui-accent)]"
              />
              <button
                type="button"
                disabled={!importInput.trim()}
                onClick={async () => {
                  const decoded = await decodeShareTokenToDoc(importInput);
                  if (!decoded) {
                    setImportMsg('链接格式无效或已截断，请检查后重试');
                    return;
                  }
                  const isBlankCurrent =
                    doc.nodes.length === 1 &&
                    !doc.nodes[0].content.replace(/<[^>]+>/g, '').trim() &&
                    doc.nodes[0].children.length === 0;
                  if (isBlankCurrent) {
                    updateNodes(decoded.nodes);
                    if (!doc.title || doc.title === '无标题文档') {
                      useWorkspaceStore.getState().renameDocument(doc.id, decoded.title);
                    }
                  } else {
                    const newId = createDocument(
                      decoded.title,
                      null,
                      decoded.category ? { category: decoded.category } : undefined
                    );
                    selectDocument(newId);
                    updateNodes(decoded.nodes);
                  }
                  setImportInput('');
                  setImportMsg(null);
                  setShareDocId(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[var(--ui-accent-border)] hover:text-[var(--ui-accent-text)] px-2.5 py-1.5 text-[11px] font-medium disabled:opacity-40 transition shrink-0"
              >
                <Import className="size-3" /> 导入笔记
              </button>
            </div>
            {importMsg && <div className="text-[11px] text-rose-500">{importMsg}</div>}
          </div>
        </div>
      </div>
    </div>
  );
};
