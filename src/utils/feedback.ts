/**
 * 随记 (SuiJi) 全平台一键反馈引擎：
 * - 若构建时配置了 VITE_FEEDBACK_ENDPOINT（如免费 Cloudflare Worker 中转），点击「一键发送」直接静默提交到 GitHub Issues，完全不跳转！
 * - 未配置中转或离线时，自动平滑降级为：手机系统分享 / 一键复制反馈文本 / GitHub 预填页面兜底。
 */

export const FEEDBACK_REPO = 'jiuyue-al/suiji';

export const DEFAULT_FEEDBACK_ENDPOINT = 'https://suiji-feedback.suiji-app.workers.dev';

export const FEEDBACK_ENDPOINT: string =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_FEEDBACK_ENDPOINT) ||
  DEFAULT_FEEDBACK_ENDPOINT;

const REMOTE_CONFIG_URL = `https://raw.githubusercontent.com/${FEEDBACK_REPO}/main/latest.json`;
const REMOTE_ENDPOINT_CACHE_KEY = 'suiji_feedback_endpoint_cache_v1';

async function resolveFeedbackEndpoint(): Promise<string> {
  if (FEEDBACK_ENDPOINT) return FEEDBACK_ENDPOINT;
  if (typeof window === 'undefined') return '';
  try {
    const raw = localStorage.getItem(REMOTE_ENDPOINT_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { url?: string; ts?: number };
      const cachedUrl = typeof parsed.url === 'string' ? parsed.url.trim() : '';
      if (cachedUrl && parsed.ts && Date.now() - parsed.ts < 6 * 3600 * 1000) {
        return cachedUrl;
      }
    }
  } catch {
    // ignore cache error
  }
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(REMOTE_CONFIG_URL, { cache: 'no-store', signal: controller.signal });
    window.clearTimeout(timer);
    if (res.ok) {
      const json = (await res.json()) as { feedbackEndpoint?: string };
      const url = typeof json?.feedbackEndpoint === 'string' ? json.feedbackEndpoint.trim() : '';
      if (url) {
        try {
          localStorage.setItem(REMOTE_ENDPOINT_CACHE_KEY, JSON.stringify({ url, ts: Date.now() }));
        } catch {
          // ignore
        }
      }
      return url;
    }
  } catch {
    // ignore network failure
  }
  return '';
}

export type FeedbackKind = 'bug' | 'feature' | 'ui' | 'question';

export type FeedbackInput = {
  kind: FeedbackKind;
  moduleTag?: string;
  title: string;
  detail: string;
  steps?: string;
  contact?: string;
};

const KIND_META: Record<FeedbackKind, { prefix: string; label: string }> = {
  bug: { prefix: '[Bug]', label: 'bug' },
  feature: { prefix: '[建议]', label: 'enhancement' },
  ui: { prefix: '[界面体验]', label: 'enhancement' },
  question: { prefix: '[咨询]', label: 'question' },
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
  const version = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.5.7';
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

function buildFormattedPayload(input: FeedbackInput) {
  const meta = KIND_META[input.kind] ?? KIND_META.bug;
  const mod = input.moduleTag?.trim() ? `[${input.moduleTag.trim()}] ` : '';
  const title = `${meta.prefix} ${mod}${(input.title || '').trim() || '请填写一句话描述'}`;
  const body = [
    '### 问题 / 建议',
    input.detail.trim() || '_（在这里补充详细描述）_',
    '',
    ...(input.steps?.trim() ? ['### 复现步骤', input.steps.trim(), ''] : []),
    '### 环境信息（自动生成）',
    collectEnvInfo(),
    '',
    ...(input.contact?.trim() ? ['### 联系方式（可选）', input.contact.trim(), ''] : []),
    '---',
    '_由「随记」App 内一键反馈生成_',
  ].join('\n');
  return { title, body, label: meta.label };
}

export function buildIssueUrl(input: FeedbackInput): string {
  const { title, body, label } = buildFormattedPayload(input);
  const params = new URLSearchParams({ title, body, labels: label });
  return `https://github.com/${FEEDBACK_REPO}/issues/new?${params.toString()}`;
}

/** 兜底：把内容拼成可粘贴的纯文本（打不开浏览器 / 未登录 GitHub 时用） */
export function buildIssueMarkdown(input: FeedbackInput): string {
  const { title, body } = buildFormattedPayload(input);
  return `# ${title}\n\n${body}`;
}

export interface DirectFeedbackResult {
  ok: boolean;
  mode: 'direct' | 'fallback';
  issueNumber?: number;
  issueUrl?: string;
  error?: string;
}

/**
 * 尝试通过内置无跳转中转接口直接发送反馈（Win / Mac / iOS / Android / PWA 通用）
 */
export async function submitFeedbackDirect(input: FeedbackInput): Promise<DirectFeedbackResult> {
  const endpoint = await resolveFeedbackEndpoint();
  if (!endpoint) {
    return { ok: false, mode: 'fallback', error: 'NO_ENDPOINT' };
  }
  const payload = buildFormattedPayload(input);
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.ok) {
      return {
        ok: true,
        mode: 'direct',
        issueNumber: typeof data.issueNumber === 'number' ? data.issueNumber : undefined,
        issueUrl: typeof data.issueUrl === 'string' ? data.issueUrl : undefined,
      };
    }
    return { ok: false, mode: 'direct', error: data?.error || `HTTP ${res.status}` };
  } catch (err) {
    return {
      ok: false,
      mode: 'direct',
      error: err instanceof Error ? err.message : '网络连接失败',
    };
  }
}
