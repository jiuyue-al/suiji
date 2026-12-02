import { useWorkspaceStore, DEFAULT_AI_PROVIDERS } from '../store/useWorkspaceStore';
import { MindMapLayout } from '../types';
import { UI_THEME_PALETTES } from './colors';
import { callAIChat } from './aiClient';
import { exportToMarkdown, parseMarkdown } from './importExport';
import { openMobileScanner } from './documentScanner';
import { createNode } from './tree';

export type SpotlightMode = 'auto' | 'outline' | 'note' | 'kanban';

export interface SpotlightCommandPayload {
  prompt: string;
  mode?: SpotlightMode | string;
  engineChoice?: string;
  targetDocId?: string;
  attachedFile?: { name: string; text: string } | null;
  attachedImage?: { name: string; dataUrl: string } | null;
}

export interface SpotlightCommandResult {
  ok: boolean;
  summary: string;
  docId?: string;
  docTitle?: string;
}

/**
 * Shared Spotlight / 智能调板 global command executor.
 * Capable of controlling the entire app (navigation, views, 6 mindmap layouts,
 * dark/light theme, palettes, font size, folders, undo/redo, sticky notes, kanban,
 * opening/modifying/creating documents) both offline locally and via any chosen AI model.
 */
export async function executeSpotlightCommand(
  rawPayload: SpotlightCommandPayload
): Promise<SpotlightCommandResult> {
  const prompt = String(rawPayload.prompt || '').trim();
  const mode = String(rawPayload.mode || 'auto');
  const engineChoice = String(rawPayload.engineChoice || 'auto');
  const explicitTargetDocId = typeof rawPayload.targetDocId === 'string' ? rawPayload.targetDocId : undefined;
  const attachedFile = rawPayload.attachedFile;
  const attachedImage = rawPayload.attachedImage;

  if (!prompt && !attachedFile && !attachedImage) {
    return { ok: false, summary: '请输入内容或选择附件后再发送' };
  }

  const store = useWorkspaceStore.getState();

  try {
    // ── 1. Global App Control Commands (works offline & in auto mode) ──
    if (mode === 'auto' && prompt) {
      // Undo / Redo
      if (/^(撤销|撤回|undo)$/i.test(prompt)) {
        store.undo();
        return { ok: true, summary: '已执行撤销上一步操作' };
      }
      if (/^(重做|恢复上一步|redo)$/i.test(prompt)) {
        store.redo();
        return { ok: true, summary: '已执行重做操作' };
      }

      // Theme Dark / Light / Toggle
      if (/^(切换?|开启?|进入?)?(深色|暗黑|夜间|黑夜)(模式|主题)?$/.test(prompt)) {
        if (store.theme !== 'dark') store.toggleTheme();
        return { ok: true, summary: '已切换到深色模式' };
      }
      if (/^(切换?|开启?|进入?)?(浅色|日间|明亮|白天)(模式|主题)?$/.test(prompt)) {
        if (store.theme !== 'light') store.toggleTheme();
        return { ok: true, summary: '已切换到浅色模式' };
      }
      if (/^(切换?深浅|切换?明暗|换个主题)$/.test(prompt)) {
        store.toggleTheme();
        return { ok: true, summary: `已切换到${store.theme === 'dark' ? '浅色' : '深色'}模式` };
      }

      // UI Theme Palette matching (e.g. "切换京都抹茶", "苹果蔚蓝配色")
      const matchedPalette = UI_THEME_PALETTES.find(
        (p) => prompt.includes(p.label) || (prompt.length >= 2 && p.label.includes(prompt.replace(/^(切换?|换|设为?|用)(主题|配色|颜色)?/, '').trim()) && /配色|主题|换|切|颜色/.test(prompt))
      );
      if (matchedPalette) {
        store.updateSettings({ uiPalette: matchedPalette.id });
        return { ok: true, summary: `已切换全局配色为「${matchedPalette.label}」` };
      }

      // Font size adjustment
      const fontExact = prompt.match(/字号.{0,3}(\d{2})/);
      if (fontExact) {
        const px = Math.max(13, Math.min(22, Number(fontExact[1])));
        store.updateSettings({ fontSize: px });
        return { ok: true, summary: `已将正文字号调整为 ${px}px` };
      }
      if (/^(放大|调大|增大)(字体|字号)$/.test(prompt)) {
        const next = Math.min(22, (store.settings.fontSize || 15) + 2);
        store.updateSettings({ fontSize: next });
        return { ok: true, summary: `已将正文字号调大至 ${next}px` };
      }
      if (/^(缩小|调小|减小)(字体|字号)$/.test(prompt)) {
        const next = Math.max(13, (store.settings.fontSize || 15) - 2);
        store.updateSettings({ fontSize: next });
        return { ok: true, summary: `已将正文字号调小至 ${next}px` };
      }

      // Bottom nav style switch
      if (/悬浮胶囊/.test(prompt) && /底栏|切换?|改|用/.test(prompt)) {
        store.updateSettings({ mobileNavStyle: 'floating' });
        return { ok: true, summary: '已切换手机底栏为「悬浮胶囊」' };
      }
      if (/(贴底|五键|底部导航)/.test(prompt) && /底栏|切换?|改|用/.test(prompt)) {
        store.updateSettings({ mobileNavStyle: 'docked' });
        return { ok: true, summary: '已切换手机底栏为「贴底五键 Dock」' };
      }

      // 6 MindMap Layout Modes
      const layoutMap: Array<{ re: RegExp; layout: MindMapLayout; label: string }> = [
        { re: /向右逻辑|右逻辑/, layout: 'logic-right', label: '向右逻辑图' },
        { re: /向左逻辑|左逻辑/, layout: 'logic-left', label: '向左逻辑图' },
        { re: /双向发散|左右发散|双向导图/, layout: 'mindmap-both', label: '双向发散导图' },
        { re: /向下组织|组织架构/, layout: 'org-down', label: '向下组织架构图' },
        { re: /向上树状|向上组织/, layout: 'org-up', label: '向上树状图' },
        { re: /鱼骨图|因果图/, layout: 'fishbone', label: '鱼骨图' },
      ];
      const matchedLayout = layoutMap.find((item) => item.re.test(prompt) && /切|换|看|转|导图|图/.test(prompt));
      if (matchedLayout) {
        store.setMindMapLayout(matchedLayout.layout);
        store.setViewMode('mindmap');
        if (store.activeDocumentId) store.setMainView('editor');
        return { ok: true, summary: `已切换思维导图为「${matchedLayout.label}」` };
      }

      // Editor View Mode switches
      if (/^(切换?|进入?|看|打开?)?(思维)?导图(视图|模式)?$/.test(prompt)) {
        store.setViewMode('mindmap');
        if (store.activeDocumentId) store.setMainView('editor');
        return { ok: true, summary: '已切换到「思维导图」视图' };
      }
      if (/^(切换?|进入?|看|打开?)?大纲(视图|模式)?$/.test(prompt)) {
        store.setViewMode('outline');
        if (store.activeDocumentId) store.setMainView('editor');
        return { ok: true, summary: '已切换到「大纲笔记」视图' };
      }
      if (/^(切换?|进入?|看|打开?)?(自由)?画板(视图|模式)?$/.test(prompt)) {
        store.setViewMode('whiteboard');
        if (store.activeDocumentId) store.setMainView('editor');
        return { ok: true, summary: '已切换到「自由画板」视图' };
      }
      if (/^(切换?|进入?|开启?)?分屏(视图|模式)?$/.test(prompt)) {
        store.setViewMode('split');
        if (store.activeDocumentId) store.setMainView('editor');
        return { ok: true, summary: '已切换到「大纲 × 导图分屏」视图' };
      }

      // Navigation across all main views
      if (/^(打开?|进入?|去|看|切到?)(首页|全部文档|文档列表)$/.test(prompt)) {
        store.setSidebarFilter('all');
        store.setMainView('home');
        return { ok: true, summary: '已切换到「全部文档」' };
      }
      if (/^(打开?|进入?|去|看|切到?)(我的)?空间$/.test(prompt)) {
        store.setMainView('profile');
        return { ok: true, summary: '已切换到「我的空间」' };
      }
      if (/^(打开?|进入?|去|看|切到?)日历(视图|排期)?$/.test(prompt)) {
        store.updateViewMemory({ kanbanSubView: 'calendar' });
        store.setMainView('kanban');
        return { ok: true, summary: '已切换到「项目日历」' };
      }
      if (/^(打开?|进入?|去|看|切到?)时间轴$/.test(prompt)) {
        store.updateViewMemory({ kanbanSubView: 'timeline' });
        store.setMainView('kanban');
        return { ok: true, summary: '已切换到「项目时间轴」' };
      }
      if (/^(打开?|进入?|去|看|切到?)(项目)?看板/.test(prompt)) {
        store.setMainView('kanban');
        return { ok: true, summary: '已切换到「项目看板与排期」' };
      }
      if (/^(打开?|进入?|去|看|切到?)((灵感)?便利贴(墙)?|(待办)?清单)$/.test(prompt)) {
        store.setMainView('notes');
        const isMob = typeof window !== 'undefined' && window.innerWidth < 768;
        return { ok: true, summary: isMob ? '已打开「待办清单」' : '已切换到「灵感便利贴墙」' };
      }
      if (/^(打开?|进入?|去|看|切到?)(知识|页面)?关系图(谱)?/.test(prompt)) {
        store.setMainView('graph');
        return { ok: true, summary: '已切换到「知识关系图谱」' };
      }
      if (/^(打开?|进入?|去|看|切到?)模板(中心|库)?/.test(prompt)) {
        store.setMainView('templates');
        return { ok: true, summary: '已切换到「模板中心」' };
      }
      if (/^(打开?|进入?|去|看|切到?)(AI|智能)创作$/.test(prompt)) {
        store.setMainView('ai-create');
        return { ok: true, summary: '已切换到「AI 智能创作」' };
      }
      if (/^(打开?|进入?|去|看|切到?)(星标|收藏)(夹|文档)?$/.test(prompt)) {
        store.setSidebarFilter('starred');
        store.setMainView('home');
        return { ok: true, summary: '已切换到「星标收藏」' };
      }
      if (/^(打开?|进入?|去|看|切到?)回收站$/.test(prompt)) {
        store.setSidebarFilter('trash');
        store.setMainView('home');
        return { ok: true, summary: '已切换到「回收站」' };
      }
      if (/^(打开?|进入?)(偏好)?设置$/.test(prompt)) {
        store.setSettingsOpen(true);
        return { ok: true, summary: '已打开「偏好设置」' };
      }
      if (/^(打开?|进入?)AI\s*助手$/i.test(prompt)) {
        store.setAiAssistantOpen(true);
        return { ok: true, summary: '已打开「随记星芒 AI 助手」' };
      }
      if (/^(全局)?搜索$/.test(prompt)) {
        store.setCommandPaletteOpen(true);
        return { ok: true, summary: '已打开全局搜索' };
      }
      if (/^(打开?)?(拍照|拍文档|扫描文档|扫文档|拍照扫描|提取文字|识字)$/.test(prompt)) {
        openMobileScanner({ targetDocId: store.activeDocumentId });
        return { ok: true, summary: '已打开「拍照扫描与文字提取」' };
      }

      // Folder & Current Document Operations
      const createFolderMatch = prompt.match(/^(新建|创建)(一个)?文件夹[：:\s叫名为]*(.+)$/);
      if (createFolderMatch && createFolderMatch[3]?.trim()) {
        const folderName = createFolderMatch[3].trim().replace(/^[「《"']|[」》"']$/g, '');
        store.createFolder(folderName, null);
        return { ok: true, summary: `已新建文件夹「${folderName}」` };
      }

      const renameMatch = prompt.match(/^(把当前文档)?重命名为?[：:\s]*(.+)$/);
      if (renameMatch && renameMatch[2]?.trim() && store.activeDocumentId) {
        const nextTitle = renameMatch[2].trim().replace(/^[「《"']|[」》"']$/g, '');
        store.renameDocument(store.activeDocumentId, nextTitle);
        return { ok: true, summary: `已将当前文档重命名为《${nextTitle}》` };
      }

      if (/^(收藏|取消收藏|加星标)(当前文档|这篇文档)?$/.test(prompt) && store.activeDocumentId) {
        store.toggleStarDocument(store.activeDocumentId);
        return { ok: true, summary: '已切换当前文档的星标收藏状态' };
      }

      if (/^(复制|克隆)(当前文档|这篇文档)(副本)?$/.test(prompt) && store.activeDocumentId) {
        store.duplicateDocument(store.activeDocumentId);
        return { ok: true, summary: '已复制当前文档副本' };
      }

      // Open specific document by title (e.g. "打开手机端操作手册")
      const openDocMatch = prompt.match(/^打开[《「"']?(.+?)[》」"']?$/);
      if (openDocMatch && openDocMatch[1]) {
        const kw = openDocMatch[1].trim().toLowerCase();
        const hit = store.documents.find((d) => !d.deleted && d.title.toLowerCase().includes(kw));
        if (hit) {
          store.selectDocument(hit.id);
          return { ok: true, summary: `已打开文档《${hit.title}》`, docId: hit.id, docTitle: hit.title };
        }
      }
    }

    // ── 2. Direct Todo / Sticky Note mode ───────────────────────────────
    if (
      mode === 'note' ||
      (mode === 'auto' && /^(贴|记|新建|添加|加入?)(一张|一条|个)?(便利贴|待办|清单)/.test(prompt))
    ) {
      const content =
        prompt.replace(/^(贴|记|新建|添加|加入?)(一张|一条|个)?(便利贴|待办事项|待办|清单)[：:\s]*/, '') || prompt;
      const isMob = typeof window !== 'undefined' && window.innerWidth < 768;
      if (isMob || /待办|清单/.test(prompt)) {
        const now = Date.now();
        store.setTodoItems([
          {
            id: `todo_sp_${now}`,
            title: content.trim(),
            kind: 'task',
            priority: 'none',
            repeat: 'none',
            status: 'todo',
            group: '生活',
            completed: false,
            createdAt: now,
            updatedAt: now,
          },
          ...store.todoItems,
        ]);
        return { ok: true, summary: `已加入待办清单：「${content.slice(0, 24)}」` };
      }
      store.addStickyNote(content, 'yellow', { style: 'memo', title: '智能速记' });
      return { ok: true, summary: `已贴上便利贴：「${content.slice(0, 24)}」` };
    }

    // ── 3. Direct Kanban task mode ──────────────────────────────────────
    if (mode === 'kanban' || (mode === 'auto' && /^(加入?|添加到?)(项目)?看板[：:\s]*/.test(prompt))) {
      const content = prompt.replace(/^(加入?|添加到?)(项目)?看板[：:\s]*/, '') || prompt;
      const today = new Date().toISOString().slice(0, 10);
      const id = store.createDocument(content.slice(0, 32), null, {
        projectStatus: store.kanbanColumns[0]?.id || 'idea',
        startDate: today,
        endDate: today,
        summary: content,
      });
      return { ok: true, summary: `已加入项目看板：「${content.slice(0, 24)}」`, docId: id, docTitle: content.slice(0, 32) };
    }

    // ── 4. Resolve target document for in-place modification ────────────
    let targetDoc = explicitTargetDocId
      ? store.documents.find((d) => d.id === explicitTargetDocId && !d.deleted)
      : undefined;
    if (!targetDoc && mode === 'auto') {
      const wantsModify = /修改|润色|补充|扩写|精简|改一下|加上|更新|优化|整理|总结/.test(prompt);
      if (wantsModify) {
        targetDoc = store.documents.find(
          (d) => !d.deleted && d.title && d.title.length >= 2 && prompt.includes(d.title)
        );
      }
    }

    // ── 5. Resolve chosen AI Model or Local Engine ──────────────────────
    const providers = store.settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
    const chosenProv =
      engineChoice === 'local'
        ? null
        : engineChoice === 'auto'
        ? providers.find((p) => p.id === store.settings.activeProviderId) ?? providers[0]
        : providers.find((p) => p.id === engineChoice) ?? providers[0];

    const extraContext = attachedFile
      ? `\n\n参考附件《${attachedFile.name}》内容：\n${attachedFile.text.slice(0, 8000)}`
      : '';

    // Branch A: Modify an existing / attached document in-place
    if (targetDoc) {
      const curMd = exportToMarkdown(targetDoc);
      if (chosenProv?.apiKey?.trim()) {
        const md = await callAIChat(
          chosenProv,
          [
            {
              role: 'system',
              content:
                '你是「随记」全局智能大纲编辑助手。请严格根据用户的修改指令，在保留原有核心信息的基础上修改下方大纲，只返回修改后的完整中文 Markdown 列表大纲（不要多余解释）。',
            },
            {
              role: 'user',
              content: `文档标题：${targetDoc.title}\n\n当前文档内容：\n${curMd.slice(0, 10000)}${extraContext}\n\n修改要求：${prompt || '整理优化大纲'}`,
            },
          ],
          { temperature: 0.45 }
        );
        const parsed = parseMarkdown(md, targetDoc.title);
        const finalNodes = attachedImage
          ? [createNode(attachedImage.name, { image: attachedImage.dataUrl }), ...parsed.nodes]
          : parsed.nodes;
        store.updateDocumentNodes(targetDoc.id, finalNodes, true);
        store.selectDocument(targetDoc.id);
        return {
          ok: true,
          summary: `已由 ${chosenProv.name} 智能修改《${targetDoc.title || '无标题文档'}》`,
          docId: targetDoc.id,
          docTitle: targetDoc.title || '无标题文档',
        };
      } else {
        const appended = [
          ...targetDoc.nodes,
          createNode(prompt || attachedFile?.name || attachedImage?.name || '新记录', attachedImage ? { image: attachedImage.dataUrl } : undefined),
        ];
        store.updateDocumentNodes(targetDoc.id, appended, true);
        store.selectDocument(targetDoc.id);
        return {
          ok: true,
          summary: `已本地追加内容到《${targetDoc.title || '无标题文档'}》`,
          docId: targetDoc.id,
          docTitle: targetDoc.title || '无标题文档',
        };
      }
    }

    // Branch B: Create a brand new structured outline document
    if (chosenProv?.apiKey?.trim()) {
      const md = await callAIChat(
        chosenProv,
        [
          {
            role: 'system',
            content:
              '你是「随记」全局 AI 助手。请根据用户的想法或附件内容，直接输出一份结构清晰、可直接使用的中文 Markdown 大纲（第一行 # 标题，下面用 - 分级列表），不要多余废话。',
          },
          { role: 'user', content: `${prompt || '整理附件内容'}${extraContext}` },
        ],
        { temperature: 0.5 }
      );
      const parsed = parseMarkdown(md, attachedFile?.name.replace(/\.[^.]+$/, '') || prompt.slice(0, 24) || 'AI 大纲');
      const finalNodes = attachedImage
        ? [createNode(attachedImage.name, { image: attachedImage.dataUrl }), ...parsed.nodes]
        : parsed.nodes;
      const docTitle = parsed.title || prompt.slice(0, 24) || 'AI 大纲';
      const id = store.createDocument(docTitle, null, {
        nodes: finalNodes,
        category: 'AI 创作',
      });
      return {
        ok: true,
        summary: `已由 ${chosenProv.name} 生成大纲《${docTitle}》`,
        docId: id,
        docTitle,
      };
    } else {
      const baseTitle = attachedFile?.name.replace(/\.[^.]+$/, '') || prompt.slice(0, 24) || '速记文档';
      const parsed = parseMarkdown(
        attachedFile ? attachedFile.text : `# ${baseTitle}\n- ${prompt || '新记录'}`,
        baseTitle
      );
      const finalNodes = attachedImage
        ? [createNode(attachedImage.name, { image: attachedImage.dataUrl }), ...parsed.nodes]
        : parsed.nodes;
      const id = store.createDocument(baseTitle, null, { nodes: finalNodes });
      return {
        ok: true,
        summary: `已本地创建《${baseTitle}》`,
        docId: id,
        docTitle: baseTitle,
      };
    }
  } catch (err) {
    return { ok: false, summary: `执行失败：${err instanceof Error ? err.message : String(err)}` };
  }
}

export function openInAppSpotlight(detail?: { mode?: SpotlightMode; targetDocId?: string; startVoice?: boolean }) {
  window.dispatchEvent(new CustomEvent('suiji:open-spotlight', { detail: detail ?? {} }));
}
