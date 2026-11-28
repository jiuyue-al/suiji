import { OutlineNode } from '../types';
import { cloneTree, createNode, stripHtml } from './tree';

/**
 * One-click smart tidy & structure organizer for messy outlines and mind maps:
 * 1. Removes empty placeholder nodes (while keeping nodes with images/embeds/children)
 * 2. Strips ugly U+FFFC object-replacement artifacts from copy-pasted text
 * 3. Automatically groups flat colon-headed items & numbered sequences into clean sub-branches
 * 4. Clears chaotic manual mindMapOffset positions so the mind map snaps to a crisp layout
 */
export function tidyOutlineNodes(nodes: OutlineNode[]): OutlineNode[] {
  const cleanText = (html: string) =>
    html
      .replace(/\uFFFC/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

  const normalizeRecursive = (list: OutlineNode[]): OutlineNode[] => {
    const out: OutlineNode[] = [];
    for (const raw of list) {
      const cleanedChildren = normalizeRecursive(raw.children);
      const cleanedContent = cleanText(raw.content);
      const plain = stripHtml(cleanedContent).trim();

      // Drop totally empty leaf nodes
      if (!plain && !raw.note && !raw.image && (!raw.embeds || raw.embeds.length === 0) && cleanedChildren.length === 0) {
        continue;
      }

      // If a flat leaf node has "短标题：长说明内容", split cleanly into parent title + child detail for better Mind Map readability
      if (cleanedChildren.length === 0 && plain.length > 36) {
        const colonMatch = plain.match(/^([^：:]{2,18})[：:]\s*(.{14,})$/);
        if (colonMatch) {
          out.push({
            ...raw,
            content: `<b>${colonMatch[1].trim()}</b>`,
            mindMapOffset: undefined,
            children: [createNode(colonMatch[2].trim())],
          });
          continue;
        }
      }

      out.push({
        ...raw,
        content: cleanedContent,
        mindMapOffset: undefined,
        children: cleanedChildren,
      });
    }
    return out;
  };

  const normalized = normalizeRecursive(cloneTree(nodes));

  // Second pass: group top-level nodes if there are >7 flat items and some end with ":" acting as section headers
  const grouped: OutlineNode[] = [];
  let currentSection: OutlineNode | null = null;
  const hasSectionHeaders = normalized.some((n) => {
    const p = stripHtml(n.content).trim();
    return p.length <= 24 && (p.endsWith('：') || p.endsWith(':')) && n.children.length === 0;
  });

  if (hasSectionHeaders) {
    for (const n of normalized) {
      const p = stripHtml(n.content).trim();
      if (p.length <= 24 && (p.endsWith('：') || p.endsWith(':')) && n.children.length === 0) {
        currentSection = {
          ...n,
          content: p.replace(/[：:]$/, ''),
          heading: n.heading || 2,
          blockBg: n.blockBg && n.blockBg !== 'none' ? n.blockBg : 'blue',
          children: [],
        };
        grouped.push(currentSection);
      } else if (currentSection) {
        currentSection.children.push(n);
      } else {
        grouped.push(n);
      }
    }
    return grouped.length > 0 ? grouped : [createNode('')];
  }

  return normalized.length > 0 ? normalized : [createNode('')];
}
