/**
 * 一键反馈：把问题拼成 GitHub Issue 预填链接（无需后端、无需用户 token）。
 * 用户点「提交到 GitHub」→ 浏览器打开已填好的 issue 表单 → 点一次 Submit 即可。
 */

export const FEEDBACK_REPO = 'jiuyue-al/suiji';

export type FeedbackKind = 'bug' | 'feature';

export type FeedbackInput = {
  kind: FeedbackKind;
  title: string;
  detail: string;
  steps?: string;
  contact?: string;
};

export function collectEnvInfo(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown';
  const platform = (() => {
    if (/Android/i.test(ua)) return 'Android';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
    if (/Macintosh|Mac OS X/i.test(ua)) return 'macOS';
    if (/Windows/i.test(ua)) return 'Windows';
    if (/Linux/i.test(ua)) return 'Linux';
    return 'Web';
  })();
  const version = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'unknown';
  const screenSize =
    typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : 'unknown';
  const lang = typeof navigator !== 'undefined' ? navigator.language : 'unknown';
  return [
    `- 版本：v${version}`,
    `- 平台：${platform}`,
    `- 窗口：${screenSize}`,
    `- 语言：${lang}`,
    `- UA：${ua}`,
  ].join('\n');
}

export function buildIssueUrl(input: FeedbackInput): string {
  const kindLabel = input.kind === 'bug' ? '[Bug]' : '[建议]';
  const title = `${kindLabel} ${(input.title || '').trim() || '请填写一句话描述'}`;

  const body = [
    '### 问题 / 建议',
    input.detail.trim() || '_（在这里补充详细描述）_',
    '',
    ...(input.steps?.trim()
      ? ['### 复现步骤', input.steps.trim(), '']
      : []),
    '### 环境信息（自动生成）',
    collectEnvInfo(),
    '',
    ...(input.contact?.trim() ? ['### 联系方式（可选）', input.contact.trim(), ''] : []),
    '---',
    '_由「随记」App 内一键反馈生成_',
  ].join('\n');

  const params = new URLSearchParams({
    title,
    body,
    labels: input.kind === 'bug' ? 'bug' : 'enhancement',
  });
  return `https://github.com/${FEEDBACK_REPO}/issues/new?${params.toString()}`;
}

/** 兜底：把内容拼成可粘贴的纯文本（打不开浏览器 / 未登录 GitHub 时用） */
export function buildIssueMarkdown(input: FeedbackInput): string {
  const kindLabel = input.kind === 'bug' ? '[Bug]' : '[建议]';
  return [
    `# ${kindLabel} ${input.title.trim() || '（未填写标题）'}`,
    '',
    input.detail.trim(),
    '',
    input.steps?.trim() ? `## 复现步骤\n${input.steps.trim()}\n` : '',
    '## 环境信息',
    collectEnvInfo(),
  ]
    .filter(Boolean)
    .join('\n');
}
