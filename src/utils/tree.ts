import { OutlineNode } from '../types';

export function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createNode(content = '', extra?: Partial<OutlineNode>): OutlineNode {
  const now = Date.now();
  return {
    id: createId(),
    content,
    children: [],
    createdAt: now,
    updatedAt: now,
    ...extra,
  };
}

export function stripHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
}

export function extractTags(nodes: OutlineNode[]): string[] {
  const tags = new Set<string>();
  const regex = /#([\u4e00-\u9fa5A-Za-z0-9_\-/]+)/g;
  const walk = (list: OutlineNode[]) => {
    for (const node of list) {
      const text = `${stripHtml(node.content)} ${node.note ?? ''}`;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        tags.add(match[1]);
      }
      walk(node.children);
    }
  };
  walk(nodes);
  return Array.from(tags);
}

export function countStats(nodes: OutlineNode[]): { nodeCount: number; wordCount: number; completedCount: number } {
  let nodeCount = 0;
  let wordCount = 0;
  let completedCount = 0;
  const walk = (list: OutlineNode[]) => {
    for (const n of list) {
      nodeCount += 1;
      if (n.completed) completedCount += 1;
      const text = stripHtml(n.content).trim() + (n.note ? ` ${n.note.trim()}` : '');
      wordCount += text.replace(/\s+/g, '').length;
      walk(n.children);
    }
  };
  walk(nodes);
  return { nodeCount, wordCount, completedCount };
}

export function findNode(nodes: OutlineNode[], id: string): OutlineNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNode(node.children, id);
    if (found) return found;
  }
  return null;
}

export function findNodePath(nodes: OutlineNode[], id: string, trail: OutlineNode[] = []): OutlineNode[] | null {
  for (const node of nodes) {
    const next = [...trail, node];
    if (node.id === id) return next;
    const found = findNodePath(node.children, id, next);
    if (found) return found;
  }
  return null;
}

export interface NodeLocation {
  parent: OutlineNode | null;
  list: OutlineNode[];
  index: number;
  node: OutlineNode;
}

export function findNodeLocation(
  nodes: OutlineNode[],
  id: string,
  parent: OutlineNode | null = null
): NodeLocation | null {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.id === id) {
      return { parent, list: nodes, index: i, node };
    }
    const found = findNodeLocation(node.children, id, node);
    if (found) return found;
  }
  return null;
}

export function cloneTree(nodes: OutlineNode[]): OutlineNode[] {
  return nodes.map((n) => ({
    ...n,
    children: cloneTree(n.children),
  }));
}

export function cloneNodeWithNewIds(node: OutlineNode): OutlineNode {
  const now = Date.now();
  return {
    ...node,
    id: createId(),
    createdAt: now,
    updatedAt: now,
    children: node.children.map(cloneNodeWithNewIds),
  };
}

export function flattenVisibleNodes(nodes: OutlineNode[], zoomId: string | null = null): OutlineNode[] {
  const result: OutlineNode[] = [];
  const startList = zoomId ? findNode(nodes, zoomId)?.children ?? nodes : nodes;

  const walk = (list: OutlineNode[]) => {
    for (const node of list) {
      result.push(node);
      if (!node.collapsed && node.children.length > 0) {
        walk(node.children);
      }
    }
  };
  walk(startList);
  return result;
}

export function isDescendant(root: OutlineNode, targetId: string): boolean {
  for (const child of root.children) {
    if (child.id === targetId || isDescendant(child, targetId)) return true;
  }
  return false;
}

export function updateNodeInTree(
  nodes: OutlineNode[],
  id: string,
  updater: (node: OutlineNode) => OutlineNode
): OutlineNode[] {
  return nodes.map((n) => {
    if (n.id === id) {
      return updater({ ...n, updatedAt: Date.now() });
    }
    if (n.children.length > 0) {
      return { ...n, children: updateNodeInTree(n.children, id, updater) };
    }
    return n;
  });
}

export function setAllCollapsed(nodes: OutlineNode[], collapsed: boolean): OutlineNode[] {
  return nodes.map((n) => ({
    ...n,
    collapsed: n.children.length > 0 ? collapsed : false,
    children: setAllCollapsed(n.children, collapsed),
  }));
}

export function mutateTree(nodes: OutlineNode[], mutator: (draft: OutlineNode[]) => void): OutlineNode[] {
  const copy = cloneTree(nodes);
  mutator(copy);
  return copy;
}

export function nodeMatchesFilter(node: OutlineNode, query: string, activeTag: string | null): boolean {
  const text = `${stripHtml(node.content)} ${node.note ?? ''}`.toLowerCase();
  const qOk = !query.trim() || text.includes(query.trim().toLowerCase());
  const tagOk = !activeTag || text.includes(`#${activeTag.toLowerCase()}`);
  if (qOk && tagOk) return true;
  return node.children.some((c) => nodeMatchesFilter(c, query, activeTag));
}
