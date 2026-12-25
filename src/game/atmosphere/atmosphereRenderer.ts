import type { WorldSceneryTheme } from '../catalogIds.ts';
import { computeSignatureEventEnvelope } from '../sceneryThemeRenderers.ts';
import {
  type AtmosphereEngine,
  MAX_ATMO_PARTICLES,
  MAX_ATMO_SPLASHES,
} from './atmosphereEngine.ts';
import {
  type AtmosphereGradeSpec,
  type AtmosphereLightShaftSpec,
  type AtmosphereParticleSpec,
  getAtmosphereProfile,
  resolveAtmosphereKey,
} from './atmosphereProfiles.ts';

function rgba(rgb: [number, number, number], a: number): string {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

/**
 * Pass 1 (Midground): Renders subtle aerial-perspective horizon haze & glow
 * strictly behind world terrain tiles.
 */
export function renderMidgroundAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  engine: AtmosphereEngine,
  _camX: number,
  camY: number,
  _nowMs: number
): void {
  const g = engine.activeGrade;
  if (g.midgroundHazeAlpha <= 0.005 && g.horizonGlowAlpha <= 0.005) return;

  ctx.save();
  const altOffset = Math.max(-24, Math.min(24, -camY * 0.04));
  const horizonY = h * 0.58 + altOffset;

  if (g.horizonGlowAlpha > 0.005) {
    const glowGrad = ctx.createLinearGradient(0, horizonY - h * 0.28, 0, horizonY + h * 0.24);
    glowGrad.addColorStop(0, rgba(g.horizonGlowColor, 0));
    glowGrad.addColorStop(0.55, rgba(g.horizonGlowColor, g.horizonGlowAlpha));
    glowGrad.addColorStop(1, rgba(g.horizonGlowColor, 0));
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, horizonY - h * 0.28, w, h * 0.52);
  }

  if (g.midgroundHazeAlpha > 0.005) {
    const hazeGrad = ctx.createLinearGradient(0, h * 0.45, 0, h);
    hazeGrad.addColorStop(0, rgba(g.midgroundHazeColor, 0));
    hazeGrad.addColorStop(1, rgba(g.midgroundHazeColor, g.midgroundHazeAlpha));
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, h * 0.45, w, h * 0.55);
  }
  ctx.restore();
}

function drawLightShafts(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shafts: AtmosphereLightShaftSpec,
  nowMs: number,
  visibilityFactor: number,
  eventBoost: number,
  qualityScale: number
): void {
  if (!shafts.enabled || visibilityFactor <= 0.02) return;
  const count = Math.max(1, Math.round(shafts.count * qualityScale));
  const t = nowMs * 0.001 * shafts.driftSpeed;
  const baseAlpha = shafts.alpha * visibilityFactor * eventBoost;
  if (baseAlpha <= 0.004) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const span = w + h * 0.6;
  for (let i = 0; i < count; i++) {
    const frac = ((i + 0.5) / count + t * (0.12 + (i % 3) * 0.04)) % 1;
    const x = -h * 0.2 + frac * span;
    const width = shafts.widthMin + (shafts.widthMax - shafts.widthMin) * ((i * 0.37) % 1);
    const pulse = 0.72 + 0.28 * Math.sin(t * 2.1 + i * 1.9);

    ctx.save();
    ctx.translate(x, -20);
    ctx.rotate(shafts.angleRad);
    const grad = ctx.createLinearGradient(0, 0, 0, h * 1.25);
    grad.addColorStop(0, shafts.color);
    grad.addColorStop(0.55, shafts.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = baseAlpha * pulse;
    ctx.fillStyle = grad;
    ctx.fillRect(-width * 0.5, 0, width, h * 1.25);
    ctx.restore();
  }
  ctx.restore();
}

function drawGradeAndVignette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  grade: AtmosphereGradeSpec,
  eventIntensity: number,
  pulseColor: [number, number, number],
  pulseAlpha: number
): void {
  // Subtle ambient tint wash
  if (grade.ambientAlpha > 0.004) {
    ctx.save();
    ctx.globalCompositeOperation = grade.blendMode;
    ctx.fillStyle = rgba(grade.ambientTint, grade.ambientAlpha);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Signature-event gameplay-readable edge pulse
  if (eventIntensity > 0.01 && pulseAlpha > 0.004) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const eGrad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      Math.min(w, h) * 0.25,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    );
    eGrad.addColorStop(0, rgba(pulseColor, 0));
    eGrad.addColorStop(1, rgba(pulseColor, pulseAlpha * eventIntensity));
    ctx.fillStyle = eGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Depth-responsive vignette
  if (grade.vignetteAlpha > 0.005) {
    ctx.save();
    const vGrad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.3,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.75
    );
    vGrad.addColorStop(0, rgba(grade.vignetteColor, 0));
    vGrad.addColorStop(1, rgba(grade.vignetteColor, grade.vignetteAlpha));
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

function drawParticleShape(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  size: number,
  spec: AtmosphereParticleSpec,
  useAccent: boolean,
  alpha: number,
  depth: number
): void {
  const color = useAccent ? spec.accentColor : spec.color;
  const px = Math.round(sx);
  const py = Math.round(sy);
  const sz = Math.max(1, Math.round(size * depth));

  if (spec.glowColor && (spec.glowAlpha ?? 0) > 0.04) {
    ctx.globalAlpha = alpha * (spec.glowAlpha ?? 0.16);
    ctx.fillStyle = spec.glowColor;
    ctx.fillRect(px - sz, py - sz, sz * 3, sz * 3);
  }

  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  if (spec.species === 'rain') {
    ctx.fillRect(px, py, Math.max(1, Math.round(sz * 0.6)), Math.max(4, sz * 4));
  } else if (spec.species === 'petal') {
    ctx.fillRect(px, py, sz + 1, Math.max(1, sz - 1));
    ctx.fillRect(px + 1, py + 1, Math.max(1, sz - 1), Math.max(1, sz - 1));
  } else if (spec.species === 'bubble') {
    ctx.fillRect(px, py, sz, 1);
    ctx.fillRect(px, py + sz - 1, sz, 1);
    ctx.fillRect(px, py, 1, sz);
    ctx.fillRect(px + sz - 1, py, 1, sz);
  } else if (spec.species === 'star_mote' && sz >= 2) {
    ctx.fillRect(px, py - 1, 1, 3);
    ctx.fillRect(px - 1, py, 3, 1);
  } else {
    ctx.fillRect(px, py, sz, sz);
  }
}

/**
 * Pass 2 (Foreground): Draws world-space reactive particles + splashes,
 * screen-space light shafts, ambient color grade, signature event pulse,
 * and depth-responsive vignette. Called after world tiles & entities,
 * BEFORE crisp selection reticles, damage popups, and HUD.
 */
export function renderForegroundAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  engine: AtmosphereEngine,
  camX: number,
  camY: number,
  viewScale: number,
  nowMs: number
): void {
  const spec = engine.profile.particles;
  const ev = engine.profile.signatureEvent;

  // 1. World-space reactive foreground particles & splashes
  ctx.save();
  ctx.scale(viewScale, viewScale);
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < MAX_ATMO_PARTICLES; i++) {
    const p = engine.particles[i];
    if (!p.active) continue;
    const lifeFrac = Math.min(1, p.life / Math.max(0.1, p.maxLife));
    const fade = lifeFrac < 0.15 ? lifeFrac / 0.15 : 1;
    drawParticleShape(
      ctx,
      p.x - camX,
      p.y - camY,
      p.size,
      spec,
      p.useAccent,
      p.alpha * fade,
      p.depth
    );
  }

  for (let i = 0; i < MAX_ATMO_SPLASHES; i++) {
    const s = engine.splashes[i];
    if (!s.active) continue;
    const a = Math.max(0, s.life / Math.max(0.05, s.maxLife));
    ctx.globalAlpha = a * 0.85;
    ctx.fillStyle = s.color;
    const sz = Math.max(1, Math.round(s.size));
    ctx.fillRect(Math.round(s.x - camX), Math.round(s.y - camY), sz, sz);
  }
  ctx.restore();

  // 2. Screen-space angled soft light shafts / god-rays (fade out underground)
  const skyVis = Math.max(0, 1 - engine.subterraneanFactor);
  const shaftBoost = 1 + (ev.shaftBoost - 1) * engine.eventIntensity;
  drawLightShafts(
    ctx,
    w,
    h,
    engine.profile.lightShafts,
    nowMs,
    skyVis,
    shaftBoost,
    engine.qualityScale
  );

  // 3. Ambient color grade wash, signature event pulse, and vignette
  drawGradeAndVignette(
    ctx,
    w,
    h,
    engine.activeGrade,
    engine.eventIntensity,
    ev.gradePulseColor,
    ev.gradePulseAlpha
  );
}

/**
 * Lightweight stateless preview overlay used inside ScenicModulatorModal.
 */
export function renderScenicPreviewAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: WorldSceneryTheme,
  nowMs: number
): void {
  const key = resolveAtmosphereKey(undefined, theme);
  const profile = getAtmosphereProfile(key);
  const t = nowMs * 0.001;
  const ev = profile.signatureEvent;
  const eventIntensity = computeSignatureEventEnvelope(t, ev.periodSec, ev.durationSec, 0, true).intensity;

  drawLightShafts(ctx, w, h, profile.lightShafts, nowMs, 0.9, 1 + 0.35 * eventIntensity, 0.75);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const spec = profile.particles;
  const count = Math.min(22, Math.max(10, Math.round(spec.baseCount * 0.35)));
  for (let i = 0; i < count; i++) {
    const seed = i * 19.37 + 3.1;
    const fx = ((seed * 0.31 + (spec.speedX * t) / Math.max(1, w)) % 1 + 1) % 1;
    const fy = ((seed * 0.57 + (spec.speedY * t) / Math.max(1, h)) % 1 + 1) % 1;
    const sway = Math.sin(t * spec.swayFreq + seed) * spec.swayAmp * 0.25;
    drawParticleShape(
      ctx,
      fx * w + sway,
      fy * h,
      Math.max(1, spec.sizeMin),
      spec,
      i % 3 === 0,
      0.72,
      0.85
    );
  }
  ctx.restore();

  drawGradeAndVignette(
    ctx,
    w,
    h,
    profile.grade,
    eventIntensity,
    ev.gradePulseColor,
    ev.gradePulseAlpha * 0.7
  );
}
