import { TILE_SIZE } from '../constants.ts';
import { computeSignatureEventEnvelope } from '../sceneryThemeRenderers.ts';
import {
  type AtmosphereGradeSpec,
  type AtmosphereKey,
  type AtmosphereProfile,
  type AtmosphereSplashKind,
  getAtmosphereProfile,
  lerpAtmosphereGrade,
} from './atmosphereProfiles.ts';

export const MAX_ATMO_PARTICLES = 140;
export const MAX_ATMO_SPLASHES = 48;
export const THEME_MORPH_DURATION_SEC = 1.0;

export interface AtmoParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  alpha: number;
  life: number;
  maxLife: number;
  depth: number; // 0.55..1.15 parallax/size scale
  useAccent: boolean;
}

export interface AtmoSplash {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: AtmosphereSplashKind;
}

export interface AtmosphereUpdateInput {
  dtSec: number;
  nowMs: number;
  key: AtmosphereKey;
  camX: number;
  camY: number;
  viewW: number;
  viewH: number;
  playerX: number;
  playerY: number;
  playerVx: number;
  playerVy: number;
  playerTileY: number;
  surfaceTileY: number;
  isEnclosedUnderRoof: boolean;
  isSolidTile?: (tx: number, ty: number) => boolean;
}

function hashSeed(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export class AtmosphereEngine {
  public particles: AtmoParticle[] = [];
  public splashes: AtmoSplash[] = [];
  public currentKey: AtmosphereKey = 'temperate';
  public profile: AtmosphereProfile = getAtmosphereProfile('temperate');
  public activeGrade: AtmosphereGradeSpec = { ...this.profile.grade };

  /** 0 = open sky, 1 = deep underground / enclosed cave */
  public subterraneanFactor = 0;
  /** 0..1 morph progress when switching themes */
  public morphProgress = 1;
  /** 0..1 signature event intensity */
  public eventIntensity = 0;
  /** 0.4..1.0 automatic frame-time quality throttle */
  public qualityScale = 1.0;

  private morphFromGrade: AtmosphereGradeSpec = { ...this.profile.grade };
  private avgFrameMs = 16.6;
  private splashCursor = 0;
  private rngState = 1337;
  private windSweepTimer = 0;
  private initialized = false;

  constructor() {
    for (let i = 0; i < MAX_ATMO_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 2,
        phase: 0,
        alpha: 0.8,
        life: 0,
        maxLife: 1,
        depth: 1,
        useAccent: false,
      });
    }
    for (let i = 0; i < MAX_ATMO_SPLASHES; i++) {
      this.splashes.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.35,
        size: 2,
        color: '#ffffff',
        kind: 'poof',
      });
    }
  }

  private rand(): number {
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  public setKey(nextKey: AtmosphereKey): void {
    if (nextKey === this.currentKey && this.initialized) return;
    if (!this.initialized) {
      this.currentKey = nextKey;
      this.profile = getAtmosphereProfile(nextKey);
      this.morphFromGrade = { ...this.profile.grade };
      this.activeGrade = { ...this.profile.grade };
      this.morphProgress = 1;
      this.initialized = true;
      return;
    }
    this.morphFromGrade = { ...this.activeGrade };
    this.currentKey = nextKey;
    this.profile = getAtmosphereProfile(nextKey);
    this.morphProgress = 0;
    this.windSweepTimer = 0.65;
  }

  public updateDepthFactor(
    playerTileY: number,
    surfaceTileY: number,
    isEnclosedUnderRoof: boolean,
    dtSec: number
  ): void {
    const depthBelow = playerTileY - surfaceTileY;
    let target = 0;
    if (depthBelow > 2) {
      target = Math.min(1, (depthBelow - 2) / 14);
    }
    if (isEnclosedUnderRoof) {
      target = Math.max(target, 0.72);
    }
    const rate = 1 - Math.exp(-dtSec * 2.4);
    this.subterraneanFactor += (target - this.subterraneanFactor) * rate;
    if (this.subterraneanFactor < 0.002) this.subterraneanFactor = 0;
    if (this.subterraneanFactor > 0.998) this.subterraneanFactor = 1;
  }

  public updateQualityThrottle(dtSec: number): void {
    const dtMs = Math.max(1, Math.min(100, dtSec * 1000));
    this.avgFrameMs += (dtMs - this.avgFrameMs) * 0.08;
    if (this.avgFrameMs > 22) {
      this.qualityScale = Math.max(0.4, this.qualityScale - dtSec * 0.45);
    } else if (this.avgFrameMs < 17.5) {
      this.qualityScale = Math.min(1.0, this.qualityScale + dtSec * 0.25);
    }
  }

  public spawnSplash(x: number, y: number, color: string, kind: AtmosphereSplashKind): void {
    if (kind === 'none') return;
    const count = kind === 'droplet' ? 3 : kind === 'spark' ? 2 : 2;
    for (let i = 0; i < count; i++) {
      const s = this.splashes[this.splashCursor];
      this.splashCursor = (this.splashCursor + 1) % MAX_ATMO_SPLASHES;
      s.active = true;
      s.x = x;
      s.y = y;
      s.vx = (this.rand() - 0.5) * (kind === 'spark' ? 54 : 36);
      s.vy = -12 - this.rand() * (kind === 'droplet' ? 34 : 22);
      s.life = 0.18 + this.rand() * 0.18;
      s.maxLife = s.life;
      s.size = kind === 'poof' ? 2 + this.rand() * 1.5 : 1.5;
      s.color = color;
      s.kind = kind;
    }
  }

  private spawnParticle(
    p: AtmoParticle,
    index: number,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    scatterInside: boolean
  ): void {
    const spec = this.profile.particles;
    const depth = 0.58 + this.rand() * 0.58;
    p.active = true;
    p.depth = depth;
    p.size = spec.sizeMin + this.rand() * (spec.sizeMax - spec.sizeMin);
    p.phase = this.rand() * Math.PI * 2;
    p.useAccent = this.rand() > 0.68;
    p.maxLife = 4 + this.rand() * 6;
    p.life = scatterInside ? p.maxLife * (0.25 + this.rand() * 0.75) : p.maxLife;
    p.alpha = 0.45 + 0.45 * depth;

    const padX = 48;
    const padY = 48;
    if (scatterInside) {
      p.x = camX + this.rand() * viewW;
      p.y = camY + this.rand() * viewH;
    } else if (spec.speedY >= 0) {
      p.x = camX - padX + this.rand() * (viewW + padX * 2);
      p.y = camY - padY + hashSeed(index + this.rngState) * 28;
    } else {
      p.x = camX - padX + this.rand() * (viewW + padX * 2);
      p.y = camY + viewH + this.rand() * 28;
    }
    p.vx = spec.speedX * depth;
    p.vy = spec.speedY * depth;
  }

  public update(input: AtmosphereUpdateInput): void {
    const dt = Math.max(0.001, Math.min(0.05, input.dtSec));
    const wasUninitialized = !this.initialized;
    this.setKey(input.key);
    this.updateQualityThrottle(dt);
    this.updateDepthFactor(
      input.playerTileY,
      input.surfaceTileY,
      input.isEnclosedUnderRoof,
      dt
    );

    if (this.morphProgress < 1) {
      this.morphProgress = Math.min(1, this.morphProgress + dt / THEME_MORPH_DURATION_SEC);
    }
    if (this.windSweepTimer > 0) {
      this.windSweepTimer = Math.max(0, this.windSweepTimer - dt);
    }

    const tSec = input.nowMs * 0.001;
    const ev = this.profile.signatureEvent;
    this.eventIntensity = computeSignatureEventEnvelope(tSec, ev.periodSec, ev.durationSec, 0, false).intensity;

    // Blend surface grade (morphed across themes) with subterranean grade
    const surfaceGrade = lerpAtmosphereGrade(
      this.morphFromGrade,
      this.profile.grade,
      this.morphProgress
    );
    this.activeGrade = lerpAtmosphereGrade(
      surfaceGrade,
      this.profile.subterraneanGrade,
      this.subterraneanFactor
    );

    const spec = this.profile.particles;
    const burstMul = 1 + (ev.particleBurstMultiplier - 1) * this.eventIntensity;
    const targetCount = Math.min(
      MAX_ATMO_PARTICLES,
      Math.max(12, Math.round(spec.baseCount * burstMul * this.qualityScale))
    );

    const windBoost =
      ev.windBoostX * this.eventIntensity + (this.windSweepTimer > 0 ? 110 * this.windSweepTimer : 0);
    const wakeRadiusSq = 56 * 56;
    const pad = 64;

    let activeCount = 0;
    for (let i = 0; i < MAX_ATMO_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      activeCount++;

      p.life -= dt;
      if (p.life <= 0) {
        if (activeCount <= targetCount) {
          this.spawnParticle(p, i, input.camX, input.camY, input.viewW, input.viewH, false);
        } else {
          p.active = false;
        }
        continue;
      }

      // Gentle player-wake turbulence
      const dx = p.x - input.playerX;
      const dy = p.y - input.playerY;
      const distSq = dx * dx + dy * dy;
      if (distSq > 1 && distSq < wakeRadiusSq && spec.wakeSensitivity > 0) {
        const falloff = 1 - Math.sqrt(distSq) / 56;
        p.vx += input.playerVx * 0.08 * falloff * spec.wakeSensitivity * dt * 10;
        p.vy += (input.playerVy * 0.05 - 12) * falloff * spec.wakeSensitivity * dt * 6;
      }

      // Relax back toward ambient drift velocity
      const desiredVx =
        (spec.speedX + windBoost) * p.depth +
        Math.sin(tSec * spec.swayFreq + p.phase) * spec.swayAmp;
      const desiredVy = spec.speedY * p.depth;
      p.vx += (desiredVx - p.vx) * Math.min(1, dt * 2.2);
      p.vy += (desiredVy - p.vy) * Math.min(1, dt * 2.2);

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Wrap / respawn outside camera bounds
      if (
        p.x < input.camX - pad ||
        p.x > input.camX + input.viewW + pad ||
        p.y < input.camY - pad ||
        p.y > input.camY + input.viewH + pad
      ) {
        if (activeCount <= targetCount) {
          this.spawnParticle(p, i, input.camX, input.camY, input.viewW, input.viewH, false);
        } else {
          p.active = false;
        }
        continue;
      }

      // Smart lightweight tile collision + splash
      if (spec.collidesWithSolidTiles && input.isSolidTile && this.subterraneanFactor < 0.85) {
        const tx = Math.floor(p.x / TILE_SIZE);
        const ty = Math.floor(p.y / TILE_SIZE);
        if (input.isSolidTile(tx, ty)) {
          this.spawnSplash(p.x, ty * TILE_SIZE, spec.accentColor, spec.splashKind);
          if (activeCount <= targetCount) {
            this.spawnParticle(p, i, input.camX, input.camY, input.viewW, input.viewH, false);
          } else {
            p.active = false;
          }
        }
      }
    }

    // Top up pool up to targetCount
    for (let i = 0; i < MAX_ATMO_PARTICLES && activeCount < targetCount; i++) {
      const p = this.particles[i];
      if (!p.active) {
        this.spawnParticle(
          p,
          i,
          input.camX,
          input.camY,
          input.viewW,
          input.viewH,
          wasUninitialized || activeCount < targetCount
        );
        activeCount++;
      }
    }

    // Update pooled tile-impact splashes
    for (let i = 0; i < MAX_ATMO_SPLASHES; i++) {
      const s = this.splashes[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      s.vy += 120 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }
  }
}
