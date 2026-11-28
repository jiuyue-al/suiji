import { useEffect, useRef, useState } from 'react';
import { float32ToWav16kBase64 } from './audioWav';
import { DEFAULT_AI_PROVIDERS, useWorkspaceStore } from '../store/useWorkspaceStore';
import { normalizeBaseUrl, resolveSpeechCapability } from './aiClient';
import {
  getVoiceAutoProofread,
  proofreadVoiceSentence,
  quickCleanChineseSpeech,
  setVoiceAutoProofread,
  smartOrganizeSpokenText,
} from './voiceProofread';

export type SharedAsrEngine = 'whisper' | 'system' | 'api';

export function getSavedVoiceEngine(): SharedAsrEngine {
  try {
    const v = localStorage.getItem('suiji-asr-engine');
    if (v === 'whisper' || v === 'system' || v === 'api') return v;
  } catch {
    // ignore
  }
  return 'whisper';
}

export function setSavedVoiceEngine(engine: SharedAsrEngine): void {
  try {
    localStorage.setItem('suiji-asr-engine', engine);
  } catch {
    // ignore
  }
}

export function getSavedVoiceMic(): string {
  try {
    return localStorage.getItem('suiji-asr-mic') || '';
  } catch {
    return '';
  }
}

export function setSavedVoiceMic(micId: string): void {
  try {
    localStorage.setItem('suiji-asr-mic', micId);
  } catch {
    // ignore
  }
}

export function getSavedVoiceSize(): string {
  try {
    return localStorage.getItem('suiji-asr-size') || 'small';
  } catch {
    return 'small';
  }
}

/**
 * Inserts recognized text cleanly into any focused <input> or <textarea>
 * (preserving React controlled-component state by invoking native value setter + dispatching input event).
 */
export function appendTextToHtmlInput(el: HTMLInputElement | HTMLTextAreaElement, text: string): void {
  const clean = text.trim();
  if (!clean) return;
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  const before = el.value.slice(0, start);
  const after = el.value.slice(end);
  const sep = before.length > 0 && !/[，。！？、；：,.!?;:\s]$/.test(before) ? ' ' : '';
  const nextVal = `${before}${sep}${clean}${after}`;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(el, nextVal);
  } else {
    el.value = nextVal;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  const nextPos = before.length + sep.length + clean.length;
  el.focus();
  el.setSelectionRange(nextPos, nextPos);
}

/**
 * Shared real-time voice input hook for AI Assistant, Spotlight, and any input box.
 * Supports all 3 engines identically to the Editor:
 * - 'whisper': local faster-whisper live VAD chunk streaming (16kHz PCM)
 * - 'api': configured cloud speech API live VAD chunk streaming
 * - 'system': Windows built-in SAPI offline speech engine
 */
export function useSharedVoiceInput(options: {
  onText: (text: string) => void;
  onReplaceLast?: (oldText: string, newText: string) => void;
  onInterim?: (text: string) => void;
  onStatus?: (msg: string) => void;
}) {
  const onTextRef = useRef(options.onText);
  const onReplaceLastRef = useRef(options.onReplaceLast);
  const onInterimRef = useRef(options.onInterim);
  const onStatusRef = useRef(options.onStatus);
  onTextRef.current = options.onText;
  onReplaceLastRef.current = options.onReplaceLast;
  onInterimRef.current = options.onInterim;
  onStatusRef.current = options.onStatus;

  const [active, setActive] = useState(false);
  const [organizing, setOrganizing] = useState(false);
  const [interim, setInterim] = useState('');
  const [engine, setEngineState] = useState<SharedAsrEngine>(getSavedVoiceEngine);
  const [micId, setMicIdState] = useState<string>(getSavedVoiceMic);
  const [mics, setMics] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [autoProofread, setAutoProofreadState] = useState<boolean>(getVoiceAutoProofread);
  const recentContextRef = useRef<string>('');
  const sessionSegmentsRef = useRef<string[]>([]);

  const setAutoProofread = (next: boolean) => {
    setAutoProofreadState(next);
    setVoiceAutoProofread(next);
  };

  const liveRef = useRef<{
    ctx: AudioContext | null;
    stream: MediaStream | null;
    proc: ScriptProcessorNode | null;
    chunks: Float32Array[];
    speaking: boolean;
    lastVoiceAt: number;
    inFlight: number;
    previewing: boolean;
    lastPreviewAt: number;
    lastPreviewSamples: number;
    utteranceEpoch: number;
    offSpeech: (() => void) | null;
  }>({
    ctx: null,
    stream: null,
    proc: null,
    chunks: [],
    speaking: false,
    lastVoiceAt: 0,
    inFlight: 0,
    previewing: false,
    lastPreviewAt: 0,
    lastPreviewSamples: 0,
    utteranceEpoch: 0,
    offSpeech: null,
  });

  const setEngine = (next: SharedAsrEngine) => {
    setEngineState(next);
    setSavedVoiceEngine(next);
  };

  const setMicId = (next: string) => {
    setMicIdState(next);
    setSavedVoiceMic(next);
  };

  const refreshMics = async () => {
    try {
      const devices = await navigator.mediaDevices?.enumerateDevices?.();
      if (!devices) return;
      setMics(
        devices
          .filter((d) => d.kind === 'audioinput')
          .map((d, idx) => ({
            deviceId: d.deviceId,
            label: d.label || `麦克风 ${idx + 1}`,
          }))
      );
    } catch {
      // ignore
    }
  };

  const transcribeChunk = async (
    samples: Float32Array,
    curEngine: SharedAsrEngine,
    fast = true,
    prompt?: string
  ): Promise<string> => {
    if (!window.electronAPI) return '';
    const wavB64 = float32ToWav16kBase64(samples, 16000);
    if (curEngine === 'whisper' && window.electronAPI.asrTranscribe) {
      const res = await window.electronAPI.asrTranscribe({
        wavBase64: wavB64,
        lang: 'zh',
        size: getSavedVoiceSize(),
        fast,
        prompt,
      });
      if (res.ok && res.text?.trim()) return res.text.trim();
      if (res.needSetup) {
        onStatusRef.current?.('本地模型未下载，自动尝试系统离线识别…');
      }
    }
    if (curEngine === 'api' && window.electronAPI.transcribeAudio) {
      const store = useWorkspaceStore.getState();
      const providers = store.settings.aiProviders ?? DEFAULT_AI_PROVIDERS;
      const prov = providers.find((p) => p.id === store.settings.activeProviderId) ?? providers[0];
      if (prov?.apiKey?.trim()) {
        const cap = resolveSpeechCapability(prov);
        if (cap.supported) {
          const res = await window.electronAPI.transcribeAudio({
            baseUrl: normalizeBaseUrl(prov.baseUrl),
            apiKey: prov.apiKey,
            model: cap.model || 'whisper-1',
            audioBase64: wavB64,
            fileName: 'voice-chunk.wav',
            language: 'zh',
            protocol: cap.protocol,
          });
          if (res.ok && res.text?.trim()) return res.text.trim();
        }
      }
    }
    // Reliable offline fallback via Windows SAPI WAV recognizer
    if (window.electronAPI.transcribeWavLocal) {
      const localRes = await window.electronAPI.transcribeWavLocal({ wavBase64: wavB64, lang: 'zh-CN' });
      if (localRes.ok && localRes.text?.trim()) return localRes.text.trim();
    }
    return '';
  };

  const stop = () => {
    const st = liveRef.current;
    // Flush any remaining spoken audio before closing, then run post-dictation 智能整理
    const pendingChunks = st.chunks;
    const total = pendingChunks.reduce((a, c) => a + c.length, 0);
    const curEng = getSavedVoiceEngine();
    const shouldOrganize = getVoiceAutoProofread();

    const runPostOrganize = async (extraSeg?: string) => {
      if (extraSeg) sessionSegmentsRef.current.push(extraSeg);
      const segs = sessionSegmentsRef.current.slice();
      sessionSegmentsRef.current = [];
      if (!shouldOrganize || segs.length === 0) return;
      const rawFull = segs.join('').trim();
      if (rawFull.length < 8) return;
      setOrganizing(true);
      try {
        const res = await smartOrganizeSpokenText(rawFull);
        if (res.changed && res.text && res.text !== rawFull) {
          // Try replacing either space-joined or tightly-joined raw text
          onReplaceLastRef.current?.(rawFull, res.text);
          const spaceJoined = segs.join(' ').trim();
          if (spaceJoined !== rawFull) {
            onReplaceLastRef.current?.(spaceJoined, res.text);
          }
        }
      } finally {
        setOrganizing(false);
      }
    };

    if (total >= 4000 && (curEng === 'whisper' || curEng === 'api')) {
      const samples = new Float32Array(total);
      let off = 0;
      for (const c of pendingChunks) {
        samples.set(c, off);
        off += c.length;
      }
      void transcribeChunk(samples, curEng, false, recentContextRef.current).then((t) => {
        const cleaned = t ? quickCleanChineseSpeech(t) : '';
        if (cleaned) onTextRef.current(cleaned);
        void runPostOrganize(cleaned || undefined);
      });
    } else if (sessionSegmentsRef.current.length > 0) {
      void runPostOrganize();
    }
    try {
      st.proc?.disconnect();
    } catch {
      // ignore
    }
    try {
      st.stream?.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    try {
      void st.ctx?.close();
    } catch {
      // ignore
    }
    if (st.offSpeech) {
      st.offSpeech();
      st.offSpeech = null;
    }
    void window.electronAPI?.stopLiveSpeech?.();
    st.ctx = null;
    st.stream = null;
    st.proc = null;
    st.chunks = [];
    st.speaking = false;
    setInterim('');
    setActive(false);
  };

  const toggle = async () => {
    if (active) {
      stop();
      return;
    }
    const curEng = getSavedVoiceEngine();
    const curMic = getSavedVoiceMic();
    setEngineState(curEng);
    setMicIdState(curMic);

    if (curEng === 'system' && window.electronAPI?.startLiveSpeech && window.electronAPI?.onSpeechEvent) {
      const st = liveRef.current;
      if (st.offSpeech) st.offSpeech();
      st.offSpeech = window.electronAPI.onSpeechEvent((ev) => {
        if (ev.type === 'interim') setInterim(ev.text);
        else if (ev.type === 'final' && ev.text.trim()) {
          setInterim('');
          onTextRef.current(ev.text.trim());
        } else if (ev.type === 'stopped') {
          setInterim('');
          setActive(false);
        }
      });
      const res = await window.electronAPI.startLiveSpeech({ lang: 'zh-CN' });
      if (res.ok) {
        setActive(true);
        return;
      }
    }

    // Primary VAD live streaming (works for faster-whisper, cloud API, AND system WAV fallback!)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: curMic ? { deviceId: { exact: curMic } } : true,
      });
      const ctx = new AudioContext({ sampleRate: 16000 });
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      const st = liveRef.current;
      st.ctx = ctx;
      st.stream = stream;
      st.proc = proc;
      st.chunks = [];
      st.speaking = false;
      st.inFlight = 0;
      st.previewing = false;
      st.lastPreviewAt = 0;
      st.lastPreviewSamples = 0;
      st.utteranceEpoch += 1;
      st.lastVoiceAt = performance.now();

      const mergeChunks = (list: Float32Array[]) => {
        const total = list.reduce((a, c) => a + c.length, 0);
        const samples = new Float32Array(total);
        let off = 0;
        for (const c of list) {
          samples.set(c, off);
          off += c.length;
        }
        return samples;
      };

      // 滚动实时预览：每 ~360ms 对当前未说完的音频做一次极速转写，边说边出字
      const runRollingPreview = async () => {
        if (curEng !== 'whisper' || st.previewing || st.inFlight > 0) return;
        const snapshot = st.chunks.slice();
        const total = snapshot.reduce((a, c) => a + c.length, 0);
        if (total < 5600 || total - st.lastPreviewSamples < 3200) return;
        const epoch = st.utteranceEpoch;
        st.previewing = true;
        st.lastPreviewAt = performance.now();
        st.lastPreviewSamples = total;
        try {
          const text = await transcribeChunk(mergeChunks(snapshot), curEng, true);
          if (text && st.utteranceEpoch === epoch && st.ctx) {
            setInterim(text);
            onInterimRef.current?.(text);
          }
        } finally {
          st.previewing = false;
        }
      };

      const flush = async () => {
        if (st.inFlight > 2) return;
        const chunks = st.chunks;
        const total = chunks.reduce((a, c) => a + c.length, 0);
        if (total < 4000) return;
        const samples = mergeChunks(chunks);
        st.chunks = [];
        st.lastPreviewSamples = 0;
        st.utteranceEpoch += 1;
        st.inFlight += 1;
        const ctxBefore = recentContextRef.current;
        try {
          // 定稿阶段启用高精度 beam_size=5 + 上下文语境提示
          const rawText = await transcribeChunk(samples, curEng, false, ctxBefore);
          setInterim('');
          onInterimRef.current?.('');
          if (rawText) {
            const cleaned = quickCleanChineseSpeech(rawText);
            if (!cleaned) return;
            onTextRef.current(cleaned);
            sessionSegmentsRef.current.push(cleaned);
            recentContextRef.current = `${ctxBefore} ${cleaned}`.slice(-100);
            // 后台自动校对这一句话的错别字与语病，完成后无缝原地替换
            if (getVoiceAutoProofread()) {
              void proofreadVoiceSentence(cleaned, ctxBefore).then((res) => {
                if (res.changed && res.text && res.text !== cleaned) {
                  onReplaceLastRef.current?.(cleaned, res.text);
                  const idx = sessionSegmentsRef.current.lastIndexOf(cleaned);
                  if (idx !== -1) sessionSegmentsRef.current[idx] = res.text;
                  recentContextRef.current = `${ctxBefore} ${res.text}`.slice(-100);
                }
              });
            }
          }
        } finally {
          st.inFlight -= 1;
        }
      };

      proc.onaudioprocess = (ev) => {
        const input = ev.inputBuffer.getChannelData(0);
        let sum = 0;
        for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
        const rms = Math.sqrt(sum / input.length);
        const now = performance.now();
        const loud = rms > 0.011;
        if (loud) {
          st.speaking = true;
          st.lastVoiceAt = now;
        }
        if (st.speaking || loud) st.chunks.push(new Float32Array(input));
        const silentFor = now - st.lastVoiceAt;
        const totalSamples = st.chunks.reduce((a, c) => a + c.length, 0);
        const buffered = totalSamples / 16000;
        // 停顿 > 480ms 或连续说满 5.5s 定稿提交
        if ((st.speaking && silentFor > 480 && buffered > 0.35) || buffered > 5.5) {
          st.speaking = silentFor < 520;
          void flush();
        } else if (
          st.speaking &&
          curEng === 'whisper' &&
          !st.previewing &&
          st.inFlight === 0 &&
          buffered >= 0.35 &&
          now - st.lastPreviewAt > 360 &&
          totalSamples - st.lastPreviewSamples >= 3200
        ) {
          void runRollingPreview();
        }
      };

      src.connect(proc);
      proc.connect(ctx.destination);
      setActive(true);
      setInterim('');
    } catch {
      onStatusRef.current?.('无法访问麦克风，请检查系统权限');
      stop();
    }
  };

  useEffect(() => () => stop(), []);

  return {
    active,
    organizing,
    interim,
    engine,
    setEngine,
    micId,
    setMicId,
    mics,
    autoProofread,
    setAutoProofread,
    refreshMics,
    toggle,
    stop,
  };
}
