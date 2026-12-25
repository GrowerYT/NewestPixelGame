import React, { useEffect, useRef, useState } from 'react';

// New high-fidelity pixel-art background design generated for PixaByte Realms
const COSMIC_REALM_BG_URL = '/src/assets/images/pixel_glass_cosmic_realm_1798151550634.jpg';

interface StarMote {
  x: number;
  y: number;
  speed: number;
  size: number;
  phase: number;
  color: string;
}

export const PlayExploreBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastDraw = 0;

    // Subtle floating cosmic aether motes atop the glass sheen
    const motes: StarMote[] = Array.from({ length: 36 }, (_, i) => ({
      x: ((i * 137 + 43) % 997) / 997,
      y: ((i * 269 + 71) % 853) / 853,
      speed: 0.008 + (i % 4) * 0.006,
      size: i % 7 === 0 ? 2 : 1,
      phase: (i * 1.618) % (Math.PI * 2),
      color: i % 4 === 0 ? '#67e8f9' : i % 3 === 0 ? '#c084fc' : '#e0f2fe',
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(200, Math.round(rect.width || window.innerWidth || 360));
      const h = Math.max(200, Math.round(rect.height || window.innerHeight || 560));
      // Integer pixel resolution for crisp 1:1 pixel grid
      const scale = Math.max(2, Math.min(4, Math.round(Math.min(w, h) / 220)));
      canvas.width = Math.round(w / scale);
      canvas.height = Math.round(h / scale);
    };

    resize();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => resize())
        : null;
    observer?.observe(canvas);

    const render = (now: number) => {
      const cw = canvas.width;
      const ch = canvas.height;
      ctx.clearRect(0, 0, cw, ch);
      ctx.imageSmoothingEnabled = false;

      const t = now * 0.001;

      // Render subtle drifting glass sparkles & twinkling cosmic prism motes
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const pulse = 0.5 + 0.5 * Math.sin(t * 1.8 + m.phase);
        if (pulse < 0.25) continue;

        const px = Math.round(((m.x * cw + t * m.speed * cw * 0.15) % cw));
        const py = Math.round(((m.y * ch + Math.sin(t * 0.5 + m.phase) * 6) % ch));

        ctx.fillStyle = m.color;
        ctx.globalAlpha = Math.min(0.9, pulse * 0.85);
        ctx.fillRect(px, py, m.size, m.size);

        // 4-point glass glint cross on prominent motes
        if (m.size > 1 && pulse > 0.82) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px - 1, py, 1, 1);
          ctx.fillRect(px + m.size, py, 1, 1);
          ctx.fillRect(px, py - 1, 1, 1);
          ctx.fillRect(px, py + m.size, 1, 1);
        }
      }
      ctx.globalAlpha = 1.0;
    };

    render(performance.now());

    if (!prefersReducedMotion) {
      const tick = (now: number) => {
        rafId = window.requestAnimationFrame(tick);
        if (typeof document !== 'undefined' && document.hidden) return;
        if (now - lastDraw < 50) return; // ~20 FPS low overhead
        lastDraw = now;
        render(now);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, []);

  return (
    <div
      data-testid="hub-play-cosmic-backdrop"
      className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none z-0 bg-[#030714]"
      aria-hidden="true"
    >
      {/* 1. High-Fidelity Pixel-Art Background Image Texture */}
      {!imageError && (
        <img
          src={COSMIC_REALM_BG_URL}
          alt="Cosmic Pixel Realm Background"
          referrerPolicy="no-referrer"
          onLoad={() => setImageLoaded(true)}
          onError={() => setImageError(true)}
          className={`absolute inset-0 w-full h-full object-cover object-center pixelated transition-opacity duration-500 ${
            imageLoaded ? 'opacity-85' : 'opacity-0'
          }`}
          style={{ imageRendering: 'pixelated' }}
        />
      )}

      {/* Fallback procedural canvas gradient if image is loading or fails */}
      {(!imageLoaded || imageError) && (
        <div className="absolute inset-0 bg-gradient-to-b from-[#030718] via-[#071333] to-[#04081c]" />
      )}

      {/* 2. Smooth Crisp Glass Polishing Overlays */}
      {/* Glass specular sheen ribbon (polished diagonal reflection) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(135deg, rgba(255, 255, 255, 0.07) 0%, rgba(56, 189, 248, 0.05) 30%, transparent 55%), linear-gradient(115deg, transparent 20%, rgba(255, 255, 255, 0.05) 38%, rgba(56, 189, 248, 0.08) 42%, transparent 48%)',
        }}
      />

      {/* Crisp optical glass depth vignette for perfect UI contrast */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 35%, rgba(3, 7, 20, 0.15) 0%, rgba(3, 7, 20, 0.65) 60%, rgba(2, 5, 14, 0.92) 100%)',
        }}
      />

      {/* Subtle top horizontal specular glass rail */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#38bdf8]/40 to-transparent" />

      {/* 3. Ambient Twinkling Cosmic Glass Motes Canvas */}
      <canvas
        ref={canvasRef}
        className="pixelated absolute inset-0 w-full h-full pointer-events-none select-none z-10"
        style={{ imageRendering: 'pixelated' }}
      />

      {/* Bottom Horizon Crisp Glass Edge Trim */}
      <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#38bdf8]/30 to-transparent" />
    </div>
  );
};
