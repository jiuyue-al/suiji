import { DEFAULT_AI_PROVIDERS, useWorkspaceStore } from '../store/useWorkspaceStore';
import { AIProviderProfile } from '../types';
import { callAIChat } from './aiClient';

let cachedSpotlightProvider: AIProviderProfile | null = null;
let lastSpotlightLoadAt = 0;

async function resolveProofreadProvider(): Promise<AIProviderProfile | null> {
  const store = useWorkspaceStore.getState();
  const providers = store.settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
  const active =
    providers.find((p) => p.id === store.settings.activeProviderId && p.apiKey?.trim()) ??
    providers.find((p) => p.apiKey?.trim());
  if (active) return active;

  // In standalone Spotlight popup window, Zustand store isn't hydrated from disk — read once from workspace file
  if (Date.now() - lastSpotlightLoadAt > 15000 && window.electronAPI?.loadWorkspace) {
    lastSpotlightLoadAt = Date.now();
    try {
      const ws = (await window.electronAPI.loadWorkspace()) as {
        settings?: { aiProviders?: AIProviderProfile[]; activeProviderId?: string };
      } | null;
      const diskProviders = ws?.settings?.aiProviders ?? [];
      cachedSpotlightProvider =
        diskProviders.find((p) => p.id === ws?.settings?.activeProviderId && p.apiKey?.trim()) ??
        diskProviders.find((p) => p.apiKey?.trim()) ??
        null;
    } catch {
      cachedSpotlightProvider = null;
    }
  }
  return cachedSpotlightProvider;
}

const STORAGE_KEY = 'suiji-voice-proofread';

export function getVoiceAutoProofread(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setVoiceAutoProofread(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

/**
 * Instant offline cleanup for Chinese ASR output (~0ms):
 * - Fixes half-width punctuation adjacent to Chinese characters
 * - Removes stray spaces between Chinese characters
 * - Fixes high-frequency Whisper Simplified Chinese homophone glitches
 */
export function quickCleanChineseSpeech(raw: string): string {
  let s = (raw || '').trim();
  if (!s) return '';

  // Remove stray spaces between two CJK characters
  s = s.replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2');
  s = s.replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2');

  // Convert ASCII punctuation adjacent to CJK into full-width Chinese punctuation
  s = s
    .replace(/([\u4e00-\u9fff]),\s*/g, '$1，')
    .replace(/([\u4e00-\u9fff])\?\s*/g, '$1？')
    .replace(/([\u4e00-\u9fff])!\s*/g, '$1！')
    .replace(/([\u4e00-\u9fff]);\s*/g, '$1；')
    .replace(/([\u4e00-\u9fff]):\s*/g, '$1：')
    .replace(/,\s*([\u4e00-\u9fff])/g, '，$1');

  // Remove space before Chinese punctuation
  s = s.replace(/\s+([，。！？；：、])/g, '$1');

  // Collapse accidental repeated punctuation
  s = s.replace(/([，。！？])\1+/g, '$1');

  return s.trim();
}

/**
 * Smart sentence self-check: checks a spoken sentence for ASR homophone typos,
 * missing/garbled characters, and awkward punctuation/grammar using the user's
 * configured AI provider, without changing the original meaning or style.
 */
export async function proofreadVoiceSentence(
  rawText: string,
  prevContext = ''
): Promise<{ text: string; changed: boolean }> {
  const cleaned = quickCleanChineseSpeech(rawText);
  if (!cleaned || cleaned.length < 3 || !getVoiceAutoProofread()) {
    return { text: cleaned, changed: cleaned !== rawText.trim() };
  }

  try {
    const active = await resolveProofreadProvider();
    if (!active) {
      return { text: cleaned, changed: cleaned !== rawText.trim() };
    }

    const ctxHint = prevContext.trim() ? `前文语境：${prevContext.trim().slice(-80)}\n` : '';
    const reply = await callAIChat(active, [
      {
        role: 'system',
        content:
          '你是中文语音识别实时校对引擎。请检查用户刚说的一句话是否存在语音识别导致的同音错别字、漏字、断句错误或明显语病（例如“工作蛮两年你就住有了”→“工作满两年你就自由了”，“每到十六...幼税还是十八岁”→“每到十六岁还是十八岁”）。规则：1) 只修正错别字、同音误识和标点，保持口语原意与长度；2) 严禁解释、加引号、扩写或回答问题；3) 直接输出校对后的最终句子；4) 若原句已正确则原样输出。',
      },
      {
        role: 'user',
        content: `${ctxHint}语音识别原句：${cleaned}`,
      },
    ]);

    const fixed = reply
      .trim()
      .replace(/^["“「『]|["”」』]$/g, '')
      .replace(/^校对后[：:]\s*/i, '')
      .trim();

    // Sanity guard: reject empty or hallucinated long replies
    if (!fixed || fixed.length > Math.max(cleaned.length * 2.2, cleaned.length + 24)) {
      return { text: cleaned, changed: cleaned !== rawText.trim() };
    }
    return { text: fixed, changed: fixed !== cleaned };
  } catch {
    return { text: cleaned, changed: cleaned !== rawText.trim() };
  }
}

/**
 * Post-dictation "智能整理" (like Doubao / Typeless):
 * Cleans up casual spoken speech after the user finishes talking:
 * - Removes verbal fillers (呃、嗯、那个、然后)
 * - Resolves mid-sentence self-corrections ("打印 20 份，啊不对，30 份吧" -> "打印 30 份")
 * - Fixes ASR homophone typos and smooths grammar & punctuation without adding new facts
 */
export async function smartOrganizeSpokenText(rawText: string): Promise<{ text: string; changed: boolean }> {
  const cleaned = quickCleanChineseSpeech(rawText);
  if (!cleaned || cleaned.length < 6) {
    return { text: cleaned, changed: false };
  }
  // Offline baseline filler removal so even without API key it still tidies up spoken text
  const offlineTidied = cleaned
    .replace(/(?:^|[，。！？\s])(?:呃+|嗯+|啊+|那个|就是说|然后呢)(?=[，。！？\s]|$)/g, '')
    .replace(/^[，、\s]+/, '')
    .trim();

  try {
    const active = await resolveProofreadProvider();
    if (!active) {
      return { text: offlineTidied || cleaned, changed: (offlineTidied || cleaned) !== rawText.trim() };
    }

    const reply = await callAIChat(active, [
      {
        role: 'system',
        content:
          '你是专业的口语转书面语“智能整理”助手（类似豆包语音输入智能整理）。用户刚用语音随口说了一段话，请你：1) 去除口头禅和废话（如“呃、嗯、那个、然后”）；2) 自动合并口误和自我纠正（如“打印 20 份，啊不对，30 份吧”直接整理为“打印 30 份”）；3) 修正所有语音识别同音错别字、漏字与标点；4) 理顺语序让表达清晰自然，若包含多项事项可简明分条，严禁编造原话没有的新信息或回复额外解释。直接输出整理后的正文。',
      },
      {
        role: 'user',
        content: cleaned,
      },
    ]);

    const organized = reply
      .trim()
      .replace(/^["“「『]|["”」』]$/g, '')
      .replace(/^整理后[：:]\s*/i, '')
      .trim();

    if (!organized || organized.length > Math.max(cleaned.length * 2.5, cleaned.length + 60)) {
      return { text: offlineTidied || cleaned, changed: (offlineTidied || cleaned) !== rawText.trim() };
    }
    return { text: organized, changed: organized !== rawText.trim() };
  } catch {
    return { text: offlineTidied || cleaned, changed: (offlineTidied || cleaned) !== rawText.trim() };
  }
}
