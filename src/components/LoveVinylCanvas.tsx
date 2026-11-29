import React, { useEffect, useRef } from 'react';

export type LoveVinylPalette =
  | 'rose'
  | 'sunset'
  | 'lilac'
  | 'mistblue'
  | 'sage'
  | 'amber'
  | 'moonlight'
  | 'midnight';

const PALETTES: Record<
  LoveVinylPalette,
  {
    bg: string;
    bgDark: string;
    halo: string;
    outerRim: string;
    midBody: string;
    innerDeep: string;
    ripple: string;
    labelBg: string;
    labelRing: string;
    labelText: string;
  }
> = {
  rose: {
    bg: '#FAF8F5',
    bgDark: '#1E2028',
    halo: 'rgba(206, 132, 145, 0.26)',
    outerRim: '#E29AA6',
    midBody: '#CE7A89',
    innerDeep: '#B96272',
    ripple: 'rgba(255, 244, 246, 0.44)',
    labelBg: '#FAF3E3',
    labelRing: '#A65463',
    labelText: '#8E4150',
  },
  sunset: {
    bg: '#FAF7F2',
    bgDark: '#201E24',
    halo: 'rgba(209, 154, 122, 0.26)',
    outerRim: '#E3AB8C',
    midBody: '#CC8E6C',
    innerDeep: '#B57554',
    ripple: 'rgba(255, 246, 238, 0.44)',
    labelBg: '#FAF4E4',
    labelRing: '#995A3D',
    labelText: '#82482D',
  },
  lilac: {
    bg: '#F8F7FA',
    bgDark: '#1D1F28',
    halo: 'rgba(154, 138, 179, 0.26)',
    outerRim: '#B5A6CC',
    midBody: '#9A8AB3',
    innerDeep: '#81709C',
    ripple: 'rgba(246, 242, 252, 0.44)',
    labelBg: '#FAF4E6',
    labelRing: '#6C5B87',
    labelText: '#584972',
  },
  mistblue: {
    bg: '#F5F7FA',
    bgDark: '#1B2028',
    halo: 'rgba(116, 145, 171, 0.26)',
    outerRim: '#9AB4CC',
    midBody: '#7593B0',
    innerDeep: '#597794',
    ripple: 'rgba(238, 246, 255, 0.46)',
    labelBg: '#F9F6EE',
    labelRing: '#496682',
    labelText: '#3A536B',
  },
  sage: {
    bg: '#F6F8F5',
    bgDark: '#1B211E',
    halo: 'rgba(128, 158, 137, 0.26)',
    outerRim: '#A5BFA9',
    midBody: '#82A088',
    innerDeep: '#65846C',
    ripple: 'rgba(242, 250, 244, 0.45)',
    labelBg: '#FAF6EA',
    labelRing: '#506E57',
    labelText: '#3E5945',
  },
  amber: {
    bg: '#FAF8F3',
    bgDark: '#211F1B',
    halo: 'rgba(198, 161, 102, 0.26)',
    outerRim: '#DFBF86',
    midBody: '#C49E5D',
    innerDeep: '#A68042',
    ripple: 'rgba(255, 249, 236, 0.45)',
    labelBg: '#FCF7E8',
    labelRing: '#8A672F',
    labelText: '#6F5122',
  },
  moonlight: {
    bg: '#F7F8FA',
    bgDark: '#1C1E24',
    halo: 'rgba(164, 172, 184, 0.28)',
    outerRim: '#D8DDE4',
    midBody: '#BEC5D0',
    innerDeep: '#A2ABB8',
    ripple: 'rgba(255, 255, 255, 0.65)',
    labelBg: '#FFFFFF',
    labelRing: '#7B8494',
    labelText: '#535C6B',
  },
  midnight: {
    bg: '#F4F4F6',
    bgDark: '#16181F',
    halo: 'rgba(72, 80, 96, 0.26)',
    outerRim: '#4A505E',
    midBody: '#323743',
    innerDeep: '#20242D',
    ripple: 'rgba(220, 212, 192, 0.26)',
    labelBg: '#F6EEDF',
    labelRing: '#9E8558',
    labelText: '#6E5A38',
  },
};

function seeded(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const GROOVES = Array.from({ length: 78 }, (_, i) => ({
  r: 86 + (i / 78) * 112 + seeded(i) * 1.4,
  start: seeded(i + 100) * Math.PI * 2,
  span: 0.16 + seeded(i + 200) * 0.52,
  alpha: 0.18 + seeded(i + 300) * 0.42,
  weight: 0.65 + seeded(i + 400) * 0.9,
  phase: seeded(i + 500) * Math.PI * 2,
}));

const SPARKLES = Array.from({ length: 34 }, (_, i) => ({
  r: 88 + seeded(i + 600) * 108,
  theta: seeded(i + 700) * Math.PI * 2,
  size: 2.6 + seeded(i + 800) * 4.2,
  phase: seeded(i + 900) * Math.PI * 2,
  isHeart: i % 6 === 0,
}));

export const LoveVinylCanvas: React.FC<{
  playing: boolean;
  palette?: LoveVinylPalette;
  isDark?: boolean;
  className?: string;
}> = ({ playing, palette = 'rose', isDark = false, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playingRef = useRef(playing);
  const paletteRef = useRef(palette);
  const darkRef = useRef(isDark);

  playingRef.current = playing;
  paletteRef.current = palette;
  darkRef.current = isDark;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 400;
    const H = 533;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let angle = 0;
    let armLift = playingRef.current ? 0 : 1;
    let time = 0;
    let rafId = 0;

    const drawFourStar = (x: number, y: number, s: number, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.45);
      ctx.quadraticCurveTo(s * 0.18, -s * 0.18, s * 1.45, 0);
      ctx.quadraticCurveTo(s * 0.18, s * 0.18, 0, s * 1.45);
      ctx.quadraticCurveTo(-s * 0.18, s * 0.18, -s * 1.45, 0);
      ctx.quadraticCurveTo(-s * 0.18, -s * 0.18, 0, -s * 1.45);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawMiniHeart = (x: number, y: number, s: number, color: string, alpha = 1) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s / 10, s / 10);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 3.5);
      ctx.bezierCurveTo(-5, -1.5, -10, 1.5, 0, 10);
      ctx.bezierCurveTo(10, 1.5, 5, -1.5, 0, 3.5);
      ctx.fill();
      ctx.restore();
    };

    const drawCoupleOnFloat = () => {
      ctx.save();
      ctx.rotate(-0.55);
      ctx.translate(128, 0);
      ctx.rotate(0.42);

      const pulse = 1 + 0.05 * Math.sin(time * 2.4);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 23 * pulse, 18 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(120, 20, 48, 0.18)';
      ctx.beginPath();
      ctx.roundRect(-16, -11, 32, 24, 10);
      ctx.fill();

      ctx.fillStyle = '#FFD1DC';
      ctx.strokeStyle = '#FFF5F7';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-15, -12, 30, 23, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFF8FA';
      ctx.beginPath();
      ctx.roundRect(-12, -9.5, 10, 5, 2.5);
      ctx.roundRect(2, -9.5, 10, 5, 2.5);
      ctx.fill();

      // Boy
      ctx.fillStyle = '#3E516B';
      ctx.beginPath();
      ctx.roundRect(-11, -3.5, 8.5, 10.5, 3.5);
      ctx.fill();
      ctx.fillStyle = '#FAD7C4';
      ctx.beginPath();
      ctx.arc(-6.8, -6.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2B2D38';
      ctx.beginPath();
      ctx.arc(-6.8, -7.2, 3.1, Math.PI, Math.PI * 2);
      ctx.fill();

      // Girl in Pure White Sweater ("纯白色的毛衣")
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#E5DCE0';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.roundRect(2.5, -3.5, 8.5, 10.5, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE0D0';
      ctx.beginPath();
      ctx.arc(6.8, -6.5, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3A282B';
      ctx.beginPath();
      ctx.arc(6.8, -7.1, 3.3, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();

      // Holding hands ("勾勾手")
      ctx.strokeStyle = '#FAD7C4';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2.5, 1.2);
      ctx.lineTo(2.5, 1.2);
      ctx.stroke();

      drawMiniHeart(0, -3.8 - Math.sin(time * 3) * 1.1, 5.2, '#FF2E5B', 0.95);
      ctx.restore();
    };

    const drawLoveLetter = () => {
      ctx.save();
      ctx.rotate(1.05);
      ctx.translate(152, 0);
      ctx.rotate(-0.3);

      ctx.strokeStyle = 'rgba(255,255,255,0.48)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(120, 20, 48, 0.18)';
      ctx.fillRect(-11, -7, 24, 16);

      ctx.fillStyle = '#FFFDF8';
      ctx.strokeStyle = '#F3D5DC';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-12, -8, 24, 16, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#EBC2CC';
      ctx.beginPath();
      ctx.moveTo(-11.5, -7.5);
      ctx.lineTo(0, 1.5);
      ctx.lineTo(11.5, -7.5);
      ctx.stroke();

      ctx.fillStyle = '#E0315A';
      ctx.beginPath();
      ctx.arc(0, 1, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE4EC';
      ctx.beginPath();
      ctx.arc(0, 1, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawHeartSwans = () => {
      ctx.save();
      ctx.rotate(2.42);
      ctx.translate(116, 0);
      ctx.rotate(Math.PI / 2);

      const rPulse = 14 + Math.sin(time * 2.1 + 1) * 1.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 1, rPulse, 0, Math.PI * 2);
      ctx.stroke();

      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.scale(dir, 1);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(-5.5, 4, 5.2, 3.3, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-3, 2.5);
        ctx.bezierCurveTo(-5.5, -3.5, -2.5, -6.5, -0.6, -3.2);
        ctx.stroke();
        ctx.fillStyle = '#FF9248';
        ctx.beginPath();
        ctx.arc(-0.3, -2.8, 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawMiniHeart(0, -9, 4.2, '#FFF0F4', 0.9);
      ctx.restore();
    };

    const drawRoseBouquet = () => {
      ctx.save();
      ctx.rotate(4.08);
      ctx.translate(164, 0);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFF3E6';
      ctx.beginPath();
      ctx.moveTo(0, 8.5);
      ctx.lineTo(-6.5, -2);
      ctx.lineTo(6.5, -2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#52B788';
      ctx.beginPath();
      ctx.arc(-4, -3.5, 2.8, 0, Math.PI * 2);
      ctx.arc(4, -3.5, 2.8, 0, Math.PI * 2);
      ctx.fill();

      const roses: Array<[number, number, string]> = [
        [-3, -4.5, '#FF4D79'],
        [3, -4.5, '#FF7597'],
        [0, -6.2, '#E01E5A'],
      ];
      for (const [rx, ry, rc] of roses) {
        ctx.fillStyle = rc;
        ctx.beginPath();
        ctx.arc(rx, ry, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#E63956';
      ctx.fillRect(-2.2, 2.5, 4.4, 1.8);
      ctx.restore();
    };

    const drawCurvedText = (
      str: string,
      radius: number,
      startAngle: number,
      endAngle: number,
      color: string,
      font: string
    ) => {
      ctx.save();
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const chars = Array.from(str);
      const step = (endAngle - startAngle) / Math.max(1, chars.length - 1);
      chars.forEach((ch, i) => {
        const a = startAngle + step * i;
        ctx.save();
        ctx.rotate(a + Math.PI / 2);
        ctx.translate(0, -radius);
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      });
      ctx.restore();
    };

    const drawCenterLabel = (pal: (typeof PALETTES)['rose'], bgHex: string) => {
      const lr = 76;
      ctx.fillStyle = pal.labelBg;
      ctx.beginPath();
      ctx.arc(0, 0, lr, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pal.labelRing;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, lr - 4.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.stroke();

      drawCurvedText(
        'Purest Love',
        52,
        -Math.PI * 0.82,
        -Math.PI * 0.18,
        pal.labelText,
        '700 15px Georgia, serif'
      );

      ctx.fillStyle = pal.labelText;
      ctx.font = '700 7.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('SIDE A', 36, 3);
      ctx.textAlign = 'right';
      ctx.fillText('37 / 37', -36, 3);

      ctx.textAlign = 'center';
      ctx.font = '600 7px system-ui, "Microsoft JhengHei", sans-serif';
      ctx.fillText('1. WHITE SWEATER · 纯白毛衣', 0, 44);
      ctx.fillText('2. ㄌㄧㄠˋ ㄩˋ ㄊㄧㄥˊ ㄨㄛˇ ㄞˋ ㄋㄧˇ', 0, 55);

      ctx.fillStyle = bgHex;
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2B2129';
      ctx.beginPath();
      ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawTonearm = () => {
      const baseX = W * 0.865;
      const baseY = H * 0.825;

      ctx.save();
      ctx.fillStyle = 'rgba(30, 35, 48, 0.12)';
      ctx.beginPath();
      ctx.arc(baseX + 2, baseY + 4, 38, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F1F3F6';
      ctx.strokeStyle = '#BCC3CE';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(baseX, baseY, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(baseX, baseY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const breathe = playingRef.current ? Math.sin(time * 1.9) * 0.007 : 0;
      const targetAngle = -1.78 + breathe + armLift * 0.24;

      ctx.translate(baseX, baseY);
      ctx.rotate(targetAngle);

      ctx.fillStyle = '#7E8694';
      ctx.strokeStyle = '#5B6270';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-48, -12, 22, 24, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#434A56';
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();

      const armLen = 192;
      const grad = ctx.createLinearGradient(0, -4, 0, 4);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.5, '#DCE1E9');
      grad.addColorStop(1, '#AEB6C3');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#9DA6B4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(0, -3.6, armLen, 7.2, 3.6);
      ctx.fill();
      ctx.stroke();

      ctx.translate(armLen, 0);
      ctx.rotate(-0.38);
      ctx.fillStyle = '#FAFBFC';
      ctx.strokeStyle = '#9EA7B5';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, -7);
      ctx.lineTo(24, -9.5);
      ctx.lineTo(26, 9.5);
      ctx.lineTo(-4, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#E63963';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(17, -4.5);
      ctx.lineTo(18, 4.5);
      ctx.stroke();

      ctx.restore();
    };

    const render = () => {
      const pal = PALETTES[paletteRef.current];
      const bgHex = darkRef.current ? pal.bgDark : pal.bg;
      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, W, H);

      const cx = W * 0.375;
      const cy = H * 0.465;
      const R = 210;

      const haloGrad = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 1.18);
      haloGrad.addColorStop(0, pal.halo);
      haloGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);

      ctx.fillStyle = pal.outerRim;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();

      const bodyGrad = ctx.createRadialGradient(0, 0, 75, 0, 0, R - 16);
      bodyGrad.addColorStop(0, pal.innerDeep);
      bodyGrad.addColorStop(0.7, pal.midBody);
      bodyGrad.addColorStop(1, pal.outerRim);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(0, 0, R - 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pal.ripple;
      for (let ring = 0; ring < 5; ring++) {
        const baseR = 96 + ring * 23;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.08; a += 0.12) {
          const wave =
            Math.sin(a * 5 + time * 1.5 + ring) * 1.8 +
            Math.cos(a * 3 - time * 1.1 + ring * 1.7) * 1.3;
          const rr = baseR + wave;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      for (const g of GROOVES) {
        const shimmer = g.alpha * (0.72 + 0.28 * Math.sin(time * 2.2 + g.phase));
        ctx.strokeStyle = `rgba(255, 255, 255, ${shimmer.toFixed(3)})`;
        ctx.lineWidth = g.weight;
        ctx.beginPath();
        ctx.arc(0, 0, g.r, g.start, g.start + g.span);
        ctx.stroke();
      }

      for (const sp of SPARKLES) {
        const sx = Math.cos(sp.theta) * sp.r;
        const sy = Math.sin(sp.theta) * sp.r;
        const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(time * 2.4 + sp.phase));
        if (sp.isHeart) {
          drawMiniHeart(sx, sy, sp.size * 1.45, '#FFEBF0', twinkle * 0.85);
        } else {
          drawFourStar(sx, sy, sp.size * (0.75 + 0.3 * twinkle), twinkle * 0.92);
        }
      }

      drawCoupleOnFloat();
      drawLoveLetter();
      drawHeartSwans();
      drawRoseBouquet();
      drawCenterLabel(pal, bgHex);

      ctx.restore();
      drawTonearm();
      ctx.restore();

      if (playingRef.current) {
        angle -= 0.0065;
        armLift += (0 - armLift) * 0.12;
      } else {
        armLift += (1 - armLift) * 0.12;
      }
      time += 0.016;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={`block select-none ${className}`}
      style={{ aspectRatio: '400 / 533' }}
    />
  );
};
