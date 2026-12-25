import { BLOCKGROVE_ART_THEME as THEME, mixHex, shadeHex } from './artTheme.ts';
import {
  getCropSpec,
  isCropBlock,
  isCropItem,
  isCropSeed,
  type CropSpec,
} from './catalog.ts';
import { TILE_SIZE } from './constants.ts';
import { getPlantGrowthState } from './rules.ts';
import { COSMIC_CANVAS_FONTS } from './uiTheme.ts';
import type { PlantedTree } from './worldGen.ts';

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= 30 || iy < 0 || iy >= 30) return;
  ctx.fillStyle = color;
  ctx.fillRect(ix, iy, 1, 1);
}

function rect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(30, Math.round(x + w));
  const y1 = Math.min(30, Math.round(y + h));
  if (x1 <= x0 || y1 <= y0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

function bevel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  hi: string,
  sh: string,
  out: string = THEME.ink.outline
) {
  rect(ctx, x, y, w, h, out);
  if (w <= 2 || h <= 2) {
    rect(ctx, x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2), base);
    return;
  }
  rect(ctx, x + 1, y + 1, w - 2, h - 2, base);
  rect(ctx, x + 1, y + 1, w - 2, 1, hi);
  rect(ctx, x + 1, y + 1, 1, h - 2, hi);
  rect(ctx, x + 1, y + h - 2, w - 2, 1, sh);
  rect(ctx, x + w - 2, y + 1, 1, h - 2, sh);
}

function disc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  base: string,
  hi: string,
  sh: string,
  out: string = THEME.ink.outline,
  glint = true
) {
  const rOut = r + 0.8;
  for (let y = Math.floor(cy - rOut - 1); y <= Math.ceil(cy + rOut + 1); y++) {
    for (let x = Math.floor(cx - rOut - 1); x <= Math.ceil(cx + rOut + 1); x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      if (d <= rOut && d > r - 0.25) {
        px(ctx, x, y, out);
      } else if (d <= r - 0.25) {
        if (dx + dy < -r * 0.45) px(ctx, x, y, hi);
        else if (dx + dy > r * 0.55) px(ctx, x, y, sh);
        else px(ctx, x, y, base);
      }
    }
  }
  if (glint && r >= 2.2) {
    px(ctx, Math.round(cx - r * 0.36), Math.round(cy - r * 0.36), '#ffffff');
  }
}

function oval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  base: string,
  hi: string,
  sh: string,
  out: string = THEME.ink.outline,
  glint = true
) {
  for (let y = Math.floor(cy - ry - 1.5); y <= Math.ceil(cy + ry + 1.5); y++) {
    for (let x = Math.floor(cx - rx - 1.5); x <= Math.ceil(cx + rx + 1.5); x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const d = Math.hypot(dx, dy);
      if (d <= 1.24 && d > 0.94) {
        px(ctx, x, y, out);
      } else if (d <= 0.94) {
        if (dx + dy < -0.35) px(ctx, x, y, hi);
        else if (dx + dy > 0.45) px(ctx, x, y, sh);
        else px(ctx, x, y, base);
      }
    }
  }
  if (glint && rx >= 2.5 && ry >= 2.5) {
    px(ctx, Math.round(cx - rx * 0.35), Math.round(cy - ry * 0.35), '#ffffff');
  }
}

function diamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  base: string,
  hi: string,
  sh: string,
  out: string = THEME.ink.outline
) {
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
    for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const m = Math.abs(dx) + Math.abs(dy);
      if (m <= 1.2 && m > 0.94) {
        px(ctx, x, y, out);
      } else if (m <= 0.94) {
        if (dx + dy < -0.25) px(ctx, x, y, hi);
        else if (dx + dy > 0.3) px(ctx, x, y, sh);
        else px(ctx, x, y, base);
      }
    }
  }
}

function line30(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1
) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x0 + (x1 - x0) * t);
    const y = Math.round(y0 + (y1 - y0) * t);
    if (thickness <= 1) px(ctx, x, y, color);
    else rect(ctx, x, y, thickness, thickness, color);
  }
}

function getLeafPalette(spec: CropSpec): { dark: string; mid: string; bright: string; tip: string } {
  switch (spec.keyBase) {
    case 'chive':
    case 'leek':
      return { dark: '#14532d', mid: '#22c55e', bright: '#86efac', tip: '#f0fdf4' };
    case 'beet':
    case 'turnip':
      return { dark: '#14532d', mid: '#16a34a', bright: '#4ade80', tip: '#fda4af' };
    case 'bok_choy':
      return { dark: '#065f46', mid: '#10b981', bright: '#6ee7b7', tip: '#ecfdf5' };
    case 'morel':
      return { dark: '#451a03', mid: '#78350f', bright: '#b45309', tip: '#fef3c7' };
    case 'saffron':
      return { dark: '#164e63', mid: '#059669', bright: '#34d399', tip: '#e9d5ff' };
    default:
      return { dark: '#14532d', mid: '#16a34a', bright: '#4ade80', tip: '#bbf7d0' };
  }
}

function getRarityTrim(rarity: CropSpec['rarity']): { trim: string; trimHi: string; trimSh: string } {
  switch (rarity) {
    case 'uncommon':
      return { trim: '#10b981', trimHi: '#6ee7b7', trimSh: '#065f46' };
    case 'rare':
      return { trim: '#38bdf8', trimHi: '#bae6fd', trimSh: '#075985' };
    case 'epic':
      return { trim: '#a855f7', trimHi: '#e9d5ff', trimSh: '#581c87' };
    case 'legendary':
      return { trim: '#f59e0b', trimHi: '#fef08a', trimSh: '#92400e' };
    default:
      return { trim: '#84cc16', trimHi: '#d9f99d', trimSh: '#3f6212' };
  }
}

/**
 * Draws a bespoke 30x30 botanical produce illustration for all 20 crops.
 */
function drawCropProduceCore30(
  ctx: CanvasRenderingContext2D,
  spec: CropSpec,
  cx: number,
  cy: number,
  scale = 1,
  out: string = THEME.ink.outline
) {
  const p = spec.colorPrimary;
  const s = spec.colorSecondary;
  const a = spec.colorAccent;
  const hi = shadeHex(p, 0.28);
  const sh = shadeHex(s, -0.18);
  const leaves = getLeafPalette(spec);

  switch (spec.keyBase) {
    case 'turnip': {
      // Plump creamy-white turnip bulb with violet-purple shoulder blush & leafy top
      disc(ctx, cx - 2.3 * scale, cy - 8.2 * scale, 2.5 * scale, leaves.mid, leaves.bright, leaves.dark, out, false);
      disc(ctx, cx + 2.3 * scale, cy - 8.2 * scale, 2.5 * scale, leaves.mid, leaves.bright, leaves.dark, out, false);
      disc(ctx, cx, cy - 9.8 * scale, 2.2 * scale, leaves.bright, leaves.tip, leaves.mid, out, false);
      // Lower cream bulb & upper purple crown
      oval(ctx, cx, cy + 1.2 * scale, 6.4 * scale, 5.4 * scale, '#f8fafc', '#ffffff', '#e2e8f0', out, false);
      oval(ctx, cx, cy - 2.2 * scale, 6.0 * scale, 3.2 * scale, p, a, s, out, true);
      diamond(ctx, cx, cy + 7.2 * scale, 2.2 * scale, 3.4 * scale, '#f8fafc', '#ffffff', '#cbd5e1', out);
      break;
    }
    case 'chive': {
      // Bound bundle of crisp slender hollow green chive stalks crowned with tiny lilac-pink chive blossoms
      for (const ox of [-3.5, 0, 3.5]) {
        const bx = Math.round(cx + ox * scale);
        rect(ctx, bx - 1, cy - 7 * scale, Math.max(2, Math.round(3 * scale)), Math.round(15 * scale), out);
        rect(ctx, bx, cy - 6 * scale, Math.max(1, Math.round(2 * scale)), Math.round(13 * scale), ox < 0 ? leaves.bright : leaves.mid);
      }
      // Twine wrap in middle
      rect(ctx, cx - 5 * scale, cy + 2 * scale, 10 * scale, Math.max(2, Math.round(2 * scale)), '#d97706');
      // Delicate round chive pom-pom flowers
      disc(ctx, cx - 3 * scale, cy - 7.5 * scale, 2.5 * scale, a, '#ffffff', '#c084fc', out, false);
      disc(ctx, cx + 3 * scale, cy - 6.5 * scale, 2.3 * scale, a, '#ffffff', '#c084fc', out, false);
      break;
    }
    case 'pea_pod': {
      // Curved split-open bright green pod revealing 3 plump glossy peas & curling tendril
      for (let i = 0; i < 12; i++) {
        const t = i / 11;
        const px0 = cx - 6 * scale + i * 1.1 * scale;
        const py0 = cy + 3 * scale - Math.sin(t * Math.PI) * 5 * scale;
        disc(ctx, px0, py0, 2.9 * scale, s, p, '#14532d', out, false);
      }
      for (const [ox, oy] of [
        [-3.2, 0.2],
        [0, -1.3],
        [3.3, 0.1],
      ]) {
        disc(ctx, cx + ox * scale, cy + oy * scale, 2.2 * scale, p, a, s, out, true);
      }
      px(ctx, cx + 6 * scale, cy - 3 * scale, leaves.bright);
      px(ctx, cx + 7 * scale, cy - 4 * scale, a);
      break;
    }
    case 'beet': {
      // Deep crimson ruby globe root with red-veined leaves & taproot tip
      line30(ctx, cx, cy - 5 * scale, cx - 3.5 * scale, cy - 11 * scale, '#be123c', 1);
      line30(ctx, cx, cy - 5 * scale, cx + 3.5 * scale, cy - 11 * scale, '#be123c', 1);
      disc(ctx, cx - 3 * scale, cy - 9 * scale, 2.7 * scale, leaves.mid, leaves.bright, leaves.dark, out, false);
      disc(ctx, cx + 3 * scale, cy - 9 * scale, 2.7 * scale, leaves.mid, leaves.bright, leaves.dark, out, false);
      oval(ctx, cx, cy + 0.5 * scale, 6.4 * scale, 5.8 * scale, p, '#fb7185', sh, out, true);
      diamond(ctx, cx, cy + 7.2 * scale, 2.3 * scale, 3.6 * scale, p, '#fda4af', sh, out);
      break;
    }
    case 'spinach': {
      // Crisp heart-shaped layered dark emerald spinach leaves tied into a fresh bunch
      oval(ctx, cx - 3.8 * scale, cy - 1 * scale, 4.4 * scale, 6.2 * scale, leaves.dark, leaves.mid, '#052e16', out, false);
      oval(ctx, cx + 3.8 * scale, cy - 1 * scale, 4.4 * scale, 6.2 * scale, leaves.dark, leaves.mid, '#052e16', out, false);
      oval(ctx, cx, cy - 2.4 * scale, 5.2 * scale, 6.8 * scale, p, leaves.bright, s, out, true);
      line30(ctx, cx, cy + 4 * scale, cx, cy - 7 * scale, a, 1);
      rect(ctx, cx - 2 * scale, cy + 5 * scale, 4 * scale, 4 * scale, leaves.bright);
      break;
    }
    case 'shallot': {
      // Twin copper-violet teardrop bulbs bundled in papery skins
      oval(ctx, cx - 3.2 * scale, cy + 2 * scale, 4.2 * scale, 5.8 * scale, p, a, s, out, true);
      oval(ctx, cx + 3.0 * scale, cy + 1.5 * scale, 4.0 * scale, 5.5 * scale, shadeHex(p, -0.08), a, s, out, true);
      diamond(ctx, cx - 3.2 * scale, cy - 4.2 * scale, 1.8 * scale, 3.0 * scale, a, '#ffffff', p, out);
      diamond(ctx, cx + 3.0 * scale, cy - 4.4 * scale, 1.8 * scale, 3.0 * scale, a, '#ffffff', p, out);
      line30(ctx, cx - 3 * scale, cy - 7 * scale, cx - 4 * scale, cy - 11 * scale, leaves.bright, 1);
      line30(ctx, cx + 3 * scale, cy - 7 * scale, cx + 4 * scale, cy - 11 * scale, leaves.mid, 1);
      break;
    }
    case 'green_bean': {
      // Trio of slender curved snap green beans tied cleanly at stem cap
      for (const [ox, dy, col] of [
        [-3.5, 0, s],
        [0.2, -1, p],
        [3.8, 0.5, shadeHex(p, 0.1)],
      ] as const) {
        line30(ctx, cx + ox * scale, cy - 7 * scale + dy * scale, cx + (ox + 0.8) * scale, cy + 6 * scale + dy * scale, out, Math.max(3, Math.round(3.5 * scale)));
        line30(ctx, cx + ox * scale, cy - 6.5 * scale + dy * scale, cx + (ox + 0.6) * scale, cy + 5.5 * scale + dy * scale, col, Math.max(2, Math.round(2 * scale)));
        px(ctx, cx + ox * scale, cy - 2 * scale, a);
      }
      rect(ctx, cx - 4 * scale, cy - 8 * scale, 8 * scale, 2 * scale, '#78350f');
      break;
    }
    case 'okra': {
      // Faceted pentagonal tapered green okra pods with cream calyx collar
      for (let i = 0; i < 14; i++) {
        const t = i / 13;
        const halfW = Math.max(1, Math.round(4.4 * (1 - t * 0.72) * scale));
        const ry = Math.round(cy - 5 * scale + i * scale);
        rect(ctx, cx - halfW - 1, ry, halfW * 2 + 2, 1, out);
        rect(ctx, cx - halfW, ry, halfW * 2, 1, i % 3 === 0 ? leaves.bright : p);
        if (halfW > 1) px(ctx, cx, ry, a);
      }
      rect(ctx, cx - 4 * scale, cy - 7 * scale, 8 * scale, 2.5 * scale, '#d9f99d');
      rect(ctx, cx - 1 * scale, cy - 10 * scale, 2 * scale, 3 * scale, s);
      break;
    }
    case 'cayenne': {
      // Sleek curved glossy scarlet cayenne chili pepper with fiery orange tip highlight
      for (let i = 0; i < 14; i++) {
        const t = i / 13;
        const curveX = cx - 2.5 * scale + Math.pow(t, 1.45) * 6.5 * scale;
        const curveY = cy - 6 * scale + i * 0.95 * scale;
        const rad = Math.max(1.1, (3.4 - t * 2.2) * scale);
        disc(ctx, curveX, curveY, rad, t > 0.74 ? '#f97316' : p, a, sh, out, i === 2);
      }
      rect(ctx, cx - 4 * scale, cy - 8.5 * scale, 4 * scale, 2 * scale, leaves.mid);
      line30(ctx, cx - 2 * scale, cy - 8.5 * scale, cx - 4 * scale, cy - 12 * scale, leaves.bright, 1);
      break;
    }
    case 'gold_spud': {
      // Lumpy golden Yukon-gold potato tuber with warm russet dimples & crisp sprout bud
      oval(ctx, cx - 1.5 * scale, cy + 1 * scale, 6.4 * scale, 5.2 * scale, p, a, s, out, true);
      oval(ctx, cx + 2.8 * scale, cy - 0.5 * scale, 4.6 * scale, 4.2 * scale, p, a, s, out, false);
      px(ctx, cx - 3 * scale, cy + 2 * scale, s);
      px(ctx, cx + 2 * scale, cy - 1 * scale, s);
      px(ctx, cx + 4 * scale, cy + 2 * scale, s);
      // Tiny fresh sprout eye at crown
      px(ctx, cx, cy - 5 * scale, '#84cc16');
      px(ctx, cx - 1 * scale, cy - 6 * scale, '#bef264');
      break;
    }
    case 'bok_choy': {
      // Bulbous porcelain-white stalk base fanning into crisp cupped jade spoon leaves
      oval(ctx, cx - 4.2 * scale, cy - 4 * scale, 3.8 * scale, 5.2 * scale, p, '#6ee7b7', s, out, false);
      oval(ctx, cx + 4.2 * scale, cy - 4 * scale, 3.8 * scale, 5.2 * scale, p, '#6ee7b7', s, out, false);
      oval(ctx, cx, cy - 5 * scale, 4.2 * scale, 5.6 * scale, '#10b981', p, s, out, true);
      // Crisply sculpted ivory stem ribs
      oval(ctx, cx, cy + 3.5 * scale, 5.6 * scale, 5.2 * scale, a, '#ffffff', '#cbd5e1', out, true);
      line30(ctx, cx - 2 * scale, cy, cx - 2 * scale, cy + 7 * scale, '#cbd5e1', 1);
      line30(ctx, cx + 2 * scale, cy, cx + 2 * scale, cy + 7 * scale, '#cbd5e1', 1);
      break;
    }
    case 'broccoli': {
      // Stout pale-green stalk supporting densely clustered forest-emerald florets
      rect(ctx, cx - 2.5 * scale, cy + 1 * scale, 5 * scale, 8 * scale, '#86efac');
      rect(ctx, cx - 2.5 * scale, cy + 1 * scale, 1.5 * scale, 8 * scale, '#bbf7d0');
      disc(ctx, cx - 4.5 * scale, cy - 1 * scale, 3.8 * scale, s, p, '#052e16', out, false);
      disc(ctx, cx + 4.5 * scale, cy - 1 * scale, 3.8 * scale, s, p, '#052e16', out, false);
      disc(ctx, cx - 2.5 * scale, cy - 4.5 * scale, 4.0 * scale, p, a, s, out, false);
      disc(ctx, cx + 2.5 * scale, cy - 4.5 * scale, 4.0 * scale, p, a, s, out, false);
      disc(ctx, cx, cy - 5.5 * scale, 4.2 * scale, p, a, s, out, true);
      break;
    }
    case 'cantaloupe': {
      // Round golden-rind melon netted with cream webbing ribs
      oval(ctx, cx, cy + 0.5 * scale, 7.6 * scale, 7.2 * scale, '#d97706', '#fbbf24', '#92400e', out, true);
      // Netted rind lattice
      line30(ctx, cx - 5 * scale, cy - 3 * scale, cx + 4 * scale, cy + 5 * scale, a, 1);
      line30(ctx, cx - 4 * scale, cy + 4 * scale, cx + 5 * scale, cy - 3 * scale, a, 1);
      line30(ctx, cx, cy - 6 * scale, cx, cy + 7 * scale, '#fef3c7', 1);
      rect(ctx, cx - 1 * scale, cy - 9 * scale, 2 * scale, 2.5 * scale, leaves.mid);
      break;
    }
    case 'leek': {
      // Crisp cylindrical pearl-white leek shaft branching into tall layered flat sea-green leaves
      oval(ctx, cx - 3 * scale, cy - 6 * scale, 2.8 * scale, 6.2 * scale, leaves.mid, leaves.bright, leaves.dark, out, false);
      oval(ctx, cx + 3 * scale, cy - 6 * scale, 2.8 * scale, 6.2 * scale, leaves.mid, leaves.bright, leaves.dark, out, false);
      oval(ctx, cx, cy - 7 * scale, 2.8 * scale, 6.5 * scale, leaves.bright, p, leaves.mid, out, false);
      rect(ctx, cx - 3.2 * scale, cy - 2 * scale, 6.4 * scale, 10.5 * scale, out);
      rect(ctx, cx - 2.2 * scale, cy - 1 * scale, 4.4 * scale, 8.5 * scale, a);
      rect(ctx, cx - 2.2 * scale, cy - 1 * scale, 1.5 * scale, 8.5 * scale, '#ffffff');
      // Fine root whiskers at bulb end
      px(ctx, cx - 1.5 * scale, cy + 9 * scale, '#cbd5e1');
      px(ctx, cx + 1.5 * scale, cy + 9 * scale, '#cbd5e1');
      break;
    }
    case 'ginger': {
      // Knobby branched golden-tan ginger rhizome with cream cut tips
      oval(ctx, cx - 2 * scale, cy + 2 * scale, 5.4 * scale, 4.0 * scale, p, a, s, out, false);
      disc(ctx, cx + 4.2 * scale, cy + 0.5 * scale, 3.2 * scale, p, a, s, out, false);
      disc(ctx, cx - 4.5 * scale, cy - 2.2 * scale, 2.8 * scale, p, a, s, out, false);
      disc(ctx, cx + 0.8 * scale, cy - 3.8 * scale, 3.0 * scale, p, '#fef3c7', s, out, true);
      px(ctx, cx + 1 * scale, cy - 5 * scale, '#84cc16');
      px(ctx, cx - 2 * scale, cy + 2 * scale, s);
      break;
    }
    case 'butternut': {
      // Sculpted bell-necked golden-butter squash
      oval(ctx, cx, cy + 3.2 * scale, 6.2 * scale, 5.0 * scale, p, a, s, out, true);
      oval(ctx, cx, cy - 2.6 * scale, 3.8 * scale, 4.6 * scale, p, a, s, out, false);
      rect(ctx, cx - 1.5 * scale, cy - 9 * scale, 3 * scale, 3 * scale, '#78350f');
      px(ctx, cx - 2 * scale, cy + 2 * scale, '#ffffff');
      break;
    }
    case 'vanilla': {
      // Crossed aromatic dark-mahogany vanilla beans crowned with an ivory orchid blossom
      line30(ctx, cx - 4 * scale, cy - 4 * scale, cx + 5 * scale, cy + 8 * scale, out, Math.max(3, Math.round(3.5 * scale)));
      line30(ctx, cx - 4 * scale, cy - 4 * scale, cx + 5 * scale, cy + 8 * scale, s, Math.max(2, Math.round(2 * scale)));
      line30(ctx, cx + 4 * scale, cy - 4 * scale, cx - 4 * scale, cy + 8 * scale, out, Math.max(3, Math.round(3.5 * scale)));
      line30(ctx, cx + 4 * scale, cy - 4 * scale, cx - 4 * scale, cy + 8 * scale, p, Math.max(2, Math.round(2 * scale)));
      // Creamy vanilla orchid blossom at crown
      disc(ctx, cx - 3.5 * scale, cy - 4.5 * scale, 2.5 * scale, a, '#ffffff', '#fde68a', out, false);
      disc(ctx, cx + 3.5 * scale, cy - 4.5 * scale, 2.5 * scale, a, '#ffffff', '#fde68a', out, false);
      disc(ctx, cx, cy - 6.8 * scale, 2.7 * scale, '#ffffff', '#ffffff', a, out, false);
      px(ctx, cx, cy - 4.5 * scale, '#f59e0b');
      break;
    }
    case 'persimmon': {
      // Glossy honey-tangerine persimmon fruit with 4-lobed olive calyx cap
      oval(ctx, cx, cy + 1.5 * scale, 7.2 * scale, 6.2 * scale, p, '#fb923c', s, out, true);
      px(ctx, cx - 3 * scale, cy - 1 * scale, '#ffffff');
      // Four-pointed bronze-green calyx leaf cap
      diamond(ctx, cx - 3.5 * scale, cy - 5.2 * scale, 3.0 * scale, 1.8 * scale, '#4d7c0f', '#a3e635', '#365314', out);
      diamond(ctx, cx + 3.5 * scale, cy - 5.2 * scale, 3.0 * scale, 1.8 * scale, '#4d7c0f', '#a3e635', '#365314', out);
      rect(ctx, cx - 1 * scale, cy - 8.2 * scale, 2 * scale, 3.2 * scale, '#78350f');
      break;
    }
    case 'morel': {
      // Honeycombed amber-umber wild morel mushroom cap on crisp cream stem
      rect(ctx, cx - 2.6 * scale, cy + 2 * scale, 5.2 * scale, 6.5 * scale, out);
      rect(ctx, cx - 1.8 * scale, cy + 2 * scale, 3.6 * scale, 5.5 * scale, a);
      oval(ctx, cx, cy - 2.5 * scale, 5.6 * scale, 6.8 * scale, p, '#b45309', s, out, false);
      // Honeycomb pits across conical cap
      for (const [hx, hy] of [
        [-2.5, -4],
        [1.5, -5],
        [0, -2],
        [-2.2, 0.5],
        [2.2, -1],
        [0.4, 1.8],
      ]) {
        px(ctx, cx + hx * scale, cy + hy * scale, '#271204');
        px(ctx, cx + (hx + 0.8) * scale, cy + (hy - 0.6) * scale, '#fde68a');
      }
      break;
    }
    case 'saffron':
    default: {
      // Royal violet saffron crocus cup displaying three vivid crimson-gold saffron stigmas
      diamond(ctx, cx - 4.5 * scale, cy + 0.5 * scale, 3.8 * scale, 6.0 * scale, s, p, '#2e1065', out);
      diamond(ctx, cx + 4.5 * scale, cy + 0.5 * scale, 3.8 * scale, 6.0 * scale, s, p, '#2e1065', out);
      diamond(ctx, cx, cy + 1.5 * scale, 4.2 * scale, 6.4 * scale, p, '#e9d5ff', s, out);
      // Three crimson-orange saffron threads emerging above petals
      line30(ctx, cx, cy + 1 * scale, cx - 3 * scale, cy - 8 * scale, '#ef4444', 1);
      line30(ctx, cx, cy + 1 * scale, cx, cy - 9 * scale, '#f97316', 1);
      line30(ctx, cx, cy + 1 * scale, cx + 3 * scale, cy - 8 * scale, '#ef4444', 1);
      px(ctx, cx - 3 * scale, cy - 8 * scale, '#fde047');
      px(ctx, cx, cy - 9 * scale, '#fde047');
      px(ctx, cx + 3 * scale, cy - 8 * scale, '#fde047');
      break;
    }
  }
}

/**
 * Draws the 30x30 Seed Packet, Harvested Ripe Crop Bed, or Final Crop Produce Drop
 * for all 20 crops cleanly. Returns true if handled.
 */
export function drawCrop30Sprite(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  out: string = THEME.ink.outline
): boolean {
  const spec = getCropSpec(itemId);
  if (!spec) return false;

  if (isCropSeed(itemId)) {
    // Upgraded Botanical Seed Pouch: crimped foil seal, stitched linen body, glossy rarity band, framed crest
    const { trim, trimHi, trimSh } = getRarityTrim(spec.rarity);
    // Crimped top notches with alternating sheen
    rect(ctx, 5, 2, 20, 4, out);
    for (let sx = 6; sx < 24; sx += 2) {
      rect(ctx, sx, 3, 1, 2, '#fff3cf');
      rect(ctx, sx + 1, 3, 1, 2, '#c8a165');
    }
    // Subtle foil tear-line beneath crimp
    rect(ctx, 5, 5, 20, 1, '#a98249');
    // Main linen/parchment seed pouch with subtle fold shading
    bevel(ctx, 4, 5, 22, 23, '#f7e6c4', '#fffbeb', '#c7a46c', out);
    rect(ctx, 5, 6, 2, 21, '#eed6a7');
    rect(ctx, 23, 6, 2, 21, '#dfc088');
    // Stitched side seams
    for (let y = 7; y <= 25; y += 3) {
      px(ctx, 5, y, '#9b7440');
      px(ctx, 24, y, '#9b7440');
    }
    // Kraft weave speckles
    for (let y = 12; y <= 25; y += 4) {
      px(ctx, 8 + (y % 2), y, '#e6c893');
      px(ctx, 20 - (y % 2), y + 1, '#d4b077');
    }
    // Glossy rarity-tinted label header with specular top sheen
    bevel(ctx, 6, 7, 18, 4, trim, trimHi, trimSh, out);
    rect(ctx, 7, 7, 16, 1, '#ffffff');
    px(ctx, 7, 8, '#ffffff');
    px(ctx, 22, 8, '#ffffff');
    // Framed inner botanical emblem card with vignette border
    rect(ctx, 6, 12, 18, 13, out);
    rect(ctx, 7, 13, 16, 11, '#1b3526');
    rect(ctx, 8, 14, 14, 9, '#0f2218');
    // Subtle grounded shadow inside emblem card behind crest
    rect(ctx, 11, 21, 8, 2, '#07130d');
    drawCropProduceCore30(ctx, spec, 15, 18, 0.44, out);
    // Crisp twin-leaf sprout stamp at bottom-right corner
    px(ctx, 21, 24, '#14532d');
    px(ctx, 21, 23, '#4ade80');
    px(ctx, 20, 22, '#86efac');
    px(ctx, 22, 22, '#22c55e');
    return true;
  }

  if (isCropBlock(itemId)) {
    // Upgraded Sculpted Dark-Loam Crop Bed Block matching full-scale in-world crop beds
    const leaves = getLeafPalette(spec);
    // Crisp dark outline + tiered dark-loam bed (y=21..29)
    bevel(ctx, 1, 21, 28, 8, '#4f2e17', '#80502a', '#2d180b', out);
    rect(ctx, 3, 22, 24, 1, '#6d4425');
    rect(ctx, 2, 25, 26, 2, '#3a2110');
    // Clod/pebble micro-texture & root-grip shadow
    rect(ctx, 6, 23, 2, 1, '#261409');
    rect(ctx, 18, 26, 3, 1, '#261409');
    px(ctx, 11, 24, '#9a6840');
    px(ctx, 23, 24, '#8d5932');
    rect(ctx, 11, 21, 8, 1, '#261409');

    if (spec.archetype === 'root') {
      // Feathered 3-tone leafy crown + twin plump root shoulders poking from cracked soil
      disc(ctx, 9, 13, 4.6, leaves.mid, leaves.bright, leaves.dark, out, false);
      disc(ctx, 21, 13, 4.6, leaves.mid, leaves.bright, leaves.dark, out, false);
      disc(ctx, 15, 9.5, 5.4, leaves.bright, leaves.tip, leaves.mid, out, false);
      drawCropProduceCore30(ctx, spec, 10, 19, 0.46, out);
      drawCropProduceCore30(ctx, spec, 20, 19, 0.46, out);
    } else if (spec.archetype === 'stalk') {
      // Twin segmented stalks with internode rings, sweeping blades, and ripe produce
      rect(ctx, 8, 5, 3, 17, leaves.dark);
      rect(ctx, 9, 5, 1, 17, leaves.bright);
      rect(ctx, 19, 4, 3, 18, leaves.dark);
      rect(ctx, 20, 4, 1, 18, leaves.bright);
      px(ctx, 8, 10, '#052e16');
      px(ctx, 8, 16, '#052e16');
      px(ctx, 19, 9, '#052e16');
      px(ctx, 19, 15, '#052e16');
      rect(ctx, 4, 13, 4, 2, leaves.mid);
      rect(ctx, 22, 12, 4, 2, leaves.mid);
      drawCropProduceCore30(ctx, spec, 10, 12, 0.52, out);
      drawCropProduceCore30(ctx, spec, 20, 11, 0.52, out);
    } else if (spec.archetype === 'leafy') {
      // Dense ruffled rosette bed with shadowed outer wrap leaves
      disc(ctx, 7, 17, 5.2, leaves.dark, leaves.mid, '#052e16', out, false);
      disc(ctx, 23, 17, 5.2, leaves.dark, leaves.mid, '#052e16', out, false);
      drawCropProduceCore30(ctx, spec, 15, 16, 0.72, out);
    } else if (spec.archetype === 'ground') {
      // Lush creeping floor vines + curling tendrils + full ground fruit
      line30(ctx, 2, 21, 28, 21, leaves.dark, 2);
      line30(ctx, 3, 20, 27, 20, leaves.mid, 1);
      disc(ctx, 6, 18, 3.8, leaves.mid, leaves.bright, leaves.dark, out, false);
      disc(ctx, 24, 18, 3.8, leaves.mid, leaves.bright, leaves.dark, out, false);
      px(ctx, 3, 16, leaves.tip);
      px(ctx, 26, 16, leaves.tip);
      drawCropProduceCore30(ctx, spec, 15, 16, 0.74, out);
    } else {
      // Bush & Vine: layered fruiting shrub with wooden trellis stake & crossbar lashing
      if (spec.archetype === 'vine') {
        rect(ctx, 14, 3, 2, 19, '#5c2d0e');
        rect(ctx, 15, 3, 1, 18, '#8b4d22');
        rect(ctx, 8, 9, 14, 2, '#451a03');
      }
      disc(ctx, 9, 14, 5.5, leaves.dark, leaves.mid, '#052e16', out, false);
      disc(ctx, 21, 14, 5.5, leaves.dark, leaves.mid, '#052e16', out, false);
      disc(ctx, 15, 10, 6.2, leaves.mid, leaves.bright, leaves.dark, out, false);
      drawCropProduceCore30(ctx, spec, 9, 16, 0.44, out);
      drawCropProduceCore30(ctx, spec, 21, 15, 0.44, out);
      drawCropProduceCore30(ctx, spec, 15, 11, 0.46, out);
    }
    return true;
  }

  if (isCropItem(itemId)) {
    // Full 30x30 High-Detail Harvested Produce Sprite with grounded oval shadow & rarity polish
    oval(ctx, 15, 25, 7.5, 2.2, '#0c121e', '#1a2436', '#05080f', '#05080f', false);
    drawCropProduceCore30(ctx, spec, 15, 15, 1.0, out);
    if (spec.rarity === 'rare' || spec.rarity === 'epic') {
      px(ctx, 5, 6, spec.rarity === 'epic' ? '#e9d5ff' : '#bae6fd');
    } else if (spec.rarity === 'legendary') {
      // Twin plus-shaped sparkles for legendary produce
      px(ctx, 4, 5, '#fef08a');
      px(ctx, 4, 4, '#fef9c3');
      px(ctx, 4, 6, '#fef9c3');
      px(ctx, 3, 5, '#fef9c3');
      px(ctx, 5, 5, '#fef9c3');
      px(ctx, 25, 7, '#a7f3d0');
      px(ctx, 25, 6, '#ecfdf5');
      px(ctx, 25, 8, '#ecfdf5');
      px(ctx, 24, 7, '#ecfdf5');
      px(ctx, 26, 7, '#ecfdf5');
    }
    return true;
  }

  return false;
}

export type CropGrowthStageName = 'planted' | 'sprout' | 'young' | 'developing' | 'mature';

/**
 * Continuous micro-growth interpolation between the 5 crop stages.
 * Growing stages remain strictly static (sway = 0); only mature harvest-ready plants animate.
 */
export function computeContinuousCropScale(
  stage: CropGrowthStageName,
  progress: number,
  animNowMs = 0,
  seedKey = 0
): { stageScale: number; sway: number; bob: number } {
  const p = Math.max(0, Math.min(1, progress));
  let stageScale: number;
  if (stage === 'planted') {
    stageScale = 0.08 + (p / 0.1) * 0.1;
  } else if (stage === 'sprout') {
    const local = Math.max(0, Math.min(1, (p - 0.1) / 0.2));
    stageScale = 0.22 + local * 0.18;
  } else if (stage === 'young') {
    const local = Math.max(0, Math.min(1, (p - 0.3) / 0.3));
    stageScale = 0.44 + local * 0.24;
  } else if (stage === 'developing') {
    const local = Math.max(0, Math.min(1, (p - 0.6) / 0.4));
    stageScale = 0.72 + local * 0.24;
  } else {
    stageScale = 1.0;
  }

  if (stage !== 'mature') {
    return { stageScale: Math.min(1, stageScale), sway: 0, bob: 0 };
  }
  const sway = Math.round(Math.sin(animNowMs * 0.0026 + seedKey) * 1.8);
  const bob = Math.round(Math.sin(animNowMs * 0.0044 + seedKey * 1.3) * 0.9);
  return { stageScale: 1.0, sway, bob };
}

/**
 * Shared Harvest-Ready aura for both mature soil-sown crops and mature planted trees/plants:
 * soft ground-level glow, warm rim shimmer pixels, and staggered rising sparkle motes.
 */
export function drawHarvestReadyAura(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  canopyTopY: number,
  width: number,
  animNowMs: number,
  seedKey: number,
  accentColor: string,
  isLegendary: boolean,
  scale: number
): void {
  const pulse = (Math.sin(animNowMs * 0.0045 + seedKey) + 1) * 0.5;
  const glowColor = isLegendary ? '#fbbf24' : accentColor;
  const r = Math.max(10, Math.round(width * 0.55));

  ctx.save();
  // Soft warm ground-level glow
  ctx.globalAlpha = 0.14 + pulse * 0.1;
  ctx.fillStyle = glowColor;
  const gw = Math.round(width * 0.92);
  const gh = Math.max(4, Math.round(7 * scale));
  ctx.fillRect(Math.round(cx - gw * 0.5), Math.round(baseY - gh * 0.5), gw, gh);
  ctx.globalAlpha = 0.08 + pulse * 0.06;
  ctx.fillRect(Math.round(cx - gw * 0.62), Math.round(baseY - gh * 0.3), Math.round(gw * 1.24), Math.max(3, Math.round(gh * 0.6)));

  // Warm rim shimmer dots hugging upper crown
  const shimmer = (Math.sin(animNowMs * 0.0065 + seedKey * 1.7) + 1) * 0.5;
  if (shimmer > 0.25) {
    ctx.globalAlpha = 0.55 + shimmer * 0.35;
    ctx.fillStyle = isLegendary ? '#fef08a' : '#fffbeb';
    const rimSz = Math.max(1, Math.round(2 * scale));
    ctx.fillRect(Math.round(cx - r * 0.45), Math.round(canopyTopY + 1), rimSz, rimSz);
    ctx.fillRect(Math.round(cx + r * 0.3), Math.round(canopyTopY + Math.round(3 * scale)), rimSz, rimSz);
  }

  // 3 staggered rising plus-shaped pixel sparkle motes
  const height = Math.max(18, baseY - canopyTopY);
  for (let i = 0; i < 3; i++) {
    const phase = ((animNowMs * 0.00055 + seedKey * 0.23 + i * 0.33) % 1 + 1) % 1;
    const my = Math.round(baseY - 6 * scale - phase * (height + 10 * scale));
    const mx = Math.round(cx + (i - 1) * width * 0.3 + Math.sin(phase * Math.PI * 2 + i) * 3 * scale);
    const alpha = Math.sin(phase * Math.PI) * 0.88;
    if (alpha <= 0.1) continue;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = i === 1 || isLegendary ? '#fef08a' : '#ffffff';
    const arm = Math.max(1, Math.round(1.5 * scale));
    ctx.fillRect(mx, my - arm, 1, arm * 2 + 1);
    ctx.fillRect(mx - arm, my, arm * 2 + 1, 1);
  }
  ctx.restore();
}

function drawPixelFruit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  fill: string,
  shade: string,
  shine: string
): void {
  const s = Math.max(3, Math.round(size));
  const ix = Math.round(x);
  const iy = Math.round(y);
  ctx.fillStyle = '#121822';
  ctx.fillRect(ix - 1, iy, s + 2, s);
  ctx.fillRect(ix, iy - 1, s, s + 2);
  ctx.fillStyle = shade;
  ctx.fillRect(ix, iy, s, s);
  ctx.fillStyle = fill;
  ctx.fillRect(ix, iy, Math.max(2, s - 1), Math.max(2, s - 1));
  ctx.fillStyle = shine;
  ctx.fillRect(ix + 1, iy + 1, Math.max(1, Math.floor(s * 0.34)), Math.max(1, Math.floor(s * 0.34)));
}

/**
 * Draws the in-world 5-stage full-scale crop growth sprite (planted -> sprout -> young -> developing -> mature)
 * tailored to each crop's archetype, palette, continuous growth interpolation, fertilizer mineral FX,
 * static crisp growing frames, and rich harvest-ready aura & produce.
 */
export function drawPlantedCropStage(
  ctx: CanvasRenderingContext2D,
  plant: PlantedTree,
  sx: number,
  sy: number,
  animNowMs: number,
  wallNowMs: number,
  _getTileSprite: (itemId: number) => HTMLCanvasElement
): void {
  const spec = getCropSpec(plant.seedId);
  const { stage, progress } = getPlantGrowthState(plant, wallNowMs);
  const scale = TILE_SIZE / 48;
  const seedKey = plant.x * 0.73 + plant.y * 0.31;
  const { stageScale, sway, bob } = computeContinuousCropScale(stage, progress, animNowMs, seedKey);
  const isMature = stage === 'mature';
  const isDev = stage === 'developing';
  const isYoung = stage === 'young';

  const primary = spec?.colorPrimary ?? '#22c55e';
  const secondary = spec?.colorSecondary ?? '#15803d';
  const accent = spec?.colorAccent ?? '#bbf7d0';
  const baseLeaves = spec
    ? getLeafPalette(spec)
    : { dark: '#14532d', mid: '#16a34a', bright: '#4ade80', tip: '#bbf7d0' };
  // Subtle vibrancy boost when fertilized
  const leaves = plant.fertilizerKind
    ? {
        dark: baseLeaves.dark,
        mid: baseLeaves.mid,
        bright: mixHex(baseLeaves.bright, plant.fertilizerKind === 'speed' ? '#6ee7b7' : '#fde047', 0.18),
        tip: mixHex(baseLeaves.tip, '#fef9c3', 0.2),
      }
    : baseLeaves;
  const archetype = spec?.archetype ?? 'bush';
  const cx = sx + Math.round(TILE_SIZE * 0.5);

  // Full-tile sculpted soil bed (anchored cleanly inside horizontal tile bounds)
  const moundW = Math.round(44 * scale);
  const moundH = Math.round(10 * scale);
  const moundX = sx + Math.round((TILE_SIZE - moundW) / 2);
  const moundY = sy + TILE_SIZE - moundH - Math.round(1 * scale);

  // Crisp dark outline + tiered dark-loam sculpted bed
  ctx.fillStyle = '#121822';
  ctx.fillRect(moundX - 1, moundY, moundW + 2, moundH + 1);
  ctx.fillRect(moundX + 2, moundY - 1, moundW - 4, moundH + 2);
  // Base shadow loam
  ctx.fillStyle = '#3a2110';
  ctx.fillRect(moundX, moundY + Math.round(2 * scale), moundW, moundH - Math.round(2 * scale));
  // Mid loam body
  ctx.fillStyle = stage === 'planted' ? '#5c371c' : '#502e17';
  ctx.fillRect(moundX + 1, moundY + 1, moundW - 2, moundH - Math.round(3 * scale));
  // Ridge highlight + damp soil sheen
  const ridgeColor =
    plant.fertilizerKind === 'speed'
      ? '#10b981'
      : plant.fertilizerKind === 'yield'
        ? '#f59e0b'
        : '#80502a';
  ctx.fillStyle = ridgeColor;
  ctx.fillRect(moundX + 3, moundY + 1, moundW - 6, Math.max(2, Math.round(2 * scale)));
  // Pebble / clod micro-texture
  ctx.fillStyle = '#2d180b';
  ctx.fillRect(moundX + Math.round(7 * scale), moundY + Math.round(6 * scale), Math.round(3 * scale), Math.round(2 * scale));
  ctx.fillRect(moundX + Math.round(29 * scale), moundY + Math.round(5 * scale), Math.round(4 * scale), Math.round(2 * scale));
  ctx.fillStyle = '#6d4425';
  ctx.fillRect(moundX + Math.round(15 * scale), moundY + Math.round(4 * scale), Math.round(3 * scale), Math.round(2 * scale));
  // Root-grip shadow once sprouted
  if (stage !== 'planted') {
    ctx.fillStyle = '#261409';
    ctx.fillRect(cx - Math.round(6 * scale), moundY, Math.round(12 * scale), Math.round(2 * scale));
  }

  // Fertilizer mineral glint flecks in soil ridge
  if (plant.fertilizerKind) {
    const glint = plant.fertilizerKind === 'speed' ? '#6ee7b7' : '#fde047';
    ctx.fillStyle = glint;
    ctx.fillRect(moundX + Math.round(8 * scale), moundY + 1, Math.round(2 * scale), Math.round(2 * scale));
    ctx.fillRect(moundX + Math.round(24 * scale), moundY + 1, Math.round(2 * scale), Math.round(2 * scale));
    ctx.fillRect(moundX + Math.round(35 * scale), moundY + 2, Math.round(2 * scale), Math.round(2 * scale));
  }

  // === STAGE 1: PLANTED (tilled furrow + 3 tucked pixel-art seeds, NO raw inventory icon) ===
  if (stage === 'planted') {
    const furrowY = moundY + Math.round(2 * scale);
    ctx.fillStyle = '#261409';
    ctx.fillRect(moundX + Math.round(6 * scale), furrowY, moundW - Math.round(12 * scale), Math.round(3 * scale));
    const seedOffsets = [-10, 0, 10];
    for (let i = 0; i < 3; i++) {
      const sdx = cx + Math.round(seedOffsets[i] * scale);
      const sdy = furrowY - Math.round((i === 1 ? 2 : 1) * scale);
      const sw = Math.round((i === 1 ? 4 : 3) * scale);
      const sh = Math.round(3 * scale);
      ctx.fillStyle = '#121822';
      ctx.fillRect(sdx - 1, sdy - 1, sw + 2, sh + 2);
      ctx.fillStyle = i === 1 ? primary : secondary;
      ctx.fillRect(sdx, sdy, sw, sh);
      ctx.fillStyle = accent;
      ctx.fillRect(sdx, sdy, Math.max(1, Math.round(sw * 0.5)), Math.max(1, Math.round(sh * 0.5)));
    }
    if (plant.fertilizerKind) {
      const pulse = (Math.sin(animNowMs * 0.006 + plant.x * 1.1) + 1) * 0.5;
      if (pulse > 0.35) {
        ctx.fillStyle = plant.fertilizerKind === 'speed' ? '#6ee7b7' : '#fde047';
        ctx.fillRect(cx + Math.round((pulse - 0.5) * 20 * scale), moundY - Math.round((4 + pulse * 6) * scale), Math.max(1, Math.round(2 * scale)), Math.max(1, Math.round(2 * scale)));
      }
    }
    return;
  }

  // === STAGE 2: SPROUT (static crisp archetype-aware cotyledon shoots) ===
  if (stage === 'sprout') {
    const stemH = Math.round((10 + stageScale * 8) * scale);
    const stemY = moundY - stemH;
    ctx.fillStyle = '#121822';
    ctx.fillRect(cx - 2, stemY - 1, Math.round(5 * scale), stemH + 2);
    ctx.fillStyle = leaves.dark;
    ctx.fillRect(cx - 1, stemY, Math.round(3 * scale), stemH);
    ctx.fillStyle = leaves.mid;
    ctx.fillRect(cx - 1, stemY, Math.round(2 * scale), Math.max(2, stemH - 2));

    if (archetype === 'stalk') {
      ctx.fillStyle = '#121822';
      ctx.fillRect(cx - Math.round(5 * scale), stemY - Math.round(5 * scale), Math.round(4 * scale), Math.round(8 * scale));
      ctx.fillRect(cx + Math.round(2 * scale), stemY - Math.round(6 * scale), Math.round(4 * scale), Math.round(9 * scale));
      ctx.fillStyle = leaves.bright;
      ctx.fillRect(cx - Math.round(4 * scale), stemY - Math.round(4 * scale), Math.round(2 * scale), Math.round(6 * scale));
      ctx.fillRect(cx + Math.round(3 * scale), stemY - Math.round(5 * scale), Math.round(2 * scale), Math.round(7 * scale));
    } else if (archetype === 'ground') {
      ctx.fillStyle = '#121822';
      ctx.fillRect(cx - Math.round(10 * scale), stemY + Math.round(3 * scale), Math.round(9 * scale), Math.round(6 * scale));
      ctx.fillRect(cx + Math.round(2 * scale), stemY + Math.round(2 * scale), Math.round(9 * scale), Math.round(6 * scale));
      ctx.fillStyle = leaves.bright;
      ctx.fillRect(cx - Math.round(9 * scale), stemY + Math.round(4 * scale), Math.round(7 * scale), Math.round(4 * scale));
      ctx.fillRect(cx + Math.round(3 * scale), stemY + Math.round(3 * scale), Math.round(7 * scale), Math.round(4 * scale));
    } else {
      ctx.fillStyle = '#121822';
      ctx.fillRect(cx - Math.round(8 * scale), stemY - Math.round(1 * scale), Math.round(7 * scale), Math.round(6 * scale));
      ctx.fillRect(cx + Math.round(2 * scale), stemY, Math.round(7 * scale), Math.round(6 * scale));
      ctx.fillStyle = leaves.bright;
      ctx.fillRect(cx - Math.round(7 * scale), stemY, Math.round(5 * scale), Math.round(4 * scale));
      ctx.fillRect(cx + Math.round(3 * scale), stemY + 1, Math.round(5 * scale), Math.round(4 * scale));
      ctx.fillStyle = leaves.tip;
      ctx.fillRect(cx - Math.round(1 * scale), stemY - Math.round(3 * scale), Math.round(3 * scale), Math.round(2 * scale));
    }
    return;
  }

  // Track crown top for Harvest-Ready aura and READY! badge placement
  let canopyTopY = moundY - Math.round(24 * scale);

  // Draw soft aura behind mature crop so produce pops crisply in front
  if (isMature) {
    const estTop =
      archetype === 'stalk' || archetype === 'vine'
        ? moundY - Math.round(52 * scale)
        : moundY - Math.round(36 * scale);
    drawHarvestReadyAura(
      ctx,
      cx + Math.round(sway * 0.5),
      moundY,
      estTop,
      Math.round(40 * scale),
      animNowMs,
      seedKey,
      accent,
      spec?.rarity === 'legendary',
      scale
    );
  }

  // === STAGES 3-5: BESPOKE FULL-SCALE ARCHETYPES ===
  if (archetype === 'root') {
    const fanCount = isYoung ? 5 : 7;
    let minY = moundY;
    for (let i = 0; i < fanCount; i++) {
      const offset = i - (fanCount - 1) / 2;
      const fx = cx + Math.round(offset * 5.2 * stageScale * scale) + sway;
      const fh = Math.round((16 + (3 - Math.abs(offset)) * 4.2) * stageScale * scale);
      const fy = moundY - fh;
      if (fy < minY) minY = fy;
      const fw = Math.round((i === Math.floor(fanCount / 2) ? 5 : 4) * scale);
      ctx.fillStyle = '#121822';
      ctx.fillRect(fx - Math.round(fw * 0.5) - 1, fy - 1, fw + 2, fh + 2);
      ctx.fillStyle = i % 2 === 0 ? leaves.mid : leaves.dark;
      ctx.fillRect(fx - Math.round(fw * 0.5), fy, fw, fh);
      ctx.fillStyle = leaves.bright;
      ctx.fillRect(fx - Math.round(fw * 0.5) + 1, fy, Math.max(1, fw - 2), Math.max(3, Math.round(fh * 0.6)));
      ctx.fillStyle = leaves.tip;
      ctx.fillRect(fx - Math.round(fw * 0.5) + 1, fy, Math.max(1, fw - 2), Math.max(1, Math.round(2 * scale)));
    }
    canopyTopY = minY;

    if (isDev || isMature) {
      const rootW = Math.round((isMature ? 18 : 11) * scale);
      const rootH = Math.round((isMature ? 12 : 7) * scale);
      const rx = cx - Math.round(rootW * 0.5);
      const ry = moundY - Math.round(rootH * 0.62) + (isMature ? Math.round(bob * 0.4) : 0);
      ctx.fillStyle = '#121822';
      ctx.fillRect(rx - 1, ry, rootW + 2, rootH);
      ctx.fillRect(rx + 1, ry - 1, rootW - 2, rootH + 2);
      ctx.fillStyle = isMature ? secondary : mixHex(secondary, '#a3e635', 0.45);
      ctx.fillRect(rx, ry, rootW, rootH);
      ctx.fillStyle = isMature ? primary : mixHex(primary, '#a3e635', 0.45);
      ctx.fillRect(rx + 1, ry + 1, rootW - 2, Math.max(2, rootH - 3));
      // Specular crown shine
      ctx.fillStyle = accent;
      ctx.fillRect(rx + 2, ry + 1, Math.max(2, Math.round(rootW * 0.4)), Math.max(2, Math.round(rootH * 0.35)));
    }
  } else if (archetype === 'leafy') {
    const headW = Math.round((20 + stageScale * 22) * scale);
    const headH = Math.round((13 + stageScale * 21) * scale);
    const hx = cx - Math.round(headW * 0.5) + Math.round(sway * 0.5);
    const hy = moundY - headH;
    canopyTopY = hy;

    // Outer ruffled wrap leaves
    ctx.fillStyle = '#121822';
    ctx.fillRect(hx - 2, hy + 2, headW + 4, headH - 1);
    ctx.fillRect(hx + 2, hy - 2, headW - 4, headH + 4);
    ctx.fillStyle = leaves.dark;
    ctx.fillRect(hx, hy + 2, headW, headH - 2);
    ctx.fillRect(hx + 2, hy, headW - 4, headH);
    // Mid-tier overlapping leaves
    ctx.fillStyle = isMature ? secondary : leaves.mid;
    ctx.fillRect(hx + 3, hy + 2, Math.max(4, headW - 6), Math.max(4, headH - 5));
    // Bright crinkled inner heart
    ctx.fillStyle = isMature ? primary : leaves.bright;
    ctx.fillRect(hx + Math.round(headW * 0.2), hy + 3, Math.max(4, Math.round(headW * 0.6)), Math.max(4, Math.round(headH * 0.6)));
    ctx.fillStyle = isMature ? accent : leaves.tip;
    ctx.fillRect(hx + Math.round(headW * 0.3), hy + 4, Math.max(3, Math.round(headW * 0.4)), Math.max(2, Math.round(headH * 0.3)));
    // Center vein detail
    if (isDev || isMature) {
      ctx.fillStyle = leaves.dark;
      ctx.fillRect(cx - 1 + Math.round(sway * 0.5), hy + Math.round(headH * 0.4), Math.round(2 * scale), Math.round(headH * 0.45));
    }
  } else if (archetype === 'stalk') {
    // Tall upward-overflowing segmented culm (~1.35x tile height when mature)
    const stalkH = Math.round((18 + stageScale * 34) * scale);
    const stalkW = Math.round(5 * scale);
    const stalkX = cx - Math.round(stalkW * 0.5) + sway;
    const stalkY = moundY - stalkH;
    canopyTopY = stalkY - Math.round(10 * scale);

    ctx.fillStyle = '#121822';
    ctx.fillRect(stalkX - 1, stalkY - 1, stalkW + 2, stalkH + 2);
    ctx.fillStyle = leaves.dark;
    ctx.fillRect(stalkX, stalkY, stalkW, stalkH);
    ctx.fillStyle = leaves.bright;
    ctx.fillRect(stalkX + 1, stalkY + 1, Math.max(1, stalkW - 2), stalkH - 2);
    // Internode rings
    ctx.fillStyle = leaves.dark;
    for (let ny = stalkY + Math.round(10 * scale); ny < moundY - 4; ny += Math.round(10 * scale)) {
      ctx.fillRect(stalkX, ny, stalkW, Math.max(1, Math.round(2 * scale)));
    }
    // Sweeping arched leaf blades
    const bladeW = Math.round((9 + stageScale * 8) * scale);
    const bladeH = Math.round(4 * scale);
    ctx.fillStyle = leaves.mid;
    ctx.fillRect(stalkX - bladeW, stalkY + Math.round(stalkH * 0.52), bladeW, bladeH);
    ctx.fillRect(stalkX + stalkW, stalkY + Math.round(stalkH * 0.34), bladeW, bladeH);
    ctx.fillStyle = leaves.bright;
    ctx.fillRect(stalkX - bladeW + 1, stalkY + Math.round(stalkH * 0.52), Math.max(2, bladeW - 2), Math.max(1, bladeH - 2));
    ctx.fillRect(stalkX + stalkW + 1, stalkY + Math.round(stalkH * 0.34), Math.max(2, bladeW - 2), Math.max(1, bladeH - 2));
    // Plump ears / grain head / tassel
    if (isDev || isMature) {
      const fSize = Math.round((isMature ? 11 : 7) * scale);
      const fx = stalkX - Math.round((fSize - stalkW) * 0.5);
      const fy = stalkY - Math.round(fSize * 0.65) + (isMature ? bob : 0);
      drawPixelFruit(ctx, fx, fy, fSize, isMature ? primary : '#bef264', isMature ? secondary : leaves.mid, accent);
      if (isMature) {
        drawPixelFruit(ctx, stalkX + stalkW + 1, stalkY + Math.round(stalkH * 0.22) + bob, Math.round(6 * scale), primary, secondary, accent);
      }
    }
  } else if (archetype === 'ground') {
    const vineSpan = Math.round((24 + stageScale * 18) * scale);
    const vx = cx - Math.round(vineSpan * 0.5);
    ctx.fillStyle = '#121822';
    ctx.fillRect(vx - 1, moundY - Math.round(5 * scale), vineSpan + 2, Math.round(6 * scale));
    ctx.fillStyle = leaves.dark;
    ctx.fillRect(vx, moundY - Math.round(4 * scale), vineSpan, Math.round(4 * scale));
    ctx.fillStyle = leaves.bright;
    ctx.fillRect(vx + 2, moundY - Math.round(7 * scale), Math.round(8 * scale), Math.round(5 * scale));
    ctx.fillRect(vx + vineSpan - Math.round(10 * scale), moundY - Math.round(7 * scale), Math.round(8 * scale), Math.round(5 * scale));

    if (isYoung) {
      canopyTopY = moundY - Math.round(12 * scale);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - Math.round(2 * scale), moundY - Math.round(9 * scale), Math.round(4 * scale), Math.round(4 * scale));
    } else {
      const fruitW = Math.round((isMature ? 24 : 14) * scale);
      const fruitH = Math.round((isMature ? 20 : 12) * scale);
      const fx = cx - Math.round(fruitW * 0.5);
      const fy = moundY - fruitH - Math.round(1 * scale) + (isMature ? Math.round(bob * 0.5) : 0);
      canopyTopY = fy - Math.round(4 * scale);

      // Ribbed plump gourd/melon
      ctx.fillStyle = '#121822';
      ctx.fillRect(fx - 2, fy + 1, fruitW + 4, fruitH - 1);
      ctx.fillRect(fx + 2, fy - 2, fruitW - 4, fruitH + 4);
      ctx.fillStyle = isMature ? secondary : '#3f6212';
      ctx.fillRect(fx, fy, fruitW, fruitH);
      ctx.fillStyle = isMature ? primary : '#84cc16';
      ctx.fillRect(fx + 2, fy + 2, Math.max(4, fruitW - 4), Math.max(4, fruitH - 4));
      // Rib shadow lines
      ctx.fillStyle = isMature ? shadeHex(secondary, 0.85) : '#365314';
      ctx.fillRect(cx - Math.round(fruitW * 0.2), fy + 1, Math.round(2 * scale), fruitH - 2);
      ctx.fillRect(cx + Math.round(fruitW * 0.16), fy + 1, Math.round(2 * scale), fruitH - 2);
      // Stem cap + specular shine
      ctx.fillStyle = leaves.dark;
      ctx.fillRect(cx - Math.round(2 * scale), fy - Math.round(3 * scale), Math.round(4 * scale), Math.round(4 * scale));
      ctx.fillStyle = accent;
      ctx.fillRect(fx + 3, fy + 2, Math.max(3, Math.round(fruitW * 0.28)), Math.max(2, Math.round(fruitH * 0.24)));
    }
  } else {
    // VINE (wooden trellis) & BUSH (tiered scalloped 3-lobe canopy)
    const isVine = archetype === 'vine';
    if (isVine) {
      const stakeH = Math.round((20 + stageScale * 30) * scale);
      const stTop = moundY - stakeH;
      ctx.fillStyle = '#121822';
      ctx.fillRect(cx - Math.round(3 * scale), stTop - 1, Math.round(6 * scale), stakeH + 2);
      ctx.fillStyle = '#5c2d0e';
      ctx.fillRect(cx - Math.round(2 * scale), stTop, Math.round(4 * scale), stakeH);
      ctx.fillStyle = '#8b4d22';
      ctx.fillRect(cx - Math.round(1 * scale), stTop + 1, Math.round(2 * scale), stakeH - 2);
      // Crossbar lashing
      ctx.fillStyle = '#451a03';
      ctx.fillRect(cx - Math.round(10 * scale), stTop + Math.round(stakeH * 0.35), Math.round(20 * scale), Math.round(3 * scale));
    }

    const bushW = Math.round((20 + stageScale * 22) * scale);
    const bushH = Math.round((13 + stageScale * (isVine ? 26 : 21)) * scale);
    const bushX = cx - Math.round(bushW * 0.5) + sway;
    const bushY = moundY - bushH;
    canopyTopY = bushY;

    // 3-lobe scalloped pixel canopy
    const lobeInset = Math.round(bushW * 0.16);
    ctx.fillStyle = '#121822';
    ctx.fillRect(bushX - 2, bushY + Math.round(bushH * 0.25), bushW + 4, Math.round(bushH * 0.75) + 2);
    ctx.fillRect(bushX + lobeInset - 2, bushY - 2, bushW - lobeInset * 2 + 4, Math.round(bushH * 0.55) + 2);

    ctx.fillStyle = leaves.dark;
    ctx.fillRect(bushX, bushY + Math.round(bushH * 0.25), bushW, Math.round(bushH * 0.75));
    ctx.fillRect(bushX + lobeInset, bushY, bushW - lobeInset * 2, Math.round(bushH * 0.55));

    ctx.fillStyle = leaves.mid;
    ctx.fillRect(bushX + 2, bushY + Math.round(bushH * 0.25) + 1, Math.max(4, bushW - 4), Math.round(bushH * 0.5));
    ctx.fillRect(bushX + lobeInset + 2, bushY + 2, Math.max(4, bushW - lobeInset * 2 - 4), Math.round(bushH * 0.38));

    ctx.fillStyle = leaves.bright;
    ctx.fillRect(bushX + lobeInset + 3, bushY + 2, Math.max(3, Math.round((bushW - lobeInset * 2) * 0.6)), Math.max(2, Math.round(bushH * 0.22)));

    if (isYoung) {
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(bushX + Math.round(bushW * 0.22), bushY + Math.round(bushH * 0.45), Math.round(3 * scale), Math.round(3 * scale));
      ctx.fillRect(bushX + Math.round(bushW * 0.66), bushY + Math.round(bushH * 0.32), Math.round(3 * scale), Math.round(3 * scale));
    } else {
      const fruitSize = Math.round((isMature ? 7 : 4.5) * scale);
      const pts: [number, number][] = [
        [bushX + Math.round(bushW * 0.16), bushY + Math.round(bushH * 0.48)],
        [bushX + Math.round(bushW * 0.42), bushY + Math.round(bushH * 0.2)],
        [bushX + Math.round(bushW * 0.68), bushY + Math.round(bushH * 0.44)],
        [bushX + Math.round(bushW * 0.44), bushY + Math.round(bushH * 0.66)],
      ];
      for (let i = 0; i < pts.length; i++) {
        const [fx, fy] = pts[i];
        drawPixelFruit(
          ctx,
          fx,
          fy + (isMature ? Math.round(bob * (i % 2 === 0 ? 0.5 : -0.4)) : 0),
          fruitSize,
          isMature ? primary : '#bef264',
          isMature ? secondary : leaves.mid,
          accent
        );
      }
    }
  }

  // Rising fertilizer micro-motes while growing
  if (plant.fertilizerKind && !isMature) {
    const moteColor = plant.fertilizerKind === 'speed' ? '#6ee7b7' : '#fde047';
    ctx.fillStyle = moteColor;
    for (let i = 0; i < 2; i++) {
      const phase = ((animNowMs * 0.0007 + plant.x * 0.31 + i * 0.5) % 1 + 1) % 1;
      const mx = cx + Math.round((i === 0 ? -9 : 9) * scale + Math.sin(phase * 6) * 2 * scale);
      const my = moundY - Math.round((6 + phase * 22) * scale);
      ctx.fillRect(mx, my, Math.max(1, Math.round(2 * scale)), Math.max(1, Math.round(2 * scale)));
    }
  }

  // Harvest-Ready badge placed cleanly above taller full-scale crop top
  if (isMature) {
    const bounce = Math.sin(animNowMs * 0.007 + plant.x) * 2;
    const badgeTop = Math.min(sy + Math.round(2 * scale), canopyTopY - Math.round(10 * scale)) + bounce;
    ctx.font = COSMIC_CANVAS_FONTS.mono(8, 700);
    const tag = 'READY!';
    const tw = ctx.measureText(tag).width;
    const bx = Math.round(cx - tw / 2 - 4);
    const by = Math.round(badgeTop - 6);
    ctx.fillStyle = '#052e16';
    ctx.fillRect(bx - 1, by - 1, tw + 8, 13);
    ctx.fillStyle = spec?.rarity === 'legendary' ? '#b45309' : '#15803d';
    ctx.fillRect(bx, by, tw + 6, 11);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(tag, bx + 3, by + 8);
  }
}


