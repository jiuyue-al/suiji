import test from 'node:test';
import assert from 'node:assert/strict';

import {
  countNodes,
  findNode,
  findParentNode,
  htmlToPlainText,
  insertNode,
  moveNode,
  nodePath,
  outlineToMarkdown,
  removeNode,
} from '../src/outline.ts';
import { buildSharePackage, isSharePackage, parseSharePackage, summarizeSharePackage } from '../src/package.ts';
import type { OutlineNode } from '../src/types.ts';

function node(id: string, content = '', children: OutlineNode[] = []): OutlineNode {
  return { id, content, children };
}

const tree = [node('a', 'A', [node('a1', 'A1'), node('a2', 'A2')]), node('b', 'B')];

test('walk / count / find', () => {
  assert.equal(countNodes(tree), 4);
  assert.equal(findNode(tree, 'a2')?.content, 'A2');
  assert.equal(findNode(tree, 'nope'), null);
  assert.equal(findParentNode(tree, 'a1')?.id, 'a');
  assert.equal(findParentNode(tree, 'a'), null);
});

test('nodePath returns root-to-node chain', () => {
  assert.deepEqual(
    nodePath(tree, 'a2').map((n) => n.id),
    ['a', 'a2'],
  );
  assert.deepEqual(nodePath(tree, 'missing'), []);
});

test('insertNode is immutable and supports index', () => {
  const next = insertNode(tree, 'a', node('a3', 'A3'), 1);
  assert.equal(tree[0].children?.length, 2, 'original tree untouched');
  assert.deepEqual(
    next[0].children?.map((n) => n.id),
    ['a1', 'a3', 'a2'],
  );
});

test('insertNode at root', () => {
  const next = insertNode(tree, null, node('c', 'C'), 0);
  assert.equal(next[0].id, 'c');
  assert.equal(next.length, 3);
});

test('removeNode returns removed node and new tree', () => {
  const { nodes, removed } = removeNode(tree, 'a1');
  assert.equal(removed?.id, 'a1');
  assert.equal(findNode(nodes, 'a1'), null);
  assert.ok(findNode(tree, 'a1'), 'original tree untouched');
});

test('moveNode moves between parents without losing data', () => {
  const moved = moveNode(tree, 'a2', 'b');
  assert.equal(findParentNode(moved, 'a2')?.id, 'b');
  assert.equal(countNodes(moved), 4);
  assert.equal(findNode(tree, 'a2') !== null, true);
});

test('htmlToPlainText strips tags and decodes entities', () => {
  assert.equal(htmlToPlainText('<b>你好</b>&nbsp;<i>世界</i>'), '你好 世界');
  assert.equal(htmlToPlainText('第一行<br>第二行'), '第一行\n第二行');
});

test('outlineToMarkdown respects depth and todos', () => {
  const md = outlineToMarkdown([
    node('x', '标题', [node('x1', '子项', []), { ...node('x2', '待办'), isTodo: true }]),
  ]);
  assert.equal(md.split('\n')[0], '- 标题');
  assert.equal(md.split('\n')[1], '  - 子项');
  assert.equal(md.split('\n')[2], '  - [ ] 待办');
});

test('share package roundtrip', () => {
  const folders = [{ id: 'f1', name: '文件夹', parentId: null } as never];
  const docs = [{ id: 'd1', title: '文档' } as never];
  const pkg = buildSharePackage(folders, docs, 123);
  assert.equal(pkg.kind, 'suiji-share-v1');
  assert.ok(isSharePackage(pkg));

  const parsed = parseSharePackage(JSON.stringify(pkg));
  assert.equal(parsed.documents.length, 1);
  assert.deepEqual(summarizeSharePackage(parsed), {
    folders: 1,
    documents: 1,
    bytes: JSON.stringify(pkg).length,
  });
});

test('parseSharePackage rejects invalid input', () => {
  assert.throws(() => parseSharePackage('not json'), /JSON/);
  assert.throws(() => parseSharePackage({ kind: 'other' }), /不是随记分享包/);
});
