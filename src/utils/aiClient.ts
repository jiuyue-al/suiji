import { AIProviderProfile } from '../types';

export type ChatContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ChatContentPart[];
}

export interface ProviderTemplate {
  name: string;
  baseUrl: string;
  defaultModels: string[];
  /** 是否提供 OpenAI 兼容 /audio/transcriptions 语音转写接口 */
  supportsSpeechToText: boolean;
  /** 语音转写默认模型 ID */
  speechModel?: string;
  /** 语音转写接口形态（默认 openai-audio） */
  asrProtocol?: 'openai-audio' | 'chat-audio';
  /** 该渠道的能力提示（显示在 UI 上，避免用户选到不支持的接口） */
  note?: string;
}

export const PROVIDER_TEMPLATES: ProviderTemplate[] = [
  {
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModels: ['deepseek-flash', 'deepseek-v4-pro'],
    supportsSpeechToText: false,
    note: 'DeepSeek 只有对话/推理接口，没有语音转写接口——转写请选本地引擎或支持 Whisper 的渠道',
  },
  {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModels: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
    supportsSpeechToText: true,
    speechModel: 'whisper-1',
  },
  {
    name: '智谱 GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModels: ['glm-5.4', 'glm-5.3', 'glm-4.6'],
    supportsSpeechToText: true,
    speechModel: 'glm-asr-2512',
    note: '对话走 /chat/completions，语音转写走 /audio/transcriptions（glm-asr-2512）',
  },
  {
    name: '小米 MiMo',
    baseUrl: 'https://api.xiaomimimo.com/v1',
    defaultModels: ['mimo-v2.6-pro', 'mimo-v2.6-flash'],
    supportsSpeechToText: true,
    speechModel: 'mimo-v2.5-asr',
    asrProtocol: 'chat-audio',
    note: '语音识别走 chat/completions + input_audio（模型 mimo-v2.5-asr），只接受 wav / mp3，单文件 ≤10MB',
  },
  {
    name: 'Gemini (OpenAI 兼容)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModels: ['gemini-2.5-flash', 'gemini-2.5-pro'],
    supportsSpeechToText: false,
    note: '该兼容层只有对话接口，不含 /audio/transcriptions',
  },
  {
    name: 'SiliconFlow 硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModels: ['deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-72B-Instruct'],
    supportsSpeechToText: true,
    speechModel: 'FunAudioLLM/SenseVoiceSmall',
  },
  {
    name: 'Ollama 本地模型',
    baseUrl: 'http://localhost:11434/v1',
    defaultModels: ['qwen2.5:7b', 'llama3.2'],
    supportsSpeechToText: false,
    note: 'Ollama 的 OpenAI 兼容层不含语音转写；本地转写请用「本地引擎」',
  },
];

export type SpeechProtocol = 'openai-audio' | 'chat-audio';

export interface SpeechCapability {
  supported: boolean;
  model: string;
  protocol: SpeechProtocol;
  reason?: string;
}

/** 按 Base URL 归类的已知语音转写能力表 */
const SPEECH_HOST_RULES: Array<{
  test: RegExp;
  supported: boolean;
  model: string;
  protocol: SpeechProtocol;
  reason?: string;
}> = [
  { test: /openai\.com/i, supported: true, model: 'whisper-1', protocol: 'openai-audio' },
  {
    test: /siliconflow\.cn/i,
    supported: true,
    model: 'FunAudioLLM/SenseVoiceSmall',
    protocol: 'openai-audio',
  },
  { test: /bigmodel\.cn/i, supported: true, model: 'glm-asr-2512', protocol: 'openai-audio' },
  {
    // 小米 MiMo：不是 /audio/transcriptions，而是 chat/completions + input_audio 内容块
    test: /xiaomimimo\.com/i,
    supported: true,
    model: 'mimo-v2.5-asr',
    protocol: 'chat-audio',
  },
  {
    test: /deepseek\.com/i,
    supported: false,
    model: '',
    protocol: 'openai-audio',
    reason: 'DeepSeek 没有语音转写接口（只有对话与推理），选它转写只会拿到 404。',
  },
  {
    test: /generativelanguage\.googleapis\.com/i,
    supported: false,
    model: '',
    protocol: 'openai-audio',
    reason: 'Gemini 的 OpenAI 兼容层不含语音转写接口。',
  },
  {
    test: /localhost:11434|127\.0\.0\.1:11434/i,
    supported: false,
    model: '',
    protocol: 'openai-audio',
    reason: 'Ollama 兼容层不含语音转写接口。',
  },
];

/**
 * 判断某个渠道能否做「语音 → 文字」，并给出应使用的模型名与接口形态。
 * 优先使用渠道上显式保存的 supportsSpeechToText / speechModel / asrProtocol，
 * 其次按 Base URL 推断；未知渠道返回 supported=false 并说明原因，
 * 由调用方决定是否允许用户「强制尝试」。
 */
export function resolveSpeechCapability(
  provider: Pick<AIProviderProfile, 'baseUrl' | 'name'> &
    Partial<Pick<AIProviderProfile, 'supportsSpeechToText' | 'speechModel' | 'asrProtocol'>>
): SpeechCapability {
  const rule = SPEECH_HOST_RULES.find((r) => r.test.test((provider.baseUrl || '').trim()));
  const protocol: SpeechProtocol = provider.asrProtocol || rule?.protocol || 'openai-audio';

  if (typeof provider.supportsSpeechToText === 'boolean') {
    return {
      supported: provider.supportsSpeechToText,
      model: provider.speechModel || rule?.model || '',
      protocol,
      reason: provider.supportsSpeechToText
        ? undefined
        : `${provider.name || '该渠道'} 未开启语音转写能力（可在渠道设置里勾选「支持语音转写」）。`,
    };
  }
  if (rule) {
    return {
      supported: rule.supported,
      model: provider.speechModel || rule.model,
      protocol,
      reason: rule.reason,
    };
  }
  return {
    supported: false,
    model: provider.speechModel || '',
    protocol,
    reason: `${provider.name || '该渠道'} 是否支持语音转写未知，可能返回 404；可手动勾选「支持语音转写」后强制尝试。`,
  };
}

/**
 * Smartly normalizes user-entered Base URLs so common mistakes work seamlessly:
 * - https://platform.deepseek.com -> https://api.deepseek.com/v1
 * - strips accidental /chat/completions or /models suffix
 * - appends /v1 when bare origin is provided (except Google openai compat paths)
 */
export function normalizeBaseUrl(raw: string): string {
  let url = raw.trim().replace(/\/+$/, '');
  if (!url) return 'https://api.openai.com/v1';
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }
  url = url.replace(/\/chat\/completions$/i, '').replace(/\/models$/i, '');

  // Friendly fix for DeepSeek console URL
  if (/^https?:\/\/platform\.deepseek\.com(\/v1)?$/i.test(url)) {
    return 'https://api.deepseek.com/v1';
  }
  if (/^https?:\/\/api\.deepseek\.com$/i.test(url)) {
    return 'https://api.deepseek.com/v1';
  }
  if (/^https?:\/\/api\.openai\.com$/i.test(url)) {
    return 'https://api.openai.com/v1';
  }

  try {
    const parsed = new URL(url);
    if (!parsed.pathname || parsed.pathname === '/') {
      return `${url}/v1`;
    }
  } catch {
    // keep as-is
  }
  return url;
}

async function doHttpRequest(options: {
  url: string;
  method: 'GET' | 'POST';
  headers: Record<string, string>;
  body?: string;
}): Promise<{ ok: boolean; status: number; text: string; error?: string }> {
  if (window.electronAPI?.aiRequest) {
    return window.electronAPI.aiRequest(options);
  }
  try {
    const resp = await fetch(options.url, {
      method: options.method,
      headers: options.headers,
      body: options.body,
    });
    const text = await resp.text();
    return { ok: resp.ok, status: resp.status, text };
  } catch (err) {
    return { ok: false, status: 0, text: '', error: String(err) };
  }
}

export async function fetchProviderModels(provider: {
  baseUrl: string;
  apiKey: string;
}): Promise<{ ok: boolean; models: string[]; normalizedUrl: string; error?: string }> {
  const base = normalizeBaseUrl(provider.baseUrl);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (provider.apiKey.trim()) {
    headers.Authorization = `Bearer ${provider.apiKey.trim()}`;
  }

  const res = await doHttpRequest({
    url: `${base}/models`,
    method: 'GET',
    headers,
  });

  if (!res.ok) {
    return {
      ok: false,
      models: [],
      normalizedUrl: base,
      error: res.error || `获取模型失败 (${res.status}): ${res.text.slice(0, 140)}`,
    };
  }

  try {
    const json = JSON.parse(res.text);
    const list: unknown[] = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.models)
      ? json.models
      : Array.isArray(json)
      ? json
      : [];
    const ids = list
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          return String(obj.id ?? obj.name ?? '');
        }
        return '';
      })
      .filter(Boolean);
    const unique = Array.from(new Set(ids)).sort((a, b) => a.localeCompare(b));
    return { ok: true, models: unique, normalizedUrl: base };
  } catch {
    return { ok: false, models: [], normalizedUrl: base, error: '返回数据不是合法的 JSON 模型列表' };
  }
}

export async function callAIChat(
  provider: Pick<AIProviderProfile, 'baseUrl' | 'apiKey' | 'activeModel'>,
  messages: ChatMessage[],
  options?: { model?: string; temperature?: number }
): Promise<string> {
  const base = normalizeBaseUrl(provider.baseUrl);
  const model = options?.model || provider.activeModel || 'gpt-4o-mini';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (provider.apiKey.trim()) {
    headers.Authorization = `Bearer ${provider.apiKey.trim()}`;
  }

  const res = await doHttpRequest({
    url: `${base}/chat/completions`,
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      messages,
      temperature: options?.temperature ?? 0.7,
    }),
  });

  if (!res.ok) {
    throw new Error(res.error || `API 请求失败 (${res.status}): ${res.text.slice(0, 180)}`);
  }

  const data = JSON.parse(res.text);
  const content = data?.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new Error('模型未返回有效文本内容');
  }
  return content;
}
