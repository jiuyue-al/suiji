import React, { useEffect, useState } from 'react';
import { ExternalLink, X, Music, Video, Globe, Bookmark, Volume2, Loader2, AlertCircle } from 'lucide-react';
import { MediaEmbed } from '../types';

interface MediaEmbedCardProps {
  embed: MediaEmbed;
  onRemove?: () => void;
  compact?: boolean;
}

function extractNeteaseSongId(url: string): string | null {
  const m = url.match(/[?&]id=(\d+)/);
  return m ? m[1] : null;
}

export const MediaEmbedCard: React.FC<MediaEmbedCardProps> = ({ embed, onRemove, compact }) => {
  const isNeteaseSong =
    embed.type === 'netease-music' &&
    /music\.163\.com/i.test(embed.embedUrl || embed.url) &&
    !embed.embedUrl?.includes('type=0');
  const neteaseSongId = isNeteaseSong ? extractNeteaseSongId(embed.embedUrl || embed.url) : null;

  // Prefer native HTML5 direct player for NetEase songs so Electron never gets stuck at 00:00!
  const [useIframeFallback, setUseIframeFallback] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolvedInfo, setResolvedInfo] = useState<{
    audioUrl?: string;
    title?: string;
    artist?: string;
    cover?: string;
    error?: string;
  } | null>(null);
  const [audioFailed, setAudioFailed] = useState(false);

  useEffect(() => {
    if (!neteaseSongId) return;
    let cancelled = false;
    setResolving(true);
    setAudioFailed(false);

    const resolve = async () => {
      try {
        if (window.electronAPI?.resolveMusicUrl) {
          const res = await window.electronAPI.resolveMusicUrl({
            url: embed.url,
            type: embed.type,
          });
          if (!cancelled) {
            if (res.ok && res.audioUrl) {
              setResolvedInfo({
                audioUrl: res.audioUrl,
                title: res.title,
                artist: res.artist,
                cover: res.cover,
              });
            } else {
              setResolvedInfo({
                title: res.title,
                artist: res.artist,
                cover: res.cover,
                error: res.error || '该歌曲可能受版权/VIP限制',
              });
            }
          }
        } else if (!cancelled) {
          setResolvedInfo({
            audioUrl: `https://music.163.com/song/media/outer/url?id=${neteaseSongId}.mp3`,
          });
        }
      } catch {
        if (!cancelled) {
          setResolvedInfo({
            audioUrl: `https://music.163.com/song/media/outer/url?id=${neteaseSongId}.mp3`,
          });
        }
      } finally {
        if (!cancelled) setResolving(false);
      }
    };

    void resolve();
    return () => {
      cancelled = true;
    };
  }, [neteaseSongId, embed.url, embed.type]);

  const height =
    embed.type === 'netease-music'
      ? embed.embedUrl?.includes('type=0')
        ? 260
        : 86
      : embed.type === 'audio-file'
      ? 'auto'
      : compact
      ? 240
      : 360;

  const displayTitle = resolvedInfo?.title
    ? resolvedInfo.artist
      ? `${resolvedInfo.title} - ${resolvedInfo.artist}`
      : resolvedInfo.title
    : embed.title || embed.url;

  // Dedicated sleek Notion/Wolai-style Bookmark Card (no triple-repeated URL!)
  if (embed.type === 'bookmark') {
    let host = '';
    let pathPreview = '';
    try {
      const u = new URL(embed.url);
      host = u.hostname.replace(/^www\./, '');
      pathPreview = u.pathname && u.pathname !== '/' ? u.pathname : '';
    } catch {
      host = embed.url;
    }
    const knownSiteName: Record<string, string> = {
      'wolai.com': 'wolai · 我来笔记',
      'notion.so': 'Notion 页面',
      'github.com': 'GitHub 仓库',
      'bilibili.com': '哔哩哔哩 Bilibili',
      'zhihu.com': '知乎',
      'xiaohongshu.com': '小红书',
      'figma.com': 'Figma 设计稿',
      'yuque.com': '语雀文档',
      'feishu.cn': '飞书文档',
    };
    const isRawUrlTitle = !embed.title || embed.title.trim() === embed.url.trim() || /^https?:\/\//i.test(embed.title);
    const cleanTitle = isRawUrlTitle
      ? knownSiteName[host] || (host ? `${host}${pathPreview.slice(0, 28)}` : embed.url)
      : embed.title;
    const faviconUrl = host ? `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(host)}` : '';

    return (
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="group/bm relative my-2 rounded-xl border border-slate-200/90 dark:border-slate-700/85 bg-white dark:bg-slate-900 hover:border-[var(--ui-accent-border)] hover:shadow-sm transition overflow-hidden"
      >
        <a
          href={embed.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3.5 px-3.5 py-2.5 pr-20"
        >
          <div className="size-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
            {faviconUrl ? (
              <img
                src={faviconUrl}
                alt=""
                className="size-5 object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <Globe className="size-4 text-[var(--ui-accent)]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-slate-800 dark:text-slate-100 truncate">
              {cleanTitle}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-400 truncate">
              <span className="inline-flex items-center rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 text-[10.5px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                {host || '网页链接'}
              </span>
              <span className="truncate">{embed.url}</span>
            </div>
          </div>
        </a>
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-75 group-hover/bm:opacity-100 transition">
          <a
            href={embed.url}
            target="_blank"
            rel="noreferrer"
            title="在浏览器打开"
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-[var(--ui-accent-text)] transition"
          >
            <ExternalLink className="size-3.5" />
          </a>
          {onRemove && (
            <button
              type="button"
              aria-label="移除书签"
              onClick={onRemove}
              title="移除书签"
              className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-500 transition"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="group/embed relative my-2 rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-xs flex flex-col">
      {/* Header bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-50/90 dark:bg-slate-800/80 border-b border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          {embed.type === 'bilibili' && <span className="text-[#a86a7b] font-semibold">Bilibili</span>}
          {embed.type === 'youtube' && <span className="text-[#b06464] font-semibold">YouTube</span>}
          {embed.type === 'netease-music' && (
            <span className="inline-flex items-center gap-1 text-[#b06464] font-semibold shrink-0">
              <Music className="size-3" /> {embed.url.includes('qq.com') ? 'QQ音乐' : '网易云音乐'}
            </span>
          )}
          {embed.type === 'video-file' && (
            <span className="inline-flex items-center gap-1 text-[#5a7d9e] font-semibold shrink-0">
              <Video className="size-3" /> 本地视频
            </span>
          )}
          {embed.type === 'audio-file' && (
            <span className="inline-flex items-center gap-1 text-[#5c8a72] font-semibold shrink-0">
              <Music className="size-3" /> 本地音频
            </span>
          )}
          {embed.type === 'iframe' && (
            <span className="inline-flex items-center gap-1 text-[#6e6596] font-semibold shrink-0">
              <Globe className="size-3" /> 网页嵌入
            </span>
          )}
          <span className="truncate text-slate-600 dark:text-slate-300 font-medium">
            {displayTitle}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {neteaseSongId && (
            <button
              type="button"
              onClick={() => setUseIframeFallback((v) => !v)}
              title="切换内置播放器 / 官方外链播放器"
              className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] transition ${
                !useIframeFallback
                  ? 'bg-slate-200/80 dark:bg-slate-700 text-slate-800 dark:text-slate-100'
                  : 'hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500'
              }`}
            >
              <Volume2 className="size-3" /> {useIframeFallback ? '切直连' : '外链'}
            </button>
          )}
          {embed.url.startsWith('http') && (
            <a
              href={embed.url}
              target="_blank"
              rel="noreferrer"
              title="在浏览器中打开原链接"
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <ExternalLink className="size-3" />
            </a>
          )}
          {onRemove && (
            <button
              type="button"
              aria-label="移除嵌入"
              onClick={onRemove}
              title="移除嵌入"
              className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-950 text-slate-400 hover:text-red-500"
            >
              <X className="size-3" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      {embed.type === 'video-file' ? (
        <div className={compact ? 'flex-1 min-h-0 bg-black flex items-center justify-center' : 'bg-black'}>
          <video
            src={embed.embedUrl || embed.url}
            controls
            className={compact ? 'w-full h-full object-contain block' : 'w-full max-h-[420px] bg-black block'}
          />
        </div>
      ) : embed.type === 'audio-file' ? (
        <div className="p-3 bg-slate-50/40 dark:bg-slate-900">
          <audio src={embed.embedUrl || embed.url} controls className="w-full h-9" />
        </div>
      ) : neteaseSongId && !useIframeFallback ? (
        <div className="p-3 bg-slate-50/50 dark:bg-slate-900/90 flex flex-col gap-2">
          <div className="flex items-center gap-3">
            {resolvedInfo?.cover ? (
              <img
                src={resolvedInfo.cover}
                alt={displayTitle}
                className="size-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="size-11 rounded-lg bg-[#f3ecee] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                <Music className="size-4 text-[#b06464]" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                {resolvedInfo?.title || embed.title || '网易云音乐单曲'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {resolvedInfo?.artist || (resolving ? '正在解析直连音频流...' : `歌曲 ID: ${neteaseSongId}`)}
              </div>
            </div>
            {resolving && <Loader2 className="size-4 animate-spin text-slate-400 shrink-0" />}
          </div>

          {resolvedInfo?.audioUrl && !audioFailed ? (
            <audio
              key={resolvedInfo.audioUrl}
              src={resolvedInfo.audioUrl}
              controls
              preload="metadata"
              onError={() => setAudioFailed(true)}
              className="w-full h-8"
            />
          ) : !resolving ? (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[#f7f1ee] dark:bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 truncate">
                <AlertCircle className="size-3.5 text-[#b88255] shrink-0" />
                {resolvedInfo?.error || '该单曲可能受 VIP / 版权限制无法直连播放'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setUseIframeFallback(true)}
                  className="rounded px-2 py-0.5 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-[10px] hover:bg-slate-100"
                >
                  试官方外链
                </button>
                <a
                  href={embed.url}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded px-2 py-0.5 bg-slate-700 dark:bg-slate-200 text-white dark:text-slate-900 text-[10px]"
                >
                  打开原页
                </a>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <iframe
          src={embed.embedUrl || embed.url}
          title={embed.title || '嵌入式媒体'}
          style={{ height: compact ? '100%' : typeof height === 'number' ? `${height}px` : undefined }}
          className={compact ? 'w-full flex-1 border-0 bg-black/5 block' : 'w-full border-0 bg-black/5 block'}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
        />
      )}
    </div>
  );
};
