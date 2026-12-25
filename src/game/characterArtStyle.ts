/**
 * Shared procedural pixel-art styling helpers for the Player Character
 * and all modular wearable layers (head, hair, face, torso, legs, feet,
 * back/wings/capes, armor sets, and hand items).
 *
 * Conventions:
 * - Fixed top-left key light baked into sprites so characters read consistently
 *   both in-world and inside Wardrobe / Profile / Mannequin previews.
 * - Hybrid selective outlines (sel-out): dark hue-shifted outer silhouette for
 *   strong readability against light & dark worlds, with softer tinted edges
 *   along lit top-left faces and internal material seams.
 */

export type CharacterMaterialKind =
  | 'skin'
  | 'cloth'
  | 'metal'
  | 'gold'
  | 'leather'
  | 'hair'
  | 'crystal';

export interface MaterialColorRamp {
  spec: string;
  lit: string;
  hi: string;
  mid: string;
  warm: string;
  shade: string;
  deep: string;
  outlineDark: string;
  outlineLit: string;
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

export const CHAR_OUTLINE_FALLBACK = '#15101b';

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function hexToRgb(hex: string): RGB | null {
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  if (clean.length !== 6) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
  return { r, g, b };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function rgbToHsl(r: number, g: number, b: number): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s, l };
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp01(s);
  const ln = clamp01(l);
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hn < 60) {
    rp = c; gp = x; bp = 0;
  } else if (hn < 120) {
    rp = x; gp = c; bp = 0;
  } else if (hn < 180) {
    rp = 0; gp = c; bp = x;
  } else if (hn < 240) {
    rp = 0; gp = x; bp = c;
  } else if (hn < 300) {
    rp = x; gp = 0; bp = c;
  } else {
    rp = c; gp = 0; bp = x;
  }
  return {
    r: (rp + m) * 255,
    g: (gp + m) * 255,
    b: (bp + m) * 255,
  };
}

/**
 * Perceptual hue-shift helper for crisp pixel-art shading.
 * Shifts shadows cooler (toward deep plum/indigo/teal) and highlights warmer
 * (toward soft cream/gold) to eliminate muddy grey/black banding.
 */
export function hueShiftHex(
  hex: string,
  hueDeg: number,
  satDelta = 0,
  lightDelta = 0
): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const out = hslToRgb(hsl.h + hueDeg, hsl.s + satDelta, hsl.l + lightDelta);
  return rgbToHex(out.r, out.g, out.b);
}

/**
 * Mixes two hex colors linearly (t = 0 returns a, t = 1 returns b).
 */
export function mixHex(a: string, b: string, t: number): string {
  const ra = hexToRgb(a);
  const rb = hexToRgb(b);
  if (!ra || !rb) return a;
  const f = clamp01(t);
  return rgbToHex(
    ra.r + (rb.r - ra.r) * f,
    ra.g + (rb.g - ra.g) * f,
    ra.b + (rb.b - ra.b) * f
  );
}

/**
 * Generates a cohesive 9-stop hue-shifted pixel-art material ramp from a base hex color.
 */
export function buildMaterialRamp(
  baseHex: string,
  kind: CharacterMaterialKind = 'cloth'
): MaterialColorRamp {
  switch (kind) {
    case 'skin':
      return {
        spec: hueShiftHex(baseHex, -6, -0.06, 0.2),
        lit: hueShiftHex(baseHex, -4, -0.03, 0.12),
        hi: hueShiftHex(baseHex, -2, -0.01, 0.06),
        mid: baseHex,
        warm: hueShiftHex(baseHex, -8, 0.06, -0.08),
        shade: hueShiftHex(baseHex, -14, 0.08, -0.18),
        deep: hueShiftHex(baseHex, -20, 0.08, -0.28),
        outlineDark: mixHex(hueShiftHex(baseHex, -24, 0.12, -0.44), CHAR_OUTLINE_FALLBACK, 0.35),
        outlineLit: mixHex(hueShiftHex(baseHex, -16, 0.1, -0.28), CHAR_OUTLINE_FALLBACK, 0.18),
      };
    case 'metal':
      return {
        spec: hueShiftHex(baseHex, -10, -0.1, 0.34),
        lit: hueShiftHex(baseHex, -6, -0.05, 0.2),
        hi: hueShiftHex(baseHex, -3, -0.02, 0.1),
        mid: baseHex,
        warm: hueShiftHex(baseHex, 8, 0.04, -0.09),
        shade: hueShiftHex(baseHex, 16, 0.08, -0.2),
        deep: hueShiftHex(baseHex, 24, 0.1, -0.32),
        outlineDark: mixHex(hueShiftHex(baseHex, 22, 0.14, -0.48), CHAR_OUTLINE_FALLBACK, 0.38),
        outlineLit: mixHex(hueShiftHex(baseHex, 12, 0.08, -0.3), CHAR_OUTLINE_FALLBACK, 0.16),
      };
    case 'gold':
      return {
        spec: hueShiftHex(baseHex, 12, -0.14, 0.34),
        lit: hueShiftHex(baseHex, 6, -0.04, 0.18),
        hi: hueShiftHex(baseHex, 3, 0.02, 0.08),
        mid: baseHex,
        warm: hueShiftHex(baseHex, -10, 0.08, -0.1),
        shade: hueShiftHex(baseHex, -18, 0.12, -0.22),
        deep: hueShiftHex(baseHex, -26, 0.14, -0.34),
        outlineDark: mixHex(hueShiftHex(baseHex, -28, 0.16, -0.46), CHAR_OUTLINE_FALLBACK, 0.32),
        outlineLit: mixHex(hueShiftHex(baseHex, -18, 0.12, -0.28), CHAR_OUTLINE_FALLBACK, 0.16),
      };
    case 'leather':
      return {
        spec: hueShiftHex(baseHex, 8, -0.08, 0.2),
        lit: hueShiftHex(baseHex, 5, -0.03, 0.11),
        hi: hueShiftHex(baseHex, 2, 0.0, 0.05),
        mid: baseHex,
        warm: hueShiftHex(baseHex, -8, 0.06, -0.08),
        shade: hueShiftHex(baseHex, -16, 0.08, -0.17),
        deep: hueShiftHex(baseHex, -24, 0.08, -0.26),
        outlineDark: mixHex(hueShiftHex(baseHex, -24, 0.1, -0.42), CHAR_OUTLINE_FALLBACK, 0.38),
        outlineLit: mixHex(hueShiftHex(baseHex, -14, 0.08, -0.26), CHAR_OUTLINE_FALLBACK, 0.18),
      };
    case 'hair':
      return {
        spec: hueShiftHex(baseHex, 10, -0.06, 0.24),
        lit: hueShiftHex(baseHex, 6, -0.02, 0.14),
        hi: hueShiftHex(baseHex, 3, 0.02, 0.06),
        mid: baseHex,
        warm: hueShiftHex(baseHex, -10, 0.06, -0.08),
        shade: hueShiftHex(baseHex, -18, 0.1, -0.18),
        deep: hueShiftHex(baseHex, -24, 0.12, -0.28),
        outlineDark: mixHex(hueShiftHex(baseHex, -24, 0.12, -0.44), CHAR_OUTLINE_FALLBACK, 0.32),
        outlineLit: mixHex(hueShiftHex(baseHex, -14, 0.08, -0.26), CHAR_OUTLINE_FALLBACK, 0.14),
      };
    case 'crystal':
      return {
        spec: hueShiftHex(baseHex, -18, -0.12, 0.38),
        lit: hueShiftHex(baseHex, -10, -0.02, 0.22),
        hi: hueShiftHex(baseHex, -4, 0.04, 0.1),
        mid: baseHex,
        warm: hueShiftHex(baseHex, 12, 0.06, -0.08),
        shade: hueShiftHex(baseHex, 24, 0.1, -0.2),
        deep: hueShiftHex(baseHex, 34, 0.12, -0.34),
        outlineDark: mixHex(hueShiftHex(baseHex, 32, 0.16, -0.48), CHAR_OUTLINE_FALLBACK, 0.28),
        outlineLit: mixHex(hueShiftHex(baseHex, 10, 0.08, -0.24), CHAR_OUTLINE_FALLBACK, 0.12),
      };
    case 'cloth':
    default:
      return {
        spec: hueShiftHex(baseHex, 8, -0.08, 0.22),
        lit: hueShiftHex(baseHex, 4, -0.04, 0.12),
        hi: hueShiftHex(baseHex, 2, -0.01, 0.06),
        mid: baseHex,
        warm: hueShiftHex(baseHex, -8, 0.05, -0.08),
        shade: hueShiftHex(baseHex, -15, 0.09, -0.18),
        deep: hueShiftHex(baseHex, -22, 0.1, -0.29),
        outlineDark: mixHex(hueShiftHex(baseHex, -22, 0.12, -0.46), CHAR_OUTLINE_FALLBACK, 0.35),
        outlineLit: mixHex(hueShiftHex(baseHex, -12, 0.08, -0.28), CHAR_OUTLINE_FALLBACK, 0.16),
      };
  }
}

const HEX_COLOR_RE = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i;

/**
 * Computes a selective outline (sel-out) color for a border pixel adjacent to `neighborHex`.
 * Top-left lit edges receive a noticeably hue-shifted warm/tinted border; bottom-right shadow
 * edges stay deep and crisp for strong silhouette pop against any world backdrop.
 */
export function selectOutlineColor(
  neighborHex: string,
  litEdge: boolean,
  baseInkHex = CHAR_OUTLINE_FALLBACK
): string {
  if (!HEX_COLOR_RE.test(neighborHex.trim())) {
    return baseInkHex;
  }
  const darkTint = hueShiftHex(neighborHex, -20, 0.12, -0.46);
  const litTint = hueShiftHex(neighborHex, -12, 0.08, -0.34);
  if (litEdge) {
    return mixHex(litTint, baseInkHex, 0.28);
  }
  return mixHex(darkTint, baseInkHex, 0.42);
}

/**
 * In-place selective-outline post-pass for a texel buffer cell array.
 * Converts raw ink placeholder pixels (`inkHex`) into hue-shifted selective outlines
 * derived from their closest opaque hex neighbor, while preserving outer silhouette
 * contrast and safely skipping translucent rgba() glass/visor pixels.
 */
export function applySelectiveOutline(
  cells: (string | null)[],
  gridW: number,
  gridH: number,
  inkHex: string,
  baseInkHex = CHAR_OUTLINE_FALLBACK
): void {
  const targetInk = inkHex.toLowerCase();
  const snapshot = cells.slice();
  const get = (x: number, y: number): string | null => {
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) return null;
    return snapshot[y * gridW + x];
  };

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const idx = y * gridW + x;
      const col = snapshot[idx];
      if (!col || col.toLowerCase() !== targetInk) continue;

      const n = get(x, y - 1);
      const s = get(x, y + 1);
      const w = get(x - 1, y);
      const e = get(x + 1, y);

      const fillNeighbors: string[] = [];
      for (const nb of [s, e, n, w]) {
        if (nb && nb.toLowerCase() !== targetInk && HEX_COLOR_RE.test(nb.trim())) {
          fillNeighbors.push(nb);
        }
      }
      if (fillNeighbors.length === 0) {
        cells[idx] = baseInkHex;
        continue;
      }

      const touchesAirTopOrLeft = !n || !w;
      const touchesAirBottomOrRight = !s || !e;
      const isInternalSeam = n !== null && s !== null && w !== null && e !== null;
      const litEdge = isInternalSeam || (touchesAirTopOrLeft && !touchesAirBottomOrRight);

      const sample = fillNeighbors[0];
      if (isInternalSeam) {
        cells[idx] = mixHex(hueShiftHex(sample, -14, 0.08, -0.22), baseInkHex, 0.12);
      } else {
        cells[idx] = selectOutlineColor(sample, litEdge, baseInkHex);
      }
    }
  }
}

/**
 * Adds a 1px selective hue-shifted outer silhouette around all opaque pixels in a
 * hi-res armor buffer (replacing uniform flat black/navy outer ink passes).
 */
export function applySelectiveOuterOutline(
  cells: (string | null)[],
  gridW: number,
  gridH: number,
  baseInkHex = CHAR_OUTLINE_FALLBACK
): void {
  const snapshot = cells.slice();
  const get = (x: number, y: number): string | null => {
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) return null;
    return snapshot[y * gridW + x];
  };

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const idx = y * gridW + x;
      if (snapshot[idx] !== null) continue;

      const n = get(x, y - 1);
      const s = get(x, y + 1);
      const w = get(x - 1, y);
      const e = get(x + 1, y);
      if (!n && !s && !w && !e) continue;

      const hexNeighbors = [s, e, n, w].filter(
        (nb): nb is string => Boolean(nb && HEX_COLOR_RE.test(nb.trim()))
      );
      if (hexNeighbors.length === 0) {
        cells[idx] = baseInkHex;
        continue;
      }

      const litEdge = Boolean((s || e) && !n && !w);
      cells[idx] = selectOutlineColor(hexNeighbors[0], litEdge, baseInkHex);
    }
  }
}

/**
 * Upscales a coarse `TEX=2` texel grid (`gridW × gridH`) into a true 1px HD pixel-art
 * grid (`gridW*2 × gridH*2`) so the base character, face, and core wearables match
 * the 1px native precision of the Knight/Sci-Fi armor and hand items!
 *
 * Preserves the exact outer pixel bounding volume (`2*gridW × 2*gridH`) so zero sockets,
 * helmets, pants, boots, or ground contact points shift by even 1px, while converting
 * chunky 2×2 outer ink blocks into 1px inner fill + 1px razor-sharp selective outline!
 */
export function upscaleTexelsToHiRes1px(
  cells: (string | null)[],
  gridW: number,
  gridH: number,
  inkHex: string,
  opts?: { addInnerOutline?: boolean; volumetricPolish?: boolean }
): { cells: (string | null)[]; width: number; height: number } {
  const addInner = opts?.addInnerOutline ?? true;
  const polish = opts?.volumetricPolish ?? true;
  const targetInk = inkHex.toLowerCase();
  const hiW = gridW * 2;
  const hiH = gridH * 2;

  const getLow = (x: number, y: number): string | null => {
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) return null;
    return cells[y * gridW + x];
  };
  const isInk = (c: string | null): boolean => Boolean(c && c.toLowerCase() === targetInk);
  const isFill = (c: string | null): c is string => Boolean(c && !isInk(c));

  // Step 1: Convert coarse 2x2 outer ink border cells into their adjacent material fill
  // (reclaiming 1px of smooth surface area while keeping the exact silhouette footprint!).
  const cleanLow: (string | null)[] = new Array(gridW * gridH).fill(null);
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const c = getLow(x, y);
      if (!c) continue;
      if (!isInk(c)) {
        cleanLow[y * gridW + x] = c;
        continue;
      }
      const n = getLow(x, y - 1);
      const s = getLow(x, y + 1);
      const w = getLow(x - 1, y);
      const e = getLow(x + 1, y);
      const touchesAir =
        n === null ||
        s === null ||
        w === null ||
        e === null ||
        x === 0 ||
        y === 0 ||
        x === gridW - 1 ||
        y === gridH - 1;
      const fillCandidates = [s, e, n, w].filter(isFill);
      if (touchesAir && fillCandidates.length > 0) {
        cleanLow[y * gridW + x] = fillCandidates[0];
      } else if (touchesAir) {
        // Pure stray ink stub (e.g. 2-texel ear tip outer border): drop 8-neighbor fill if available
        const diag = [
          getLow(x + 1, y + 1),
          getLow(x + 1, y - 1),
          getLow(x - 1, y + 1),
          getLow(x - 1, y - 1),
        ].filter(isFill);
        cleanLow[y * gridW + x] = diag.length > 0 ? diag[0] : null;
      } else {
        cleanLow[y * gridW + x] = c;
      }
    }
  }

  const getClean = (x: number, y: number): string | null => {
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) return null;
    return cleanLow[y * gridW + x];
  };

  // Step 2: Scale2x / EPX 1px expansion + diagonal silhouette anti-alias beveling
  const hi: (string | null)[] = new Array(hiW * hiH).fill(null);
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const P = getClean(x, y);
      const A = getClean(x, y - 1);
      const B = getClean(x + 1, y);
      const C = getClean(x - 1, y);
      const D = getClean(x, y + 1);

      let p0 = P;
      let p1 = P;
      let p2 = P;
      let p3 = P;

      if (P !== null) {
        // Carve 1px sub-texel corner bevels where an outer corner meets air on two adjacent sides
        // (except flat bottom foot sole row y === gridH - 1 so feet stay planted flush!)
        const isBottomSole = y === gridH - 1;
        if (A === null && C === null && getClean(x - 1, y - 1) === null) p0 = null;
        if (A === null && B === null && getClean(x + 1, y - 1) === null) p1 = null;
        if (!isBottomSole && D === null && C === null && getClean(x - 1, y + 1) === null) p2 = null;
        if (!isBottomSole && D === null && B === null && getClean(x + 1, y + 1) === null) p3 = null;

        // Smooth internal shading steps diagonally (Scale2x)
        if (A !== D && C !== B) {
          if (p0 !== null && C === A && A !== null) p0 = A;
          if (p1 !== null && A === B && B !== null) p1 = B;
          if (p2 !== null && D === C && C !== null) p2 = C;
          if (p3 !== null && B === D && D !== null) p3 = D;
        }
      }

      // Refine internal 2x2 ink seams down to crisp 1px lines instead of thick 2px bars
      if (isInk(P)) {
        const fillSample = [A, C, B, D].find((nb): nb is string => Boolean(nb && !isInk(nb)));
        if (fillSample && HEX_COLOR_RE.test(fillSample.trim())) {
          const seamCol = mixHex(hueShiftHex(fillSample, -16, 0.08, -0.24), CHAR_OUTLINE_FALLBACK, 0.16);
          p0 = seamCol;
          p1 = B && !isInk(B) ? B : seamCol;
          p2 = seamCol;
          p3 = D && !isInk(D) ? D : fillSample;
        }
      }

      const hx = x * 2;
      const hy = y * 2;
      hi[hy * hiW + hx] = p0;
      hi[hy * hiW + hx + 1] = p1;
      hi[(hy + 1) * hiW + hx] = p2;
      hi[(hy + 1) * hiW + hx + 1] = p3;
    }
  }

  // Step 3: 1px Volumetric Rim-Highlight & Ambient-Occlusion Micro-Shading on interior surface
  if (polish) {
    applyHiResVolumetricPolish(hi, hiW, hiH, inkHex);
  }

  // Step 4: Stamp a razor-sharp 1px Hybrid Selective Outline on the outermost filled pixel ring
  // (keeps exact 2*gridW x 2*gridH footprint while cutting outline thickness from 2px -> 1px!)
  if (addInner) {
    const snap = hi.slice();
    const getHi = (x: number, y: number): string | null => {
      if (x < 0 || x >= hiW || y < 0 || y >= hiH) return null;
      return snap[y * hiW + x];
    };
    for (let y = 0; y < hiH; y++) {
      for (let x = 0; x < hiW; x++) {
        const idx = y * hiW + x;
        const col = snap[idx];
        if (!col) continue;
        const n = getHi(x, y - 1);
        const s = getHi(x, y + 1);
        const w = getHi(x - 1, y);
        const e = getHi(x + 1, y);
        const onBoundary = n === null || s === null || w === null || e === null;
        if (!onBoundary) continue;
        const litEdge = (n === null || w === null) && !(s === null || e === null);
        hi[idx] = selectOutlineColor(col, litEdge);
      }
    }
  }

  return { cells: hi, width: hiW, height: hiH };
}

/**
 * Adds 1px top-left key-light rim highlights, specular micro-glints, and bottom-right
 * ambient-occlusion bevels onto a 1px hi-res sprite buffer before outer outlining.
 */
export function applyHiResVolumetricPolish(
  cells: (string | null)[],
  gridW: number,
  gridH: number,
  inkHex = CHAR_OUTLINE_FALLBACK
): void {
  const targetInk = inkHex.toLowerCase();
  const snap = cells.slice();
  const get = (x: number, y: number): string | null => {
    if (x < 0 || x >= gridW || y < 0 || y >= gridH) return null;
    return snap[y * gridW + x];
  };
  const isHexFill = (c: string | null): c is string =>
    Boolean(c && c.toLowerCase() !== targetInk && HEX_COLOR_RE.test(c.trim()));

  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      const idx = y * gridW + x;
      const col = snap[idx];
      if (!isHexFill(col)) continue;

      const n = get(x, y - 1);
      const s = get(x, y + 1);
      const w = get(x - 1, y);
      const e = get(x + 1, y);

      const airTop = n === null;
      const airLeft = w === null;
      const airBot = s === null;
      const airRight = e === null;

      if (airTop && airLeft && !airBot && !airRight) {
        // Apex top-left corner catchlight
        cells[idx] = hueShiftHex(col, 4, -0.04, 0.11);
      } else if ((airTop || airLeft) && !airBot && !airRight) {
        // Subtle 1px lit rim bevel
        cells[idx] = hueShiftHex(col, 2, -0.02, 0.055);
      } else if (airBot && airRight && !airTop && !airLeft) {
        // Deep 1px bottom-right core occlusion
        cells[idx] = hueShiftHex(col, -12, 0.06, -0.11);
      } else if ((airBot || airRight) && !airTop && !airLeft) {
        // Soft 1px shadow bevel
        cells[idx] = hueShiftHex(col, -7, 0.04, -0.055);
      }
    }
  }
}

/**
 * Neutral dual-layer ground contact shadow (ambient AO core + soft penumbra).
 * Replaces the generic cyan foot glow so colored light is strictly reserved for
 * magical, aura, and sci-fi gear.
 */
export function drawNeutralContactShadow(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  bottomY: number,
  grounded: boolean,
  vx: number,
  vy: number,
  nowMs: number,
  staticPose = false
): void {
  ctx.save();
  if (grounded) {
    const moving = !staticPose && Math.abs(vx) > 10;
    const walkPulse = moving ? 1.0 + Math.sin(nowMs * 0.018) * 0.09 : 1.0;
    // Soft outer penumbra
    ctx.fillStyle = 'rgba(10, 12, 22, 0.28)';
    ctx.beginPath();
    ctx.ellipse(centerX, bottomY, 17 * walkPulse, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Crisp neutral AO core directly under feet
    ctx.fillStyle = 'rgba(7, 9, 18, 0.44)';
    ctx.beginPath();
    ctx.ellipse(centerX, bottomY - 0.5, 10.5 * walkPulse, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const airFactor = clamp01(Math.abs(vy) / 560);
    const outerW = Math.max(6.5, 14.5 - airFactor * 7);
    const alpha = Math.max(0.11, 0.24 - airFactor * 0.11);
    ctx.fillStyle = `rgba(10, 12, 22, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(centerX, bottomY, outerW, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
