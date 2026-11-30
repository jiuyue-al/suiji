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


export const GUIDE_IMG_MINDMAP_SIX_MODES = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="390" viewBox="0 0 840 390">
  <defs>
    <filter id="sh4" x="-8%" y="-8%" width="116%" height="120%">
      <feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#0f172a" flood-opacity="0.07"/>
    </filter>
  </defs>
  <rect width="840" height="390" rx="18" fill="#f8fafc"/>
  <text x="28" y="38" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="16" font-weight="700" fill="#1e293b">思维导图 6 套专业结构模式 · 全端双指缩放与单指平移</text>
  <text x="812" y="38" text-anchor="end" font-family="Microsoft YaHei, sans-serif" font-size="11.5" fill="#64748b">圆角自定义菜单切换 · 8 套莫兰迪主题 · 曲线/折线/直线</text>

  <!-- Card 1: logic-right -->
  <rect x="24" y="56" width="252" height="146" rx="14" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh4)"/>
  <text x="40" y="80" font-family="Microsoft YaHei, sans-serif" font-size="12.5" font-weight="700" fill="#334155">1. 向右逻辑图</text>
  <rect x="42" y="122" width="54" height="24" rx="7" fill="#5a7896"/>
  <path d="M96 134 C118 134, 118 106, 142 106 M96 134 L142 134 M96 134 C118 134, 118 162, 142 162" fill="none" stroke="#6d8eab" stroke-width="2"/>
  <rect x="142" y="96" width="68" height="20" rx="6" fill="#eef3f8" stroke="#9eb6cc"/>
  <rect x="142" y="124" width="68" height="20" rx="6" fill="#eef3f8" stroke="#9eb6cc"/>
  <rect x="142" y="152" width="68" height="20" rx="6" fill="#eef3f8" stroke="#9eb6cc"/>
  <text x="40" y="190" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#94a3b8">大纲向右逐层展开，阅读最自然</text>

  <!-- Card 2: logic-left -->
  <rect x="294" y="56" width="252" height="146" rx="14" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh4)"/>
  <text x="310" y="80" font-family="Microsoft YaHei, sans-serif" font-size="12.5" font-weight="700" fill="#334155">2. 向左逻辑图</text>
  <rect x="470" y="122" width="54" height="24" rx="7" fill="#6e7c85"/>
  <path d="M470 134 C448 134, 448 106, 424 106 M470 134 L424 134 M470 134 C448 134, 448 162, 424 162" fill="none" stroke="#8d99ae" stroke-width="2"/>
  <rect x="356" y="96" width="68" height="20" rx="6" fill="#f3f5f8" stroke="#b5bfce"/>
  <rect x="356" y="124" width="68" height="20" rx="6" fill="#f3f5f8" stroke="#b5bfce"/>
  <rect x="356" y="152" width="68" height="20" rx="6" fill="#f3f5f8" stroke="#b5bfce"/>
  <text x="310" y="190" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#94a3b8">主题在右，逆向拆解目标与依据</text>

  <!-- Card 3: mindmap-both -->
  <rect x="564" y="56" width="252" height="146" rx="14" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh4)"/>
  <text x="580" y="80" font-family="Microsoft YaHei, sans-serif" font-size="12.5" font-weight="700" fill="#334155">3. 双向思维导图</text>
  <rect x="662" y="122" width="56" height="24" rx="7" fill="#56806c"/>
  <path d="M662 134 C644 134, 644 112, 628 112 M662 134 C644 134, 644 156, 628 156" fill="none" stroke="#68947e" stroke-width="2"/>
  <path d="M718 134 C736 134, 736 112, 752 112 M718 134 C736 134, 736 156, 752 156" fill="none" stroke="#6c9c92" stroke-width="2"/>
  <rect x="582" y="102" width="46" height="20" rx="6" fill="#eef6f2" stroke="#9ec4b2"/>
  <rect x="582" y="146" width="46" height="20" rx="6" fill="#eef6f2" stroke="#9ec4b2"/>
  <rect x="752" y="102" width="46" height="20" rx="6" fill="#eef6f2" stroke="#9ec4b2"/>
  <rect x="752" y="146" width="46" height="20" rx="6" fill="#eef6f2" stroke="#9ec4b2"/>
  <text x="580" y="190" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#94a3b8">中心发散左右均衡，头脑风暴首选</text>

  <!-- Card 4: org-down -->
  <rect x="24" y="218" width="252" height="148" rx="14" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh4)"/>
  <text x="40" y="242" font-family="Microsoft YaHei, sans-serif" font-size="12.5" font-weight="700" fill="#334155">4. 向下组织图</text>
  <rect x="120" y="256" width="60" height="22" rx="7" fill="#9c7356"/>
  <path d="M150 278 C150 296, 72 292, 72 312 M150 278 L150 312 M150 278 C150 296, 228 292, 228 312" fill="none" stroke="#c28d6b" stroke-width="2"/>
  <rect x="44" y="312" width="56" height="20" rx="6" fill="#fbf5ee" stroke="#dec0a8"/>
  <rect x="122" y="312" width="56" height="20" rx="6" fill="#fbf5ee" stroke="#dec0a8"/>
  <rect x="200" y="312" width="56" height="20" rx="6" fill="#fbf5ee" stroke="#dec0a8"/>
  <text x="40" y="354" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#94a3b8">自上而下树状结构，项目架构清晰</text>

  <!-- Card 5: org-up -->
  <rect x="294" y="218" width="252" height="148" rx="14" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh4)"/>
  <text x="310" y="242" font-family="Microsoft YaHei, sans-serif" font-size="12.5" font-weight="700" fill="#334155">5. 向上树状图</text>
  <rect x="314" y="262" width="56" height="20" rx="6" fill="#f6f3fa" stroke="#c7bdd9"/>
  <rect x="392" y="262" width="56" height="20" rx="6" fill="#f6f3fa" stroke="#c7bdd9"/>
  <rect x="470" y="262" width="56" height="20" rx="6" fill="#f6f3fa" stroke="#c7bdd9"/>
  <path d="M420 314 C420 296, 342 300, 342 282 M420 314 L420 282 M420 314 C420 296, 498 300, 498 282" fill="none" stroke="#9384ad" stroke-width="2"/>
  <rect x="390" y="314" width="60" height="22" rx="7" fill="#7c6e96"/>
  <text x="310" y="354" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#94a3b8">自下而上归因溯源与论据汇总</text>

  <!-- Card 6: fishbone -->
  <rect x="564" y="218" width="252" height="148" rx="14" fill="#ffffff" stroke="#e2e8f0" filter="url(#sh4)"/>
  <text x="580" y="242" font-family="Microsoft YaHei, sans-serif" font-size="12.5" font-weight="700" fill="#334155">6. 鱼骨因果图</text>
  <rect x="578" y="286" width="50" height="22" rx="7" fill="#a37176"/>
  <line x1="628" y1="297" x2="798" y2="297" stroke="#a37176" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M664 297 L684 268 M710 297 L730 326 M748 297 L768 268" stroke="#bd888d" stroke-width="2"/>
  <rect x="668" y="254" width="46" height="17" rx="5" fill="#faf3f4" stroke="#debcc0"/>
  <rect x="712" y="324" width="46" height="17" rx="5" fill="#faf3f4" stroke="#debcc0"/>
  <rect x="750" y="254" width="46" height="17" rx="5" fill="#faf3f4" stroke="#debcc0"/>
  <text x="580" y="354" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#94a3b8">水平主干 + 上下鱼刺，复盘根因利器</text>
</svg>
`);

export const GUIDE_IMG_MOBILE_GUIDE = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="400" viewBox="0 0 840 400">
  <defs>
    <filter id="shm" x="-8%" y="-8%" width="116%" height="120%">
      <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#0f172a" flood-opacity="0.09"/>
    </filter>
  </defs>
  <rect width="840" height="400" rx="18" fill="#f8fafc"/>
  <text x="28" y="38" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="16" font-weight="700" fill="#1e293b">📱 手机端专属单手交互与导图编辑图解</text>

  <!-- Phone 1: Bottom Nav + Centered Modal Create -->
  <rect x="28" y="56" width="246" height="320" rx="28" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5" filter="url(#shm)"/>
  <rect x="118" y="68" width="66" height="6" rx="3" fill="#e2e8f0"/>
  <text x="48" y="102" font-family="Microsoft YaHei, sans-serif" font-size="13" font-weight="700" fill="#1e293b">① 居中窗口块新建</text>
  <text x="48" y="120" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#64748b">建完留在当前列表可见，不强跳</text>
  <rect x="46" y="136" width="210" height="148" rx="18" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="60" y="160" font-family="Microsoft YaHei, sans-serif" font-size="11.5" font-weight="700" fill="#334155">新建文档 / 文件夹</text>
  <rect x="60" y="174" width="182" height="30" rx="10" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="72" y="193" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#94a3b8">输入名称（可留空）...</text>
  <rect x="60" y="214" width="76" height="28" rx="10" fill="#ffffff" stroke="#e2e8f0"/>
  <text x="98" y="232" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#64748b">取消</text>
  <rect x="144" y="214" width="98" height="28" rx="10" fill="#637d96"/>
  <text x="193" y="232" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" font-weight="600" fill="#ffffff">✓ 确认创建</text>
  <text x="151" y="268" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10" fill="#64748b">纯变暗遮罩 · 零模糊不卡顿</text>
  <!-- Bottom pill -->
  <rect x="58" y="318" width="186" height="38" rx="19" fill="#ffffff" stroke="#e2e8f0"/>
  <circle cx="84" cy="337" r="12" fill="#eef3f7"/>
  <text x="84" y="341" text-anchor="middle" font-size="11">🏠</text>
  <rect x="116" y="324" width="70" height="26" rx="13" fill="#637d96"/>
  <text x="151" y="342" text-anchor="middle" font-size="14" font-weight="700" fill="#ffffff">+</text>
  <text x="220" y="341" text-anchor="middle" font-size="13" fill="#64748b">✦</text>

  <!-- Phone 2: Block + Row Action Sheet -->
  <rect x="297" y="56" width="246" height="320" rx="28" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5" filter="url(#shm)"/>
  <rect x="387" y="68" width="66" height="6" rx="3" fill="#e2e8f0"/>
  <text x="317" y="102" font-family="Microsoft YaHei, sans-serif" font-size="13" font-weight="700" fill="#1e293b">②「块+条」管理面板</text>
  <text x="317" y="120" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#64748b">重命名 / 移动 / 子建 / 自定义配色</text>
  <!-- 4 blocks -->
  <rect x="315" y="138" width="48" height="48" rx="12" fill="#f1f5f9" stroke="#e2e8f0"/>
  <text x="339" y="160" text-anchor="middle" font-size="12">✎</text>
  <text x="339" y="177" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="9.5" fill="#334155">重命名</text>
  <rect x="369" y="138" width="48" height="48" rx="12" fill="#f1f5f9" stroke="#e2e8f0"/>
  <text x="393" y="160" text-anchor="middle" font-size="12">📂</text>
  <text x="393" y="177" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="9.5" fill="#334155">移动</text>
  <rect x="423" y="138" width="48" height="48" rx="12" fill="#eef3f7" stroke="#d4e0eb"/>
  <text x="447" y="160" text-anchor="middle" font-size="12">📄</text>
  <text x="447" y="177" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="9.5" fill="#3f5870">新建</text>
  <rect x="477" y="138" width="48" height="48" rx="12" fill="#f1f5f9" stroke="#e2e8f0"/>
  <text x="501" y="160" text-anchor="middle" font-size="12">📁</text>
  <text x="501" y="177" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="9.5" fill="#334155">子目录</text>
  <!-- Rows -->
  <rect x="315" y="198" width="210" height="72" rx="14" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="330" y="222" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#334155">🏷 设置分类标签</text>
  <line x1="325" y1="234" x2="515" y2="234" stroke="#e2e8f0"/>
  <text x="330" y="256" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#334155">🎨 配色</text>
  <circle cx="418" cy="252" r="6" fill="#949ca6"/>
  <circle cx="435" cy="252" r="6" fill="#c48686"/>
  <circle cx="452" cy="252" r="6" fill="#cc9d7a"/>
  <circle cx="469" cy="252" r="6" fill="#7fa68f"/>
  <circle cx="486" cy="252" r="6" fill="#637d96"/>
  <circle cx="504" cy="252" r="6.5" fill="#a855f7" stroke="#334155" stroke-width="1.2"/>
  <rect x="315" y="282" width="210" height="32" rx="12" fill="#fff1f2" stroke="#fecdd3"/>
  <text x="420" y="302" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" font-weight="600" fill="#be123c">删除 / 移入回收站</text>
  <text x="420" y="346" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10" fill="#94a3b8">四叶草 AI 助手 · 顶栏返回+设置大热区</text>

  <!-- Phone 3: MindMap Touch + Node Bar -->
  <rect x="566" y="56" width="246" height="320" rx="28" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5" filter="url(#shm)"/>
  <rect x="656" y="68" width="66" height="6" rx="3" fill="#e2e8f0"/>
  <text x="586" y="102" font-family="Microsoft YaHei, sans-serif" font-size="13" font-weight="700" fill="#1e293b">③ 导图触控与编辑条</text>
  <text x="586" y="120" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#64748b">双指缩放 · 单指平移 · 2指→1指无缝</text>
  <!-- Mini mindmap -->
  <rect x="584" y="138" width="210" height="128" rx="14" fill="#faf8f5" stroke="#e2e8f0"/>
  <rect x="598" y="190" width="52" height="24" rx="7" fill="#6e7c85"/>
  <text x="624" y="206" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="9.5" fill="#ffffff">中心主题</text>
  <path d="M650 202 C672 202, 672 172, 692 172 M650 202 C672 202, 672 232, 692 232" fill="none" stroke="#8d99ae" stroke-width="1.8"/>
  <rect x="692" y="160" width="84" height="24" rx="7" fill="#ffffff" stroke="#637d96" stroke-width="2"/>
  <text x="734" y="176" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10" fill="#1e293b">已选中节点</text>
  <rect x="692" y="220" width="84" height="24" rx="7" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="734" y="236" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10" fill="#64748b">分支主题</text>
  <!-- Horizontal node toolbar -->
  <rect x="582" y="282" width="214" height="36" rx="12" fill="#ffffff" stroke="#cbd5e1"/>
  <rect x="588" y="288" width="48" height="24" rx="8" fill="#637d96"/>
  <text x="612" y="304" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="9.5" font-weight="600" fill="#ffffff">子节点</text>
  <rect x="640" y="288" width="38" height="24" rx="8" fill="#eef3f7"/>
  <text x="659" y="304" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="9.5" fill="#3f5870">同级</text>
  <text x="696" y="304" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="9.5" fill="#334155">编辑</text>
  <text x="726" y="304" text-anchor="middle" font-size="11">☑</text>
  <text x="750" y="304" text-anchor="middle" font-size="11">🖼</text>
  <text x="774" y="304" text-anchor="middle" font-size="11">↶</text>
  <text x="689" y="346" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10" fill="#94a3b8">点「编辑」弹出 16px 底部防缩放输入条</text>
</svg>
`);

export const GUIDE_IMG_TABLET_GUIDE = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="840" height="390" viewBox="0 0 840 390">
  <defs>
    <filter id="sht" x="-8%" y="-8%" width="116%" height="120%">
      <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#0f172a" flood-opacity="0.09"/>
    </filter>
  </defs>
  <rect width="840" height="390" rx="18" fill="#f8fafc"/>
  <text x="28" y="38" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-size="16" font-weight="700" fill="#1e293b">📲 iPad / 平板端三阶专属体验：触控分屏 × 底部创作 Dock × 零遮挡导图</text>

  <!-- iPad Frame -->
  <rect x="34" y="56" width="772" height="314" rx="22" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.6" filter="url(#sht)"/>
  <!-- Top Bar -->
  <rect x="34" y="56" width="772" height="36" rx="22" fill="#f8fafc"/>
  <line x1="34" y1="92" x2="806" y2="92" stroke="#e2e8f0"/>
  <text x="56" y="79" font-family="Microsoft YaHei, sans-serif" font-size="11.5" font-weight="700" fill="#334155">☰  随记 · iPad 实时分屏模式</text>
  <rect x="344" y="64" width="152" height="20" rx="7" fill="#eef3f7" stroke="#d4e0eb"/>
  <text x="420" y="78" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" font-weight="600" fill="#3f5870">大纲  |  分屏  |  导图  |  画板</text>

  <!-- Right-top achievement toast demo -->
  <rect x="614" y="102" width="178" height="44" rx="12" fill="#ffffff" stroke="#d4e0eb" filter="url(#sht)"/>
  <rect x="614" y="102" width="178" height="2.5" rx="1" fill="#637d96"/>
  <text x="628" y="121" font-family="Microsoft YaHei, sans-serif" font-size="10" font-weight="700" fill="#3f5870">🏆 成就横幅停靠右上角</text>
  <text x="628" y="136" font-family="Microsoft YaHei, sans-serif" font-size="9.5" fill="#64748b">绝不遮挡底栏与导图按钮</text>

  <!-- Left Pane: Outline -->
  <text x="58" y="126" font-family="Microsoft YaHei, sans-serif" font-size="14" font-weight="700" fill="#0f172a">左侧：大纲写作区</text>
  <circle cx="64" cy="154" r="3" fill="#637d96"/>
  <text x="76" y="158" font-family="Microsoft YaHei, sans-serif" font-size="12" fill="#334155">支持外接键盘快捷键 &amp; 手指触控</text>
  <circle cx="64" cy="182" r="3" fill="#94a3b8"/>
  <text x="76" y="186" font-family="Microsoft YaHei, sans-serif" font-size="12" fill="#475569">自动识别 iPadOS Safari 与妙控键盘</text>
  <circle cx="64" cy="210" r="3" fill="#94a3b8"/>
  <text x="76" y="214" font-family="Microsoft YaHei, sans-serif" font-size="12" fill="#475569">左侧边栏手势可随时呼出/收起</text>
  <rect x="58" y="232" width="290" height="44" rx="12" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="72" y="251" font-family="Microsoft YaHei, sans-serif" font-size="11" font-weight="600" fill="#3f5870">↔ 中间分隔条支持手指直接左右拖动</text>
  <text x="72" y="267" font-family="Microsoft YaHei, sans-serif" font-size="10" fill="#64748b">双击分隔条一键恢复 1:1 对称比例</text>

  <!-- Center Draggable Split Handle -->
  <line x1="398" y1="92" x2="398" y2="370" stroke="#cbd5e1" stroke-width="1.5"/>
  <rect x="394" y="200" width="8" height="44" rx="4" fill="#637d96"/>

  <!-- Right Pane: MindMap -->
  <text x="422" y="126" font-family="Microsoft YaHei, sans-serif" font-size="14" font-weight="700" fill="#0f172a">右侧：同步思维导图</text>
  <rect x="434" y="186" width="70" height="28" rx="8" fill="#5a7896"/>
  <text x="469" y="204" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" font-weight="600" fill="#ffffff">中心主题</text>
  <path d="M504 200 C532 200, 532 174, 558 174 M504 200 C532 200, 532 226, 558 226" fill="none" stroke="#6d8eab" stroke-width="2"/>
  <rect x="558" y="162" width="110" height="24" rx="7" fill="#eef3f8" stroke="#9eb6cc"/>
  <text x="613" y="178" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#1e293b">双指缩放 / 平移</text>
  <rect x="558" y="214" width="110" height="24" rx="7" fill="#eef3f8" stroke="#9eb6cc"/>
  <text x="613" y="230" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#1e293b">原地透明无毛刺编辑</text>

  <!-- Right-bottom floating voice + zoom capsule (zero overlap) -->
  <circle cx="770" cy="242" r="16" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="770" y="247" text-anchor="middle" font-size="13">🎙</text>
  <rect x="628" y="274" width="162" height="30" rx="10" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="709" y="293" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="10.5" fill="#334155">🔒  |  ↺  |  − 100% +  ⤢</text>

  <!-- Tablet Bottom Floating Creation Dock -->
  <rect x="218" y="320" width="404" height="36" rx="18" fill="#ffffff" stroke="#cbd5e1" filter="url(#sht)"/>
  <text x="256" y="342" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#475569">← 返回</text>
  <text x="312" y="342" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#3f5870" font-weight="600">大纲</text>
  <text x="360" y="342" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#475569">导图</text>
  <rect x="394" y="325" width="68" height="26" rx="13" fill="#637d96"/>
  <text x="428" y="342" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" font-weight="600" fill="#ffffff">+ 新建</text>
  <text x="498" y="342" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#475569">🍀 AI</text>
  <text x="580" y="342" text-anchor="middle" font-family="Microsoft YaHei, sans-serif" font-size="11" fill="#475569">⚙ 设置</text>
</svg>
`);
