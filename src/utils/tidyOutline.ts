import { OutlineNode } from '../types';
import { cloneTree, createNode, extractTags, stripHtml } from './tree';

/** Collect plain text of a section's descendants for semantic topic inference. */
function collectSectionBodyText(node: OutlineNode, maxChars = 420): string {
  const parts: string[] = [];
  if (node.note?.trim()) parts.push(node.note.trim());
  const walk = (list: OutlineNode[]) => {
    for (const ch of list) {
      if (parts.join(' ').length >= maxChars) return;
      const t = stripHtml(ch.content).trim();
      if (t) parts.push(t);
      if (ch.children.length > 0) walk(ch.children);
    }
  };
  walk(node.children);
  return parts.join(' ').slice(0, maxChars);
}

const SEMANTIC_TOPIC_RULES: Array<{ tag: string; keywords: RegExp }> = [
  { tag: 'AI与语音', keywords: /(?:AI|大模型|助手).{0,24}(?:语音|转写|麦克风)|(?:语音|转写).{0,24}(?:AI|大模型|助手)/i },
  { tag: '截图与参考板', keywords: /(?:截图|贴图).{0,24}(?:参考板|看板|OCR)|(?:参考板|PureRef)/i },
  { tag: '多维视图', keywords: /(?:四种视角|多维视图|多视图|大纲.{0,8}导图.{0,8}画板|实时分屏)/i },
  { tag: '本地离线', keywords: /(?:纯本地|离线存储|零广告|零会员|隐私|本地优先|本地保存)/i },
  { tag: '思维导图', keywords: /(?:思维导图|导图模式|逻辑图|鱼骨|脑图|树状图)/i },
  { tag: '大纲写作', keywords: /(?:大纲写作|列提纲|层级导航|大纲笔记|缩进|大纲编辑)/i },
  { tag: '自由画板', keywords: /(?:自由画板|Excalidraw|手账画板|视觉画板|白板)/i },
  { tag: '项目排期', keywords: /(?:项目看板|时间轴|排期|甘特|日程|日历|里程碑)/i },
  { tag: '语音输入', keywords: /(?:语音输入|实时语音|faster-whisper|麦克风|语音转文字|逐字稿)/i },
  { tag: 'AI助手', keywords: /(?:AI|大模型|润色|智能写作|提示词|DeepSeek|OpenAI|Gemini|智能创建)/i },
  { tag: '截图贴图', keywords: /(?:全域截图|屏幕贴图|贴图置顶|Snipaste|OCR|识字|取色)/i },
  { tag: '外观配色', keywords: /(?:美学配色|配色方案|饱和度|背景图|主题|亮暗色|侧栏高亮|字体风格)/i },
  { tag: '效率工具', keywords: /(?:快捷键|智能工具栏|Spotlight|便利贴|工具箱|效率)/i },
  { tag: '细节体验', keywords: /(?:细节体验|高频操作|交互体验|手势|触控|打磨|丝滑)/i },
  { tag: '数据与更新', keywords: /(?:检查更新|覆盖升级|换机|迁移|备份|导入导出|打包分享)/i },
  { tag: '分镜脚本', keywords: /(?:分镜|脚本|镜头|景别|运镜|台词|旁白)/i },
  { tag: '剪辑后期', keywords: /(?:剪辑|特效|调色|转场|合成|渲染|AE|PR|达芬奇)/i },
  { tag: '配乐音效', keywords: /(?:配乐|音效|BGM|声音|混音|响度|音频)/i },
  { tag: '选题策划', keywords: /(?:选题|策划|爆款|创意|定位|受众|大纲策划)/i },
  { tag: '产品设计', keywords: /(?:产品设计|需求|原型|交互设计|UI|UX|设计规范)/i },
  { tag: '架构方案', keywords: /(?:架构|技术方案|接口|数据库|性能|部署|重构)/i },
  { tag: '复盘总结', keywords: /(?:复盘|总结|回顾|反思|经验|结论|要点)/i },
  { tag: '会议纪要', keywords: /(?:会议|纪要|议题|决议|参会|行动项)/i },
  { tag: '目标规划', keywords: /(?:目标|规划|计划|OKR|KPI|路线图|阶段)/i },
  { tag: '待办清单', keywords: /(?:待办|清单|TODO|打卡|执行项)/i },
  { tag: '问题排查', keywords: /(?:排查|修复|Bug|报错|故障|解决|坑)/i },
  { tag: '学习笔记', keywords: /(?:学习|读书|课程|知识点|原理|概念|笔记)/i },
  { tag: '灵感素材', keywords: /(?:灵感|素材|参考|收集|案例|金句)/i },
];

/**
 * Infer a meaningful semantic #tag by analyzing both the section heading AND its body/children.
 * Never produces awkwardly truncated sentence fragments!
 */
function inferSemanticTag(node: OutlineNode, used: Set<string>): string | null {
  const headingPlain = stripHtml(node.content)
    .replace(/#[^\s#]+/g, '')
    .replace(/^[\s\p{Emoji_Presentation}\p{Extended_Pictographic}•·\-–—*]+/gu, '')
    .replace(/^(?:第?[一二三四五六七八九十百\d]+[、.．:：\s）)]+|\([一二三四五六七八九十\d]+\)|【[^】]{1,8}】)\s*/u, '')
    .trim();
  const bodyPlain = collectSectionBodyText(node);

  // 1) Score curated semantic topic rules (heading hits weigh 3x, body hits weigh 1x)
  let bestTag: string | null = null;
  let bestScore = 0;
  for (const rule of SEMANTIC_TOPIC_RULES) {
    if (used.has(rule.tag)) continue;
    let score = 0;
    if (rule.keywords.test(headingPlain)) score += 3;
    if (rule.keywords.test(bodyPlain)) score += 1;
    if (score > bestScore) {
      bestScore = score;
      bestTag = rule.tag;
    }
  }
  if (bestTag && bestScore >= 2) return bestTag;

  // 2) Fallback: clean noun phrase from the heading (strip conversational filler prefixes/suffixes)
  const stripped = headingPlain
    .replace(/^(?:为什么|如何|怎么|怎样|关于|真正|为真实|一份|一个|什么是|如何用|怎样用|以及|关于我们|欢迎来到|欢迎使用)/g, '')
    .replace(/[？?！!。，,、；;：:「」『』“”"()（）]+/g, ' ')
    .trim();
  const candidates = stripped
    .split(/\s+/)
    .map((w) => w.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '').replace(/(?:的|了|吗|呢|吧|啊)$/g, ''))
    .filter((w) => w.length >= 2 && w.length <= 6 && !used.has(w));
  if (candidates.length > 0) return candidates[0];

  // If heading has a clean 2-5 char core phrase before filler
  const core = stripped.replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '').replace(/(?:的|了|吗|呢)$/g, '');
  if (core.length >= 2 && core.length <= 5 && !used.has(core)) return core;

  return bestTag;
}

/** Auto-append meaningful semantic #tags to top-level section headers that don't already have one. */
function autoAssignSectionTags(roots: OutlineNode[]): OutlineNode[] {
  const used = new Set<string>(extractTags(roots));
  let added = 0;
  return roots.map((node, idx) => {
    if (added >= 8) return node;
    const plain = stripHtml(node.content).trim();
    if (!plain || /#[^\s#]+/.test(plain)) return node;
    // Skip an opening welcome/overview banner when there are subsequent numbered/section blocks
    if (
      idx === 0 &&
      roots.length >= 3 &&
      /^(?:[\s\p{Emoji_Presentation}\p{Extended_Pictographic}]*)(?:欢迎|为什么|概述|简介|前言)/u.test(plain)
    ) {
      return node;
    }
    const isSection =
      node.children.length > 0 ||
      Boolean(node.heading) ||
      Boolean(node.blockBg && node.blockBg !== 'none') ||
      (roots.length >= 2 && roots.length <= 8 && plain.length <= 28);
    if (!isSection) return node;
    const tag = inferSemanticTag(node, used);
    if (!tag || used.has(tag)) return node;
    used.add(tag);
    added += 1;
    return {
      ...node,
      content: `${node.content.trim()} #${tag}`,
    };
  });
}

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
    return grouped.length > 0 ? autoAssignSectionTags(grouped) : [createNode('')];
  }

  return normalized.length > 0 ? autoAssignSectionTags(normalized) : [createNode('')];
}
