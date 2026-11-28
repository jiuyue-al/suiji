import * as crypto from 'node:crypto';

export interface UnlockedAudioResult {
  buffer: Buffer;
  ext: string; // 'mp3' | 'flac' | 'ogg' | 'wav' | 'm4a' | 'aac'
  meta?: {
    title?: string;
    artist?: string;
    album?: string;
  };
}

const NCM_CORE_KEY = Buffer.from([
  0x68, 0x7a, 0x48, 0x52, 0x41, 0x6d, 0x73, 0x6f, 0x35, 0x6b, 0x49, 0x6e, 0x62, 0x61, 0x78, 0x57,
]);
const NCM_META_KEY = Buffer.from([
  0x23, 0x31, 0x34, 0x6c, 0x6a, 0x6b, 0x5f, 0x21, 0x5c, 0x5d, 0x26, 0x30, 0x55, 0x3c, 0x27, 0x28,
]);

// Standard QMCv1 static cipher seed map (128 bytes)
const QMC_SEED_MAP: number[][] = [
  [0x4a, 0xd6, 0xca, 0x90, 0x67, 0xf7, 0x52],
  [0x5e, 0x95, 0x23, 0x9f, 0x13, 0x11, 0x7e],
  [0x47, 0x74, 0x3d, 0x90, 0xaa, 0x3f, 0x51],
  [0xc6, 0x09, 0xd5, 0x9f, 0xfa, 0x66, 0xf9],
  [0xf3, 0xd6, 0xa1, 0x90, 0xa0, 0xf7, 0xf0],
  [0x1d, 0x95, 0xde, 0x9f, 0x84, 0x11, 0xf4],
  [0x0e, 0x74, 0xbb, 0x90, 0xbc, 0x3f, 0x92],
  [0x00, 0x09, 0x5b, 0x9f, 0x62, 0x66, 0xa1],
];

export function detectAudioExt(buf: Buffer, fallback = 'mp3'): string {
  if (buf.length >= 4) {
    if (buf[0] === 0x66 && buf[1] === 0x4c && buf[2] === 0x61 && buf[3] === 0x43) return 'flac'; // fLaC
    if (buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53) return 'ogg'; // OggS
    if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46) return 'wav'; // RIFF
    if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return 'mp3'; // ID3
    if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return 'mp3';
  }
  if (buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp') return 'm4a';
  return fallback;
}

function aesEcbDecrypt(data: Buffer, key: Buffer): Buffer {
  const decipher = crypto.createDecipheriv('aes-128-ecb', key, null);
  decipher.setAutoPadding(true);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

/** Decrypt NetEase Cloud Music .ncm file into real .mp3 or .flac + metadata */
export function decryptNcm(buf: Buffer): UnlockedAudioResult {
  if (buf.length < 16 || buf.subarray(0, 8).toString('ascii') !== 'CTENFDAM') {
    throw new Error('不是有效的网易云 .ncm 加密文件');
  }
  let offset = 10; // 8-byte magic + 2-byte gap

  // 1. Decrypt RC4 key data
  const keyLen = buf.readUInt32LE(offset);
  offset += 4;
  const encKey = Buffer.alloc(keyLen);
  for (let i = 0; i < keyLen; i++) {
    encKey[i] = buf[offset + i] ^ 0x64;
  }
  offset += keyLen;
  const decKeyFull = aesEcbDecrypt(encKey, NCM_CORE_KEY);
  // Strip "neteasecloudmusic" (17 bytes)
  const rc4Key = decKeyFull.subarray(17);

  // Build RC4 S-box (KSA)
  const box = new Uint8Array(256);
  for (let i = 0; i < 256; i++) box[i] = i;
  let c = 0;
  let lastByte = 0;
  let keyOffset = 0;
  for (let i = 0; i < 256; i++) {
    const swap = box[i];
    c = (swap + lastByte + rc4Key[keyOffset]) & 0xff;
    keyOffset++;
    if (keyOffset >= rc4Key.length) keyOffset = 0;
    box[i] = box[c];
    box[c] = swap;
    lastByte = c;
  }

  // Build 256-byte NCM keystream lookup table
  const keyStream = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    const j = (i + 1) & 0xff;
    keyStream[i] = box[(box[j] + box[(box[j] + j) & 0xff]) & 0xff];
  }

  // 2. Decrypt metadata JSON
  let meta: UnlockedAudioResult['meta'];
  let formatHint = 'mp3';
  const metaLen = buf.readUInt32LE(offset);
  offset += 4;
  if (metaLen > 0 && offset + metaLen <= buf.length) {
    try {
      const encMeta = Buffer.alloc(metaLen);
      for (let i = 0; i < metaLen; i++) {
        encMeta[i] = buf[offset + i] ^ 0x63;
      }
      // Strip "163 key(Don't modify):" (22 bytes), base64 decode, AES decrypt, strip "music:" (6 bytes)
      const b64Str = encMeta.subarray(22).toString('utf-8');
      const rawMetaEnc = Buffer.from(b64Str, 'base64');
      const metaJsonStr = aesEcbDecrypt(rawMetaEnc, NCM_META_KEY).subarray(6).toString('utf-8');
      const parsed = JSON.parse(metaJsonStr);
      const artists = Array.isArray(parsed.artist)
        ? parsed.artist.map((a: unknown) => (Array.isArray(a) ? a[0] : a)).filter(Boolean).join(' / ')
        : undefined;
      meta = {
        title: typeof parsed.musicName === 'string' ? parsed.musicName : undefined,
        artist: artists || undefined,
        album: typeof parsed.album === 'string' ? parsed.album : undefined,
      };
      if (typeof parsed.format === 'string' && parsed.format) {
        formatHint = parsed.format.toLowerCase();
      }
    } catch {
      // Meta is optional; continue audio decryption cleanly
    }
  }
  offset += metaLen;

  // 3. Skip CRC32 (4 bytes) + 5 gap bytes + cover image block
  offset += 9;
  if (offset + 4 <= buf.length) {
    const imgLen = buf.readUInt32LE(offset);
    offset += 4 + imgLen;
  }
  if (offset >= buf.length) {
    throw new Error('NCM 文件音频数据区损坏');
  }

  // 4. Decrypt audio bytes with NCM RC4 keystream
  const audioLen = buf.length - offset;
  const out = Buffer.allocUnsafe(audioLen);
  for (let i = 0; i < audioLen; i++) {
    out[i] = buf[offset + i] ^ keyStream[i & 0xff];
  }

  return {
    buffer: out,
    ext: detectAudioExt(out, formatHint),
    meta,
  };
}

/** Decrypt NetEase Cloud Music cache (.uc / .uc!) */
export function decryptUc(buf: Buffer): UnlockedAudioResult {
  const out = Buffer.allocUnsafe(buf.length);
  for (let i = 0; i < buf.length; i++) {
    out[i] = buf[i] ^ 0xa3;
  }
  return { buffer: out, ext: detectAudioExt(out, 'mp3') };
}

/** Decrypt QQ Music static cipher (.qmc0 / .qmc3 / .qmcflac / .qmcogg) */
export function decryptQmc(buf: Buffer, extHint = 'mp3'): UnlockedAudioResult {
  const out = Buffer.allocUnsafe(buf.length);
  let x = -1;
  let y = 8;
  let dx = 1;
  let index = -1;

  for (let i = 0; i < buf.length; i++) {
    if (x < 0) {
      dx = 1;
      y = (8 - y) % 8;
      // mask = 0xc3
      out[i] = buf[i] ^ 0xc3;
    } else {
      out[i] = buf[i] ^ QMC_SEED_MAP[y][x];
    }
    index++;
    x += dx;
    if (index === 0x8000 || (index > 0x8000 && (index + 1) % 0x8000 === 0)) {
      index++;
      x += dx;
    }
    if (x === 7 || x === -1) {
      dx = -dx;
      if (x === 7) {
        y = (y + 1) % 8;
        x = 6;
      } else {
        y = (y + 1) % 8;
        x = 0;
      }
    }
  }
  const fallback = extHint.includes('flac') ? 'flac' : extHint.includes('ogg') ? 'ogg' : 'mp3';
  return { buffer: out, ext: detectAudioExt(out, fallback) };
}

/** Decrypt Kuwo Music (.kwm) */
export function decryptKwm(buf: Buffer): UnlockedAudioResult {
  const header = buf.subarray(0, 16).toString('ascii');
  if (header !== 'yeelion-kuwo-tme' && header !== 'yeelion-kuwo\0\0\0\0') {
    throw new Error('不是有效的酷我 .kwm 加密文件');
  }
  const resourceId = buf.readBigUInt64LE(0x18);
  const keyStr = resourceId.toString();
  let trimmed = keyStr;
  while (trimmed.length < 32) trimmed += keyStr;
  const maskStr = trimmed.slice(0, 32);
  const mask = Buffer.from(maskStr, 'ascii');
  const start = 0x400;
  if (buf.length <= start) throw new Error('KWM 音频内容为空');
  const audioLen = buf.length - start;
  const out = Buffer.allocUnsafe(audioLen);
  for (let i = 0; i < audioLen; i++) {
    out[i] = buf[start + i] ^ mask[i & 31];
  }
  return { buffer: out, ext: detectAudioExt(out, 'mp3') };
}

/** Decode LRC buffer (supports UTF-8 with/without BOM and GB18030/GBK) */
export function decodeLrcBuffer(buf: Buffer): string {
  const utf8 = buf.toString('utf-8').replace(/^\uFEFF/, '');
  // If UTF-8 decoding produces replacement characters, decode with GB18030
  if (utf8.includes('\uFFFD')) {
    try {
      return new TextDecoder('gb18030').decode(buf).replace(/^\uFEFF/, '');
    } catch {
      return utf8;
    }
  }
  return utf8;
}

/** Convert .lrc lyrics to clean plain text or .srt subtitles */
export function convertLrcText(rawLrc: string, target: 'txt' | 'srt'): string {
  const lines = rawLrc.split(/\r?\n/);
  if (target === 'txt') {
    return lines
      .map((ln) => ln.replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/g, '').trim())
      .filter((ln) => ln && !/^\[(ti|ar|al|by|offset):/i.test(ln))
      .join('\n');
  }

  // Parse timed entries for SRT
  const entries: { ms: number; text: string }[] = [];
  const tagRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
  for (const ln of lines) {
    const times: number[] = [];
    let m: RegExpExecArray | null;
    while ((m = tagRegex.exec(ln)) !== null) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const fracRaw = m[3] || '0';
      const ms = fracRaw.length === 2 ? Number(fracRaw) * 10 : Number(fracRaw.padEnd(3, '0').slice(0, 3));
      times.push((min * 60 + sec) * 1000 + ms);
    }
    const text = ln.replace(tagRegex, '').trim();
    if (text && times.length > 0) {
      times.forEach((ms) => entries.push({ ms, text }));
    }
  }
  entries.sort((a, b) => a.ms - b.ms);
  const fmtSrt = (totalMs: number) => {
    const h = Math.floor(totalMs / 3600000);
    const m = Math.floor((totalMs % 3600000) / 60000);
    const s = Math.floor((totalMs % 60000) / 1000);
    const ms = totalMs % 1000;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  };
  return entries
    .map((e, i) => {
      const endMs = entries[i + 1] ? Math.max(e.ms + 500, entries[i + 1].ms - 50) : e.ms + 4000;
      return `${i + 1}\n${fmtSrt(e.ms)} --> ${fmtSrt(endMs)}\n${e.text}\n`;
    })
    .join('\n');
}

export function unlockEncryptedAudio(buf: Buffer, extLower: string): UnlockedAudioResult {
  if (extLower === '.ncm') return decryptNcm(buf);
  if (extLower === '.uc' || extLower === '.uc!') return decryptUc(buf);
  if (extLower.startsWith('.qmc')) return decryptQmc(buf, extLower);
  if (extLower === '.kwm') return decryptKwm(buf);
  const cleanExt = extLower.replace(/^\./, '') || detectAudioExt(buf, 'mp3');
  return { buffer: buf, ext: detectAudioExt(buf, cleanExt) };
}
