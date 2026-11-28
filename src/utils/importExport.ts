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
  .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #f2f3f5; font-size: 11px; color: #8f959e; display: flex; justify-content: space-between; }
</style>
</head>
<body>
${options?.selectedOnly ? '' : `<h1>${escapeXml(doc.title || '无标题文档')}</h1>`}
${renderList(nodesToRender)}
<div class="footer"><span>由 随记 导出</span><span>${new Date().toLocaleDateString('zh-CN')}</span></div>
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

/**
 * Import Markdown into hierarchical OutlineNodes
 */
export function parseMarkdown(mdText: string, fallbackTitle: string): { title: string; nodes: OutlineNode[] } {
  const lines = mdText.replace(/\r\n/g, '\n').split('\n');
  let title = fallbackTitle.replace(/\.(md|markdown|txt)$/i, '');
  const rootNodes: OutlineNode[] = [];
  const stack: { indent: number; node: OutlineNode }[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;

    // First H1 becomes document title if at top
    const h1 = line.match(/^#\s+(.+)$/);
    if (h1 && rootNodes.length === 0) {
      title = h1[1].trim();
      continue;
    }

    // Headings H2-H4
    const headingMatch = line.match(/^(#{2,4})\s+(.+)$/);
    if (headingMatch) {
      const level = Math.min(headingMatch[1].length - 1, 3) as 1 | 2 | 3;
      const node = createNode(headingMatch[2].trim(), { heading: level });
      rootNodes.push(node);
      stack.length = 0;
      stack.push({ indent: -1, node });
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

    // Plain paragraph
    const node = createNode(line.trim());
    rootNodes.push(node);
    stack.length = 0;
    stack.push({ indent: 0, node });
  }

  return {
    title,
    nodes: rootNodes.length > 0 ? rootNodes : [createNode('')],
  };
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
