/**
 * Crisp, retina-sharp inline UI demonstration illustrations embedded in the starter guide
 * and advantages document so new users can immediately see how key features work.
 */
function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export const GUIDE_IMG_OUTLINE_AND_NAV = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="390" viewBox="0 0 840 390">
  <defs>
    <filter id="sh" x="-8%" y="-8%" width="116%" height="120%">
      <feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#0f172a" flood-opacity="0.08"/>
    </filter>
  </defs>
  <rect width="840" height="390" rx="18" fill="#f8fafc"/>
  <rect x="20" y="20" width="800" height="350" rx="14" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.2" filter="url(#sh)"/>
  <!-- Breadcrumb -->
  <text x="44" y="52" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="12" fill="#94a3b8">我的文档  ›  入门指南  ›  欢迎使用随记</text>
  <rect x="692" y="34" width="106" height="26" rx="8" fill="#eef4fb" stroke="#bfdbfe"/>
  <text x="745" y="51" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11.5" font-weight="600" fill="#2563eb">层级图 (Tab)</text>
  <!-- Title -->
  <text x="44" y="92" font-family="Microsoft YaHei, sans-serif" font-size="22" font-weight="700" fill="#0f172a">大纲写作 · 层级导航 · 图片直接拖入</text>
  <!-- Left outline -->
  <circle cx="52" cy="134" r="3.5" fill="#3b82f6"/>
  <text x="66" y="139" font-family="Microsoft YaHei, sans-serif" font-size="14" font-weight="600" fill="#1e293b">一、Enter 新建同级 · Shift+Enter 进入子级</text>
  <circle cx="78" cy="168" r="3" fill="#64748b"/>
  <text x="92" y="173" font-family="Microsoft YaHei, sans-serif" font-size="13" fill="#475569">Tab / Shift+Tab 自由升降级，Alt+↑↓ 整体挪动</text>
  <circle cx="78" cy="200" r="3" fill="#64748b"/>
  <text x="92" y="205" font-family="Microsoft YaHei, sans-serif" font-size="13" fill="#475569">空白处拖动可「框选」多条节点批量改色/复制 PNG</text>
  <!-- Image drop demo -->
  <rect x="66" y="226" width="286" height="114" rx="12" fill="#eff6ff" stroke="#60a5fa" stroke-width="1.5" stroke-dasharray="6 4"/>
  <rect x="86" y="246" width="74" height="74" rx="10" fill="#dbeafe" stroke="#93c5fd"/>
  <circle cx="109" cy="268" r="7" fill="#3b82f6"/>
  <path d="M92 308 L112 286 L128 300 L140 288 L154 308 Z" fill="#60a5fa"/>
  <text x="176" y="268" font-family="Microsoft YaHei, sans-serif" font-size="13" font-weight="600" fill="#1d4ed8">直接拖入本地图片</text>
  <text x="176" y="290" font-family="Microsoft YaHei, sans-serif" font-size="11.5" fill="#475569">• 拖到行上或空白处即插入</text>
  <text x="176" y="309" font-family="Microsoft YaHei, sans-serif" font-size="11.5" fill="#475569">• 点击放大：滚轮缩放 + 空格拖动</text>
  <!-- Right floating layer navigator card -->
  <rect x="404" y="114" width="388" height="226" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2" filter="url(#sh)"/>
  <rect x="404" y="114" width="388" height="36" rx="14" fill="#f8fafc"/>
  <text x="422" y="137" font-family="Microsoft YaHei, sans-serif" font-size="12" font-weight="600" fill="#334155">节点层级连线导航（随鼠标呼出 · 可拖拽/固定）</text>
  <!-- Root node -->
  <rect x="422" y="198" width="96" height="46" rx="10" fill="#eff6ff" stroke="#93c5fd"/>
  <text x="470" y="218" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#64748b">当前层级</text>
  <text x="470" y="234" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="12" font-weight="600" fill="#1e40af">文档根目录</text>
  <!-- Bezier links -->
  <path d="M518 221 C545 221, 545 176, 574 176" fill="none" stroke="#3b82f6" stroke-width="2"/>
  <path d="M518 221 C545 221, 545 221, 574 221" fill="none" stroke="#cbd5e1" stroke-width="1.6"/>
  <path d="M518 221 C545 221, 545 266, 574 266" fill="none" stroke="#cbd5e1" stroke-width="1.6"/>
  <!-- Child cards -->
  <rect x="574" y="160" width="198" height="32" rx="8" fill="#eff6ff" stroke="#60a5fa"/>
  <text x="588" y="180" font-family="Microsoft YaHei, sans-serif" font-size="12" font-weight="600" fill="#1e3a8a">一、30 秒上手大纲写作  →</text>
  <rect x="574" y="205" width="198" height="32" rx="8" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="588" y="225" font-family="Microsoft YaHei, sans-serif" font-size="12" fill="#475569">二、一键切换四大视图  →</text>
  <rect x="574" y="250" width="198" height="32" rx="8" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="588" y="270" font-family="Microsoft YaHei, sans-serif" font-size="12" fill="#475569">三、语音与智能工具栏  →</text>
  <text x="422" y="320" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#94a3b8">支持前进/后退浏览任意层级 · 点击右下角可自由缩放大小</text>
</svg>
`);

export const GUIDE_IMG_VOICE_AND_SPOTLIGHT = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="360" viewBox="0 0 840 360">
  <defs>
    <filter id="sh2" x="-8%" y="-8%" width="116%" height="120%">
      <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#0f172a" flood-opacity="0.10"/>
    </filter>
  </defs>
  <rect width="840" height="360" rx="18" fill="#f8fafc"/>
  <!-- Top Spotlight bar demo -->
  <text x="36" y="38" font-family="Microsoft YaHei, sans-serif" font-size="13" font-weight="700" fill="#334155">① 全局智能工具栏（电脑任意位置按 Ctrl + Space 随鼠标呼出）</text>
  <rect x="36" y="54" width="768" height="118" rx="22" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.3" filter="url(#sh2)"/>
  <circle cx="72" cy="94" r="14" fill="#eef2ff"/>
  <text x="72" y="99" text-anchor="middle" font-size="15">🍀</text>
  <text x="98" y="99" font-family="Microsoft YaHei, sans-serif" font-size="15" fill="#1e293b">帮我把刚才的《拉片指南》补充一节“声音与配乐分析”</text>
  <!-- Right mic & send -->
  <circle cx="724" cy="94" r="16" fill="#f1f5f9"/>
  <text x="724" y="99" text-anchor="middle" font-size="13">🎙</text>
  <rect x="750" y="78" width="34" height="32" rx="11" fill="#334155"/>
  <text x="767" y="99" text-anchor="middle" font-size="14" fill="#ffffff">↑</text>
  <!-- Bottom pills -->
  <rect x="58" y="128" width="30" height="26" rx="8" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="73" y="145" text-anchor="middle" font-size="14" fill="#475569">+</text>
  <rect x="96" y="128" width="84" height="26" rx="8" fill="#eff6ff" stroke="#bfdbfe"/>
  <text x="138" y="145" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11.5" font-weight="600" fill="#1d4ed8">智能操控</text>
  <rect x="188" y="128" width="112" height="26" rx="8" fill="#f1f5f9"/>
  <text x="244" y="145" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11.5" fill="#475569">⚡ 本地 / AI 模型 ▾</text>
  <rect x="308" y="128" width="154" height="26" rx="8" fill="#ecfdf5" stroke="#a7f3d0"/>
  <text x="385" y="145" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#047857">关联修改：拉片指南 ×</text>
  <text x="782" y="145" text-anchor="end" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#94a3b8">+ 号可上传图片/文档/选已有笔记</text>

  <!-- Bottom Live Voice Streaming demo -->
  <text x="36" y="212" font-family="Microsoft YaHei, sans-serif" font-size="13" font-weight="700" fill="#334155">② 毫秒级常驻流式语音输入（点哪输哪 · 边说边出字 · 右键切换模型与麦克风）</text>
  <rect x="36" y="228" width="768" height="104" rx="16" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.2" filter="url(#sh2)"/>
  <circle cx="62" cy="264" r="3.5" fill="#334155"/>
  <text x="78" y="269" font-family="Microsoft YaHei, sans-serif" font-size="15" fill="#0f172a">我给你讲一个事情，明天把剪辑脚本定稿</text>
  <rect x="366" y="253" width="2" height="20" fill="#2563eb"/>
  <text x="376" y="269" font-family="Microsoft YaHei, sans-serif" font-size="14" fill="#94a3b8">（光标紧跟末尾，边说边自动修正）</text>
  <!-- Floating mic pill -->
  <rect x="444" y="286" width="276" height="32" rx="16" fill="#fff1f2" stroke="#fecdd3"/>
  <circle cx="464" cy="302" r="4" fill="#f43f5e"/>
  <text x="476" y="306" font-family="Microsoft YaHei, sans-serif" font-size="11.5" fill="#be123c">实时识别中 · 右键切换本地/系统/API</text>
  <circle cx="754" cy="296" r="22" fill="#f43f5e"/>
  <text x="754" y="302" text-anchor="middle" font-size="16" fill="#ffffff">🎙</text>
</svg>
`);

export const GUIDE_IMG_KANBAN_AND_AI = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="370" viewBox="0 0 840 370">
  <defs>
    <filter id="sh3" x="-8%" y="-8%" width="116%" height="120%">
      <feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#0f172a" flood-opacity="0.08"/>
    </filter>
  </defs>
  <rect width="840" height="370" rx="18" fill="#f8fafc"/>
  <!-- Left: Project Board Timeline -->
  <rect x="20" y="20" width="490" height="330" rx="14" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh3)"/>
  <text x="38" y="48" font-family="Microsoft YaHei, sans-serif" font-size="13.5" font-weight="700" fill="#0f172a">项目看板 · 自由时间轴排期</text>
  <rect x="330" y="30" width="162" height="24" rx="8" fill="#f1f5f9"/>
  <text x="411" y="46" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" font-weight="600" fill="#334155">«  2026年 11月 — 12月  »</text>
  <!-- Grid header -->
  <rect x="36" y="68" width="458" height="28" rx="6" fill="#f8fafc"/>
  <text x="52" y="86" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#64748b">项目 / 选题</text>
  <text x="180" y="86" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#64748b">28</text>
  <text x="242" y="86" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#64748b">29</text>
  <text x="304" y="86" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#64748b">30</text>
  <text x="364" y="86" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#2563eb" font-weight="600">12/1</text>
  <text x="432" y="86" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#64748b">2</text>
  <!-- Rows -->
  <line x1="36" y1="146" x2="494" y2="146" stroke="#f1f5f9"/>
  <text x="48" y="124" font-family="Microsoft YaHei, sans-serif" font-size="12" fill="#334155">随记版本迭代</text>
  <rect x="168" y="108" width="114" height="26" rx="8" fill="#8b5cf6"/>
  <text x="225" y="125" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" font-weight="600" fill="#ffffff">核心开发 (2天)</text>
  <!-- Custom right-click daily block -->
  <rect x="348" y="108" width="76" height="26" rx="8" fill="#10b981"/>
  <text x="386" y="125" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" font-weight="600" fill="#ffffff">联调打包</text>

  <line x1="36" y1="200" x2="494" y2="200" stroke="#f1f5f9"/>
  <text x="48" y="178" font-family="Microsoft YaHei, sans-serif" font-size="12" fill="#334155">短视频分镜脚本</text>
  <rect x="230" y="162" width="108" height="26" rx="8" fill="#f59e0b"/>
  <text x="284" y="179" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" font-weight="600" fill="#ffffff">脚本定稿</text>
  <rect x="352" y="162" width="120" height="26" rx="8" fill="#3b82f6"/>
  <text x="412" y="179" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" font-weight="600" fill="#ffffff">实拍与后期剪辑</text>

  <!-- Right-click hint box -->
  <rect x="44" y="228" width="440" height="98" rx="12" fill="#eff6ff" stroke="#bfdbfe"/>
  <text x="62" y="254" font-family="Microsoft YaHei, sans-serif" font-size="12" font-weight="700" fill="#1e40af">💡 右键任意日期格子，精细排布每日任务块</text>
  <text x="62" y="278" font-family="Microsoft YaHei, sans-serif" font-size="11.5" fill="#475569">• 同一项目行内可添加多个不同日期、自定义颜色的每日任务块</text>
  <text x="62" y="299" font-family="Microsoft YaHei, sans-serif" font-size="11.5" fill="#475569">• 左键点击色块可修改内容与起止天数，右键支持快速换色/删除</text>

  <!-- Right: AI Assistant Panel -->
  <rect x="528" y="20" width="292" height="330" rx="14" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh3)"/>
  <rect x="528" y="20" width="4" height="330" rx="2" fill="#94a3b8" opacity="0.35"/>
  <text x="548" y="48" font-family="Microsoft YaHei, sans-serif" font-size="13.5" font-weight="700" fill="#0f172a">AI 助手（可调宽/调高）</text>
  <rect x="548" y="68" width="252" height="62" rx="12" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="562" y="92" font-family="Microsoft YaHei, sans-serif" font-size="11.5" fill="#334155">已附带：🖼 构图参考.png + 🎵 录音.mp3</text>
  <text x="562" y="114" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#64748b">可直接识图、解析文档、音视频转写分析</text>
  <!-- Resizable input card -->
  <rect x="646" y="156" width="56" height="5" rx="2.5" fill="#94a3b8"/>
  <text x="674" y="176" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10" fill="#94a3b8">↕ 上下拖动调整对话框高度</text>
  <rect x="548" y="186" width="252" height="142" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.3"/>
  <text x="564" y="214" font-family="Microsoft YaHei, sans-serif" font-size="11.5" fill="#64748b">拖入文档/图片/音视频、输入 @ 引用...</text>
  <!-- + Upload badges -->
  <rect x="562" y="242" width="52" height="24" rx="7" fill="#eff6ff"/>
  <text x="588" y="258" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#2563eb">🖼 图片</text>
  <rect x="620" y="242" width="52" height="24" rx="7" fill="#ecfdf5"/>
  <text x="646" y="258" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#059669">📄 文档</text>
  <rect x="678" y="242" width="52" height="24" rx="7" fill="#fffbeb"/>
  <text x="704" y="258" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#d97706">🎵 音频</text>
  <rect x="736" y="242" width="52" height="24" rx="7" fill="#f5f3ff"/>
  <text x="762" y="258" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#7c3aed">🎬 视频</text>
  <text x="564" y="308" font-family="Microsoft YaHei, sans-serif" font-size="12" fill="#475569">+   @</text>
  <text x="742" y="308" font-family="Microsoft YaHei, sans-serif" font-size="12" fill="#475569">🎙</text>
  <circle cx="776" cy="304" r="12" fill="#1e293b"/>
  <text x="776" y="308" text-anchor="middle" font-size="11" fill="#ffffff">↑</text>
</svg>
`);
