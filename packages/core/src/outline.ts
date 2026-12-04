import type { OutlineNode } from './types.js';

/**
 * 深度优先遍历大纲树（先序）。
 * visit 返回 `false` 时跳过该节点的子树。
 */
export function walkNodes(
  nodes: OutlineNode[],
  visit: (node: OutlineNode, parent: OutlineNode | null, depth: number) => void | false,
  parent: OutlineNode | null = null,
  depth = 0,
): void {
  for (const node of nodes) {
    const result = visit(node, parent, depth);
    if (result !== false && node.children?.length) {
      walkNodes(node.children, visit, node, depth + 1);
    }
  }
}

/** 把树拍平成先序数组。 */
export function flattenNodes(nodes: OutlineNode[]): OutlineNode[] {
  const out: OutlineNode[] = [];
  walkNodes(nodes, (node) => {
    out.push(node);
  });
  return out;
}

/** 按 id 查找节点。 */
export function findNode(nodes: OutlineNode[], id: string): OutlineNode | null {
  let found: OutlineNode | null = null;
  walkNodes(nodes, (node) => {
    if (node.id === id) {
      found = node;
      return false;
    }
    return undefined;
  });
  return found;
}

/** 查找某个节点的父节点（根节点返回 null）。 */
export function findParentNode(nodes: OutlineNode[], id: string): OutlineNode | null {
  let parent: OutlineNode | null = null;
  walkNodes(nodes, (node, p) => {
    if (node.id === id) {
      parent = p;
      return false;
    }
    return undefined;
  });
  return parent;
}

/** 从根到目标节点的路径（含目标自身）。 */
export function nodePath(nodes: OutlineNode[], id: string): OutlineNode[] {
  const path: OutlineNode[] = [];
  const walk = (list: OutlineNode[], trail: OutlineNode[]): boolean => {
    for (const node of list) {
      const next = [...trail, node];
      if (node.id === id) {
        path.push(...next);
        return true;
      }
      if (node.children?.length && walk(node.children, next)) return true;
    }
    return false;
  };
  walk(nodes, []);
  return path;
}

/** 统计节点总数。 */
export function countNodes(nodes: OutlineNode[]): number {
  let total = 0;
  walkNodes(nodes, () => {
    total += 1;
  });
  return total;
}

/** 插入一个节点（不可变：返回新树，原树不被修改）。 */
export function insertNode(
  nodes: OutlineNode[],
  parentId: string | null,
  node: OutlineNode,
  index: number = Number.MAX_SAFE_INTEGER,
): OutlineNode[] {
  if (parentId === null) {
    const next = [...nodes];
    next.splice(Math.max(0, Math.min(index, next.length)), 0, node);
    return next;
  }
  return nodes.map((item) => {
    if (item.id === parentId) {
      const children = [...(item.children ?? [])];
      children.splice(Math.max(0, Math.min(index, children.length)), 0, node);
      return { ...item, children };
    }
    if (item.children?.length) {
      return { ...item, children: insertNode(item.children, parentId, node, index) };
    }
    return item;
  });
}

/** 删除一个节点（不可变）。 */
export function removeNode(
  nodes: OutlineNode[],
  id: string,
): { nodes: OutlineNode[]; removed: OutlineNode | null } {
  let removed: OutlineNode | null = null;
  const walk = (list: OutlineNode[]): OutlineNode[] => {
    const next: OutlineNode[] = [];
    for (const item of list) {
      if (item.id === id) {
        removed = item;
        continue;
      }
      next.push(item.children?.length ? { ...item, children: walk(item.children) } : item);
    }
    return next;
  };
  return { nodes: walk(nodes), removed };
}

/** 移动一个节点到新的父节点下（不可变）。 */
export function moveNode(
  nodes: OutlineNode[],
  id: string,
  newParentId: string | null,
  index: number = Number.MAX_SAFE_INTEGER,
): OutlineNode[] {
  if (id === newParentId) return nodes;
  const found = removeNode(nodes, id);
  if (!found.removed) return nodes;
  return insertNode(found.nodes, newParentId, found.removed, index);
}

/** 把节点的 HTML 富文本去标签，得到可搜索的纯文本。 */
export function htmlToPlainText(html: string): string {
  return String(html ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** 把大纲导出成 Markdown（标题层级按 depth 缩进为列表）。 */
export function outlineToMarkdown(nodes: OutlineNode[]): string {
  const lines: string[] = [];
  walkNodes(nodes, (node, _parent, depth) => {
    const text = htmlToPlainText(node.content).replace(/\n+/g, ' ');
    if (!text) return;
    lines.push(`${'  '.repeat(depth)}- ${node.isTodo ? (node.completed ? '[x] ' : '[ ] ') : ''}${text}`);
  });
  return lines.join('\n');
}
