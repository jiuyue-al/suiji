import { MediaEmbed, MediaEmbedType } from '../types';
import { createId } from './tree';

/**
 * Smart parser for Bilibili, YouTube, NetEase Cloud Music, Tencent/Youku, local media, or generic web URLs
 */
export function parseMediaEmbed(rawUrl: string, preferredType?: MediaEmbedType, customTitle?: string): MediaEmbed {
  const url = rawUrl.trim();

  // Extract first http(s) URL if user pasted a full Bilibili share string like "【标题】 https://www.bilibili.com/video/BV..."
  const urlMatch = url.match(/https?:\/\/[^\s]+/i);
  const cleanUrl = urlMatch ? urlMatch[0] : url;
  const extractedTitle =
    customTitle ||
    (urlMatch && url.slice(0, urlMatch.index).trim().replace(/^【|】$/g, '')) ||
    undefined;

  // Bilibili (BV or av)
  const bvMatch = cleanUrl.match(/bilibili\.com\/video\/(BV[a-zA-Z0-9]+)/i);
  if (bvMatch) {
    return {
      id: createId(),
      type: 'bilibili',
      url: cleanUrl,
      embedUrl: `https://player.bilibili.com/player.html?bvid=${bvMatch[1]}&page=1&high_quality=1&autoplay=0`,
      title: extractedTitle || `哔哩哔哩视频 (${bvMatch[1]})`,
    };
  }
  const avMatch = cleanUrl.match(/bilibili\.com\/video\/av(\d+)/i);
  if (avMatch) {
    return {
      id: createId(),
      type: 'bilibili',
      url: cleanUrl,
      embedUrl: `https://player.bilibili.com/player.html?aid=${avMatch[1]}&page=1&high_quality=1&autoplay=0`,
      title: extractedTitle || `哔哩哔哩视频 (av${avMatch[1]})`,
    };
  }

  // YouTube
  const ytMatch =
    cleanUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i);
  if (ytMatch) {
    return {
      id: createId(),
      type: 'youtube',
      url: cleanUrl,
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}`,
      title: extractedTitle || 'YouTube 视频',
    };
  }

  // NetEase Cloud Music (song or playlist, desktop & mobile share links)
  const neteaseSong = cleanUrl.match(/(?:y\.)?music\.163\.com\/(?:#\/|m\/)?song\?(?:[^#]*&)?id=(\d+)/i);
  if (neteaseSong) {
    return {
      id: createId(),
      type: 'netease-music',
      url: cleanUrl,
      embedUrl: `https://music.163.com/outchain/player?type=2&id=${neteaseSong[1]}&auto=0&height=66`,
      title: extractedTitle || '网易云音乐单曲',
    };
  }
  const neteaseList = cleanUrl.match(/(?:y\.)?music\.163\.com\/(?:#\/|m\/)?playlist\?(?:[^#]*&)?id=(\d+)/i);
  if (neteaseList) {
    return {
      id: createId(),
      type: 'netease-music',
      url: cleanUrl,
      embedUrl: `https://music.163.com/outchain/player?type=0&id=${neteaseList[1]}&auto=0&height=260`,
      title: extractedTitle || '网易云音乐歌单',
    };
  }

  // Spotify track / playlist / album
  const spotifyMatch = cleanUrl.match(/open\.spotify\.com\/(track|playlist|album)\/([a-zA-Z0-9]+)/i);
  if (spotifyMatch) {
    return {
      id: createId(),
      type: 'iframe',
      url: cleanUrl,
      embedUrl: `https://open.spotify.com/embed/${spotifyMatch[1]}/${spotifyMatch[2]}`,
      title: extractedTitle || 'Spotify 音乐',
    };
  }

  // QQ Music
  const qqMatch = cleanUrl.match(/y\.qq\.com\/n\/ryqq\/songDetail\/([a-zA-Z0-9]+)/i);
  if (qqMatch) {
    return {
      id: createId(),
      type: 'netease-music',
      url: cleanUrl,
      embedUrl: `https://i.y.qq.com/v8/playsong.html?songmid=${qqMatch[1]}`,
      title: extractedTitle || 'QQ 音乐单曲',
    };
  }

  // Local or direct video/audio files
  if (preferredType === 'video-file' || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(cleanUrl)) {
    return {
      id: createId(),
      type: 'video-file',
      url: cleanUrl,
      embedUrl: cleanUrl,
      title: extractedTitle || '视频文件',
    };
  }
  if (preferredType === 'audio-file' || /\.(mp3|wav|ogg|m4a|flac|aac)(\?|$)/i.test(cleanUrl)) {
    return {
      id: createId(),
      type: 'audio-file',
      url: cleanUrl,
      embedUrl: cleanUrl,
      title: extractedTitle || '音频文件',
    };
  }

  if (preferredType === 'bookmark') {
    return {
      id: createId(),
      type: 'bookmark',
      url: cleanUrl,
      title: extractedTitle || cleanUrl,
    };
  }

  return {
    id: createId(),
    type: preferredType || 'iframe',
    url: cleanUrl,
    embedUrl: cleanUrl,
    title: extractedTitle || cleanUrl,
  };
}
