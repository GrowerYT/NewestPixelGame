import {
  PLAYER_AURA_LIGHT,
  getBiomeLightingTint,
  getTileLightAttenuation,
  getTileLightEmission,
  type LightEmission,
} from './lightCatalog.ts';

export const LIGHTMAP_MARGIN_TILES = 10;

export interface DynamicPointLight {
  tileX: number;
  tileY: number;
  r: number;
  g: number;
  b: number;
}

export interface LightingSolveParams {
  originTileX: number;
  originTileY: number;
  visibleCols: number;
  visibleRows: number;
  worldWidth: number;
  worldHeight: number;
  /** Surface tile row (tiles above this row with no roof above receive sunlight). */
  surfaceTileY: number;
  /** Returns foreground tile ID at world (tx, ty). Out-of-bounds returns 0. */
  getFgTile: (tx: number, ty: number) => number;
  /** Returns background tile ID at world (tx, ty). Out-of-bounds returns 0. */
  getBgTile?: (tx: number, ty: number) => number;
  /** Returns true if tile is solid and blocks direct sky light. */
  isSkyOccluder: (fgId: number) => boolean;
  /** Player tile position for personal visibility aura. */
  playerTileX: number;
  playerTileY: number;
  /** Current timestamp in milliseconds for subtle flicker. */
  nowMs: number;
  worldName: string;
  sceneryTheme: string;
  worldFamily: string;
  /** Optional extra dynamic lights (auras, impact sparks, gems). */
  extraLights?: readonly DynamicPointLight[];
  /** Override player aura light if desired. */
  playerAura?: LightEmission | null;
}

export interface SolvedLightmap {
  rgba: Uint8Array;
  cols: number;
  rows: number;
  originTileX: number;
  originTileY: number;
}

/**
 * Viewport-scoped, zero-allocation-per-frame RGB flood-fill lighting solver.
 * Computes sky sunlight, tile emissions, player visibility aura, and smooth
 * 4-neighbor attenuation across a padded grid around the camera viewport.
 */
export class LightingEngine {
  private cols = 0;
  private rows = 0;
  private rBuf = new Uint8Array(0);
  private gBuf = new Uint8Array(0);
  private bBuf = new Uint8Array(0);
  private rgbaOut = new Uint8Array(0);
  private attenBuf = new Uint8Array(0);
  private inQueue = new Uint8Array(0);
  private queue = new Int32Array(0);
  private result: SolvedLightmap = {
    rgba: this.rgbaOut,
    cols: 0,
    rows: 0,
    originTileX: 0,
    originTileY: 0,
  };

  private ensureCapacity(cols: number, rows: number): void {
    const size = cols * rows;
    if (this.cols === cols && this.rows === rows && this.rBuf.length === size) {
      return;
    }
    this.cols = cols;
    this.rows = rows;
    this.rBuf = new Uint8Array(size);
    this.gBuf = new Uint8Array(size);
    this.bBuf = new Uint8Array(size);
    this.rgbaOut = new Uint8Array(size * 4);
    this.attenBuf = new Uint8Array(size);
    this.inQueue = new Uint8Array(size);
    // Queue may visit a node again if brightened; cap safely at 4x grid size
    this.queue = new Int32Array(size * 4);
  }

  public solve(params: LightingSolveParams): SolvedLightmap {
    const margin = LIGHTMAP_MARGIN_TILES;
    const gridOriginX = params.originTileX - margin;
    const gridOriginY = params.originTileY - margin;
    const cols = Math.max(1, params.visibleCols + margin * 2);
    const rows = Math.max(1, params.visibleRows + margin * 2);
    const size = cols * rows;

    this.ensureCapacity(cols, rows);

    const rBuf = this.rBuf;
    const gBuf = this.gBuf;
    const bBuf = this.bBuf;
    const attenBuf = this.attenBuf;
    const inQueue = this.inQueue;
    const queue = this.queue;
    const maxQueueLen = queue.length;

    const tint = getBiomeLightingTint(params.worldName, params.sceneryTheme, params.worldFamily);
    const ambR = tint.ambientRgb[0];
    const ambG = tint.ambientRgb[1];
    const ambB = tint.ambientRgb[2];
    const sunR = tint.sunRgb[0];
    const sunG = tint.sunRgb[1];
    const sunB = tint.sunRgb[2];

    const timeSec = params.nowMs * 0.001;
    let qHead = 0;
    let qTail = 0;

    // Reset buffers to ambient floor
    rBuf.fill(ambR);
    gBuf.fill(ambG);
    bBuf.fill(ambB);
    inQueue.fill(0);

    const enqueue = (idx: number): void => {
      if (inQueue[idx] === 1 || qTail >= maxQueueLen) return;
      inQueue[idx] = 1;
      queue[qTail++] = idx;
    };

    const seedLight = (idx: number, r: number, g: number, b: number): void => {
      const cr = r > 255 ? 255 : r < 0 ? 0 : r | 0;
      const cg = g > 255 ? 255 : g < 0 ? 0 : g | 0;
      const cb = b > 255 ? 255 : b < 0 ? 0 : b | 0;
      let changed = false;
      if (cr > rBuf[idx]) {
        rBuf[idx] = cr;
        changed = true;
      }
      if (cg > gBuf[idx]) {
        gBuf[idx] = cg;
        changed = true;
      }
      if (cb > bBuf[idx]) {
        bBuf[idx] = cb;
        changed = true;
      }
      if (changed) {
        enqueue(idx);
      }
    };

    // Pass 1: Read attenuation & seed tile-based emissions + sky sunlight column-by-column
    for (let lx = 0; lx < cols; lx++) {
      const wx = gridOriginX + lx;
      let skyBlocked = false;

      for (let ly = 0; ly < rows; ly++) {
        const wy = gridOriginY + ly;
        const idx = ly * cols + lx;

        const inBounds = wx >= 0 && wy >= 0 && wx < params.worldWidth && wy < params.worldHeight;
        const fgId = inBounds ? params.getFgTile(wx, wy) : 0;
        const bgId = inBounds && params.getBgTile ? params.getBgTile(wx, wy) : 0;

        attenBuf[idx] = inBounds ? getTileLightAttenuation(fgId, bgId) : 18;

        if (!skyBlocked && inBounds && params.isSkyOccluder(fgId)) {
          skyBlocked = true;
        }

        // Seed open sky sunlight above or down to first occluder
        if (!skyBlocked && wy <= params.surfaceTileY + 2) {
          seedLight(idx, sunR, sunG, sunB);
        }

        if (inBounds) {
          const emit = getTileLightEmission(fgId, bgId);
          if (emit) {
            let mult = 1;
            if (emit.flickerAmp && emit.flickerSpeed) {
              const phase = (wx * 1.7 + wy * 2.3) + timeSec * emit.flickerSpeed;
              mult = 1 + Math.sin(phase) * emit.flickerAmp;
            }
            seedLight(idx, emit.r * mult, emit.g * mult, emit.b * mult);
          }
        }
      }
    }

    // Pass 2: Seed player personal visibility aura so caves are moody, never pitch black
    const aura = params.playerAura === undefined ? PLAYER_AURA_LIGHT : params.playerAura;
    if (aura) {
      const px = Math.floor(params.playerTileX) - gridOriginX;
      const py = Math.floor(params.playerTileY) - gridOriginY;
      if (px >= 0 && py >= 0 && px < cols && py < rows) {
        let mult = 1;
        if (aura.flickerAmp && aura.flickerSpeed) {
          mult = 1 + Math.sin(timeSec * aura.flickerSpeed) * aura.flickerAmp;
        }
        seedLight(py * cols + px, aura.r * mult, aura.g * mult, aura.b * mult);
      }
    }

    // Pass 3: Seed extra dynamic point lights (sparks, gems, etc.)
    if (params.extraLights) {
      for (let i = 0; i < params.extraLights.length; i++) {
        const dl = params.extraLights[i];
        const lx = Math.floor(dl.tileX) - gridOriginX;
        const ly = Math.floor(dl.tileY) - gridOriginY;
        if (lx >= 0 && ly >= 0 && lx < cols && ly < rows) {
          seedLight(ly * cols + lx, dl.r, dl.g, dl.b);
        }
      }
    }

    // Pass 4: 4-neighbor RGB BFS propagation
    while (qHead < qTail) {
      const idx = queue[qHead++];
      inQueue[idx] = 0;

      const curR = rBuf[idx];
      const curG = gBuf[idx];
      const curB = bBuf[idx];
      const lx = idx % cols;
      const ly = (idx / cols) | 0;

      // Left
      if (lx > 0) {
        const nIdx = idx - 1;
        const att = attenBuf[nIdx];
        const nr = curR - att;
        const ng = curG - att;
        const nb = curB - att;
        if (nr > rBuf[nIdx] || ng > gBuf[nIdx] || nb > bBuf[nIdx]) {
          if (nr > rBuf[nIdx]) rBuf[nIdx] = nr;
          if (ng > gBuf[nIdx]) gBuf[nIdx] = ng;
          if (nb > bBuf[nIdx]) bBuf[nIdx] = nb;
          enqueue(nIdx);
        }
      }
      // Right
      if (lx + 1 < cols) {
        const nIdx = idx + 1;
        const att = attenBuf[nIdx];
        const nr = curR - att;
        const ng = curG - att;
        const nb = curB - att;
        if (nr > rBuf[nIdx] || ng > gBuf[nIdx] || nb > bBuf[nIdx]) {
          if (nr > rBuf[nIdx]) rBuf[nIdx] = nr;
          if (ng > gBuf[nIdx]) gBuf[nIdx] = ng;
          if (nb > bBuf[nIdx]) bBuf[nIdx] = nb;
          enqueue(nIdx);
        }
      }
      // Up
      if (ly > 0) {
        const nIdx = idx - cols;
        const att = attenBuf[nIdx];
        const nr = curR - att;
        const ng = curG - att;
        const nb = curB - att;
        if (nr > rBuf[nIdx] || ng > gBuf[nIdx] || nb > bBuf[nIdx]) {
          if (nr > rBuf[nIdx]) rBuf[nIdx] = nr;
          if (ng > gBuf[nIdx]) gBuf[nIdx] = ng;
          if (nb > bBuf[nIdx]) bBuf[nIdx] = nb;
          enqueue(nIdx);
        }
      }
      // Down
      if (ly + 1 < rows) {
        const nIdx = idx + cols;
        const att = attenBuf[nIdx];
        const nr = curR - att;
        const ng = curG - att;
        const nb = curB - att;
        if (nr > rBuf[nIdx] || ng > gBuf[nIdx] || nb > bBuf[nIdx]) {
          if (nr > rBuf[nIdx]) rBuf[nIdx] = nr;
          if (ng > gBuf[nIdx]) gBuf[nIdx] = ng;
          if (nb > bBuf[nIdx]) bBuf[nIdx] = nb;
          enqueue(nIdx);
        }
      }
    }

    // Pack into RGBA texture buffer
    const out = this.rgbaOut;
    for (let i = 0; i < size; i++) {
      const o = i * 4;
      out[o] = rBuf[i];
      out[o + 1] = gBuf[i];
      out[o + 2] = bBuf[i];
      out[o + 3] = 255;
    }

    this.result.rgba = out;
    this.result.cols = cols;
    this.result.rows = rows;
    this.result.originTileX = gridOriginX;
    this.result.originTileY = gridOriginY;
    return this.result;
  }
}
