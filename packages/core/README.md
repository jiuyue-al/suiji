# @suiji/core · 随记核心组件

随记（SuiJi）的核心数据层与纯函数工具。**只包含数据结构、大纲树操作和 `.suiji` 分享包格式**，不含任何界面、主题、AI 能力或官方客户端代码。

> 官方客户端（Windows / macOS / Linux / Android / iOS）为闭源发行版，不在此仓库范围内。

## 包含什么

| 模块 | 内容 |
|---|---|
| `types.ts` | 文档 / 文件夹 / 大纲节点 / 便利贴 / 待办 / 工作区的数据模型（与官方客户端一致） |
| `outline.ts` | 大纲树遍历、查找、插入、删除、移动、路径、纯文本提取、Markdown 导出（全部不可变） |
| `package.ts` | `.suiji` 分享包的构建、校验、解析与体积统计 |

## 不包含什么

- 界面组件、主题与交互
- AI 生成 / 语音 / OCR 等能力
- 云同步、账号体系、许可证校验
- 各端打包脚本与官方发行版

## 安装

```bash
npm i @suiji/core
```

零依赖、ESM、自带类型声明（`dist/*.d.ts`）。不想走 npm 也可以直接用源码：`cd packages/core && npm i && npm run build`（Node 18+，TypeScript 5.6+）。

## 使用

```ts
import { insertNode, moveNode, outlineToMarkdown, parseSharePackage } from '@suiji/core';

const tree = [{ id: 'a', content: '<b>标题</b>', children: [] }];
const next = insertNode(tree, 'a', { id: 'a1', content: '子项', children: [] });

console.log(outlineToMarkdown(next));
// - 标题
//   - 子项

const pkg = parseSharePackage(jsonText); // { kind: 'suiji-share-v1', folders, documents }
```

## 开发

```bash
npm test     # Node 内置测试运行器（Node 22.18+ / 24，直接跑 .ts）
npm run build
```

## 数据格式

`.suiji` 分享包是一个 UTF-8 JSON 文件：

```json
{
  "kind": "suiji-share-v1",
  "exportedAt": 1796000000000,
  "folders": [{ "id": "f1", "name": "示例文件夹", "parentId": null }],
  "documents": [{ "id": "d1", "title": "示例文档", "nodes": [] }]
}
```

## 许可

MIT，见 [LICENSE](./LICENSE)。「随记」名称、图标与官方客户端不在授权范围内。
