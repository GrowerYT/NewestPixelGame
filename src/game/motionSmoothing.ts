/**
 * Frame-rate-independent motion smoothing, fixed-timestep interpolation,
 * organic animation easing, and native refresh-rate (FPS / Hz) pacing monitor.
 *
 * Pure math module — zero DOM dependencies so it is fully unit-testable.
 */

export const FIXED_PHYSICS_DT = 1 / 120;
export const MAX_FRAME_DT = 0.05;
export const MAX_PHYSICS_SUBSTEPS = 6;

const STANDARD_REFRESH_RATES = [
  30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 200, 240, 300, 360,
] as const;

export interface FrameMetrics {
  /** Smoothed instantaneous frames per second */
  fps: number;
  /** Estimated display refresh rate in Hz (snapped cleanly to standard panel tiers) */
  displayHz: number;
  /** Exponentially smoothed frame delta in milliseconds */
  frameTimeMs: number;
  /** Number of valid frame intervals recorded */
  sampleCount: number;
}

/** Clamp a numeric value into [min, max]. */
export function clamp(val: number, min: number, max: number): number {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

/** Linear interpolation between a and b by t in [0, 1]. */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Frame-rate-independent exponential damping.
 * Approaches `target` identically whether running at 60Hz, 120Hz, 144Hz, or 240Hz.
 */
export function expDamp(
  current: number,
  target: number,
  lambda: number,
  dt: number
): number {
  if (dt <= 0) return current;
  if (lambda <= 0) return current;
  const factor = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * factor;
}

/** C1-continuous Hermite smoothstep mapping x from [edge0, edge1] into [0, 1]. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Smooth cubic ease-out for gentle deceleration curves. */
export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

/** Gentle sinusoidal ease-in-out. */
export function easeInOutSine(t: number): number {
  const c = clamp(t, 0, 1);
  return -(Math.cos(Math.PI * c) - 1) * 0.5;
}

/**
 * Organic 3-phase action swing curve (0 -> 1 input progress):
 * brief anticipation windup (0..0.18), energetic follow-through arc (0.18..0.62),
 * and soft recovery settle (0.62..1.0).
 */
export function easeActionSwing(progress: number): number {
  const p = clamp(progress, 0, 1);
  if (p < 0.18) {
    const u = p / 0.18;
    return -0.14 * Math.sin(u * Math.PI * 0.5);
  }
  if (p < 0.62) {
    const u = (p - 0.18) / 0.44;
    const eased = 1 - Math.pow(1 - u, 2.4);
    return -0.14 + 1.14 * eased;
  }
  const u = (p - 0.62) / 0.38;
  return 1 - 0.12 * easeInOutSine(u);
}

/**
 * Snaps a raw measured refresh rate (Hz) to the nearest canonical monitor refresh
 * tier when within ±7%, preventing 59.8Hz / 119.4Hz / 143.6Hz readout flicker.
 */
export function quantizeDisplayHz(rawHz: number): number {
  if (!Number.isFinite(rawHz) || rawHz <= 0) return 60;
  const clamped = clamp(rawHz, 15, 480);
  let best: number | null = null;
  let bestRelErr = Infinity;
  for (const tier of STANDARD_REFRESH_RATES) {
    const relErr = Math.abs(clamped - tier) / tier;
    if (relErr <= 0.075 && relErr < bestRelErr) {
      best = tier;
      bestRelErr = relErr;
    }
  }
  return best ?? Math.round(clamped);
}

/**
 * Rolling frame-pacing & display-Hz estimator designed to be updated once per
 * `requestAnimationFrame` without allocating per-frame arrays.
 */
export class FramePacingMonitor {
  private readonly ringSize = 60;
  private readonly deltas: Float64Array;
  private readonly scratch: Float64Array;
  private writeIdx = 0;
  private count = 0;
  private lastTimestampMs: number | null = null;
  private emaFrameMs = 16.6667;
  private estimatedHz = 60;

  constructor() {
    this.deltas = new Float64Array(this.ringSize);
    this.scratch = new Float64Array(this.ringSize);
  }

  public reset(): void {
    this.writeIdx = 0;
    this.count = 0;
    this.lastTimestampMs = null;
    this.emaFrameMs = 16.6667;
    this.estimatedHz = 60;
  }

  /** Record a new rAF frame timestamp (in ms). Returns the clamped delta in seconds. */
  public recordFrame(nowMs: number): number {
    if (this.lastTimestampMs === null) {
      this.lastTimestampMs = nowMs;
      return 1 / 60;
    }
    const rawDeltaMs = nowMs - this.lastTimestampMs;
    this.lastTimestampMs = nowMs;

    // Ignore pauses / background tab jumps (>250ms) or duplicate timestamps
    if (rawDeltaMs > 0.5 && rawDeltaMs <= 250) {
      this.deltas[this.writeIdx] = rawDeltaMs;
      this.writeIdx = (this.writeIdx + 1) % this.ringSize;
      if (this.count < this.ringSize) this.count += 1;

      const alpha = this.count < 8 ? 0.25 : 0.08;
      this.emaFrameMs = this.emaFrameMs + (rawDeltaMs - this.emaFrameMs) * alpha;

      // Update panel Hz tier once we have enough frames using the lower-quartile
      // (p25) frame delta so occasional heavy frames do not drag down detected Hz.
      if (this.count >= 6) {
        const n = this.count;
        for (let i = 0; i < n; i++) {
          this.scratch[i] = this.deltas[i];
        }
        // Insertion sort on <= 60 elements (zero heap allocations)
        for (let i = 1; i < n; i++) {
          const key = this.scratch[i];
          let j = i - 1;
          while (j >= 0 && this.scratch[j] > key) {
            this.scratch[j + 1] = this.scratch[j];
            j -= 1;
          }
          this.scratch[j + 1] = key;
        }
        const p25DeltaMs = this.scratch[Math.floor(n * 0.25)];
        if (p25DeltaMs > 0.5) {
          this.estimatedHz = quantizeDisplayHz(1000 / p25DeltaMs);
        }
      }
    }

    return clamp(rawDeltaMs / 1000, 0, MAX_FRAME_DT);
  }

  public getMetrics(): FrameMetrics {
    const safeMs = Math.max(1, this.emaFrameMs);
    const fps = Math.max(1, Math.round(1000 / safeMs));
    return {
      fps,
      displayHz: Math.max(this.estimatedHz, quantizeDisplayHz(fps)),
      frameTimeMs: Math.round(safeMs * 10) / 10,
      sampleCount: this.count,
    };
  }
}

export interface SmoothCameraState {
  lookAheadX: number;
  lookAheadY: number;
}

export function createSmoothCameraState(): SmoothCameraState {
  return { lookAheadX: 0, lookAheadY: 0 };
}

export interface SmoothCameraStepParams {
  camX: number;
  camY: number;
  focusX: number;
  focusY: number;
  vx: number;
  vy: number;
  viewW: number;
  viewH: number;
  maxCamX: number;
  maxCamY: number;
  macroBlend: number;
  dt: number;
}

/**
 * Steps a soft, look-ahead camera with critically-damped exponential tracking
 * so horizontal starts/stops and jumps flow without jarring camera snaps.
 */
export function stepSmoothCamera(
  state: SmoothCameraState,
  params: SmoothCameraStepParams
): { camX: number; camY: number } {
  const {
    camX,
    camY,
    focusX,
    focusY,
    vx,
    vy,
    viewW,
    viewH,
    maxCamX,
    maxCamY,
    macroBlend,
    dt,
  } = params;

  const normalWeight = 1 - clamp(macroBlend, 0, 1);
  // Subtle velocity look-ahead: glides smoothly forward during sustained runs
  const targetLookX = clamp(vx * 0.14, -36, 36) * normalWeight;
  const targetLookY = clamp(vy * 0.045, -18, 24) * normalWeight;

  state.lookAheadX = expDamp(state.lookAheadX, targetLookX, 3.6, dt);
  state.lookAheadY = expDamp(state.lookAheadY, targetLookY, 4.2, dt);

  const focusAnchorY = 0.54 + (0.44 - 0.54) * macroBlend;
  const desiredX = clamp(focusX + state.lookAheadX - viewW * 0.5, 0, maxCamX);
  const desiredY = clamp(focusY + state.lookAheadY - viewH * focusAnchorY, 0, maxCamY);

  const rateX = macroBlend > 0.01 ? 11.5 : 8.4;
  const rateY = macroBlend > 0.01 ? 11.5 : 7.6;

  return {
    camX: expDamp(camX, desiredX, rateX, dt),
    camY: expDamp(camY, desiredY, rateY, dt),
  };
}

export interface SmoothPlayerVisualState {
  prevX: number;
  prevY: number;
  smoothVx: number;
  smoothVy: number;
  walkBlend: number;
  airBlend: number;
  squashY: number;
  squashVel: number;
  leanRad: number;
}

export function createSmoothPlayerVisualState(x: number, y: number): SmoothPlayerVisualState {
  return {
    prevX: x,
    prevY: y,
    smoothVx: 0,
    smoothVy: 0,
    walkBlend: 0,
    airBlend: 0,
    squashY: 1,
    squashVel: 0,
    leanRad: 0,
  };
}

export function applySquashImpulse(
  state: SmoothPlayerVisualState,
  targetSquashY: number
): void {
  state.squashY = clamp(targetSquashY, 0.84, 1.16);
  state.squashVel = 0;
}

/**
 * Updates continuous character animation state (velocity easing, walk/idle blend,
 * damped spring squash-and-stretch, and subtle forward lean) every render frame.
 */
export function stepSmoothPlayerVisual(
  state: SmoothPlayerVisualState,
  vx: number,
  vy: number,
  grounded: boolean,
  dt: number
): { scaleX: number; scaleY: number; leanRad: number } {
  const safeDt = clamp(dt, 0, MAX_FRAME_DT);

  state.smoothVx = expDamp(state.smoothVx, vx, 16, safeDt);
  state.smoothVy = expDamp(state.smoothVy, vy, 14, safeDt);

  const targetWalk = grounded ? smoothstep(6, 175, Math.abs(state.smoothVx)) : 0;
  state.walkBlend = expDamp(state.walkBlend, targetWalk, 13, safeDt);

  const targetAir = grounded ? 0 : 1;
  state.airBlend = expDamp(state.airBlend, targetAir, 15, safeDt);

  // Damped harmonic spring back toward 1.0 for organic squash & stretch recovery
  const stiffness = 210;
  const damping = 18;
  const force = (1 - state.squashY) * stiffness - state.squashVel * damping;
  state.squashVel += force * safeDt;
  state.squashY = clamp(state.squashY + state.squashVel * safeDt, 0.84, 1.16);

  // Subtle lean proportional to horizontal momentum
  const targetLean = clamp((state.smoothVx / 240) * 0.055, -0.065, 0.065);
  state.leanRad = expDamp(state.leanRad, targetLean, 11, safeDt);

  // Area-preserving inverse X scale (keeps character volume natural during squash/stretch)
  const scaleY = state.squashY;
  const scaleX = 1 / Math.sqrt(scaleY);

  return { scaleX, scaleY, leanRad: state.leanRad };
}
