import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Upload,
  Image as ImageIcon,
  FileText,
  Music,
  Loader2,
  Wand2,
  Download,
  Check,
  FileUp,
  Unlock,
  FolderOutput,
  Trash2,
  X,
  RefreshCw,
  Cpu,
} from 'lucide-react';
import { AIProviderProfile, DocumentItem } from '../types';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { callAIChat, normalizeBaseUrl, resolveSpeechCapability } from '../utils/aiClient';
import { blobToWav16kBase64 } from '../utils/audioWav';
import { exportToHtml, exportToMarkdown, exportToWord, parseMarkdown } from '../utils/importExport';
import { createId, createNode } from '../utils/tree';
import { ImageConvertCompressPanel } from './ImageConvertCompressPanel';

export type AIToolTab = 'audio' | 'image' | 'doc';

interface AudioBatchItem {
  id: string;
  path: string;
  name: string;
  ext: string;
  size: number;
  status: 'pending' | 'processing' | 'done' | 'error';
  message?: string;
  outputPath?: string;
  meta?: { title?: string; artist?: string; album?: string };
}

/** Pure browser Web Audio API fallback: decode audio bytes and encode crisp 16-bit PCM WAV base64 */
async function decodeBase64ToWavBase64(decodedBase64: string): Promise<string> {
  const binStr = atob(decodedBase64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
  const audioCtx = new AudioContext();
  try {
    const audioBuf = await audioCtx.decodeAudioData(bytes.buffer.slice(0));
    const numChannels = audioBuf.numberOfChannels;
    const sampleRate = audioBuf.sampleRate;
    const numFrames = audioBuf.length;
    const bitsPerSample = 16;
    const blockAlign = numChannels * (bitsPerSample / 8);
    const dataSize = numFrames * blockAlign;
    const wavBuf = new ArrayBuffer(44 + dataSize);
    const view = new DataView(wavBuf);

    const writeStr = (off: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const channels: Float32Array[] = [];
    for (let ch = 0; ch < numChannels; ch++) channels.push(audioBuf.getChannelData(ch));
    let offset = 44;
    for (let i = 0; i < numFrames; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const sample = Math.max(-1, Math.min(1, channels[ch][i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }

    const outBytes = new Uint8Array(wavBuf);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < outBytes.length; i += chunk) {
      binary += String.fromCharCode(...outBytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  } finally {
    await audioCtx.close().catch(() => {});
  }
}

interface AIToolsPanelProps {
  tab: AIToolTab;
  activeProvider?: AIProviderProfile;
  hasApiKey: boolean;
  targetFolderId: string;
  targetCategory: string;
  localOutputDir?: string;
  onPickLocalOutputDir?: () => Promise<string | null>;
}

const SPEECH_LANGUAGES = [
  { id: 'zh-CN', whisper: 'zh', label: '中文（普通话）' },
  { id: 'en-US', whisper: 'en', label: 'English（英文）' },
  { id: 'ja-JP', whisper: 'ja', label: '日本語（日语）' },
  { id: 'ko-KR', whisper: 'ko', label: '한국어（韩语）' },
  { id: 'zh-HK', whisper: 'zh', label: '粤语（香港）' },
  { id: 'auto', whisper: 'auto', label: '自动检测语言' },
] as const;

type AsrEngine = 'whisper' | 'system' | 'api';

const ASR_MODEL_SIZES = ['tiny', 'base', 'small', 'medium', 'large-v3'] as const;
type AsrModelSize = (typeof ASR_MODEL_SIZES)[number];

const ASR_MODEL_HINTS: Record<AsrModelSize, string> = {
  tiny: '约 75MB，最快但准确率低',
  base: '约 145MB，速度与准确率折中',
  small: '约 460MB，推荐',
  medium: '约 1.5GB，中文更准',
  'large-v3': '约 3GB，最准但最慢',
};

interface AsrLocalStatus {
  ok: boolean;
  pythonReady?: boolean;
  fasterWhisper?: boolean;
  modelReady?: boolean;
  modelDir?: string;
  error?: string;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const AIToolsPanel: React.FC<AIToolsPanelProps> = ({
  tab,
  activeProvider,
  hasApiKey,
  targetFolderId,
  targetCategory,
  localOutputDir = '',
  onPickLocalOutputDir,
}) => {
  const { createDocument, documents, activeDocumentId, updateDocumentNodes, selectDocument } = useWorkspaceStore();

  // Document batch format converter state (Word / PDF / MD / HTML / TXT)
  const [docConvertQueue, setDocConvertQueue] = useState<
    Array<{
      id: string;
      path: string;
      name: string;
      ext: string;
      status: 'pending' | 'processing' | 'done' | 'error';
      message?: string;
      outputPath?: string;
    }>
  >([]);
  const [docTargetFmt, setDocTargetFmt] = useState<'pdf' | 'doc' | 'md' | 'html' | 'txt'>('pdf');
  const [docConvertRunning, setDocConvertRunning] = useState(false);
  const [dragOverDocConv, setDragOverDocConv] = useState(false);

  const handlePickDocBatch = async () => {
    clearNotice();
    if (!window.electronAPI?.pickDocBatch) {
      setErrorMsg('请在桌面端应用中使用本地文档批量互转功能。');
      return;
    }
    const res = await window.electronAPI.pickDocBatch();
    if (res.ok && res.files && res.files.length > 0) {
      setDocConvertQueue((prev) => {
        const existing = new Set(prev.map((x) => x.path));
        const added = res.files!
          .filter((f) => !existing.has(f.path))
          .map((f) => ({
            id: createId(),
            path: f.path,
            name: f.name,
            ext: f.ext,
            status: 'pending' as const,
          }));
        return [...prev, ...added];
      });
    }
  };

  const handleDocConvertDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverDocConv(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    const allowed = new Set(['.docx', '.doc', '.pdf', '.md', '.markdown', '.txt', '.html', '.htm']);
    const added: typeof docConvertQueue = [];
    const existing = new Set(docConvertQueue.map((x) => x.path));
    for (const f of files) {
      const fp = (f as File & { path?: string }).path;
      if (!fp || existing.has(fp)) continue;
      const ext = fp.slice(fp.lastIndexOf('.')).toLowerCase();
      if (!allowed.has(ext)) continue;
      added.push({ id: createId(), path: fp, name: f.name, ext, status: 'pending' });
    }
    if (added.length > 0) {
      setDocConvertQueue((prev) => [...prev, ...added]);
      setStatusMsg(`已拖入 ${added.length} 份文档，选择目标格式与导出位置即可转换`);
    } else {
      setErrorMsg('请拖入 Word (.docx/.doc)、PDF、Markdown、TXT 或 HTML 文档');
    }
  };

  const handleConvertDocBatchAll = async () => {
    if (docConvertQueue.length === 0 || !window.electronAPI?.convertDocFile) return;
    clearNotice();
    let outDir = localOutputDir;
    if (!outDir && window.electronAPI?.pickOutputDir) {
      const picked = await window.electronAPI.pickOutputDir('选择转换后文档的导出文件夹');
      if (picked.canceled || !picked.dir) return;
      outDir = picked.dir;
    }
    setDocConvertRunning(true);
    let okCount = 0;
    try {
      for (const item of docConvertQueue) {
        setDocConvertQueue((prev) =>
          prev.map((x) => (x.id === item.id ? { ...x, status: 'processing', message: '正在转换…' } : x))
        );
        const res = await window.electronAPI.convertDocFile({
          inputPath: item.path,
          targetFormat: docTargetFmt,
          outputDir: outDir || undefined,
          saveDialog: !outDir,
        });
        if (res.ok && res.filePath) {
          okCount += 1;
          setDocConvertQueue((prev) =>
            prev.map((x) =>
              x.id === item.id
                ? { ...x, status: 'done', outputPath: res.filePath, message: `已输出：${res.filePath}` }
                : x
            )
          );
        } else if (res.canceled) {
          setDocConvertQueue((prev) =>
            prev.map((x) => (x.id === item.id ? { ...x, status: 'pending', message: '已取消' } : x))
          );
          break;
        } else {
          setDocConvertQueue((prev) =>
            prev.map((x) =>
              x.id === item.id ? { ...x, status: 'error', message: res.error || '转换失败' } : x
            )
          );
        }
      }
      if (okCount > 0) {
        setStatusMsg(`已完成 ${okCount} 份文档转换${outDir ? `，已保存至：${outDir}` : ''}`);
      }
    } finally {
      setDocConvertRunning(false);
    }
  };

  // Audio state
  const [audioFile, setAudioFile] = useState<{ path: string; name: string } | null>(null);
  const [audioTargetFmt, setAudioTargetFmt] = useState<'mp3' | 'wav' | 'auto' | 'flac' | 'm4a' | 'ogg'>('mp3');
  const [proofreading, setProofreading] = useState(false);
  const [proofreadDiffs, setProofreadDiffs] = useState<Array<{ wrong: string; right: string }>>([]);
  const [prevTranscriptBeforeProofread, setPrevTranscriptBeforeProofread] = useState<string | null>(null);
  const nativeSpeechOffRef = useRef<(() => void) | null>(null);
  const liveSpeechCapturedRef = useRef(false);
  const [lrcTargetFmt, setLrcTargetFmt] = useState<'txt' | 'srt' | 'lrc'>('txt');
  const [extractLyrics, setExtractLyrics] = useState<boolean>(true);
  const [batchQueue, setBatchQueue] = useState<AudioBatchItem[]>([]);
  const [batchRunning, setBatchRunning] = useState(false);
  const [dragOverAudio, setDragOverAudio] = useState(false);
  // 留空表示「跟随渠道默认转写模型」（OpenAI=whisper-1、小米=mimo-v2.5-asr、智谱=glm-asr-2512）
  const [whisperModel, setWhisperModel] = useState('');

  // 语音转写引擎：本地 faster-whisper / 系统内置识别 / 渠道 API
  const [asrEngine, setAsrEngine] = useState<AsrEngine>(() => {
    try {
      const saved = localStorage.getItem('suiji-asr-engine');
      if (saved === 'whisper' || saved === 'system' || saved === 'api') return saved;
    } catch {
      // ignore
    }
    return 'whisper';
  });
  const [asrSize, setAsrSize] = useState<AsrModelSize>(() => {
    try {
      const saved = localStorage.getItem('suiji-asr-size') || '';
      if ((ASR_MODEL_SIZES as readonly string[]).includes(saved)) return saved as AsrModelSize;
    } catch {
      // ignore
    }
    return 'small';
  });
  const [asrStatus, setAsrStatus] = useState<AsrLocalStatus | null>(null);
  const [asrChecking, setAsrChecking] = useState(false);
  const [asrSettingUp, setAsrSettingUp] = useState(false);
  const [asrProgress, setAsrProgress] = useState<{ message: string; percent?: number } | null>(null);

  // Live microphone dictation & waveform state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micDevices, setMicDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedMicId, setSelectedMicId] = useState<string>('');
  const [speechLang, setSpeechLang] = useState<string>('zh-CN');
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [audioRightTab, setAudioRightTab] = useState<'summary' | 'timeline' | 'transcript'>('transcript');
  const [summaryResult, setSummaryResult] = useState<{
    title: string;
    overview: string;
    conclusions: string[];
    sections: Array<{ heading: string; bullets: string[] }>;
    rawMarkdown: string;
  } | null>(null);
  const [timelineItems, setTimelineItems] = useState<Array<{ time: string; topic: string; text: string }>>([]);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const recordSecondsRef = useRef(0);

  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const waveRafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);

  const refreshAsrStatus = async () => {
    if (!window.electronAPI?.asrStatus) {
      setAsrStatus({ ok: false, pythonReady: false, error: '本地引擎仅在桌面端可用，请使用安装版客户端。' });
      return;
    }
    setAsrChecking(true);
    try {
      const res = await window.electronAPI.asrStatus({ size: asrSize });
      setAsrStatus(res as AsrLocalStatus);
    } catch (err) {
      setAsrStatus({ ok: false, error: err instanceof Error ? err.message : String(err) });
    } finally {
      setAsrChecking(false);
    }
  };

  useEffect(() => {
    if (tab === 'audio') void refreshAsrStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, asrSize]);

  // 切换渠道时清掉手填的模型名，避免把 whisper-1 带给小米/智谱
  useEffect(() => {
    setWhisperModel('');
  }, [activeProvider?.id]);

  useEffect(() => {
    if (!window.electronAPI?.onAsrProgress) return undefined;
    return window.electronAPI.onAsrProgress((ev) =>
      setAsrProgress({ message: ev.message, percent: ev.percent })
    );
  }, []);

  const changeAsrEngine = (next: AsrEngine) => {
    setAsrEngine(next);
    try {
      localStorage.setItem('suiji-asr-engine', next);
    } catch {
      // ignore
    }
  };

  const changeAsrSize = (next: AsrModelSize) => {
    setAsrSize(next);
    try {
      localStorage.setItem('suiji-asr-size', next);
    } catch {
      // ignore
    }
  };

  const handleAsrSetup = async () => {
    if (!window.electronAPI?.asrSetup) {
      setErrorMsg('本地引擎仅在桌面端可用。');
      return;
    }
    clearNotice();
    setAsrSettingUp(true);
    setAsrProgress({ message: '正在检查运行环境…' });
    try {
      const res = await window.electronAPI.asrSetup({ size: asrSize });
      if (res.ok) {
        setStatusMsg(`本地引擎已就绪（faster-whisper ${asrSize}），现在可以完全离线转写`);
        await refreshAsrStatus();
      } else {
        setErrorMsg(res.error || '本地引擎安装失败，请检查网络或改用系统引擎');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setAsrSettingUp(false);
      setAsrProgress(null);
    }
  };

  const speechCap = activeProvider ? resolveSpeechCapability(activeProvider) : null;
  const apiAsrUsable = Boolean(hasApiKey && activeProvider && speechCap?.supported);
  const apiSpeechModel = whisperModel.trim() || speechCap?.model || 'whisper-1';

  const apiBlockedReason = (): string => {
    if (!activeProvider) {
      return '还没有选择渠道。请在上方「多 API 管理」里添加 OpenAI / 智谱 GLM / 小米 MiMo / 硅基流动 中任意一个支持语音转写的渠道，或改用「本地模型」。';
    }
    if (!hasApiKey) return `「${activeProvider.name}」还没有填 API Key。`;
    if (speechCap && !speechCap.supported) {
      return `${speechCap.reason} 建议改用「本地模型」，或换成支持 /audio/transcriptions 的渠道（OpenAI / 智谱 GLM / 小米 MiMo / 硅基流动）。`;
    }
    return '当前渠道不支持语音转写。';
  };

  const asrLocalHint = (() => {
    if (asrEngine !== 'whisper') return '';
    if (asrChecking && !asrStatus) return '正在检测本地引擎…';
    if (!asrStatus) return '正在检测本地引擎…';
    if (!asrStatus.pythonReady) {
      return asrStatus.error || '未检测到 Python 3，无法运行本地模型。';
    }
    if (!asrStatus.fasterWhisper) {
      return 'faster-whisper 未安装 · 点右侧「下载本地模型」会自动安装依赖';
    }
    if (!asrStatus.modelReady) {
      return `${asrSize} 模型未下载（${ASR_MODEL_HINTS[asrSize]}）· 点右侧一键下载`;
    }
    return `已就绪 · faster-whisper ${asrSize}（模型已下载，可离线转写）`;
  })();

  const transcribeWithLocalWhisper = async (payload: { blob?: Blob; filePath?: string }) => {
    if (!window.electronAPI?.asrTranscribe) throw new Error('本地引擎仅在桌面端可用');
    if (!asrStatus?.modelReady) {
      throw new Error(
        `本地 ${asrSize} 模型还没有下载。点上方「下载本地模型」自动安装（${ASR_MODEL_HINTS[asrSize]}），装好后可完全离线转写。`
      );
    }
    const wavBase64 = payload.blob ? await blobToWav16kBase64(payload.blob) : undefined;
    const lang = speechLang === 'auto' ? '' : SPEECH_LANGUAGES.find((l) => l.id === speechLang)?.whisper || 'zh';
    const res = await window.electronAPI.asrTranscribe({
      filePath: payload.filePath,
      wavBase64,
      lang,
      size: asrSize,
    });
    if (!res.ok) {
      if (res.needSetup) {
        throw new Error(res.error || '本地模型缺失，请先下载模型');
      }
      throw new Error(res.error || '本地引擎转写失败');
    }
    return res;
  };

  const loadMicDevices = async () => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices.filter((d) => d.kind === 'audioinput');
      setMicDevices(inputs);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (tab === 'audio') {
      void loadMicDevices();
    }
  }, [tab]);

  useEffect(() => {
    return () => {
      if (waveRafRef.current) cancelAnimationFrame(waveRafRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      void audioCtxRef.current?.close().catch(() => {});
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  // Image OCR state
  const [imgSubTab, setImgSubTab] = useState<'ocr' | 'compress'>('ocr');
  const [imgDataUrl, setImgDataUrl] = useState<string | null>(null);
  const [imgName, setImgName] = useState('');
  const [imgInstruction, setImgInstruction] = useState('精准识别图片中的所有文字与结构层级，整理成清晰的 Markdown 大纲');
  const [imgResult, setImgResult] = useState('');

  // Document extract & convert state
  const [docInfo, setDocInfo] = useState<{ name: string; ext: string; text: string } | null>(null);

  // Shared status
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const clearNotice = () => {
    setStatusMsg(null);
    setErrorMsg(null);
  };

  // --- Helper: Summarize any text into an outline document ---
  const summarizeToDocument = async (rawText: string, fallbackTitle: string, attachImage?: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    clearNotice();
    setBusy(true);
    try {
      let parsed = parseMarkdown(clean, fallbackTitle);
      if (hasApiKey && activeProvider) {
        const md = await callAIChat(
          activeProvider,
          [
            {
              role: 'system',
              content:
                '你是一位信息提炼与大纲整理专家。请将提供的原始文本提炼总结为结构清晰的多级 Markdown 大纲（第一行 # 标题，下方用 ## 分模块和 - 嵌套列表），保留关键事实、数据与行动项，不要输出多余说明。',
            },
            { role: 'user', content: clean.slice(0, 14000) },
          ],
          { temperature: 0.4 }
        );
        parsed = parseMarkdown(md, fallbackTitle);
      }
      const nodes = attachImage
        ? [createNode('原始参考图片', { image: attachImage }), ...parsed.nodes]
        : parsed.nodes;
      createDocument(parsed.title || fallbackTitle, targetFolderId || null, {
        nodes,
        category: targetCategory || 'AI 创作',
      });
      setStatusMsg('已生成并打开大纲文档');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  // --- Audio: Live Microphone Recording + Waveform + Dual Transcription (Electron-safe!) ---
  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || '').replace(/^data:[^;]+;base64,/, ''));
      r.onerror = () => reject(new Error('读取录音失败'));
      r.readAsDataURL(blob);
    });

  const transcribeRecordedBlob = async (blob: Blob) => {
    clearNotice();
    setBusy(true);
    setAudioRightTab('transcript');
    try {
      // ── 1. 本地 faster-whisper（离线、无需 Key）──
      if (asrEngine === 'whisper') {
        setStatusMsg(`正在使用本地 faster-whisper（${asrSize}）识别录音…`);
        const res = await transcribeWithLocalWhisper({ blob });
        const text = (res.text || '').trim();
        if (!text) {
          setErrorMsg('本地引擎没有识别出文字：请靠近麦克风、调大录音音量，或换更大的模型（medium / large-v3）。');
          return;
        }
        setTranscript((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
        setTimelineItems((prev) => [
          ...prev,
          { time: formatDuration(recordSecondsRef.current), topic: `录音片段 ${prev.length + 1}`, text },
        ]);
        setStatusMsg(`本地转写完成（faster-whisper ${asrSize}）· 可继续「错别字检查」或写入文档`);
        return;
      }

      // ── 2. 系统内置语音识别（Windows SAPI）──
      if (asrEngine === 'system') {
        if (!window.electronAPI?.transcribeWavLocal) {
          setErrorMsg('系统内置识别仅在 Windows 桌面端可用。');
          return;
        }
        setStatusMsg('正在使用系统内置离线语音识别…');
        const wavB64 = await blobToWav16kBase64(blob);
        const localRes = await window.electronAPI.transcribeWavLocal({
          wavBase64: wavB64,
          lang: speechLang === 'auto' ? 'zh-CN' : speechLang,
        });
        if (localRes.ok && localRes.text) {
          const text = localRes.text.trim();
          setTranscript((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
          setTimelineItems((prev) => [
            ...prev,
            { time: formatDuration(recordSecondsRef.current), topic: `录音片段 ${prev.length + 1}`, text },
          ]);
          setStatusMsg('系统内置识别完成！可继续「错别字检查」或写入文档');
          return;
        }
        setErrorMsg(
          localRes.error ||
            '系统识别没有检测到清晰人声。系统引擎依赖 Windows 语音语言包，建议切换到「本地模型」获得更稳定的中文识别。'
        );
        return;
      }

      // ── 3. 渠道 API（仅支持 /audio/transcriptions 的渠道）──
      if (!apiAsrUsable || !activeProvider) {
        setErrorMsg(apiBlockedReason());
        return;
      }
      setStatusMsg(`正在调用 ${activeProvider.name} · ${apiSpeechModel} 转写…`);
      const chatAudio = speechCap?.protocol === 'chat-audio';
      const b64 = chatAudio ? await blobToWav16kBase64(blob) : await blobToBase64(blob);
      const langDef = SPEECH_LANGUAGES.find((l) => l.id === speechLang);
      const res = await window.electronAPI!.transcribeAudio!({
        baseUrl: normalizeBaseUrl(activeProvider.baseUrl),
        apiKey: activeProvider.apiKey,
        model: apiSpeechModel,
        audioBase64: b64,
        fileName: chatAudio ? 'mic-recording.wav' : 'mic-recording.webm',
        language: langDef?.whisper || 'zh',
        protocol: speechCap?.protocol || 'openai-audio',
      });
      if (res.ok && res.text) {
        setTranscript((prev) => (prev.trim() ? `${prev.trim()}\n${res.text}` : res.text!));
        setStatusMsg(`已完成录音转写（${activeProvider.name}）`);
      } else {
        setErrorMsg(res.error || 'API 转写失败，可改用「本地模型」离线转写');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  // Proofread / typo check on transcript using global active AI API (e.g. DeepSeek / OpenAI)
  const handleProofreadTranscript = async () => {
    const raw = transcript.trim();
    if (!raw) {
      setErrorMsg('暂无逐字稿内容可检查错别字。');
      return;
    }
    clearNotice();
    if (!hasApiKey || !activeProvider) {
      setErrorMsg('错别字智能纠错需要配置全局 AI API Key（如 DeepSeek / OpenAI）。');
      return;
    }
    setProofreading(true);
    try {
      const reply = await callAIChat(
        activeProvider,
        [
          {
            role: 'system',
            content:
              '你是中文语音逐字稿校对专家。请检查并修正下方语音识别逐字稿中的错别字、同音误识别词和标点断句，保持原意不变。严格输出 JSON：{"corrected":"修正后的完整逐字稿","fixes":[{"wrong":"原词","right":"修正词"}]}',
          },
          { role: 'user', content: raw.slice(0, 12000) },
        ],
        { temperature: 0.2 }
      );
      const match = reply.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]);
        if (typeof parsed.corrected === 'string' && parsed.corrected.trim()) {
          setPrevTranscriptBeforeProofread(raw);
          setTranscript(parsed.corrected.trim());
          const fixes = Array.isArray(parsed.fixes) ? parsed.fixes : [];
          setProofreadDiffs(fixes);
          setStatusMsg(
            fixes.length > 0
              ? `错别字检查完成，共自动修正 ${fixes.length} 处（可随时撤销）`
              : '错别字检查完成，已优化标点与断句'
          );
          return;
        }
      }
      setStatusMsg('逐字稿校对完成，未发现明显错别字');
    } catch (err) {
      setErrorMsg(`错别字检查失败：${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setProofreading(false);
    }
  };

  const handleAppendTranscriptToActiveDoc = () => {
    const raw = transcript.trim();
    if (!raw) return;
    const activeDoc = documents.find((d) => d.id === activeDocumentId && !d.deleted);
    const lines = raw
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const newNodes = lines.map((line) => createNode(line));
    if (activeDoc) {
      updateDocumentNodes(activeDoc.id, [...activeDoc.nodes, ...newNodes], true);
      selectDocument(activeDoc.id);
      setStatusMsg(`已将逐字稿追加写入文档「${activeDoc.title || '无标题文档'}」`);
    } else {
      createDocument('语音逐字稿', targetFolderId || null, {
        nodes: newNodes,
        category: targetCategory || 'AI 创作',
      });
      setStatusMsg('当前无打开文档，已自动新建大纲文档并写入逐字稿');
    }
  };

  const exportRecordedAudio = async () => {
    if (!recordedBlob) return;
    clearNotice();
    try {
      const b64 = await blobToBase64(recordedBlob);
      const fileName = `随记录音-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.webm`;
      if (localOutputDir && window.electronAPI?.saveToLocalDir) {
        const saved = await window.electronAPI.saveToLocalDir({
          dir: localOutputDir,
          fileName,
          content: b64,
          isBase64: true,
        });
        if (saved.ok) setStatusMsg(`录音已保存到本地目录：${saved.filePath}`);
      } else if (window.electronAPI?.saveBase64File) {
        const saved = await window.electronAPI.saveBase64File({
          defaultName: fileName,
          base64: b64,
          ext: 'webm',
        });
        if (saved.ok) setStatusMsg(`录音已保存：${saved.filePath}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const stopLiveDictation = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    if (nativeSpeechOffRef.current) {
      nativeSpeechOffRef.current();
      nativeSpeechOffRef.current = null;
    }
    void window.electronAPI?.stopLiveSpeech?.();
    if (waveRafRef.current) {
      cancelAnimationFrame(waveRafRef.current);
      waveRafRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    void audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setInterimText('');
    setRecording(false);
  };

  const toggleLiveDictation = async () => {
    clearNotice();
    if (recording) {
      stopLiveDictation();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('当前环境不支持访问系统麦克风，请改用右侧上传音频文件转写。');
      return;
    }

    try {
      const constraints: MediaStreamConstraints = {
        audio: selectedMicId
          ? { deviceId: { exact: selectedMicId }, echoCancellation: true, noiseSuppression: true }
          : { echoCancellation: true, noiseSuppression: true },
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      mediaStreamRef.current = stream;
      void loadMicDevices();

      // Clear previous recording URL
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
      setRecordedBlob(null);
      recordedChunksRef.current = [];
      setRecordSeconds(0);

      // Start MediaRecorder (100% reliable offline recording in Electron!)
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mr.mimeType || 'audio/webm' });
        if (blob.size > 0) {
          setRecordedBlob(blob);
          setRecordedUrl(URL.createObjectURL(blob));
          if (!liveSpeechCapturedRef.current) {
            setStatusMsg('录音完成，正在使用内置离线语音引擎转文字…');
            void transcribeRecordedBlob(blob);
          } else {
            setStatusMsg('实时听写已完成！可点击「错别字检查」「AI 生成纪要」或「写入文档」');
          }
        }
      };
      mr.start(250);
      mediaRecorderRef.current = mr;

      // Real-time Audio Waveform Canvas via Web Audio AnalyserNode
      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      const dataArr = new Uint8Array(analyser.frequencyBinCount);

      const drawWave = () => {
        const canvas = waveCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            ctx.clearRect(0, 0, w, h);
            analyser.getByteFrequencyData(dataArr);
            const bars = 36;
            const gap = 3;
            const barW = Math.max(2, (w - (bars - 1) * gap) / bars);
            const accent = getComputedStyle(document.documentElement).getPropertyValue('--ui-accent').trim() || '#637d96';
            ctx.fillStyle = accent;
            for (let i = 0; i < bars; i++) {
              const v = dataArr[i] / 255;
              const bh = Math.max(3, v * (h - 6));
              const x = i * (barW + gap);
              const y = (h - bh) / 2;
              ctx.beginPath();
              ctx.roundRect(x, y, barW, bh, 2);
              ctx.fill();
            }
          }
        }
        waveRafRef.current = requestAnimationFrame(drawWave);
      };
      waveRafRef.current = requestAnimationFrame(drawWave);

      // Duration timer
      recordSecondsRef.current = 0;
      timerRef.current = setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
      }, 1000);

      // Built-in Offline Windows Native Speech Recognition (Real-time subtitles & final sentences!)
      liveSpeechCapturedRef.current = false;
      setAudioRightTab('transcript');
      if (window.electronAPI?.startLiveSpeech && window.electronAPI?.onSpeechEvent) {
        if (nativeSpeechOffRef.current) nativeSpeechOffRef.current();
        nativeSpeechOffRef.current = window.electronAPI.onSpeechEvent((ev) => {
          if (ev.type === 'interim') {
            setInterimText(ev.text);
          } else if (ev.type === 'final' && ev.text.trim()) {
            const seg = ev.text.trim();
            liveSpeechCapturedRef.current = true;
            setInterimText('');
            setTranscript((prev) => (prev.trim() ? `${prev.trim()}\n${seg}` : seg));
            const ts = formatDuration(recordSecondsRef.current);
            setTimelineItems((prev) => [
              ...prev,
              { time: ts, topic: `片段 ${prev.length + 1}`, text: seg },
            ]);
          } else if (ev.type === 'ready') {
            setStatusMsg(`内置离线语音引擎已就绪（${ev.text}），请开始说话，右侧将实时显示逐字稿…`);
          } else if (ev.type === 'error' && ev.text) {
            setErrorMsg(`离线语音引擎提示：${ev.text}`);
          }
        });
        void window.electronAPI.startLiveSpeech({
          lang: speechLang === 'auto' ? 'zh-CN' : speechLang,
        });
      }

      setRecording(true);
    } catch (err) {
      setErrorMsg(`无法启动麦克风：${err instanceof Error ? err.message : '请检查系统麦克风权限或更换输入设备'}`);
      stopLiveDictation();
    }
  };

  // Generate structured Meeting/Voice Summary & Timeline using the GLOBAL active AI provider
  const handleGenerateRichSummary = async () => {
    const raw = (transcript + (interimText ? ` ${interimText}` : '')).trim();
    if (!raw) {
      setErrorMsg('请先录音或粘贴文字内容，再生成 AI 纪要与时间轴。');
      return;
    }
    clearNotice();
    setGeneratingSummary(true);
    setAudioRightTab('summary');
    try {
      if (hasApiKey && activeProvider) {
        const reply = await callAIChat(
          activeProvider,
          [
            {
              role: 'system',
              content:
                '你是一位专业的会议与语音纪要助手。请严格输出如下 JSON（不要包含代码块标记之外的废话）：{"title":"简明标题","overview":"1-2句主题摘要","conclusions":["核心结论1","核心结论2","核心结论3"],"sections":[{"heading":"模块标题","bullets":["要点1","要点2"]}],"timeline":[{"time":"00:00","topic":"章节主题","text":"该段内容概括"}]}',
            },
            { role: 'user', content: raw.slice(0, 14000) },
          ],
          { temperature: 0.35 }
        );
        const jsonMatch = reply.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const mdLines: string[] = [
            `# ${parsed.title || '语音纪要'}`,
            parsed.overview ? `> ${parsed.overview}` : '',
            '## 核心结论',
            ...((parsed.conclusions || []) as string[]).map((c) => `- ${c}`),
            ...((parsed.sections || []) as Array<{ heading: string; bullets: string[] }>).flatMap((sec) => [
              `## ${sec.heading}`,
              ...(sec.bullets || []).map((b) => `- ${b}`),
            ]),
          ].filter(Boolean);
          setSummaryResult({
            title: parsed.title || '语音纪要',
            overview: parsed.overview || '',
            conclusions: Array.isArray(parsed.conclusions) ? parsed.conclusions : [],
            sections: Array.isArray(parsed.sections) ? parsed.sections : [],
            rawMarkdown: mdLines.join('\n'),
          });
          if (Array.isArray(parsed.timeline) && parsed.timeline.length > 0) {
            setTimelineItems(parsed.timeline);
          }
          setStatusMsg(`已通过全局 API（${activeProvider.name} · ${activeProvider.activeModel}）生成纪要与时间轴`);
          return;
        }
      }
      // Clean offline fallback if no API key configured
      const sentences = raw
        .split(/[。！？\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      const title = sentences[0]?.slice(0, 22) || '语音纪要';
      const conclusions = sentences.slice(0, 3);
      const rawMarkdown = `# ${title}\n## 核心要点\n${sentences.map((s) => `- ${s}`).join('\n')}`;
      setSummaryResult({
        title,
        overview: sentences.slice(0, 2).join('。'),
        conclusions,
        sections: [{ heading: '完整要点拆解', bullets: sentences }],
        rawMarkdown,
      });
      if (timelineItems.length === 0) {
        setTimelineItems(
          sentences.slice(0, 12).map((s, idx) => ({
            time: formatDuration(idx * 15),
            topic: `要点 ${idx + 1}`,
            text: s,
          }))
        );
      }
      setStatusMsg('已使用本地规则整理纪要（配置全局 API Key 可获得深度 AI 总结）');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setGeneratingSummary(false);
    }
  };

  const handlePickAudio = async () => {
    clearNotice();
    if (window.electronAPI?.pickMedia) {
      const res = await window.electronAPI.pickMedia('audio');
      if (res.ok && res.filePath && res.fileName) {
        setAudioFile({ path: res.filePath, name: res.fileName });
      }
    }
  };

  const handleTranscribeAudioFile = async () => {
    clearNotice();
    if (!audioFile) return;
    setBusy(true);
    try {
      if (asrEngine === 'whisper') {
        setStatusMsg(`正在用本地 faster-whisper（${asrSize}）转写 ${audioFile.name}…`);
        const res = await transcribeWithLocalWhisper({ filePath: audioFile.path });
        const text = (res.text || '').trim();
        if (!text) {
          setErrorMsg('本地引擎没有识别出文字，建议换 medium / large-v3 模型后重试。');
          return;
        }
        setTranscript(text);
        setStatusMsg(`本地转写完成（faster-whisper ${asrSize}）· 可继续编辑或总结为大纲`);
        return;
      }

      if (asrEngine === 'system') {
        setErrorMsg('系统内置识别只支持麦克风录音，音频文件请改用「本地模型」或「API」。');
        return;
      }

      if (!apiAsrUsable || !activeProvider || !window.electronAPI?.transcribeAudio) {
        setErrorMsg(apiBlockedReason());
        return;
      }
      setStatusMsg(`正在调用 ${activeProvider.name} · ${apiSpeechModel} 转写…`);
      const res = await window.electronAPI.transcribeAudio({
        baseUrl: normalizeBaseUrl(activeProvider.baseUrl),
        apiKey: activeProvider.apiKey,
        model: apiSpeechModel,
        filePath: audioFile.path,
        fileName: audioFile.name,
        protocol: speechCap?.protocol || 'openai-audio',
      });
      if (res.ok && res.text) {
        setTranscript(res.text);
        setStatusMsg('语音转文字完成，可继续编辑或一键总结为大纲');
      } else {
        setErrorMsg(res.error || '转写失败：该渠道可能不支持 /audio/transcriptions，请改用本地模型');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePickAudioBatch = async () => {
    clearNotice();
    if (!window.electronAPI?.pickAudioBatch) {
      setErrorMsg('请在桌面端应用中使用本地音乐批量解锁与格式转换功能。');
      return;
    }
    const res = await window.electronAPI.pickAudioBatch();
    if (res.ok && res.files && res.files.length > 0) {
      setBatchQueue((prev) => {
        const existing = new Set(prev.map((x) => x.path));
        const additions: AudioBatchItem[] = res.files!
          .filter((f) => !existing.has(f.path))
          .map((f) => ({
            id: createId(),
            path: f.path,
            name: f.name,
            ext: f.ext,
            size: f.size,
            status: 'pending',
          }));
        return [...prev, ...additions];
      });
      if (!audioFile && res.files[0]) {
        setAudioFile({ path: res.files[0].path, name: res.files[0].name });
      }
    }
  };

  const handleAudioDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverAudio(false);
    const dropped = Array.from(e.dataTransfer.files || []);
    const additions: AudioBatchItem[] = [];
    dropped.forEach((f) => {
      // Electron attaches .path to dropped File objects
      const filePath = (f as File & { path?: string }).path;
      if (!filePath) return;
      const extMatch = f.name.match(/\.[^.]+$/);
      const ext = extMatch ? extMatch[0].toLowerCase() : '';
      additions.push({
        id: createId(),
        path: filePath,
        name: f.name,
        ext,
        size: f.size,
        status: 'pending',
      });
    });
    if (additions.length > 0) {
      setBatchQueue((prev) => {
        const existing = new Set(prev.map((x) => x.path));
        return [...prev, ...additions.filter((a) => !existing.has(a.path))];
      });
      if (!audioFile) setAudioFile({ path: additions[0].path, name: additions[0].name });
    }
  };

  const processOneBatchItem = async (item: AudioBatchItem, outputDir?: string): Promise<boolean> => {
    if (!window.electronAPI?.unlockAndConvertAudio) return false;
    setBatchQueue((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, status: 'processing', message: '正在解锁/转换...' } : x))
    );
    const targetFmt = item.ext === '.lrc' ? (lrcTargetFmt === 'lrc' ? 'txt' : lrcTargetFmt) : audioTargetFmt;
    const effectiveDir = outputDir || localOutputDir || undefined;
    const res = await window.electronAPI.unlockAndConvertAudio({
      inputPath: item.path,
      targetFormat: targetFmt,
      outputDir: effectiveDir,
      saveDialog: !effectiveDir,
      extractLyrics,
      lrcFormat: lrcTargetFmt,
    });

    if (res.canceled) {
      setBatchQueue((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, status: 'pending', message: undefined } : x))
      );
      return false;
    }

    if (res.ok && res.needsClientWav && res.decodedBase64 && window.electronAPI.saveBase64File) {
      try {
        const wavB64 = await decodeBase64ToWavBase64(res.decodedBase64);
        const saved = await window.electronAPI.saveBase64File({
          filePath: res.filePath,
          base64: wavB64,
          ext: 'wav',
        });
        if (saved.ok) {
          setBatchQueue((prev) =>
            prev.map((x) =>
              x.id === item.id
                ? {
                    ...x,
                    status: 'done',
                    outputPath: saved.filePath,
                    meta: res.meta,
                    message: '已内置解码转 WAV',
                  }
                : x
            )
          );
          return true;
        }
      } catch (err) {
        setBatchQueue((prev) =>
          prev.map((x) =>
            x.id === item.id
              ? { ...x, status: 'error', message: `WAV 编码失败：${err instanceof Error ? err.message : String(err)}` }
              : x
          )
        );
        return false;
      }
    }

    if (res.ok) {
      if (res.lrcText) {
        setTranscript((prev) => (prev ? `${prev}\n\n---\n${res.lrcText}` : res.lrcText!));
      }
      setBatchQueue((prev) =>
        prev.map((x) =>
          x.id === item.id
            ? {
                ...x,
                status: 'done',
                outputPath: res.filePath,
                meta: res.meta,
                message:
                  item.ext === '.lrc'
                    ? `已转为 ${lrcTargetFmt.toUpperCase()} 并提取歌词`
                    : `已导出 ${
                        targetFmt === 'auto'
                          ? (res.detectedExt || 'AUDIO').toUpperCase()
                          : targetFmt.toUpperCase()
                      }${res.lyricsPath ? ' + 已提取歌词' : ''}`,
              }
            : x
        )
      );
      return true;
    }

    setBatchQueue((prev) =>
      prev.map((x) =>
        x.id === item.id ? { ...x, status: 'error', message: res.error || '转换失败' } : x
      )
    );
    return false;
  };

  const handleBatchConvertAll = async () => {
    clearNotice();
    if (batchQueue.length === 0 || !window.electronAPI?.pickOutputDir) return;
    let targetDir = localOutputDir;
    if (!targetDir) {
      const picked = onPickLocalOutputDir ? await onPickLocalOutputDir() : null;
      if (picked) {
        targetDir = picked;
      } else {
        const dirRes = await window.electronAPI.pickOutputDir('选择批量解锁与转换后的输出文件夹');
        if (!dirRes.ok || !dirRes.dir) return;
        targetDir = dirRes.dir;
      }
    }

    setBatchRunning(true);
    let okCount = 0;
    try {
      for (const item of batchQueue) {
        const ok = await processOneBatchItem(item, targetDir);
        if (ok) okCount++;
      }
      setStatusMsg(`批量处理完成：成功 ${okCount} / ${batchQueue.length} 个文件，已保存至 ${targetDir}`);
    } finally {
      setBatchRunning(false);
    }
  };

  const handleConvertAudio = async () => {
    clearNotice();
    if (!audioFile || !window.electronAPI?.unlockAndConvertAudio) return;
    setBusy(true);
    try {
      const extMatch = audioFile.name.match(/\.[^.]+$/);
      const ext = extMatch ? extMatch[0].toLowerCase() : '';
      const res = await window.electronAPI.unlockAndConvertAudio({
        inputPath: audioFile.path,
        targetFormat: ext === '.lrc' ? (lrcTargetFmt === 'lrc' ? 'txt' : lrcTargetFmt) : audioTargetFmt,
        outputDir: localOutputDir || undefined,
        saveDialog: !localOutputDir,
        extractLyrics,
        lrcFormat: lrcTargetFmt,
      });
      if (res.ok && res.needsClientWav && res.decodedBase64 && window.electronAPI.saveBase64File) {
        const wavB64 = await decodeBase64ToWavBase64(res.decodedBase64);
        const saved = await window.electronAPI.saveBase64File({
          filePath: res.filePath,
          base64: wavB64,
          ext: 'wav',
        });
        if (saved.ok) setStatusMsg(`已解锁并转换为 WAV：${saved.filePath}`);
        return;
      }
      if (res.ok && res.filePath) {
        if (res.lrcText) setTranscript(res.lrcText);
        setStatusMsg(`音频已成功解锁/转换并保存至：${res.filePath}`);
      } else if (!res.canceled) {
        setErrorMsg(res.error || '转换失败');
      }
    } finally {
      setBusy(false);
    }
  };

  // --- Image: Pick / Paste & Vision OCR ---
  const handlePickImage = async () => {
    clearNotice();
    if (window.electronAPI?.pickImage) {
      const res = await window.electronAPI.pickImage();
      if (res.ok && res.dataUrl) {
        setImgDataUrl(res.dataUrl);
        setImgName(res.fileName || '图片识别');
      }
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        setImgDataUrl(String(r.result || ''));
        setImgName(f.name);
      };
      r.readAsDataURL(f);
    };
    input.click();
  };

  const handleRecognizeImage = async () => {
    clearNotice();
    if (!imgDataUrl) return;
    if (!hasApiKey || !activeProvider) {
      setErrorMsg('图片识别需要配置支持多模态视觉的 API Key（如 GPT-4o / Gemini / Qwen-VL / Claude）。');
      return;
    }
    setBusy(true);
    try {
      const out = await callAIChat(
        activeProvider,
        [
          {
            role: 'user',
            content: [
              { type: 'text', text: imgInstruction.trim() || '请识别图片中的所有文字并整理成清晰的大纲' },
              { type: 'image_url', image_url: { url: imgDataUrl } },
            ],
          },
        ],
        { temperature: 0.3 }
      );
      setImgResult(out);
      setStatusMsg('图片识别完成');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  // --- Document: Extract & Format Convert ---
  const handlePickDocument = async () => {
    clearNotice();
    if (!window.electronAPI?.pickAndExtractDoc) {
      setErrorMsg('请在桌面端中使用本地 Word / PDF 文档提取功能。');
      return;
    }
    setBusy(true);
    try {
      const res = await window.electronAPI.pickAndExtractDoc();
      if (res.ok && res.fileName) {
        setDocInfo({ name: res.fileName, ext: res.ext || '', text: res.text || '' });
        if (res.warning) {
          setErrorMsg(res.warning);
        } else {
          setStatusMsg(`已提取「${res.fileName}」，共 ${(res.text || '').length} 字`);
        }
      } else if (!res.canceled) {
        setErrorMsg(res.error || '读取文档失败');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConvertDoc = async (target: 'word' | 'pdf' | 'md' | 'html' | 'png') => {
    clearNotice();
    if (!docInfo || !docInfo.text.trim()) return;
    const baseName = docInfo.name.replace(/\.[^.]+$/, '') || 'suiji-converted';
    const parsed = parseMarkdown(docInfo.text, baseName);
    const fakeDoc: DocumentItem = {
      id: createId(),
      title: parsed.title || baseName,
      folderId: null,
      nodes: parsed.nodes,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setBusy(true);
    try {
      if (target === 'pdf' && window.electronAPI?.exportPdf) {
        const res = await window.electronAPI.exportPdf({ defaultName: `${baseName}.pdf`, html: exportToHtml(fakeDoc) });
        if (res.ok) setStatusMsg(`已转换保存为 PDF：${res.filePath}`);
      } else if (target === 'png' && window.electronAPI?.exportPng) {
        const res = await window.electronAPI.exportPng({ defaultName: `${baseName}.png`, html: exportToHtml(fakeDoc, { cardMode: true }) });
        if (res.ok) setStatusMsg(`已转换保存为 PNG 长图：${res.filePath}`);
      } else if (localOutputDir && window.electronAPI?.saveToLocalDir) {
        const content =
          target === 'word'
            ? exportToWord(fakeDoc)
            : target === 'html'
            ? exportToHtml(fakeDoc)
            : exportToMarkdown(fakeDoc);
        const ext = target === 'word' ? 'doc' : target;
        const res = await window.electronAPI.saveToLocalDir({
          dir: localOutputDir,
          fileName: `${baseName}.${ext}`,
          content,
        });
        if (res.ok) setStatusMsg(`已直接导出到电脑目录：${res.filePath}`);
      } else if (window.electronAPI?.exportFile) {
        const content =
          target === 'word'
            ? exportToWord(fakeDoc)
            : target === 'html'
            ? exportToHtml(fakeDoc)
            : exportToMarkdown(fakeDoc);
        const ext = target === 'word' ? 'doc' : target;
        const res = await window.electronAPI.exportFile({
          defaultName: `${baseName}.${ext}`,
          filters: [{ name: `${ext.toUpperCase()} 文件`, extensions: [ext] }],
          content,
        });
        if (res.ok) setStatusMsg(`已转换保存为 ${ext.toUpperCase()}：${res.filePath}`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. AUDIO TAB: Split Studio (Left: Mic/Waveform/Upload, Right: 纪要 / 时间轴 / 逐字稿) + Batch Unlock */}
      {tab === 'audio' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            {/* Left Column: Mic Dictation + Local File Upload */}
            <div className="lg:col-span-5 space-y-3">
              {/* Live Voice Dictation with Mic Selector, Language, Real-time Waveform & Duration */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">实时麦克风听写</span>
                  <span className="text-[11px] font-mono tabular-nums px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                    {recording ? `● ${formatDuration(recordSeconds)}` : formatDuration(recordSeconds)}
                  </span>
                </div>

                {/* System Microphone + Language Selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <div className="flex items-center gap-1">
                    <select
                      value={selectedMicId}
                      disabled={recording}
                      onChange={(e) => setSelectedMicId(e.target.value)}
                      title="选择系统麦克风设备"
                      className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-slate-700 dark:text-slate-200 outline-none disabled:opacity-50"
                    >
                      <option value="">系统默认麦克风</option>
                      {micDevices.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `麦克风设备 ${idx + 1}`}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={recording}
                      onClick={() => void loadMicDevices()}
                      title="刷新系统麦克风列表"
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 disabled:opacity-50"
                    >
                      <RefreshCw className="size-3" />
                    </button>
                  </div>

                  <select
                    value={speechLang}
                    disabled={recording}
                    onChange={(e) => setSpeechLang(e.target.value)}
                    title="切换语音识别语言"
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] text-slate-700 dark:text-slate-200 outline-none disabled:opacity-50"
                  >
                    {SPEECH_LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 转写引擎：本地模型 / 系统识别 / 渠道 API */}
                <div className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[10px] text-slate-400 mr-0.5">转写引擎</span>
                    {(
                      [
                        { id: 'whisper', label: '本地模型' },
                        { id: 'system', label: '系统识别' },
                        { id: 'api', label: 'API' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={recording}
                        onClick={() => changeAsrEngine(opt.id)}
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition disabled:opacity-50 ${
                          asrEngine === opt.id
                            ? 'bg-[var(--ui-accent)] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    {asrEngine === 'whisper' && (
                      <select
                        value={asrSize}
                        disabled={recording || asrSettingUp}
                        onChange={(e) => changeAsrSize(e.target.value as AsrModelSize)}
                        title="本地模型规格：越大越准也越慢"
                        className="ml-auto rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[10px] outline-none disabled:opacity-50"
                      >
                        {ASR_MODEL_SIZES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {asrEngine === 'whisper' && (
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400 break-all">
                        <Cpu className="inline size-3 mr-1 -mt-0.5" />
                        {asrLocalHint}
                      </div>
                      <button
                        type="button"
                        disabled={asrSettingUp}
                        onClick={() => void handleAsrSetup()}
                        className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-1.5 py-0.5 text-[10px] font-medium hover:bg-[var(--ui-accent-hover)] disabled:opacity-50"
                      >
                        {asrSettingUp ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Download className="size-3" />
                        )}
                        {asrStatus?.modelReady ? '重新检查' : '下载本地模型'}
                      </button>
                    </div>
                  )}

                  {asrEngine === 'api' && (
                    <div
                      className={`text-[10px] leading-relaxed break-all ${
                        apiAsrUsable ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {apiAsrUsable
                        ? `将调用 ${activeProvider?.name} · ${apiSpeechModel}（需联网并消耗该渠道额度）`
                        : apiBlockedReason()}
                    </div>
                  )}

                  {asrEngine === 'system' && (
                    <div className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
                      Windows 自带离线识别，无需下载；识别准确率与是否安装中文语音语言包有关。
                    </div>
                  )}

                  {asrProgress && (
                    <div className="text-[10px] text-[var(--ui-accent-text)]">
                      {asrProgress.message}
                      {typeof asrProgress.percent === 'number' ? ` · ${asrProgress.percent}%` : ''}
                    </div>
                  )}
                </div>

                {/* Real-time Audio Waveform Canvas */}
                <div className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 flex items-center gap-2">
                  <canvas
                    ref={waveCanvasRef}
                    width={260}
                    height={32}
                    className="w-full h-8 block"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void toggleLiveDictation()}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      recording
                        ? 'bg-rose-600 text-white hover:bg-rose-700'
                        : 'bg-[var(--ui-accent)] text-white hover:opacity-90'
                    }`}
                  >
                    {recording ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
                    {recording ? '停止录音' : '开始语音听写'}
                  </button>
                  {recordedBlob && !recording && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void transcribeRecordedBlob(recordedBlob)}
                        title="使用内置离线语音引擎（或全局 API）将录音转为文字"
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] px-2.5 py-1.5 text-[11px] font-medium hover:bg-[var(--ui-accent-hover)] disabled:opacity-40"
                      >
                        {busy ? <Loader2 className="size-3 animate-spin" /> : <Wand2 className="size-3" />}
                        转文字
                      </button>
                      <button
                        type="button"
                        onClick={() => void exportRecordedAudio()}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                      >
                        <Download className="size-3" /> 保存录音
                      </button>
                    </>
                  )}
                </div>

                <div className="text-[10px] text-slate-400">
                  纪要引擎：
                  {hasApiKey && activeProvider
                    ? `${activeProvider.name} · ${activeProvider.activeModel}`
                    : '未配置（可在上方「多 API 管理」添加）'}
                  {' · '}转写引擎：
                  {asrEngine === 'whisper'
                    ? `本地 faster-whisper ${asrSize}`
                    : asrEngine === 'system'
                    ? 'Windows 系统识别'
                    : activeProvider
                    ? `${activeProvider.name}${apiAsrUsable ? '' : '（不支持语音转写）'}`
                    : '未配置'}
                </div>

                {recordedUrl && !recording && (
                  <audio controls src={recordedUrl} className="w-full h-8" />
                )}
              </div>

              {/* Audio File Upload: Transcribe & Format Convert */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">本地音频转文字（本地引擎 / API）</span>
                  <Music className="size-3.5 text-slate-400" />
                </div>
                <div className="text-[10px] text-slate-400">
                  当前使用：
                  {asrEngine === 'whisper'
                    ? `本地 faster-whisper ${asrSize}${asrStatus?.modelReady ? '' : '（模型未下载）'}`
                    : asrEngine === 'system'
                    ? 'Windows 系统识别（仅支持麦克风录音，文件请切换引擎）'
                    : apiAsrUsable
                    ? `${activeProvider?.name} · ${apiSpeechModel}`
                    : '未选择可用的转写方式'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePickAudio()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                  >
                    <Upload className="size-3.5" /> {audioFile ? '更换音频' : '选择本地音频'}
                  </button>
                  {audioFile && (
                    <span className="text-[11px] text-slate-500 truncate flex-1">{audioFile.name}</span>
                  )}
                </div>

                {audioFile && (
                  <div className="space-y-2 pt-1 border-t border-slate-200/70 dark:border-slate-700">
                    <div className="flex items-center gap-1.5">
                      {asrEngine === 'api' && (
                        <input
                          value={whisperModel}
                          onChange={(e) => setWhisperModel(e.target.value)}
                          placeholder={`转写模型（默认 ${speechCap?.model || 'whisper-1'}）`}
                          className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] outline-none"
                        />
                      )}
                      <button
                        type="button"
                        disabled={busy || (asrEngine === 'whisper' && !asrStatus?.modelReady)}
                        title={
                          asrEngine === 'whisper' && !asrStatus?.modelReady
                            ? '本地模型还没下载，请先点上方的「下载本地模型」'
                            : '把选中的音频转成文字'
                        }
                        onClick={() => void handleTranscribeAudioFile()}
                        className="rounded-lg bg-[var(--ui-accent)] text-white px-2.5 py-1 text-[11px] font-medium disabled:opacity-40 shrink-0"
                      >
                        {asrEngine === 'whisper' ? '本地转文字' : '转文字'}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">单文件转存</span>
                      <select
                        value={audioTargetFmt}
                        onChange={(e) => setAudioTargetFmt(e.target.value as typeof audioTargetFmt)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] outline-none"
                      >
                        <option value="mp3">MP3</option>
                        <option value="wav">WAV</option>
                        <option value="auto">原格式直出</option>
                        <option value="flac">FLAC</option>
                        <option value="m4a">M4A</option>
                        <option value="ogg">OGG</option>
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleConvertAudio()}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <Download className="size-3" /> 转换并保存
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Live 3-Tab Transcript / Timeline / AI Summary Studio */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-col min-h-[340px] overflow-hidden">
              {/* Top 3-Tab Header */}
              <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
                  {(
                    [
                      { id: 'summary', label: '纪要' },
                      { id: 'timeline', label: '时间轴' },
                      { id: 'transcript', label: '逐字稿' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setAudioRightTab(t.id)}
                      className={`px-3 py-1 rounded-md font-medium transition ${
                        audioRightTab === t.id
                          ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] shadow-xs'
                          : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={generatingSummary || (!transcript.trim() && !interimText.trim())}
                    onClick={() => void handleGenerateRichSummary()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] hover:bg-[var(--ui-accent-hover)] px-2.5 py-1 text-[11px] font-medium disabled:opacity-40 transition"
                  >
                    {generatingSummary ? <Loader2 className="size-3 animate-spin" /> : <Wand2 className="size-3" />}
                    AI 生成纪要
                  </button>
                  <button
                    type="button"
                    disabled={!transcript.trim() && !summaryResult}
                    onClick={() => {
                      const md = summaryResult?.rawMarkdown || transcript;
                      const parsed = parseMarkdown(
                        md,
                        summaryResult?.title || audioFile?.name.replace(/\.[^.]+$/, '') || '语音纪要'
                      );
                      createDocument(parsed.title, targetFolderId || null, {
                        nodes: parsed.nodes,
                        category: targetCategory || 'AI 创作',
                      });
                      setStatusMsg('已将纪要/逐字稿保存为大纲文档');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white hover:opacity-90 px-2.5 py-1 text-[11px] font-medium disabled:opacity-40 transition"
                  >
                    <Check className="size-3" /> 存入大纲
                  </button>
                </div>
              </div>

              {/* Right Tab Body */}
              <div className="flex-1 p-4 overflow-y-auto max-h-[380px] space-y-3 text-xs">
                {audioRightTab === 'transcript' && (
                  <div className="space-y-2 h-full flex flex-col">
                    {/* Transcript Actions Bar: Typo Check + Write to Active Doc + New Doc + Copy */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={proofreading || !transcript.trim()}
                        onClick={() => void handleProofreadTranscript()}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] hover:bg-[var(--ui-accent-hover)] px-2.5 py-1 text-[11px] font-medium disabled:opacity-40 transition"
                      >
                        {proofreading ? <Loader2 className="size-3 animate-spin" /> : <Wand2 className="size-3" />}
                        错别字检查与纠错
                      </button>
                      {prevTranscriptBeforeProofread !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            setTranscript(prevTranscriptBeforeProofread);
                            setPrevTranscriptBeforeProofread(null);
                            setProofreadDiffs([]);
                            setStatusMsg('已撤销错别字纠错');
                          }}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          撤销纠错
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!transcript.trim()}
                        onClick={handleAppendTranscriptToActiveDoc}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 disabled:opacity-40 transition"
                      >
                        <FileText className="size-3" /> 追加写入当前文档
                      </button>
                      <button
                        type="button"
                        disabled={!transcript.trim()}
                        onClick={() => {
                          void navigator.clipboard.writeText(transcript);
                          setStatusMsg('已复制逐字稿到剪贴板');
                        }}
                        className="ml-auto rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                      >
                        复制全文
                      </button>
                    </div>

                    {proofreadDiffs.length > 0 && (
                      <div className="rounded-lg border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-2.5 py-1.5 text-[11px] text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold shrink-0">已修正 {proofreadDiffs.length} 处：</span>
                        {proofreadDiffs.slice(0, 8).map((d, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 rounded bg-white/80 dark:bg-slate-900/70 px-1.5 py-0.5 text-[10px]"
                          >
                            <span className="line-through opacity-60">{d.wrong}</span>
                            <span>→</span>
                            <span className="font-semibold">{d.right}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {recording && interimText && (
                      <div className="rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] px-3 py-1.5 text-[11px] text-[var(--ui-accent-text)]">
                        正在识别：{interimText}
                      </div>
                    )}
                    <textarea
                      rows={9}
                      value={transcript}
                      onChange={(e) => setTranscript(e.target.value)}
                      placeholder="点击左侧「开始语音听写」后，内置离线中文语音引擎会实时把你说的话转成逐字稿显示在这里；识别完可一键「错别字检查」「追加写入当前文档」或「AI 生成纪要」..."
                      className="w-full flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 p-3 text-xs leading-relaxed text-slate-800 dark:text-slate-100 outline-none focus:border-[var(--ui-accent)] focus:bg-white dark:focus:bg-slate-900"
                    />
                  </div>
                )}

                {audioRightTab === 'timeline' && (
                  <div className="space-y-2.5">
                    {timelineItems.length === 0 ? (
                      <div className="py-12 text-center text-slate-400">
                        暂无时间轴片段。开始语音听写，或在有逐字稿后点击右上角「AI 生成纪要」自动按时间分段。
                      </div>
                    ) : (
                      timelineItems.map((seg, i) => (
                        <div key={i} className="flex items-start gap-3">
                          <span className="shrink-0 font-mono text-[10px] px-2 py-0.5 rounded-full bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)] mt-0.5">
                            {seg.time}
                          </span>
                          <div className="flex-1 min-w-0 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2">
                            <div className="font-semibold text-slate-800 dark:text-slate-100">{seg.topic}</div>
                            <div className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">{seg.text}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {audioRightTab === 'summary' && (
                  <div className="space-y-3">
                    {!summaryResult ? (
                      <div className="py-12 text-center text-slate-400 space-y-2">
                        <div>还没有生成纪要</div>
                        <button
                          type="button"
                          disabled={generatingSummary || !transcript.trim()}
                          onClick={() => void handleGenerateRichSummary()}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--ui-accent)] text-white px-3.5 py-1.5 text-xs font-medium hover:opacity-90 disabled:opacity-40"
                        >
                          <Wand2 className="size-3.5" /> 使用全局 API 生成结构化纪要
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                            {summaryResult.title}
                          </h3>
                          {summaryResult.overview && (
                            <p className="mt-1 text-slate-500 dark:text-slate-400 leading-relaxed">
                              主题摘要：{summaryResult.overview}
                            </p>
                          )}
                        </div>
                        {summaryResult.conclusions.length > 0 && (
                          <div className="rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] p-3.5 space-y-1.5">
                            <div className="font-semibold text-[var(--ui-accent-text)]">核心结论</div>
                            <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-200">
                              {summaryResult.conclusions.map((c, idx) => (
                                <li key={idx}>{c}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {summaryResult.sections.map((sec, idx) => (
                          <div key={idx} className="space-y-1">
                            <div className="font-semibold text-slate-800 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-1">
                              {sec.heading}
                            </div>
                            <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                              {sec.bullets.map((b, bi) => (
                                <li key={bi}>{b}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Local Batch Music Unlock & Format Conversion Studio (NCM / QMC / UC / KWM / LRC -> MP3 / WAV) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverAudio(true);
            }}
            onDragLeave={() => setDragOverAudio(false)}
            onDrop={handleAudioDrop}
            className={`rounded-xl border p-4 space-y-3 transition-colors ${
              dragOverAudio
                ? 'border-[#5a7d9e] bg-[#eef3f8]/80 dark:bg-slate-800'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-lg bg-[#eef3f8] dark:bg-slate-700 text-[#4c6b8a] dark:text-slate-200 flex items-center justify-center">
                  <Unlock className="size-3.5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    音乐批量解锁与格式转换（纯本地处理）
                  </div>
                  <div className="text-[10px] text-slate-400">
                    支持网易云 .ncm / .uc、QQ .qmc*、酷我 .kwm、歌词 .lrc 及常见音频批量转 MP3 / WAV / FLAC
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] text-slate-400">音频导出：</span>
                <select
                  value={audioTargetFmt}
                  onChange={(e) => setAudioTargetFmt(e.target.value as typeof audioTargetFmt)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] outline-none"
                >
                  <option value="mp3">MP3（通用）</option>
                  <option value="wav">WAV（无损PCM）</option>
                  <option value="auto">原格式无损直出</option>
                  <option value="flac">FLAC</option>
                  <option value="m4a">M4A</option>
                  <option value="ogg">OGG</option>
                </select>
                <span className="text-[11px] text-slate-400 ml-1">歌词格式：</span>
                <select
                  value={lrcTargetFmt}
                  onChange={(e) => setLrcTargetFmt(e.target.value as 'txt' | 'srt' | 'lrc')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] outline-none"
                >
                  <option value="txt">纯文本 (.txt)</option>
                  <option value="srt">字幕 (.srt)</option>
                  <option value="lrc">原歌词 (.lrc)</option>
                </select>
                <label className="inline-flex items-center gap-1 ml-1 cursor-pointer select-none text-[11px] text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={extractLyrics}
                    onChange={(e) => setExtractLyrics(e.target.checked)}
                    className="rounded accent-[var(--ui-accent)]"
                  />
                  <span>同时提取歌词</span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={batchRunning}
                onClick={() => void handlePickAudioBatch()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
              >
                <Upload className="size-3.5" /> 添加多个文件（或拖拽到此处）
              </button>

              {onPickLocalOutputDir && (
                <button
                  type="button"
                  disabled={batchRunning}
                  onClick={() => void onPickLocalOutputDir()}
                  title={localOutputDir || '选择批量导出的本地文件夹'}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 max-w-[240px]"
                >
                  <FolderOutput className="size-3.5 text-[var(--ui-accent)] shrink-0" />
                  <span className="truncate">
                    {localOutputDir ? `导出至：${localOutputDir}` : '选择导出文件夹'}
                  </span>
                </button>
              )}

              {batchQueue.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={() => void handleBatchConvertAll()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#eef3f0] dark:bg-[#222d27] border border-[#dce6e0] dark:border-[#304038] text-[#4c6b5a] dark:text-[#a6c4b3] px-3 py-1.5 text-xs font-medium hover:bg-[#e3ece7] disabled:opacity-40"
                  >
                    {batchRunning ? <Loader2 className="size-3.5 animate-spin" /> : <FolderOutput className="size-3.5" />}
                    一键批量解锁并保存到文件夹 ({batchQueue.length})
                  </button>
                  <button
                    type="button"
                    disabled={batchRunning}
                    onClick={() => setBatchQueue([])}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Trash2 className="size-3" /> 清空列表
                  </button>
                </>
              )}
            </div>

            {batchQueue.length > 0 && (
              <div className="max-h-52 overflow-y-auto divide-y divide-slate-200/60 dark:divide-slate-700/60 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900">
                {batchQueue.map((item) => (
                  <div key={item.id} className="flex items-center gap-2.5 px-3 py-2 text-xs">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono uppercase text-slate-500 shrink-0">
                      {item.ext.replace('.', '') || 'file'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="truncate font-medium text-slate-700 dark:text-slate-200">
                        {item.meta?.title ? `${item.meta.artist ? `${item.meta.artist} - ` : ''}${item.meta.title}` : item.name}
                      </div>
                      {item.message && (
                        <div
                          className={`text-[10px] truncate ${
                            item.status === 'error'
                              ? 'text-[#b05a5a] dark:text-red-400'
                              : item.status === 'done'
                              ? 'text-[#4c6b5a] dark:text-[#98bfa8]'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.message}
                        </div>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] shrink-0 ${
                        item.status === 'done'
                          ? 'bg-[#edf4f0] dark:bg-[#223029] text-[#4c6b5a] dark:text-[#a6c4b3]'
                          : item.status === 'error'
                          ? 'bg-[#f7ecec] dark:bg-red-950/50 text-[#b05a5a] dark:text-red-300'
                          : item.status === 'processing'
                          ? 'bg-[#eef3f8] dark:bg-slate-800 text-[#4c6b8a]'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                      }`}
                    >
                      {item.status === 'done'
                        ? '已完成'
                        : item.status === 'error'
                        ? '失败'
                        : item.status === 'processing'
                        ? '处理中'
                        : '待转换'}
                    </span>
                    <button
                      type="button"
                      disabled={batchRunning}
                      onClick={() => void processOneBatchItem(item)}
                      title="单独转换并另存为"
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      <Download className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={batchRunning}
                      onClick={() => setBatchQueue((prev) => prev.filter((x) => x.id !== item.id))}
                      title="移除"
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <textarea
            rows={5}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="语音识别结果或手动粘贴的会议逐字稿将显示在这里，可一键总结并转为结构化大纲文档..."
            className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3.5 text-sm leading-relaxed text-slate-800 dark:text-slate-100 outline-none focus:border-slate-400 focus:bg-white dark:focus:bg-slate-800"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={!transcript.trim() || busy}
              onClick={() => {
                const parsed = parseMarkdown(transcript, audioFile?.name.replace(/\.[^.]+$/, '') || '语音记录');
                createDocument(parsed.title, targetFolderId || null, {
                  nodes: parsed.nodes,
                  category: targetCategory || 'AI 创作',
                });
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              直接存为文档
            </button>
            <button
              type="button"
              disabled={!transcript.trim() || busy}
              onClick={() => void summarizeToDocument(transcript, audioFile?.name.replace(/\.[^.]+$/, '') || '语音总结大纲')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700 dark:bg-slate-200 text-white dark:text-slate-900 px-4 py-2 text-xs font-medium hover:opacity-90 disabled:opacity-40"
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Wand2 className="size-3.5" />}
              总结并生成大纲文档
            </button>
          </div>
        </div>
      )}

      {/* 2. IMAGE OCR / VISION & FORMAT CONVERSION TAB */}
      {tab === 'image' && (
        <div className="space-y-4">
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1 text-xs">
            <button
              type="button"
              onClick={() => setImgSubTab('ocr')}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                imgSubTab === 'ocr'
                  ? 'bg-white dark:bg-slate-900 text-[var(--ui-accent-text)] shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              AI 识图转大纲
            </button>
            <button
              type="button"
              onClick={() => setImgSubTab('compress')}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                imgSubTab === 'compress'
                  ? 'bg-white dark:bg-slate-900 text-[var(--ui-accent-text)] shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              图片格式转换与无损压缩
            </button>
          </div>

          {imgSubTab === 'compress' ? (
            <ImageConvertCompressPanel />
          ) : (
        <div
          className="space-y-4"
          onPaste={(e) => {
            const item = Array.from(e.clipboardData.items).find((it) => it.type.startsWith('image/'));
            if (!item) return;
            const f = item.getAsFile();
            if (!f) return;
            const r = new FileReader();
            r.onload = () => {
              setImgDataUrl(String(r.result || ''));
              setImgName('粘贴的图片');
            };
            r.readAsDataURL(f);
          }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handlePickImage()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <ImageIcon className="size-3.5" /> {imgDataUrl ? '更换图片' : '选择图片 / Ctrl+V 粘贴'}
            </button>
            <input
              value={imgInstruction}
              onChange={(e) => setImgInstruction(e.target.value)}
              placeholder="输入识别要求（如：提取文字、拆解画面构图与配色、转成表格大纲）..."
              className="flex-1 min-w-[220px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs outline-none focus:border-slate-400"
            />
            <button
              type="button"
              disabled={!imgDataUrl || busy}
              onClick={() => void handleRecognizeImage()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700 dark:bg-slate-200 text-white dark:text-slate-900 px-4 py-2 text-xs font-medium hover:opacity-90 disabled:opacity-40"
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Wand2 className="size-3.5" />}
              开始识别
            </button>
          </div>

          {imgDataUrl && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-3 flex items-center justify-center max-h-64 overflow-hidden">
                <img src={imgDataUrl} alt={imgName} className="max-h-56 max-w-full object-contain rounded-lg" />
              </div>
              <textarea
                rows={8}
                value={imgResult}
                onChange={(e) => setImgResult(e.target.value)}
                placeholder="识别出的文字与结构大纲会显示在这里..."
                className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 text-xs leading-relaxed text-slate-800 dark:text-slate-100 outline-none focus:border-slate-400"
              />
            </div>
          )}

          {imgResult.trim() && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {localOutputDir && window.electronAPI?.saveToLocalDir && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const base = (imgName || '图片识别结果').replace(/\.[^.]+$/, '');
                    const saved = await window.electronAPI!.saveToLocalDir!({
                      dir: localOutputDir,
                      fileName: `${base}.md`,
                      content: imgResult,
                    });
                    if (saved.ok) setStatusMsg(`识别结果已导出到电脑目录：${saved.filePath}`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <FolderOutput className="size-3.5" /> 导出文本到电脑目录
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const parsed = parseMarkdown(imgResult, imgName.replace(/\.[^.]+$/, '') || '图片识别笔记');
                  createDocument(parsed.title, targetFolderId || null, {
                    nodes: [createNode('识别原图', { image: imgDataUrl || undefined }), ...parsed.nodes],
                    category: targetCategory || 'AI 创作',
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700 dark:bg-slate-200 text-white dark:text-slate-900 px-4 py-2 text-xs font-medium hover:opacity-90"
              >
                <Check className="size-3.5" /> 导入为大纲文档（含原图）
              </button>
            </div>
          )}
        </div>
          )}
        </div>
      )}

      {/* 3. DOCUMENT EXTRACT & FORMAT CONVERSION TAB */}
      {tab === 'doc' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center shrink-0">
                <FileText className="size-4 text-slate-500" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {docInfo ? docInfo.name : '支持提取 Word (.docx/.doc)、PDF、Markdown、TXT、HTML'}
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  {docInfo ? `已提取 ${docInfo.text.length} 字 · 可一键总结为大纲或互转 Word / PDF / PNG / Markdown` : '纯本地解析提取，不上传隐私文件'}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePickDocument()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700 dark:bg-slate-200 text-white dark:text-slate-900 px-3.5 py-2 text-xs font-medium hover:opacity-90 disabled:opacity-40"
            >
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <FileUp className="size-3.5" />}
              {docInfo ? '重新选择文档' : '选择文档提取'}
            </button>
          </div>

          {docInfo && (
            <>
              <textarea
                rows={7}
                value={docInfo.text}
                onChange={(e) => setDocInfo({ ...docInfo, text: e.target.value })}
                placeholder="提取出的正文内容..."
                className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3.5 text-xs leading-relaxed text-slate-800 dark:text-slate-100 outline-none focus:border-slate-400"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400 mr-1">格式转换导出：</span>
                  {(
                    [
                      { id: 'word', label: '转 Word' },
                      { id: 'pdf', label: '转 PDF' },
                      { id: 'png', label: '转 PNG 长图' },
                      { id: 'md', label: '转 Markdown' },
                      { id: 'html', label: '转 HTML' },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      disabled={busy || !docInfo.text.trim()}
                      onClick={() => void handleConvertDoc(btn.id)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || !docInfo.text.trim()}
                    onClick={() => {
                      const base = docInfo.name.replace(/\.[^.]+$/, '');
                      const parsed = parseMarkdown(docInfo.text, base);
                      createDocument(parsed.title || base, targetFolderId || null, {
                        nodes: parsed.nodes,
                        category: targetCategory || '学习笔记',
                      });
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    直接导入为大纲
                  </button>
                  <button
                    type="button"
                    disabled={busy || !docInfo.text.trim()}
                    onClick={() => void summarizeToDocument(docInfo.text, docInfo.name.replace(/\.[^.]+$/, ''))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700 dark:bg-slate-200 text-white dark:text-slate-900 px-3.5 py-1.5 text-xs font-medium hover:opacity-90 disabled:opacity-40"
                  >
                    {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Wand2 className="size-3.5" />}
                    AI 总结成大纲
                  </button>
                </div>
              </div>
            </>
          )}
          {/* Drag-and-Drop Batch Document Format Converter Studio (Word <-> PDF <-> Markdown <-> HTML <-> TXT) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverDocConv(true);
            }}
            onDragLeave={() => setDragOverDocConv(false)}
            onDrop={handleDocConvertDrop}
            className={`rounded-xl border p-4 space-y-3 transition-colors ${
              dragOverDocConv
                ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)]'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-lg bg-[var(--ui-accent-soft)] border border-[var(--ui-accent-border)] text-[var(--ui-accent)] flex items-center justify-center shrink-0">
                  <FileUp className="size-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    文档格式批量互转（Word / PDF / Markdown / HTML / TXT）
                  </div>
                  <div className="text-[11px] text-slate-400">
                    直接拖入一个或多个文档到此区域，选择目标格式与电脑输出文件夹即可离线转换
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-[11px] text-slate-400">转换为：</span>
                <select
                  value={docTargetFmt}
                  onChange={(e) => setDocTargetFmt(e.target.value as typeof docTargetFmt)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 outline-none"
                >
                  <option value="pdf">PDF 文档 (.pdf)</option>
                  <option value="doc">Word 文档 (.doc)</option>
                  <option value="md">Markdown (.md)</option>
                  <option value="html">HTML 网页 (.html)</option>
                  <option value="txt">纯文本 (.txt)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={docConvertRunning}
                onClick={() => void handlePickDocBatch()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
              >
                <Upload className="size-3.5" /> 添加文档（或直接拖拽到此处）
              </button>

              {onPickLocalOutputDir && (
                <button
                  type="button"
                  disabled={docConvertRunning}
                  onClick={() => void onPickLocalOutputDir()}
                  title={localOutputDir || '选择转换后的电脑输出位置'}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 max-w-[260px]"
                >
                  <FolderOutput className="size-3.5 text-[var(--ui-accent)] shrink-0" />
                  <span className="truncate">
                    {localOutputDir ? `输出至：${localOutputDir}` : '选择输出文件夹'}
                  </span>
                </button>
              )}

              {docConvertQueue.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={docConvertRunning}
                    onClick={() => void handleConvertDocBatchAll()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ui-accent)] text-white px-3.5 py-1.5 text-xs font-medium hover:opacity-90 disabled:opacity-40"
                  >
                    {docConvertRunning ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Download className="size-3.5" />
                    )}
                    一键转换并输出 ({docConvertQueue.length})
                  </button>
                  <button
                    type="button"
                    disabled={docConvertRunning}
                    onClick={() => setDocConvertQueue([])}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Trash2 className="size-3" /> 清空列表
                  </button>
                </>
              )}
            </div>

            {docConvertQueue.length > 0 && (
              <div className="max-h-52 overflow-y-auto divide-y divide-slate-200/60 dark:divide-slate-700/60 rounded-xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900">
                {docConvertQueue.map((item) => (
                  <div key={item.id} className="flex items-center gap-2.5 px-3 py-2 text-xs">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono uppercase text-slate-500 shrink-0">
                      {item.ext.replace('.', '') || 'doc'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="truncate font-medium text-slate-700 dark:text-slate-200">{item.name}</div>
                      {item.message && (
                        <div
                          className={`text-[10px] truncate ${
                            item.status === 'error'
                              ? 'text-[#b05a5a] dark:text-red-400'
                              : item.status === 'done'
                              ? 'text-[#4c6b5a] dark:text-[#98bfa8]'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.message}
                        </div>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] shrink-0 ${
                        item.status === 'done'
                          ? 'bg-[#edf4f0] dark:bg-[#223029] text-[#4c6b5a] dark:text-[#a6c4b3]'
                          : item.status === 'error'
                          ? 'bg-[#f7ecec] dark:bg-red-950/50 text-[#b05a5a] dark:text-red-300'
                          : item.status === 'processing'
                          ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                      }`}
                    >
                      {item.status === 'done'
                        ? '已完成'
                        : item.status === 'error'
                        ? '失败'
                        : item.status === 'processing'
                        ? '转换中'
                        : `→ ${docTargetFmt.toUpperCase()}`}
                    </span>
                    <button
                      type="button"
                      disabled={docConvertRunning}
                      onClick={() => setDocConvertQueue((prev) => prev.filter((x) => x.id !== item.id))}
                      title="移除"
                      className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-xs text-red-600 dark:text-red-300">
          {errorMsg}
        </div>
      )}
    </div>
  );
};
