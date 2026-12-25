import React, { useEffect, useRef, useState } from 'react';
import {
  PERFECT_CATCH_THRESHOLD,
  type FishAiPattern,
  type PondTier,
} from '../../game/pondCatalog.ts';

export interface FishingMiniGameOverlayProps {
  pondTier: PondTier;
  aiPattern: FishAiPattern;
  difficulty: number; // 0.25 .. 0.88
  fishSpeedMult: number;
  barWidthMult: number; // rod tier * bait bonus
  inHotspot: boolean;
  onComplete: (qualityScore: number, isPerfect: boolean) => void;
  onEscape: () => void;
}

/**
 * Stardew-style gravity/momentum catch bar mini-game.
 * Hold pointer/touch or Spacebar to lift the catch zone with smooth inertia.
 */
export const FishingMiniGameOverlay: React.FC<FishingMiniGameOverlayProps> = ({
  pondTier,
  aiPattern,
  difficulty,
  fishSpeedMult,
  barWidthMult,
  inHotspot,
  onComplete,
  onEscape,
}) => {
  const holdingRef = useRef(false);
  const doneRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);

  // Normalized coordinates: 0 = bottom, 1 = top
  const barHeight = Math.max(0.2, Math.min(0.42, 0.26 * barWidthMult));
  const barPosRef = useRef(0.18);
  const barVelRef = useRef(0);
  const fishPosRef = useRef(0.35);
  const fishTargetRef = useRef(0.55);
  const fishTimerRef = useRef(0.9);
  const progressRef = useRef(0.28);
  const totalTimeRef = useRef(0);
  const onTargetTimeRef = useRef(0);

  const [uiState, setUiState] = useState({
    barPos: 0.18,
    fishPos: 0.35,
    progress: 0.28,
    onTarget: false,
    accuracy: 1,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        holdingRef.current = true;
      } else if (e.code === 'Escape') {
        if (!doneRef.current) {
          doneRef.current = true;
          onEscape();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        holdingRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onEscape]);

  useEffect(() => {
    lastTsRef.current = performance.now();
    const tick = (now: number) => {
      if (doneRef.current) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTsRef.current) / 1000));
      lastTsRef.current = now;

      // 1. Player catch bar gravity & upward thrust
      const accel = holdingRef.current ? 1.85 : -1.55;
      barVelRef.current += accel * dt;
      barVelRef.current = Math.max(-1.25, Math.min(1.25, barVelRef.current));
      barPosRef.current += barVelRef.current * dt;
      const maxBarPos = 1 - barHeight;
      if (barPosRef.current < 0) {
        barPosRef.current = 0;
        barVelRef.current = Math.abs(barVelRef.current) * 0.28; // soft floor bounce
      } else if (barPosRef.current > maxBarPos) {
        barPosRef.current = maxBarPos;
        barVelRef.current = -Math.abs(barVelRef.current) * 0.12;
      }

      // 2. Species AI fish movement
      fishTimerRef.current -= dt;
      if (fishTimerRef.current <= 0) {
        if (aiPattern === 'sinker') {
          fishTargetRef.current = Math.random() < 0.6 ? Math.random() * 0.25 : 0.35 + Math.random() * 0.55;
          fishTimerRef.current = 0.7 + Math.random() * 0.9;
        } else if (aiPattern === 'darting') {
          fishTargetRef.current = 0.06 + Math.random() * 0.88;
          fishTimerRef.current = 0.35 + Math.random() * 0.55;
        } else if (aiPattern === 'erratic') {
          fishTargetRef.current = 0.04 + Math.random() * 0.92;
          fishTimerRef.current = 0.28 + Math.random() * 0.48;
        } else {
          fishTargetRef.current = 0.1 + Math.random() * 0.8;
          fishTimerRef.current = 0.9 + Math.random() * 1.1;
        }
      }
      const baseSpeed = (0.38 + difficulty * 0.85) * fishSpeedMult;
      const patternMult =
        aiPattern === 'erratic' ? 1.25 : aiPattern === 'darting' ? 1.15 : aiPattern === 'sinker' ? 0.95 : 0.82;
      const diff = fishTargetRef.current - fishPosRef.current;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), baseSpeed * patternMult * dt);
      fishPosRef.current = Math.max(0.03, Math.min(0.97, fishPosRef.current + step));

      // 3. Overlap check & progress update
      const onTarget =
        fishPosRef.current >= barPosRef.current - 0.025 &&
        fishPosRef.current <= barPosRef.current + barHeight + 0.025;
      totalTimeRef.current += dt;
      if (onTarget) {
        onTargetTimeRef.current += dt;
        progressRef.current = Math.min(1, progressRef.current + dt * 0.36);
      } else {
        const drainRate = 0.14 + difficulty * 0.12;
        progressRef.current = Math.max(0, progressRef.current - dt * drainRate);
      }

      const accuracy =
        totalTimeRef.current > 0 ? onTargetTimeRef.current / totalTimeRef.current : 1;

      setUiState({
        barPos: barPosRef.current,
        fishPos: fishPosRef.current,
        progress: progressRef.current,
        onTarget,
        accuracy,
      });

      if (progressRef.current >= 1) {
        doneRef.current = true;
        const qualityScore = Math.max(0, Math.min(1, accuracy));
        onComplete(qualityScore, qualityScore >= PERFECT_CATCH_THRESHOLD);
        return;
      }
      if (progressRef.current <= 0) {
        doneRef.current = true;
        onEscape();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [aiPattern, barHeight, difficulty, fishSpeedMult, onComplete, onEscape]);

  const tierLabel =
    pondTier === 'grotto' ? 'Sunken Grotto' : pondTier === 'deep' ? 'Deep Basin' : 'Shallow Brook';

  return (
    <div
      data-testid="fishing-minigame-overlay"
      className="fixed right-5 top-1/2 -translate-y-1/2 z-50 select-none touch-none flex flex-col items-center gap-2 rounded-2xl border border-sky-400/50 bg-[#061325]/92 p-3 shadow-2xl"
      onPointerDown={() => {
        holdingRef.current = true;
      }}
      onPointerUp={() => {
        holdingRef.current = false;
      }}
      onPointerLeave={() => {
        holdingRef.current = false;
      }}
      onPointerCancel={() => {
        holdingRef.current = false;
      }}
    >
      <div className="flex flex-col items-center text-center">
        <span className="text-[10px] font-bold uppercase tracking-widest text-sky-300">
          {tierLabel}
        </span>
        {inHotspot && (
          <span className="text-[9px] font-semibold text-amber-300">★ Hotspot Bonus</span>
        )}
      </div>

      <div className="flex items-stretch gap-2">
        {/* Main Gravity Catch Track */}
        <div className="relative h-56 w-9 overflow-hidden rounded-xl border border-sky-300/40 bg-gradient-to-b from-sky-900 via-cyan-950 to-slate-950">
          {/* Player Catch Bar */}
          <div
            className={`absolute left-0.5 right-0.5 rounded-lg border transition-colors ${
              uiState.onTarget
                ? 'border-emerald-200 bg-emerald-400/70 shadow-[0_0_12px_rgba(52,211,153,0.7)]'
                : 'border-sky-300/70 bg-sky-400/45'
            }`}
            style={{
              height: `${barHeight * 100}%`,
              bottom: `${uiState.barPos * 100}%`,
            }}
          />

          {/* Fish Target Marker */}
          <div
            className="absolute left-1/2 -translate-x-1/2 translate-y-1/2 text-sm leading-none drop-shadow-[0_0_6px_rgba(253,224,71,0.9)]"
            style={{ bottom: `${uiState.fishPos * 100}%` }}
          >
            🐟
          </div>
        </div>

        {/* Vertical Catch Progress Bar */}
        <div className="relative h-56 w-2.5 overflow-hidden rounded-full border border-slate-600/80 bg-slate-900">
          <div
            className={`absolute bottom-0 left-0 right-0 rounded-full transition-colors ${
              uiState.accuracy >= PERFECT_CATCH_THRESHOLD
                ? 'bg-gradient-to-t from-emerald-500 to-amber-300'
                : 'bg-gradient-to-t from-emerald-600 to-teal-300'
            }`}
            style={{ height: `${uiState.progress * 100}%` }}
          />
        </div>
      </div>

      <div className="text-center text-[10px] font-semibold text-sky-100/90">
        Hold / Space
      </div>
      <div className="text-[10px] font-mono text-emerald-300">
        {Math.round(uiState.accuracy * 100)}% Acc
        {uiState.accuracy >= PERFECT_CATCH_THRESHOLD ? ' · PERFECT' : ''}
      </div>
    </div>
  );
};
