import { DocumentItem, OutlineNode } from '../types';
import { createId, createNode, stripHtml } from './tree';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function unescapeXml(str: string): string {
  return str
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

/**
 * Export document to standard OPML 2.0 (fully compatible with Mubu, XMind, WorkFlowy, Dynalist)
 */
export function exportToOpml(doc: DocumentItem): string {
  const renderNodes = (nodes: OutlineNode[], indent: string): string =>
    nodes
      .map((node) => {
        const text = escapeXml(stripHtml(node.content));
        const noteAttr = node.note ? ` _note="${escapeXml(node.note)}"` : '';
        const completeAttr = node.completed ? ` _complete="true"` : '';
        const headingAttr = node.heading ? ` _heading="${node.heading}"` : '';
        if (node.children.length === 0) {
          return `${indent}<outline text="${text}"${noteAttr}${completeAttr}${headingAttr} />`;
        }
        return [
          `${indent}<outline text="${text}"${noteAttr}${completeAttr}${headingAttr}>`,
          renderNodes(node.children, `${indent}  `),
          `${indent}</outline>`,
        ].join('\n');
      })
      .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    '  <head>',
    `    <title>${escapeXml(doc.title)}</title>`,
    `    <dateModified>${new Date(doc.updatedAt).toUTCString()}</dateModified>`,
    '  </head>',
    '  <body>',
    renderNodes(doc.nodes, '    '),
    '  </body>',
    '</opml>',
  ].join('\n');
}

/**
 * Export document to clean Markdown
 */
export function exportToMarkdown(doc: DocumentItem): string {
  const lines: string[] = [`# ${doc.title}`, ''];

  const walk = (nodes: OutlineNode[], depth: number) => {
    for (const node of nodes) {
      const indent = '  '.repeat(depth);
      const plain = stripHtml(node.content);
      const checkbox = node.completed ? '[x] ' : '';
      if (depth === 0 && node.heading) {
        const hashes = '#'.repeat(Math.min(node.heading + 1, 6));
        lines.push(`${hashes} ${plain}`);
      } else {
        lines.push(`${indent}- ${checkbox}${plain}`);
      }
      if (node.note) {
        lines.push(`${indent}  > ${node.note.replace(/\n/g, `\n${indent}  > `)}`);
      }
      walk(node.children, depth + 1);
    }
  };

  walk(doc.nodes, 0);
  return lines.join('\n') + '\n';
}

/**
 * Export document to standalone HTML (also used for PDF & PNG rendering with embedded images)
 */
export function exportToHtml(doc: DocumentItem, options?: { cardMode?: boolean; selectedOnly?: OutlineNode[] }): string {
  const nodesToRender = options?.selectedOnly ?? doc.nodes;
  const renderList = (nodes: OutlineNode[]): string => {
    if (nodes.length === 0) return '';
    return `<ul>\n${nodes
      .map((n) => {
        const cls = n.completed ? ' style="text-decoration: line-through; color: #94a3b8;"' : '';
        const hStyle =
          n.heading === 1
            ? 'font-size: 1.32em; font-weight: 700; margin: 10px 0 4px;'
            : n.heading === 2
            ? 'font-size: 1.15em; font-weight: 600; margin: 8px 0 3px;'
            : n.heading === 3
            ? 'font-size: 1.04em; font-weight: 600; margin: 6px 0 2px;'
            : '';
        const bgMap: Record<string, string> = {
          yellow: '#fefce8',
          blue: '#eff6ff',
          green: '#f0fdf4',
          pink: '#fdf2f8',
          purple: '#faf5ff',
          gray: '#f8fafc',
        };
        const bgStyle = n.blockBg && bgMap[n.blockBg] ? `background:${bgMap[n.blockBg]};padding:8px 12px;border-radius:8px;margin:6px 0;` : '';
        const note = n.note ? `<div class="note">${escapeXml(n.note)}</div>` : '';
        const imgs = n.images && n.images.length > 0 ? n.images : n.image ? [n.image] : [];
        const imgHtml = imgs
          .map((src) => `<div style="margin:6px 0;"><img src="${src}" style="max-width:100%;max-height:460px;border-radius:8px;border:1px solid #e5e6eb;" /></div>`)
          .join('');
        return `<li style="${bgStyle}"><div style="${hStyle}"${cls}>${n.content}</div>${note}${imgHtml}${renderList(n.children)}</li>`;
      })
      .join('\n')}\n</ul>`;
  };

  const now = new Date();
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  const exportTimestamp = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} · ${weekdays[now.getDay()]} · ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<title>${escapeXml(doc.title)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif; margin: 0; padding: ${options?.cardMode ? '28px 34px' : '36px 44px'}; color: #1f2329; background: #ffffff; line-height: 1.75; font-size: 15px; }
  h1 { font-size: 24px; font-weight: 700; margin: 0 0 18px; padding-bottom: 12px; border-bottom: 1px solid #e5e6eb; color: #1f2329; }
  ul { padding-left: 22px; margin: 4px 0; }
  li { margin: 5px 0; }
  .note { color: #646a73; font-size: 0.9em; margin-top: 2px; }
  .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid #eef0f4; font-size: 12px; color: #8f959e; display: flex; justify-content: space-between; align-items: center; }
  .brand-mark { display: inline-flex; align-items: center; gap: 7px; font-weight: 600; font-size: 13px; color: #1f2329; letter-spacing: 0.02em; }
  .brand-icon { width: 20px; height: 20px; display: block; flex-shrink: 0; }
</style>
</head>
<body>
${options?.selectedOnly ? '' : `<h1>${escapeXml(doc.title || '无标题文档')}</h1>`}
${renderList(nodesToRender)}
<div class="footer">
  <span>${exportTimestamp}</span>
  <span class="brand-mark">
    <svg class="brand-icon" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="28" height="28" rx="7" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
      <circle cx="9.5" cy="10.5" r="1.7" fill="#0f172a"/>
      <rect x="13" y="9.2" width="11" height="2.6" rx="1.3" fill="#0f172a"/>
      <line x1="9.5" y1="13" x2="9.5" y2="21.5" stroke="#cbd5e1" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="14" cy="16.5" r="1.4" fill="#475569"/>
      <rect x="17" y="15.5" width="7" height="2.1" rx="1.05" fill="#64748b"/>
      <circle cx="14" cy="21.5" r="1.4" fill="#5265ff"/>
      <rect x="17" y="20.5" width="5.5" height="2.1" rx="1.05" fill="#94a3b8"/>
      <path d="M24.2 5.2 L24.8 6.8 L26.4 7.4 L24.8 8.0 L24.2 9.6 L23.6 8.0 L22.0 7.4 L23.6 6.8 Z" fill="#5265ff"/>
    </svg>
    <span>随记</span>
  </span>
</div>
</body>
</html>`;
}

/**
 * Export document to Word-native .doc (HTML-in-Word format natively opened with full styles & headings by Word and WPS)
 */
export function exportToWord(doc: DocumentItem): string {
  const renderList = (nodes: OutlineNode[]): string => {
    if (nodes.length === 0) return '';
    return `<ul style="margin:4pt 0;padding-left:18pt;">\n${nodes
      .map((n) => {
        const tag = n.heading === 1 ? 'h2' : n.heading === 2 ? 'h3' : n.heading === 3 ? 'h4' : 'p';
        const strike = n.completed ? 'text-decoration:line-through;color:#888888;' : '';
        const note = n.note
          ? `<p style="margin:2pt 0 4pt 0;color:#646a73;font-size:10pt;">${escapeXml(n.note)}</p>`
          : '';
        return `<li style="margin:3pt 0;"><${tag} style="margin:2pt 0;${strike}">${n.content}</${tag}>${note}${renderList(n.children)}</li>`;
      })
      .join('\n')}\n</ul>`;
  };

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeXml(doc.title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
  body { font-family: "Microsoft YaHei", "PingFang SC", sans-serif; font-size: 11pt; line-height: 1.6; color: #1f2329; }
  h1 { font-size: 20pt; font-weight: bold; margin-bottom: 12pt; border-bottom: 1pt solid #e5e6eb; padding-bottom: 6pt; }
  h2 { font-size: 15pt; font-weight: bold; }
  h3 { font-size: 13pt; font-weight: bold; }
  h4 { font-size: 11.5pt; font-weight: bold; }
</style>
</head>
<body>
<h1>${escapeXml(doc.title || '无标题文档')}</h1>
${renderList(doc.nodes)}
</body>
</html>`;
}

/**
 * Import OPML (including Mubu .opml exports)
 */
export function parseOpml(xmlText: string, fallbackTitle: string): { title: string; nodes: OutlineNode[] } {
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, 'text/xml');
  const titleEl = xml.querySelector('head > title');
  const title = titleEl?.textContent?.trim() || fallbackTitle.replace(/\.opml$/i, '');

  const convertElement = (el: Element): OutlineNode => {
    const rawText = el.getAttribute('text') || el.getAttribute('title') || '';
    const note = el.getAttribute('_note') || el.getAttribute('note') || undefined;
    const completed = el.getAttribute('_complete') === 'true' || el.getAttribute('_status') === 'checked';
    const headingAttr = Number(el.getAttribute('_heading') || 0);
    const heading = headingAttr >= 1 && headingAttr <= 3 ? (headingAttr as 1 | 2 | 3) : 0;

    const childElements = Array.from(el.children).filter((c) => c.tagName.toLowerCase() === 'outline');
    return createNode(unescapeXml(rawText), {
      note: note ? unescapeXml(note) : undefined,
      completed,
      heading,
      children: childElements.map(convertElement),
    });
  };

  const body = xml.querySelector('body');
  const topOutlines = body
    ? Array.from(body.children).filter((c) => c.tagName.toLowerCase() === 'outline')
    : [];

  let nodes = topOutlines.map(convertElement);
  // Mubu OPML often wraps all nodes inside a single root outline matching document title
  if (nodes.length === 1 && nodes[0].children.length > 0 && stripHtml(nodes[0].content).trim() === title) {
    nodes = nodes[0].children;
  }

  return {
    title,
    nodes: nodes.length > 0 ? nodes : [createNode('')],
  };
}

export interface ParsedObsidianResult {
  title: string;
  nodes: OutlineNode[];
  tags: string[];
  category?: string;
}

/**
 * Strip YAML frontmatter (Obsidian / Logseq / Hexo) and extract title / tags / category
 */
function extractFrontmatter(raw: string): {
  body: string;
  fmTitle?: string;
  tags: string[];
  category?: string;
} {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const fmMatch = normalized.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!fmMatch) return { body: normalized, tags: [] };

  const fmText = fmMatch[1];
  const body = normalized.slice(fmMatch[0].length);
  let fmTitle: string | undefined;
  let category: string | undefined;
  const tags: string[] = [];

  const lines = fmText.split('\n');
  let inTagsList = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (inTagsList) {
      const listItem = trimmed.match(/^-\s+(.+)$/);
      if (listItem) {
        const t = listItem[1].trim().replace(/^["'#]+|["']+$/g, '');
        if (t) tags.push(t);
        continue;
      }
      inTagsList = false;
    }

    const kv = trimmed.match(/^([a-zA-Z0-9_\-\u4e00-\u9fa5]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1].toLowerCase();
    const val = kv[2].trim();

    if (key === 'title' && val) {
      fmTitle = val.replace(/^["']|["']$/g, '').trim();
    } else if ((key === 'category' || key === 'categories' || key === '分类') && val) {
      category = val.replace(/^\[|\]$/g, '').split(',')[0]?.replace(/^["']|["']$/g, '').trim() || undefined;
    } else if (key === 'tags' || key === 'tag' || key === '标签') {
      if (!val) {
        inTagsList = true;
      } else if (val.startsWith('[')) {
        val
          .replace(/^\[|\]$/g, '')
          .split(',')
          .forEach((part) => {
            const t = part.trim().replace(/^["'#]+|["']+$/g, '');
            if (t) tags.push(t);
          });
      } else {
        val.split(/[,\s]+/).forEach((part) => {
          const t = part.trim().replace(/^["'#]+|["']+$/g, '');
          if (t) tags.push(t);
        });
      }
    }
  }

  return { body, fmTitle, tags: Array.from(new Set(tags)), category };
}

/**
 * Clean Notion UUID suffix (e.g. "My Note 9f8e7d6c...") and file extension
 */
export function cleanImportedDocTitle(fileName: string): string {
  return fileName
    .replace(/\.(md|markdown|txt|opml|html|htm|docx)$/i, '')
    .replace(/\s+[0-9a-f]{32}$/i, '')
    .trim() || '无标题文档';
}

/**
 * Import Markdown / Obsidian / Logseq / Notion notes into hierarchical OutlineNodes,
 * preserving YAML frontmatter tags, fenced code blocks, callouts, and resolved local images.
 */
export function parseObsidianMarkdown(
  mdText: string,
  fallbackTitle: string,
  resolvedImages?: Record<string, string>
): ParsedObsidianResult {
  const { body, fmTitle, tags, category } = extractFrontmatter(mdText);
  const lines = body.split('\n');
  let title = fmTitle || cleanImportedDocTitle(fallbackTitle);
  const rootNodes: OutlineNode[] = [];
  const stack: { indent: number; node: OutlineNode }[] = [];

  const attachImageToLastOrNew = (dataUrl: string, caption?: string) => {
    if (stack.length > 0 && !caption) {
      const prev = stack[stack.length - 1].node;
      const imgs = prev.images ? [...prev.images] : prev.image ? [prev.image] : [];
      imgs.push(dataUrl);
      prev.images = imgs;
      prev.image = imgs[0];
      return;
    }
    const imgNode = createNode(caption || '', { image: dataUrl, images: [dataUrl] });
    if (stack.length > 0 && stack[stack.length - 1].indent < 0) {
      stack[stack.length - 1].node.children.push(imgNode);
    } else {
      rootNodes.push(imgNode);
    }
  };

  let inCodeFence = false;
  let codeFenceLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Fenced code block
    if (/^\s*```/.test(line)) {
      if (!inCodeFence) {
        inCodeFence = true;
        codeFenceLines = [line.trim()];
      } else {
        codeFenceLines.push('```');
        inCodeFence = false;
        const codeText = codeFenceLines.join('\n');
        const codeNode = createNode(codeText, { blockBg: 'gray' });
        if (stack.length > 0) {
          stack[stack.length - 1].node.children.push(codeNode);
        } else {
          rootNodes.push(codeNode);
        }
        codeFenceLines = [];
      }
      continue;
    }
    if (inCodeFence) {
      codeFenceLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) continue;

    // Standalone Obsidian image embed: ![[img.png]] or ![[img.png|400]]
    const wikiImgOnly = trimmed.match(/^!\[\[([^\]]+)\]\]$/);
    if (wikiImgOnly) {
      const ref = wikiImgOnly[1].trim();
      const dataUrl = resolvedImages?.[ref];
      if (dataUrl) {
        attachImageToLastOrNew(dataUrl);
        continue;
      }
    }

    // Standalone Markdown image: ![alt](path)
    const mdImgOnly = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (mdImgOnly) {
      const alt = mdImgOnly[1].trim();
      const ref = mdImgOnly[2].trim().replace(/^<|>$/g, '');
      const dataUrl = resolvedImages?.[ref];
      if (dataUrl) {
        attachImageToLastOrNew(dataUrl, alt || undefined);
        continue;
      }
    }

    // First H1 becomes document title if at top and no frontmatter title
    const h1 = line.match(/^#\s+(.+)$/);
    if (h1 && rootNodes.length === 0) {
      if (!fmTitle) title = h1[1].trim();
      continue;
    }

    // Headings H2-H4
    const headingMatch = line.match(/^(#{2,6})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length - 1, 3) as 1 | 2 | 3;
      const node = createNode(headingMatch[2].trim(), { heading: level });
      rootNodes.push(node);
      stack.length = 0;
      stack.push({ indent: -1, node });
      continue;
    }

    // Obsidian Callout: > [!note] Title
    const calloutMatch = line.match(/^\s*>\s*\[!([a-zA-Z]+)\][+-]?\s*(.*)$/);
    if (calloutMatch) {
      const kind = calloutMatch[1].toLowerCase();
      const calloutTitle = calloutMatch[2].trim() || kind.toUpperCase();
      const bgMap: Record<string, OutlineNode['blockBg']> = {
        note: 'blue',
        info: 'blue',
        tip: 'green',
        hint: 'green',
        success: 'green',
        warning: 'yellow',
        caution: 'yellow',
        danger: 'pink',
        error: 'pink',
        important: 'purple',
        example: 'purple',
      };
      const node = createNode(calloutTitle, { blockBg: bgMap[kind] || 'blue' });
      rootNodes.push(node);
      stack.length = 0;
      stack.push({ indent: 0, node });
      continue;
    }

    // Blockquote as note on previous node
    const quoteMatch = line.match(/^\s*>\s?(.*)$/);
    if (quoteMatch && stack.length > 0) {
      const prev = stack[stack.length - 1].node;
      prev.note = prev.note ? `${prev.note}\n${quoteMatch[1]}` : quoteMatch[1];
      continue;
    }

    // List item
    const listMatch = line.match(/^(\s*)(?:[-*+]|\d+\.)\s+(.*)$/);
    if (listMatch) {
      const indent = listMatch[1].replace(/\t/g, '  ').length;
      let text = listMatch[2].trim();
      let completed = false;
      const cbMatch = text.match(/^\[(x|X| )\]\s+(.*)$/);
      if (cbMatch) {
        completed = cbMatch[1].toLowerCase() === 'x';
        text = cbMatch[2];
      }
      // Clean Obsidian [[Target|Alias]] -> [[Target]] (Alias) or Alias
      text = text.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2 ([[$1]])');
      const node = createNode(text, { completed });

      while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }
      if (stack.length === 0) {
        rootNodes.push(node);
      } else {
        stack[stack.length - 1].node.children.push(node);
      }
      stack.push({ indent, node });
      continue;
    }

    // Plain paragraph (also extract inline #tags if not a URL)
    const cleanedLine = trimmed.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2 ([[$1]])');
    const node = createNode(cleanedLine);
    rootNodes.push(node);
    stack.length = 0;
    stack.push({ indent: 0, node });
  }

  return {
    title,
    nodes: rootNodes.length > 0 ? rootNodes : [createNode('')],
    tags,
    category: category || tags[0],
  };
}

/**
 * Import Markdown into hierarchical OutlineNodes
 */
export function parseMarkdown(mdText: string, fallbackTitle: string): { title: string; nodes: OutlineNode[] } {
  const { title, nodes } = parseObsidianMarkdown(mdText, fallbackTitle);
  return { title, nodes };
}

export function createDocumentFromImport(
  fileName: string,
  ext: string,
  content: string,
  folderId: string | null
): DocumentItem {
  const now = Date.now();
  if (ext === '.opml') {
    const { title, nodes } = parseOpml(content, fileName);
    return { id: createId(), title, folderId, nodes, createdAt: now, updatedAt: now };
  }
  if (ext === '.json') {
    try {
      const parsed = JSON.parse(content);
      if (parsed && Array.isArray(parsed.nodes)) {
        return {
          id: createId(),
          title: parsed.title || fileName.replace(/\.json$/i, ''),
          folderId,
          nodes: parsed.nodes,
          createdAt: now,
          updatedAt: now,
        };
      }
    } catch {
      // fall through to markdown/text
    }
  }
  const { title, nodes } = parseMarkdown(content, fileName);
  return { id: createId(), title, folderId, nodes, createdAt: now, updatedAt: now };
}
