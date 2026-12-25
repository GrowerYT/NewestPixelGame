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
  type AtmosphereVolumetricSpec,
  getAtmosphereProfile,
  resolveAtmosphereKey,
} from './atmosphereProfiles.ts';

function rgba(rgb: [number, number, number], a: number): string {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

/**
 * Renders restrained, non-glare midground atmospheric depth bands behind terrain.
 * Deliberately avoids colored radial lens flares, full-screen additive washes, and
 * blinding corona blooms so block palettes and character colors stay true and crisp.
 */
function drawVolumetricMidgroundLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  vol: AtmosphereVolumetricSpec,
  camX: number,
  camY: number,
  nowMs: number,
  visibilityFactor: number,
  eventIntensity: number,
  qualityScale: number
): void {
  if (vol.kind === 'none' || vol.alpha <= 0.004 || visibilityFactor <= 0.02) return;

  const t = nowMs * 0.001 * vol.speed;
  const effAlpha = Math.min(0.085, vol.alpha * visibilityFactor * (1 + 0.25 * eventIntensity));
  const bands = Math.max(1, Math.round(vol.bandCount * Math.max(0.5, qualityScale)));
  const parX = camX * 0.05;
  const altOffset = Math.max(-18, Math.min(18, -camY * 0.025));

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  if (vol.kind === 'aurora_curtain') {
    // Soft high-sky aurora veil strictly in upper sky band (never washes terrain)
    for (let i = 0; i < bands; i++) {
      const frac = (i + 0.5) / bands;
      const waveX = ((frac * w + Math.sin(t * 0.7 + i * 1.4) * w * 0.1 - parX * 0.35) % (w + 160) + (w + 160)) % (w + 160) - 80;
      const ribbonW = Math.max(44, w * (0.12 + (i % 2) * 0.04));
      const topY = h * (0.04 + (i % 2) * 0.05) + Math.sin(t * 1.0 + i) * 6;
      const ribbonH = h * 0.26;
      const col = i % 2 === 0 ? vol.primaryColor : vol.secondaryColor;
      const pulse = 0.75 + 0.25 * Math.sin(t * 1.6 + i * 1.7);

      const grad = ctx.createLinearGradient(waveX, topY, waveX, topY + ribbonH);
      grad.addColorStop(0, rgba(col, 0));
      grad.addColorStop(0.35, rgba(col, effAlpha * pulse));
      grad.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(waveX - ribbonW * 0.5, topY, ribbonW, ribbonH);
    }
  } else if (
    vol.kind === 'spindrift' ||
    vol.kind === 'smog_plumes' ||
    vol.kind === 'toxic_vapor' ||
    vol.kind === 'crimson_eclipse'
  ) {
    // Low, soft drifting horizon mist pockets (no radial colored lens halo)
    const baseTop = vol.kind === 'crimson_eclipse' ? 0.64 : 0.68;
    for (let i = 0; i < bands; i++) {
      const bandY = h * (baseTop + (i / Math.max(1, bands)) * 0.26) + Math.sin(t * 1.3 + i * 1.8) * 6 + altOffset * 0.4;
      const bandH = h * (0.11 + (i % 2) * 0.04);
      const shiftX = (((-t * 36 * (1 + i * 0.2) - parX * (0.4 + i * 0.15)) % w) + w) % w;
      const col = i % 2 === 0 ? vol.primaryColor : vol.secondaryColor;
      const pulse = 0.78 + 0.22 * Math.sin(t * 1.7 + i * 1.3);

      const g = ctx.createLinearGradient(0, bandY - bandH * 0.5, 0, bandY + bandH * 0.5);
      g.addColorStop(0, rgba(col, 0));
      g.addColorStop(0.5, rgba(col, effAlpha * pulse));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      const pocketW = w * 0.55;
      ctx.fillRect(shiftX - pocketW * 0.5, bandY - bandH * 0.5, pocketW, bandH);
      ctx.fillRect(shiftX - pocketW * 0.5 + w, bandY - bandH * 0.5, pocketW, bandH);
      ctx.fillRect(shiftX - pocketW * 0.5 - w, bandY - bandH * 0.5, pocketW, bandH);
    }
  } else if (vol.kind === 'sakura_mist' || vol.kind === 'crystal_caustics') {
    // Calm lower valley / cavern mist band (no floating bokeh lens circles)
    const mistY = h * 0.72 + altOffset * 0.45;
    const mistGrad = ctx.createLinearGradient(0, mistY - h * 0.14, 0, h);
    mistGrad.addColorStop(0, rgba(vol.primaryColor, 0));
    mistGrad.addColorStop(0.55, rgba(vol.primaryColor, effAlpha * 0.85));
    mistGrad.addColorStop(1, rgba(vol.secondaryColor, effAlpha * 0.55));
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, mistY - h * 0.14, w, h - (mistY - h * 0.14));
  } else if (vol.kind === 'inferno_heat') {
    // Restrained rising lower-horizon volcanic mist bands
    for (let i = 0; i < bands; i++) {
      const phase = (t * 0.35 + i / bands) % 1;
      const yPos = h * (0.94 - phase * 0.36);
      const bandH = h * 0.1;
      const fade = Math.sin(phase * Math.PI);
      const col = i % 2 === 0 ? vol.primaryColor : vol.secondaryColor;
      const grad = ctx.createLinearGradient(0, yPos - bandH * 0.5, 0, yPos + bandH * 0.5);
      grad.addColorStop(0, rgba(col, 0));
      grad.addColorStop(0.5, rgba(col, effAlpha * 0.75 * fade));
      grad.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0, yPos - bandH * 0.5, w, bandH);
    }
  } else {
    // Quiet distant horizontal atmospheric veil for sun_haze, solar_corona, nebula_veil,
    // dyson_pulse, lensing_arc, and dome_glint — strictly NO colored radial lens flares or glare sweeps
    for (let i = 0; i < bands; i++) {
      const bandY = h * (0.52 + i * 0.14) + Math.sin(t * 0.7 + i * 1.5) * 4 + altOffset * 0.35;
      const bandH = h * 0.16;
      const col = i % 2 === 0 ? vol.primaryColor : vol.secondaryColor;
      const grad = ctx.createLinearGradient(0, bandY - bandH * 0.5, 0, bandY + bandH * 0.5);
      grad.addColorStop(0, rgba(col, 0));
      grad.addColorStop(0.5, rgba(col, effAlpha * 0.8));
      grad.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(0, bandY - bandH * 0.5, w, bandH);
    }
  }

  ctx.restore();
}

/**
 * Pass 1 (Midground): Renders subtle aerial-perspective horizon haze and restrained
 * background mist bands strictly behind world terrain tiles.
 */
export function renderMidgroundAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  engine: AtmosphereEngine,
  camX: number,
  camY: number,
  nowMs: number
): void {
  const g = engine.activeGrade;
  const vol = engine.profile.volumetric;

  ctx.save();
  const altOffset = Math.max(-18, Math.min(18, -camY * 0.03));
  const horizonY = h * 0.62 + altOffset;

  if (g.horizonGlowAlpha > 0.005) {
    const glowGrad = ctx.createLinearGradient(0, horizonY - h * 0.22, 0, horizonY + h * 0.2);
    glowGrad.addColorStop(0, rgba(g.horizonGlowColor, 0));
    glowGrad.addColorStop(0.55, rgba(g.horizonGlowColor, Math.min(0.08, g.horizonGlowAlpha)));
    glowGrad.addColorStop(1, rgba(g.horizonGlowColor, 0));
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, horizonY - h * 0.22, w, h * 0.42);
  }

  if (g.midgroundHazeAlpha > 0.005) {
    const hazeGrad = ctx.createLinearGradient(0, h * 0.54, 0, h);
    hazeGrad.addColorStop(0, rgba(g.midgroundHazeColor, 0));
    hazeGrad.addColorStop(1, rgba(g.midgroundHazeColor, Math.min(0.1, g.midgroundHazeAlpha)));
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, h * 0.54, w, h * 0.46);
  }

  const minSubVis = vol.kind === 'crystal_caustics' || vol.kind === 'toxic_vapor' ? 0.28 : 0;
  const volVis = Math.max(minSubVis, 1 - engine.subterraneanFactor);
  drawVolumetricMidgroundLayer(
    ctx,
    w,
    h,
    vol,
    camX,
    camY,
    nowMs,
    volVis,
    engine.eventIntensity,
    engine.qualityScale
  );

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
  if (!shafts.enabled || shafts.count <= 0 || visibilityFactor <= 0.02) return;
  const baseAlpha = Math.min(0.03, shafts.alpha * visibilityFactor * eventBoost);
  if (baseAlpha <= 0.004) return;

  const count = Math.max(1, Math.round(shafts.count * qualityScale));
  const t = nowMs * 0.001 * shafts.driftSpeed;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  const span = w + h * 0.5;
  for (let i = 0; i < count; i++) {
    const frac = ((i + 0.5) / count + t * (0.1 + (i % 3) * 0.03)) % 1;
    const x = -h * 0.2 + frac * span;
    const width = shafts.widthMin + (shafts.widthMax - shafts.widthMin) * ((i * 0.37) % 1);
    const pulse = 0.8 + 0.2 * Math.sin(t * 1.8 + i * 1.9);

    ctx.save();
    ctx.translate(x, -20);
    ctx.rotate(shafts.angleRad);
    const grad = ctx.createLinearGradient(0, 0, 0, h * 1.15);
    grad.addColorStop(0, shafts.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.globalAlpha = baseAlpha * pulse;
    ctx.fillRect(-width * 0.35, 0, width * 0.7, h * 1.15);
    ctx.restore();
  }
  ctx.restore();
}

function drawGradeAndVignette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  grade: AtmosphereGradeSpec,
  _eventIntensity: number,
  _pulseColor: [number, number, number],
  _pulseAlpha: number
): void {
  // Colored screen-wide ambient lens washes and colored radial edge pulses are intentionally
  // disabled so block textures, characters, and backdrops keep true, unwashed color clarity.
  // Only a subtle dark framing vignette remains for clean edge depth.
  if (grade.vignetteAlpha > 0.005) {
    ctx.save();
    const vGrad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.36,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    vGrad.addColorStop(0, rgba(grade.vignetteColor, 0));
    vGrad.addColorStop(1, rgba(grade.vignetteColor, Math.min(0.32, grade.vignetteAlpha)));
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
  depth: number,
  phase = 0,
  nowMs = 0
): void {
  const color = useAccent ? spec.accentColor : spec.color;
  const px = Math.round(sx);
  const py = Math.round(sy);
  const sz = Math.max(1, Math.round(size * depth));
  const t = nowMs * 0.001;

  if (spec.glowColor && (spec.glowAlpha ?? 0) > 0.04) {
    const glowPulse = spec.species === 'rad_mote' || spec.species === 'crystal_wisp'
      ? 0.75 + 0.25 * Math.sin(t * 4.0 + phase)
      : 1;
    ctx.globalAlpha = alpha * Math.min(0.12, spec.glowAlpha ?? 0.08) * glowPulse;
    ctx.fillStyle = useAccent && spec.species === 'lantern_mote' ? '#fbbf24' : spec.glowColor;
    const halo = sz + 1;
    ctx.fillRect(px - Math.floor(halo * 0.5), py - Math.floor(halo * 0.5), halo * 2, halo * 2);
  }

  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;

  if (spec.species === 'rain') {
    const len = Math.max(5, sz * 4);
    const slant = spec.speedX < -10 ? -1 : spec.speedX > 10 ? 1 : 0;
    const wRain = Math.max(1, Math.round(sz * 0.6));
    ctx.fillRect(px, py, wRain, Math.ceil(len * 0.5));
    ctx.fillRect(px + slant, py + Math.ceil(len * 0.5), wRain, Math.floor(len * 0.5));
  } else if (spec.species === 'petal') {
    const flip = Math.sin(t * 4.2 + phase) >= 0;
    if (flip) {
      ctx.fillRect(px, py, sz + 1, Math.max(1, sz - 1));
      ctx.fillRect(px + 1, py + 1, Math.max(1, sz - 1), Math.max(1, sz - 1));
    } else {
      ctx.fillRect(px + 1, py, Math.max(1, sz - 1), sz + 1);
      ctx.fillRect(px, py + 1, Math.max(1, sz - 1), Math.max(1, sz - 1));
    }
  } else if (spec.species === 'lantern_mote') {
    if (useAccent) {
      const wL = Math.max(2, sz);
      const hL = Math.max(3, sz + 1);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(px, py, wL, hL);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(px, py + 1, Math.max(1, wL - 1), Math.max(1, hL - 2));
    } else {
      const flip = Math.sin(t * 4.0 + phase) >= 0;
      ctx.fillRect(px, py, flip ? sz + 1 : Math.max(1, sz - 1), flip ? Math.max(1, sz - 1) : sz + 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px, py, 1, 1);
    }
  } else if (spec.species === 'ember') {
    const flicker = 0.75 + 0.25 * Math.sin(t * 7 + phase * 3);
    ctx.globalAlpha = alpha * flicker;
    ctx.fillRect(px, py, sz, sz);
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(px, py, 1, 1);
    ctx.globalAlpha = alpha * 0.4 * flicker;
    ctx.fillStyle = color;
    ctx.fillRect(px - (spec.speedX >= 0 ? 1 : -1), py + sz, Math.max(1, sz - 1), Math.max(1, sz - 1));
  } else if (spec.species === 'ash') {
    ctx.fillRect(px, py, sz + 1, Math.max(1, sz - 1));
    if (useAccent) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(px, py, 1, 1);
    }
  } else if (spec.species === 'crystal_wisp') {
    const pulse = 0.78 + 0.22 * Math.sin(t * 4.5 + phase);
    ctx.globalAlpha = alpha * pulse;
    ctx.fillRect(px, py - 1, 1, sz + 1);
    ctx.fillRect(px - 1, py, sz + 1, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px, py, 1, 1);
  } else if (spec.species === 'rad_mote') {
    const geiger = Math.sin(t * 8 + phase * 5) > 0.45 ? 1 : 0.68;
    ctx.globalAlpha = alpha * geiger;
    ctx.fillRect(px, py, sz, sz);
    if (sz >= 2) {
      ctx.fillStyle = '#ecfccb';
      ctx.fillRect(px, py, 1, 1);
    }
  } else if (spec.species === 'snow') {
    ctx.fillRect(px, py, sz, sz);
    if (sz >= 3) {
      ctx.globalAlpha = alpha * 0.6;
      ctx.fillRect(px - 1, py + 1, sz + 2, 1);
      ctx.fillRect(px + 1, py - 1, 1, sz + 2);
    }
  } else if (spec.species === 'bubble') {
    ctx.fillRect(px, py, sz, 1);
    ctx.fillRect(px, py + sz - 1, sz, 1);
    ctx.fillRect(px, py, 1, sz);
    ctx.fillRect(px + sz - 1, py, 1, sz);
  } else if (spec.species === 'star_mote' && sz >= 2) {
    const twinkle = 0.68 + 0.32 * Math.sin(t * 3.4 + phase);
    ctx.globalAlpha = alpha * twinkle;
    ctx.fillRect(px, py - 1, 1, 3);
    ctx.fillRect(px - 1, py, 3, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px, py, 1, 1);
  } else if (spec.species === 'data_bit') {
    ctx.fillRect(px, py, sz + 1, 1);
    if (useAccent) {
      ctx.fillRect(px, py + 1, 1, sz);
    }
  } else {
    ctx.fillRect(px, py, sz, sz);
  }
}

/**
 * Pass 2 (Foreground): Draws crisp world-space reactive particles + splashes
 * and a restrained dark framing vignette (no colored lens light washes).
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
      p.alpha * fade * 0.88,
      p.depth,
      p.phase,
      nowMs
    );
  }

  for (let i = 0; i < MAX_ATMO_SPLASHES; i++) {
    const s = engine.splashes[i];
    if (!s.active) continue;
    const a = Math.max(0, s.life / Math.max(0.05, s.maxLife));
    ctx.globalAlpha = a * 0.78;
    ctx.fillStyle = s.color;
    const sz = Math.max(1, Math.round(s.size));
    ctx.fillRect(Math.round(s.x - camX), Math.round(s.y - camY), sz, sz);
  }
  ctx.restore();

  // 2. Optional light shafts (disabled by default to keep colors unwashed)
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

  // 3. Subtle dark edge vignette (zero colored lens tinting)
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
 * Displays calm midground mist, theme particles, and a soft framing vignette without colored lens glare.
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

  drawVolumetricMidgroundLayer(
    ctx,
    w,
    h,
    profile.volumetric,
    0,
    0,
    nowMs,
    0.9,
    eventIntensity,
    0.75
  );
  drawLightShafts(ctx, w, h, profile.lightShafts, nowMs, 0.85, 1, 0.75);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const spec = profile.particles;
  const count = Math.min(22, Math.max(10, Math.round(spec.baseCount * 0.36)));
  for (let i = 0; i < count; i++) {
    const seed = i * 19.37 + 3.1;
    const fx = ((seed * 0.31 + (spec.speedX * t) / Math.max(1, w)) % 1 + 1) % 1;
    const fy = ((seed * 0.57 + (spec.speedY * t) / Math.max(1, h)) % 1 + 1) % 1;
    const sway = Math.sin(t * spec.swayFreq + seed) * spec.swayAmp * 0.22;
    drawParticleShape(
      ctx,
      fx * w + sway,
      fy * h,
      Math.max(1, spec.sizeMin),
      spec,
      i % 3 === 0,
      0.72,
      0.86,
      seed,
      nowMs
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
    ev.gradePulseAlpha
  );
}
