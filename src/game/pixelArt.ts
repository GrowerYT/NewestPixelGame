import {
  BLOCKGROVE_ART_THEME as THEME,
} from './artTheme.ts';
import { CATALOG } from './catalog.ts';
import {
  CATALOG_TEX30_SIZE,
  drawCatalogItem30,
  getCatalogItemTexture30,
} from './catalogArt30.ts';
import {
  drawFarmableBlock32,
  getFarmableTexture32,
} from './farmableArt.ts';
import {
  onWingSpriteSheetReady,
  renderHighDefPlayerSprite,
} from './playerSpriteHD.ts';
import {
  getLiveTextureOverrideCanvas,
  registerTextureCacheInvalidator,
} from './textureOverrides.ts';
import {
  getEnhancedGeneratorCanvas,
  isEnhancedGeneratorItem,
  preloadEnhancedGeneratorSprites,
} from './generatorSprites.ts';
import { sharedTileAtlas } from './tileAtlas.ts';
import { drawTackleBoxOpen30 } from './pondArt.ts';

export type PlayerPose =
  | 'idle'
  | 'idle0'
  | 'idle1'
  | 'idle2'
  | 'idle3'
  | 'idle4'
  | 'idle5'
  | 'idle6'
  | 'idle7'
  | 'walk0'
  | 'walk1'
  | 'walk2'
  | 'walk3'
  | 'walk4'
  | 'walk5'
  | 'walk6'
  | 'walk7'
  | 'jump'
  | 'fall'
  | 'land'
  | 'punch'
  | 'punch0'
  | 'punch1'
  | 'punch2'
  | 'punch3'
  | 'mine0'
  | 'mine1'
  | 'mine2'
  | 'mine3'
  | 'place'
  | 'fish_cast'
  | 'fish_hold'
  | 'fish_reel';

export interface EquippedWearables {
  head?: number;
  hair?: number;
  face?: number;
  torso?: number;
  back?: number;
  hand?: number;
  legs?: number;
  feet?: number;
  aura?: number;
  bait?: number;
}

const TILE_PX = THEME.tileTextureSize; // 60x60 (exact 2x multiple of 30-bit 30x30 textures)

const tileCache = new Map<number, HTMLCanvasElement>();
const tileVariantCache = new Map<number, HTMLCanvasElement>();
const tileSeamlessCache = new Map<number, HTMLCanvasElement>();
const defaultTileCache = new Map<number, HTMLCanvasElement>();
const iconDataUrls = new Map<number, string>();
const playerFrames = new Map<string, HTMLCanvasElement>();

export function invalidateItemTextureCaches(itemIds?: number[]): void {
  if (!itemIds || itemIds.length === 0) {
    tileCache.clear();
    tileVariantCache.clear();
    tileSeamlessCache.clear();
    defaultTileCache.clear();
    iconDataUrls.clear();
    sharedTileAtlas.clear();
    return;
  }
  for (const id of itemIds) {
    tileCache.delete(id);
    for (let v = 0; v < 4; v++) {
      tileVariantCache.delete(id * 8 + v);
      tileSeamlessCache.delete(id * 8 + v);
    }
    if (isEnhancedGeneratorItem(id)) {
      defaultTileCache.delete(id);
    }
    iconDataUrls.delete(id);
    sharedTileAtlas.invalidateItem(id);
  }
}

registerTextureCacheInvalidator(invalidateItemTextureCaches);
onWingSpriteSheetReady((itemId) => {
  playerFrames.clear();
  invalidateItemTextureCaches([itemId]);
});
if (typeof window !== 'undefined') {
  preloadEnhancedGeneratorSprites();
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// High-detail tile & item sprites (32-bit for Farmables 900..939; 30-bit for all other catalogue items)
function drawTile48(itemId: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(TILE_PX, TILE_PX);
  const def = CATALOG[itemId];
  if (!def && itemId !== 3 && !(itemId >= 600 && itemId <= 609)) return c;

  // Dedicated 32-bit downscaled pixel art renderers for 25 Generator Fuel Cell Farmablocks (1200..1224)
  if (itemId >= 1200 && itemId <= 1224) {
    if (drawFarmableBlock32(ctx, itemId, def, TILE_PX, TILE_PX)) {
      return c;
    }
  }

  // Dedicated 30-bit (30x30) resolution artwork engine for the remainder of all catalogue items
  drawCatalogItem30(ctx, itemId, def, TILE_PX, TILE_PX);
  return c;
}

/**
 * Returns the unmodified built-in default sprite for `itemId` (ignoring any Admin Texture Studio override).
 * Used for Onion-Skin reference and Reset-to-Default inside AdminTextureStudio.
 */
export function getDefaultTileSprite(itemId: number): HTMLCanvasElement {
  let cached = defaultTileCache.get(itemId);
  if (!cached) {
    if (isEnhancedGeneratorItem(itemId)) {
      const enhanced = getEnhancedGeneratorCanvas(itemId, 240);
      if (enhanced) {
        cached = enhanced;
        defaultTileCache.set(itemId, cached);
        return cached;
      }
    }

    if (itemId >= 1200 && itemId <= 1224) {
      const tex32 = getFarmableTexture32(itemId, CATALOG[itemId]);
      if (tex32) {
        const scaled = document.createElement('canvas');
        scaled.width = TILE_PX;
        scaled.height = TILE_PX;
        const sCtx = scaled.getContext('2d')!;
        sCtx.imageSmoothingEnabled = false;
        sCtx.drawImage(tex32, 0, 0, 32, 32, 0, 0, TILE_PX, TILE_PX);
        cached = scaled;
        defaultTileCache.set(itemId, cached);
        return cached;
      }
    }


    const tex30 = getCatalogItemTexture30(itemId, CATALOG[itemId]);
    if (tex30) {
      const scaled = document.createElement('canvas');
      scaled.width = TILE_PX;
      scaled.height = TILE_PX;
      const sCtx = scaled.getContext('2d')!;
      sCtx.imageSmoothingEnabled = false;
      sCtx.drawImage(
        tex30,
        0,
        0,
        CATALOG_TEX30_SIZE,
        CATALOG_TEX30_SIZE,
        0,
        0,
        TILE_PX,
        TILE_PX
      );
      cached = scaled;
      defaultTileCache.set(itemId, cached);
      return cached;
    }

    const raw = drawTile48(itemId);
    const scaled = document.createElement('canvas');
    scaled.width = TILE_PX;
    scaled.height = TILE_PX;
    const sCtx = scaled.getContext('2d')!;
    sCtx.imageSmoothingEnabled = false;
    sCtx.drawImage(raw, 0, 0, raw.width, raw.height, 0, 0, TILE_PX, TILE_PX);
    cached = scaled;
    defaultTileCache.set(itemId, cached);
  }
  return cached;
}

export function getTileSprite(itemId: number): HTMLCanvasElement {
  let cached = tileCache.get(itemId);
  if (!cached) {
    // 0. Live Admin Texture Studio override takes top priority
    const liveOverride = getLiveTextureOverrideCanvas(itemId);
    if (liveOverride) {
      const scaled = document.createElement('canvas');
      scaled.width = TILE_PX;
      scaled.height = TILE_PX;
      const sCtx = scaled.getContext('2d')!;
      sCtx.imageSmoothingEnabled = false;
      sCtx.drawImage(
        liveOverride,
        0,
        0,
        liveOverride.width,
        liveOverride.height,
        0,
        0,
        TILE_PX,
        TILE_PX
      );
      cached = scaled;
      tileCache.set(itemId, cached);
      return cached;
    }

    cached = getDefaultTileSprite(itemId);
    tileCache.set(itemId, cached);
  }
  return cached;
}

/**
 * Returns a cached 60x60 tile sprite for `(itemId, variant)`.
 * Variant 0 always delegates to `getTileSprite(itemId)`. Live Admin Texture Studio
 * overrides bypass variant switching so custom authored sprites render verbatim.
 */
export function getTileSpriteVariant(itemId: number, variant = 0): HTMLCanvasElement {
  const v = ((variant % 4) + 4) % 4;
  if (v === 0 || getLiveTextureOverrideCanvas(itemId) || (itemId >= 1200 && itemId <= 1224)) {
    return getTileSprite(itemId);
  }
  const key = itemId * 8 + v;
  const cached = tileVariantCache.get(key);
  if (cached) return cached;

  const tex30 = getCatalogItemTexture30(itemId, CATALOG[itemId], v);
  if (!tex30) return getTileSprite(itemId);

  const scaled = document.createElement('canvas');
  scaled.width = TILE_PX;
  scaled.height = TILE_PX;
  const sCtx = scaled.getContext('2d')!;
  sCtx.imageSmoothingEnabled = false;
  sCtx.drawImage(
    tex30,
    0,
    0,
    CATALOG_TEX30_SIZE,
    CATALOG_TEX30_SIZE,
    0,
    0,
    TILE_PX,
    TILE_PX
  );
  tileVariantCache.set(key, scaled);
  return scaled;
}

let tackleBoxReadySpriteCache: HTMLCanvasElement | null = null;

/**
 * Cached 60x60 open-lid cantilevered sprite for ready-to-harvest Tackle Boxes.
 */
export function getTackleBoxReadySprite(): HTMLCanvasElement {
  if (tackleBoxReadySpriteCache) return tackleBoxReadySpriteCache;
  const off30 = document.createElement('canvas');
  off30.width = CATALOG_TEX30_SIZE;
  off30.height = CATALOG_TEX30_SIZE;
  const oCtx = off30.getContext('2d')!;
  oCtx.imageSmoothingEnabled = false;
  drawTackleBoxOpen30(oCtx);

  const scaled = document.createElement('canvas');
  scaled.width = TILE_PX;
  scaled.height = TILE_PX;
  const sCtx = scaled.getContext('2d')!;
  sCtx.imageSmoothingEnabled = false;
  sCtx.drawImage(off30, 0, 0, CATALOG_TEX30_SIZE, CATALOG_TEX30_SIZE, 0, 0, TILE_PX, TILE_PX);
  tackleBoxReadySpriteCache = scaled;
  return scaled;
}

/**
 * Returns a cached borderless 60x60 seamless interior tile sprite for `(itemId, variant)`
 * so adjacent merged blocks, walls, and platforms blend without per-tile grid seams.
 * Live Admin Texture Studio overrides and Fuel Cell items (1200..1224) fall back verbatim.
 */
export function getTileSpriteSeamless(itemId: number, variant = 0): HTMLCanvasElement {
  if (getLiveTextureOverrideCanvas(itemId) || (itemId >= 1200 && itemId <= 1224)) {
    return getTileSprite(itemId);
  }
  const v = ((variant % 4) + 4) % 4;
  const key = itemId * 8 + v;
  const cached = tileSeamlessCache.get(key);
  if (cached) return cached;

  const tex30 = getCatalogItemTexture30(itemId, CATALOG[itemId], v, true);
  if (!tex30) return getTileSpriteVariant(itemId, v);

  const scaled = document.createElement('canvas');
  scaled.width = TILE_PX;
  scaled.height = TILE_PX;
  const sCtx = scaled.getContext('2d')!;
  sCtx.imageSmoothingEnabled = false;
  sCtx.drawImage(
    tex30,
    0,
    0,
    CATALOG_TEX30_SIZE,
    CATALOG_TEX30_SIZE,
    0,
    0,
    TILE_PX,
    TILE_PX
  );
  tileSeamlessCache.set(key, scaled);
  return scaled;
}

export function getItemIconUrl(itemId: number): string {
  let url = iconDataUrls.get(itemId);
  if (!url) {
    const sprite = getTileSprite(itemId);
    if (isEnhancedGeneratorItem(itemId) && sprite.width >= 120) {
      url = sprite.toDataURL();
    } else {
      const [out, ctx] = makeCanvas(TILE_PX, TILE_PX);
      ctx.drawImage(sprite, 0, 0, TILE_PX, TILE_PX);
      url = out.toDataURL();
    }
    iconDataUrls.set(itemId, url);
  }
  return url;
}

// Material-aware 10-stage crack overlays live in crackTextures.ts (re-exported for compatibility).
export { CRACK_STAGE_COUNT, getCrackOverlay } from './crackTextures.ts';

export function getPlayerSprite(
  pose: PlayerPose,
  facing: 1 | -1,
  shirtColor = '#3f8fd9',
  equipped?: EquippedWearables
): HTMLCanvasElement {
  const eqKey = `${equipped?.head ?? 0}_${equipped?.face ?? 0}_${equipped?.torso ?? 0}_${equipped?.back ?? 0}_${equipped?.legs ?? 0}_${equipped?.feet ?? 0}_${equipped?.aura ?? 0}`;
  const key = `px4:${pose}:${facing}:${shirtColor}:${eqKey}`;
  const cached = playerFrames.get(key);
  if (cached) return cached;

  const sprite = renderHighDefPlayerSprite(pose, facing, shirtColor, equipped);
  playerFrames.set(key, sprite);
  return sprite;
}

/**
 * Renders a 3×2 tile (180×120 world px) high-definition pixel-art market stand for the Nexus plaza
 * backed by a 360×240 (2× HiDPI, 90×60 texels at exact 4× integer scale) canvas.
 */

let pixobyteDigichangeSpriteCache: HTMLCanvasElement | null = null;

/**
 * Renders the 1x2 tile (60x120px) interactive background terminal block "Pixobyte Digichange".
 */
export function getPixobyteDigichangeSprite(): HTMLCanvasElement {
  if (pixobyteDigichangeSpriteCache) return pixobyteDigichangeSpriteCache;
  const width = TILE_PX;
  const height = TILE_PX * 2;
  const [c, ctx] = makeCanvas(width, height);

  // 30x60 logical 2px grid filling the entire 60x120 (1x2 tile) frame
  const b = (gx: number, gy: number, color: string, gw = 1, gh = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(gx * 2, gy * 2, gw * 2, gh * 2);
  };

  const out = '#050b14';
  // Outer armored cryptographic monolith chassis (full 30x60 grid -> 60x120px)
  b(0, 0, out, 30, 60);
  b(1, 1, '#0f172a', 28, 58);
  b(2, 2, '#1e293b', 26, 56);

  // Side neon cyan & violet power conduits
  b(1, 4, '#06b6d4', 1, 52);
  b(28, 4, '#a855f7', 1, 52);

  // Top Header Crown Banner (gy = 2..8): "PIXOBYTE" cryptic marquee
  b(3, 3, out, 24, 6);
  b(4, 4, '#1e1b4b', 22, 4);
  b(6, 5, '#22d3ee', 4, 2);
  b(12, 5, '#a855f7', 6, 2);
  b(20, 5, '#10b981', 4, 2);

  // Upper Holographic Display Screen (gy = 10..31): Live Pixostatic Stock Chart & Coin Emblem
  b(3, 10, out, 24, 22);
  b(4, 11, '#022c22', 22, 20);
  b(5, 12, '#042f2e', 20, 18);

  // Subtle grid lines inside CRT/holo screen
  for (let gy = 15; gy <= 27; gy += 4) {
    b(5, gy, '#064e3b', 20, 1);
  }
  for (let gx = 9; gx <= 21; gx += 4) {
    b(gx, 12, '#064e3b', 1, 18);
  }

  // Stock chart ascending candle/waveform
  b(6, 25, '#10b981', 3, 2);
  b(9, 23, '#10b981', 3, 2);
  b(12, 24, '#f43f5e', 2, 2);
  b(14, 20, '#22d3ee', 3, 2);
  b(17, 17, '#22d3ee', 3, 2);
  b(20, 14, '#a855f7', 4, 2);
  b(23, 13, '#ecfeff', 2, 2);

  // Floating Pixobyte Coin emblem in upper-left of screen
  b(6, 13, out, 7, 7);
  b(7, 14, '#9333ea', 5, 5);
  b(8, 15, '#67e8f9', 3, 3);
  b(9, 16, '#ecfeff', 1, 1);

  // Mid-section Cryptic Bytomerge Slot & Angled Control Console (gy = 33..44)
  b(3, 33, out, 24, 11);
  b(4, 34, '#0f172a', 22, 9);
  // Glowing DigiBit -> Pixobyte merge bridge
  b(6, 36, '#10b981', 5, 3);
  b(12, 37, '#67e8f9', 6, 1);
  b(19, 36, '#a855f7', 5, 3);
  // Tactile terminal keys
  for (let kx = 6; kx <= 21; kx += 5) {
    b(kx, 40, '#38bdf8', 3, 2);
  }

  // Lower Armored Server Pedestal & Floor Plinth (gy = 45..60, flush with deck floor)
  b(2, 45, out, 26, 15);
  b(3, 46, '#1e293b', 24, 12);
  b(5, 48, '#090d16', 20, 8);
  for (let vy = 49; vy <= 54; vy += 2) {
    b(7, vy, '#0e7490', 16, 1);
    b(8, vy, '#22d3ee', 4, 1);
  }
  // Heavy grounded baseplate at gy = 57..60
  b(1, 57, '#334155', 28, 2);
  b(0, 59, out, 30, 1);

  pixobyteDigichangeSpriteCache = c;
  return c;
}

let entrancePortalFrameSpriteCache: HTMLCanvasElement | null = null;

/**
 * Pixel-exact inner hollow aperture spans on the 30×60 2px-texel grid (60×120px = 1×2 tiles)
 * shared by both `getEntrancePortalFrameSprite()` and `drawEntrancePortalEntity()` so the
 * dimensional membrane clips cleanly without any antialiased bleed.
 */
export const ENTRANCE_PORTAL_APERTURE_ROWS: ReadonlyArray<{ gy: number; gx0: number; gx1: number }> = [
  { gy: 12, gx0: 12, gx1: 18 },
  { gy: 13, gx0: 10, gx1: 20 },
  { gy: 14, gx0: 9, gx1: 21 },
  { gy: 15, gx0: 8, gx1: 22 },
  { gy: 16, gx0: 8, gx1: 22 },
  { gy: 17, gx0: 7, gx1: 23 },
  ...Array.from({ length: 37 }, (_, i) => ({ gy: 18 + i, gx0: 7, gx1: 23 })), // gy 18..54
];

/**
 * Renders the dedicated 1×2 tile (60×120px = 30×60 2px texels) Entrance Portal archway frame.
 * Backgroundless tapered 2.5D astral-basalt & sunforged-brass silhouette matching `WORLD_CORE`
 * and `catalogArt30` (`case 100`), with a crisp pixel-stepped hollow vault aperture.
 */
export function getEntrancePortalFrameSprite(): HTMLCanvasElement {
  if (entrancePortalFrameSpriteCache) return entrancePortalFrameSpriteCache;
  const width = TILE_PX;
  const height = TILE_PX * 2;
  const [c, ctx] = makeCanvas(width, height);

  const b = (gx: number, gy: number, color: string, gw = 1, gh = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(gx * 2, gy * 2, gw * 2, gh * 2);
  };
  const clearB = (gx: number, gy: number, gw = 1, gh = 1) => {
    ctx.clearRect(gx * 2, gy * 2, gw * 2, gh * 2);
  };

  const out = '#090d16';
  const stoneDeep = '#1e293b';
  const stoneDark = '#283247';
  const stoneMid = '#3b4760';
  const stoneLit = '#64748b';
  const stoneHigh = '#94a3b8';
  const stoneRim = '#cbd5e1';
  const brassDark = '#92400e';
  const brassMid = '#eab308';
  const brassBright = '#f59e0b';
  const brassHi = '#fef08a';
  const aetherDeep = '#0284c7';
  const aetherMid = '#38bdf8';
  const aetherLit = '#bae6fd';
  const aetherCore = '#ffffff';

  // 1. Sculpted Tapered Crown & Stepped Vault Crest (gy = 0..19)
  // Crown apex finial (gy = 0..2)
  b(13, 0, out, 4, 2);
  b(14, 1, brassHi, 2, 1);

  // Upper arch crown massif (gy = 2..19)
  b(10, 2, out, 10, 3);
  b(11, 3, stoneHigh, 8, 2);
  b(11, 3, stoneRim, 4, 1);

  b(6, 4, out, 18, 4);
  b(7, 5, stoneLit, 16, 3);
  b(7, 5, stoneHigh, 8, 1);
  b(20, 5, stoneDeep, 3, 3);

  b(3, 7, out, 24, 5);
  b(4, 8, stoneMid, 22, 4);
  b(4, 8, stoneLit, 12, 1);
  b(23, 8, stoneDeep, 3, 4);

  b(1, 11, out, 28, 7);
  b(2, 12, stoneMid, 26, 6);
  b(2, 12, stoneHigh, 2, 5);
  b(25, 12, stoneDeep, 3, 6);

  // Decorative voussoir masonry joints along arch shoulder
  b(6, 8, stoneDeep, 1, 3);
  b(23, 8, stoneDark, 1, 3);
  b(4, 13, stoneLit, 2, 2);
  b(24, 13, stoneDark, 2, 2);

  // Carve crisp pixel-stepped hollow vault cavity before drawing inner bevel trim
  for (const row of ENTRANCE_PORTAL_APERTURE_ROWS) {
    clearB(row.gx0, row.gy, row.gx1 - row.gx0, 1);
  }

  // 2. Twin Fluted Basalt Jamb Pillars (gy = 18..54, 1-texel outer air margin at gx=0,29)
  for (const side of [-1, 1] as const) {
    const xBase = side === -1 ? 1 : 22;
    b(xBase, 18, out, 7, 36);
    b(xBase + 1, 18, stoneMid, 5, 36);
    if (side === -1) {
      b(xBase + 1, 18, stoneHigh, 1, 36); // Sunlit outer left chamfer
      b(xBase + 2, 18, stoneLit, 1, 36);
      b(xBase + 5, 18, stoneDeep, 1, 36);
    } else {
      b(xBase + 1, 18, stoneLit, 1, 36); // Inner reveal facing core
      b(xBase + 4, 18, stoneDark, 1, 36);
      b(xBase + 5, 18, stoneDeep, 1, 36); // Shaded right exterior bevel
    }

    // Horizontal ashlar block seams + brass trim bands
    for (let ry = 25; ry <= 49; ry += 8) {
      b(xBase + 1, ry, stoneDeep, 5, 1);
      b(xBase + 1, ry + 1, stoneLit, 2, 1);
    }

    // Inner gilded brass portal frame rail bordering the energy aperture
    const railX = side === -1 ? 6 : 23;
    b(railX, 18, brassBright, 1, 36);
    b(railX, 20, brassHi, 1, 6);
    b(railX, 34, brassHi, 1, 5);
    b(railX, 46, brassDark, 1, 8);

    // 4 Recessed Astral Conduit Rune Sockets per pillar (animated in engineDecor.ts)
    const sockX = side === -1 ? 3 : 25;
    for (const ry of [20, 28, 36, 44]) {
      b(sockX, ry, out, 2, 4);
      b(sockX, ry + 1, aetherDeep, 2, 2);
      b(side === -1 ? sockX : sockX + 1, ry + 1, aetherMid, 1, 1);
    }

    // Sculpted waist buttress flange (gy = 30..37) jutting 1 texel outward for dynamic silhouette
    const flangeX = side === -1 ? 0 : 28;
    b(flangeX, 30, out, 2, 8);
    b(side === -1 ? 1 : 28, 31, side === -1 ? stoneRim : stoneLit, 1, 6);
    b(side === -1 ? 1 : 28, 32, brassMid, 1, 2);
  }

  // 3. Stepped Sunforged Brass Inner Arch Rim & Keystone Brackets (gy = 10..18)
  b(6, 15, brassBright, 2, 3);
  b(7, 14, brassBright, 2, 2);
  b(8, 12, brassHi, 2, 2);
  b(10, 11, brassHi, 3, 1);
  b(12, 10, brassHi, 6, 1);
  b(17, 11, brassMid, 3, 1);
  b(20, 12, brassBright, 2, 2);
  b(21, 14, brassMid, 2, 2);
  b(22, 15, brassDark, 2, 3);

  // Inner corner trim notches
  b(7, 16, out, 1, 1);
  b(22, 16, out, 1, 1);

  // 4. Ornate Crown Keystone Astrolabe Medallion (gx = 11..18, gy = 2..10)
  b(11, 2, out, 8, 8);
  b(12, 3, brassDark, 6, 6);
  b(12, 3, brassMid, 5, 5);
  b(12, 3, brassHi, 3, 2);
  // Faceted diamond portal core gem
  b(14, 4, out, 2, 4);
  b(13, 5, out, 4, 2);
  b(14, 5, aetherMid, 2, 2);
  b(14, 4, aetherLit, 2, 1);
  b(14, 5, aetherCore, 1, 1);

  // 5. Grounded Astrolabe Threshold Plinth (gy = 54..59, locks cleanly atop WORLD_CORE & plaza)
  b(0, 54, out, 30, 6);
  b(1, 55, stoneMid, 28, 4);
  b(1, 55, stoneRim, 28, 1);
  b(25, 55, stoneDeep, 4, 4);
  // Left & Right Brass Corner Clamps matching WorldCore corner brackets
  b(1, 54, out, 5, 5);
  b(2, 55, brassMid, 3, 3);
  b(2, 55, brassHi, 2, 1);
  b(24, 54, out, 5, 5);
  b(25, 55, brassMid, 3, 3);
  b(25, 55, brassHi, 1, 1);
  b(27, 56, brassDark, 1, 2);
  // Recessed glowing threshold step energy rail
  b(7, 56, out, 16, 3);
  b(8, 57, aetherDeep, 14, 1);
  b(10, 57, aetherMid, 10, 1);
  b(13, 57, aetherLit, 4, 1);
  b(14, 57, aetherCore, 2, 1);
  b(0, 59, out, 30, 1);

  entrancePortalFrameSpriteCache = c;
  return c;
}

let riftTerminalSpriteCache: HTMLCanvasElement | null = null;

/**
 * Renders the 3×3 tile (180×180px) Rift Gate Terminal NPC sprite:
 * A backgroundless hollow monumental portal ring/frame resting on a stepped obsidian-and-alloy pedestal,
 * with a circular keyslot mechanism and illuminated holographic display terminal centered in front of it.
 */
export function getRiftTerminalSprite(): HTMLCanvasElement {
  if (riftTerminalSpriteCache) return riftTerminalSpriteCache;
  const size = TILE_PX * 3; // 180×180px
  const [c, ctx] = makeCanvas(size, size);

  const cx = size / 2; // 90
  const ringCy = 76;

  // 1. Stepped Monumental Pedestal Base (y = 140..178, flush with ground)
  ctx.fillStyle = '#090d16';
  ctx.fillRect(10, 162, 160, 18);
  ctx.fillStyle = '#283247';
  ctx.fillRect(13, 164, 154, 13);
  ctx.fillStyle = '#475569';
  ctx.fillRect(13, 164, 154, 3);

  ctx.fillStyle = '#090d16';
  ctx.fillRect(22, 146, 136, 18);
  ctx.fillStyle = '#334155';
  ctx.fillRect(25, 148, 130, 14);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(25, 148, 130, 3);
  // Pedestal cyan energy channel
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(34, 155, 112, 3);
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(46, 156, 88, 1);

  // Upper pedestal plinth supporting portal legs
  ctx.fillStyle = '#090d16';
  ctx.fillRect(34, 134, 112, 14);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(37, 136, 106, 10);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(40, 138, 100, 2);

  // 2. Hollow Monumental Portal Arch Frame (outer radius ~64, inner hollow cavity radius ~44)
  // Draw solid outer ring then punch out hollow interior with destination-out so sky/background shows through!
  const archCanvas = document.createElement('canvas');
  archCanvas.width = size;
  archCanvas.height = size;
  const actx = archCanvas.getContext('2d')!;

  // Outer silhouette shadow/outline
  actx.fillStyle = '#090d16';
  actx.beginPath();
  actx.arc(cx, ringCy, 66, Math.PI * 0.88, Math.PI * 2.12, false);
  actx.lineTo(150, 136);
  actx.lineTo(30, 136);
  actx.closePath();
  actx.fill();

  // Main forged alloy & basalt frame body
  actx.fillStyle = '#3b4760';
  actx.beginPath();
  actx.arc(cx, ringCy, 62, Math.PI * 0.88, Math.PI * 2.12, false);
  actx.lineTo(146, 134);
  actx.lineTo(34, 134);
  actx.closePath();
  actx.fill();

  // Beveled top rim highlight
  actx.strokeStyle = '#94a3b8';
  actx.lineWidth = 4;
  actx.beginPath();
  actx.arc(cx, ringCy, 59, Math.PI * 1.05, Math.PI * 1.95, false);
  actx.stroke();

  // Inner metallic bezel ring
  actx.strokeStyle = '#1e293b';
  actx.lineWidth = 7;
  actx.beginPath();
  actx.arc(cx, ringCy, 48, 0, Math.PI * 2);
  actx.stroke();

  actx.strokeStyle = '#38bdf8';
  actx.lineWidth = 2.5;
  actx.beginPath();
  actx.arc(cx, ringCy, 46, Math.PI * 0.85, Math.PI * 2.15, false);
  actx.stroke();

  // 8 Engraved Rift Chevron Nodes around the outer arch
  for (let i = 0; i < 9; i++) {
    const angle = Math.PI * 0.92 + (i / 8) * Math.PI * 1.16;
    const nx = cx + Math.cos(angle) * 55;
    const ny = ringCy + Math.sin(angle) * 55;
    actx.fillStyle = '#090d16';
    actx.fillRect(Math.round(nx - 4), Math.round(ny - 4), 8, 8);
    actx.fillStyle = i % 2 === 0 ? '#c084fc' : '#38bdf8';
    actx.fillRect(Math.round(nx - 2), Math.round(ny - 2), 4, 4);
    actx.fillStyle = '#f0f9ff';
    actx.fillRect(Math.round(nx - 1), Math.round(ny - 1), 2, 2);
  }

  // Crown Keystone Spire at top of arch
  actx.fillStyle = '#090d16';
  actx.fillRect(cx - 14, 4, 28, 22);
  actx.fillStyle = '#f59e0b';
  actx.fillRect(cx - 11, 7, 22, 16);
  actx.fillStyle = '#fef08a';
  actx.fillRect(cx - 9, 8, 18, 3);
  actx.fillStyle = '#7c3aed';
  actx.fillRect(cx - 5, 11, 10, 8);
  actx.fillStyle = '#e0f2fe';
  actx.fillRect(cx - 2, 13, 4, 4);

  // Punch out the HOLLOW portal aperture so it stays completely transparent / backgroundless
  actx.save();
  actx.globalCompositeOperation = 'destination-out';
  actx.beginPath();
  actx.arc(cx, ringCy, 43, Math.PI * 0.88, Math.PI * 2.12, false);
  actx.lineTo(130, 136);
  actx.lineTo(50, 136);
  actx.closePath();
  actx.fill();
  actx.restore();

  ctx.drawImage(archCanvas, 0, 0);

  // 3. Forefront Console Stand — Circular Keyslot + Display Terminal centered in front of the hollow frame (y = 104..166)
  // Console support column
  ctx.fillStyle = '#090d16';
  ctx.fillRect(cx - 24, 116, 48, 52);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(cx - 21, 119, 42, 46);
  ctx.fillStyle = '#334155';
  ctx.fillRect(cx - 19, 121, 38, 4);

  // Angled Display Terminal Screen on upper front face (cx-18..cx+18, y=102..126)
  ctx.fillStyle = '#090d16';
  ctx.fillRect(cx - 26, 98, 52, 28);
  ctx.fillStyle = '#475569';
  ctx.fillRect(cx - 24, 100, 48, 24);
  ctx.fillStyle = '#071426';
  ctx.fillRect(cx - 21, 103, 42, 18);
  // Crisp miniature terminal telemetry bars
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(cx - 18, 106, 16, 2);
  ctx.fillStyle = '#c084fc';
  ctx.fillRect(cx - 18, 110, 24, 2);
  ctx.fillStyle = '#34d399';
  ctx.fillRect(cx - 18, 114, 12, 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(cx + 8, 106, 10, 10);
  ctx.fillStyle = '#090d16';
  ctx.fillRect(cx + 11, 109, 4, 4);

  // Prominent Circular Keyslot Medallion in front of pedestal (centered at cx, 144)
  const slotCy = 144;
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(cx, slotCy, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.arc(cx, slotCy, 13.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(cx, slotCy, 12, Math.PI * 1.1, Math.PI * 1.85);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner dark circular lock recess
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(cx, slotCy, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Glowing cyan keyhole aperture silhouette
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(cx, slotCy - 2, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 2, slotCy - 1, 4, 7);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(cx - 1, slotCy - 3, 2, 2);

  riftTerminalSpriteCache = c;
  return c;
}



