/**
 * 随记 (SuiJi) 全平台一键反馈引擎：
 * - 若构建时配置了 VITE_FEEDBACK_ENDPOINT（如轻量 Cloudflare Worker 中转），点击「一键发送」直接静默提交到 GitHub Issues，完全不跳转！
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
  /** 发送失败但已存入本地待发队列（下次联网自动重试） */
  queued?: boolean;
}

/** 内置候选中转地址（按顺序尝试；国内网络下 workers.dev 偶尔不通，后续可加自建域名） */
export const DEFAULT_FEEDBACK_ENDPOINTS: string[] = [
  'https://suiji-feedback.suiji-app.workers.dev',
];

const QUEUE_KEY = 'suiji_feedback_pending_queue_v1';
const QUEUE_MAX = 20;

type QueuedFeedback = { id: string; title: string; body: string; label: string; ts: number };

function readQueue(): QueuedFeedback[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? (arr as QueuedFeedback[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(list: QueuedFeedback[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(list.slice(-QUEUE_MAX)));
  } catch {
    // ignore
  }
}

export function getQueuedFeedbackCount(): number {
  if (typeof localStorage === 'undefined') return 0;
  return readQueue().length;
}

function enqueueFeedback(title: string, body: string, label: string): void {
  if (typeof localStorage === 'undefined') return;
  const list = readQueue();
  list.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, title, body, label, ts: Date.now() });
  writeQueue(list);
}

/** 逐个候选地址尝试 POST。单个地址最多等 15 秒：中转往返偶发超过 6 秒，
 *  等太短会把「其实已经创建成功」的请求误判成失败，用户重试就产生重复 issue。 */
async function postToEndpoints(
  endpoints: string[],
  payload: { title: string; body: string; label: string },
): Promise<
  | { ok: true; issueNumber?: number; issueUrl?: string }
  | { ok: false; error: string; kind: 'timeout' | 'network' | 'http' }
> {
  let lastError = '网络连接失败';
  let lastKind: 'timeout' | 'network' | 'http' = 'network';
  for (const endpoint of endpoints) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 15000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      const data = await res.json().catch(() => ({} as Record<string, unknown>));
      const ok = res.ok && (data as { ok?: boolean })?.ok;
      if (ok) {
        return {
          ok: true,
          issueNumber:
            typeof (data as { issueNumber?: unknown }).issueNumber === 'number'
              ? ((data as { issueNumber: number }).issueNumber)
              : undefined,
          issueUrl:
            typeof (data as { issueUrl?: unknown }).issueUrl === 'string'
              ? ((data as { issueUrl: string }).issueUrl)
              : undefined,
        };
      }
      lastKind = 'http';
      lastError = (data as { error?: string })?.error || `HTTP ${res.status}`;
    } catch (err) {
      const aborted = err instanceof Error && (err.name === 'AbortError' || /abort/i.test(err.message));
      lastKind = aborted ? 'timeout' : 'network';
      lastError = aborted ? '请求超时' : err instanceof Error ? err.message : '网络连接失败';
    }
  }
  return { ok: false, error: lastError, kind: lastKind };
}

async function collectEndpoints(): Promise<string[]> {
  const list: string[] = [];
  const push = (u?: string) => {
    const v = (u || '').trim();
    if (v && !list.includes(v)) list.push(v);
  };
  push(FEEDBACK_ENDPOINT);
  push(await resolveFeedbackEndpoint());
  DEFAULT_FEEDBACK_ENDPOINTS.forEach(push);
  return list;
}

/**
 * 尝试通过内置无跳转中转接口直接发送反馈（Win / Mac / iOS / Android / PWA 通用）
 * 失败时把内容存入本地待发队列，下次打开反馈页会自动重试。
 */
export async function submitFeedbackDirect(input: FeedbackInput): Promise<DirectFeedbackResult> {
  const endpoints = await collectEndpoints();
  if (!endpoints.length) {
    return { ok: false, mode: 'fallback', error: 'NO_ENDPOINT' };
  }
  const payload = buildFormattedPayload(input);
  const result = await postToEndpoints(endpoints, payload);
  if (result.ok) {
    return { ok: true, mode: 'direct', issueNumber: result.issueNumber, issueUrl: result.issueUrl };
  }
  // 只有「明确没发出去」（连不上/被拦截）才入队重试。
  // 超时是结果未知：请求可能已经创建了 issue，再入队自动重发就会重复（#8/#9/#10 就是这么来的）。
  if (result.kind === 'network') {
    enqueueFeedback(payload.title, payload.body, payload.label);
    return { ok: false, mode: 'fallback', error: result.error, queued: true };
  }
  return { ok: false, mode: 'fallback', error: result.error };
}

/** 把待发队列尽可能补齐（打开反馈页 / 设置时调用），返回成功条数 */
export async function flushFeedbackQueue(): Promise<number> {
  if (typeof localStorage === 'undefined') return 0;
  const list = readQueue();
  if (!list.length) return 0;
  const endpoints = await collectEndpoints();
  if (!endpoints.length) return 0;
  const remaining: QueuedFeedback[] = [];
  let sent = 0;
  for (const item of list) {
    const res = await postToEndpoints(endpoints, { title: item.title, body: item.body, label: item.label });
    if (res.ok) sent += 1;
    else remaining.push(item);
  }
  writeQueue(remaining);
  return sent;
}
