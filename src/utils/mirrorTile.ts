import { useEffect, useState } from 'react';

const mirrorTileCache = new Map<string, string>();
const MAX_CACHE = 12;

/**
 * Generates a 2x2 mirrored super-tile (original | flip-X / flip-Y | flip-XY)
 * so any regular texture photo tiles continuously with zero hard seams.
 */
export function buildMirroredTileDataUrl(src: string): Promise<string> {
  const cached = mirrorTileCache.get(src);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxQuad = 512;
        let qw = img.naturalWidth || 256;
        let qh = img.naturalHeight || 256;
        if (qw > maxQuad || qh > maxQuad) {
          const r = Math.min(maxQuad / qw, maxQuad / qh);
          qw = Math.max(16, Math.round(qw * r));
          qh = Math.max(16, Math.round(qh * r));
        }

        const canvas = document.createElement('canvas');
        canvas.width = qw * 2;
        canvas.height = qh * 2;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }

        // Top-left: original
        ctx.drawImage(img, 0, 0, qw, qh);

        // Top-right: flip horizontally
        ctx.save();
        ctx.translate(qw * 2, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, qw, qh);
        ctx.restore();

        // Bottom-left: flip vertically
        ctx.save();
        ctx.translate(0, qh * 2);
        ctx.scale(1, -1);
        ctx.drawImage(img, 0, 0, qw, qh);
        ctx.restore();

        // Bottom-right: flip both horizontally & vertically
        ctx.save();
        ctx.translate(qw * 2, qh * 2);
        ctx.scale(-1, -1);
        ctx.drawImage(img, 0, 0, qw, qh);
        ctx.restore();

        const out = canvas.toDataURL('image/jpeg', 0.9);
        if (mirrorTileCache.size >= MAX_CACHE) {
          const firstKey = mirrorTileCache.keys().next().value;
          if (firstKey) mirrorTileCache.delete(firstKey);
        }
        mirrorTileCache.set(src, out);
        resolve(out);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

export function useMirroredTile(src: string | undefined, enabled: boolean): string | undefined {
  const [resolved, setResolved] = useState<string | undefined>(() =>
    src && enabled ? mirrorTileCache.get(src) ?? src : src
  );

  useEffect(() => {
    if (!src || !enabled) {
      setResolved(src);
      return;
    }
    const cached = mirrorTileCache.get(src);
    if (cached) {
      setResolved(cached);
      return;
    }
    let cancelled = false;
    void buildMirroredTileDataUrl(src).then((url) => {
      if (!cancelled) setResolved(url);
    });
    return () => {
      cancelled = true;
    };
  }, [src, enabled]);

  return resolved;
}
