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
    // Detailed Botanical Seed Pouch (crimped top seal, textured linen body, rarity band, mini produce crest)
    const { trim, trimHi, trimSh } = getRarityTrim(spec.rarity);
    // Crimped top notches
    rect(ctx, 5, 2, 20, 4, out);
    for (let sx = 6; sx < 24; sx += 2) {
      rect(ctx, sx, 3, 1, 2, '#f5deb3');
      rect(ctx, sx + 1, 3, 1, 2, '#d6b47c');
    }
    // Main linen/parchment seed pouch
    bevel(ctx, 4, 5, 22, 23, '#f7e6c4', '#fffbeb', '#c7a46c', out);
    // Subtle kraft weave speckles
    for (let y = 11; y <= 25; y += 3) {
      px(ctx, 7 + (y % 2), y, '#e6c893');
      px(ctx, 21 - (y % 2), y + 1, '#d4b077');
    }
    // Rarity-tinted label header & botanical corner pips
    bevel(ctx, 6, 7, 18, 4, trim, trimHi, trimSh, out);
    px(ctx, 7, 8, '#ffffff');
    px(ctx, 22, 8, '#ffffff');
    // Framed inner emblem card
    rect(ctx, 7, 12, 16, 13, '#2d1c10');
    rect(ctx, 8, 13, 14, 11, '#102218');
    drawCropProduceCore30(ctx, spec, 15, 19, 0.44, out);
    // Tiny sprout mark at bottom-right corner
    px(ctx, 21, 24, '#4ade80');
    px(ctx, 20, 23, '#86efac');
    return true;
  }

  if (isCropBlock(itemId)) {
    // Rich Ripe Harvested Crop Bed Block (furrowed dark loam + layered foliage + harvestable produce)
    const leaves = getLeafPalette(spec);
    // Sculpted loamy soil bed at bottom (y=21..29)
    bevel(ctx, 1, 21, 28, 8, '#5a351b', '#8d5932', '#331c0d', out);
    rect(ctx, 3, 23, 24, 1, '#3b2110');
    rect(ctx, 4, 26, 22, 1, '#3b2110');
    px(ctx, 7, 24, '#a6744c');
    px(ctx, 19, 25, '#a6744c');
    px(ctx, 24, 23, '#7c4d2b');

    if (spec.archetype === 'root') {
      // Lush leafy crown + 2 plump root shoulders poking out of the soil
      disc(ctx, 9, 13, 4.5, leaves.mid, leaves.bright, leaves.dark, out, false);
      disc(ctx, 21, 13, 4.5, leaves.mid, leaves.bright, leaves.dark, out, false);
      disc(ctx, 15, 10, 5.2, leaves.bright, leaves.tip, leaves.mid, out, false);
      drawCropProduceCore30(ctx, spec, 10, 19, 0.46, out);
      drawCropProduceCore30(ctx, spec, 20, 19, 0.46, out);
    } else if (spec.archetype === 'stalk') {
      // Twin upright stalks with blades & produce
      rect(ctx, 8, 6, 3, 16, leaves.dark);
      rect(ctx, 9, 6, 1, 16, leaves.bright);
      rect(ctx, 19, 5, 3, 17, leaves.dark);
      rect(ctx, 20, 5, 1, 17, leaves.bright);
      drawCropProduceCore30(ctx, spec, 10, 12, 0.52, out);
      drawCropProduceCore30(ctx, spec, 20, 11, 0.52, out);
    } else if (spec.archetype === 'leafy') {
      // Dense rosette bed
      disc(ctx, 7, 17, 5.0, leaves.dark, leaves.mid, '#052e16', out, false);
      disc(ctx, 23, 17, 5.0, leaves.dark, leaves.mid, '#052e16', out, false);
      drawCropProduceCore30(ctx, spec, 15, 16, 0.72, out);
    } else if (spec.archetype === 'ground') {
      // Creeping floor vines + large ground fruit sitting firmly on soil
      line30(ctx, 3, 21, 27, 21, leaves.mid, 2);
      disc(ctx, 6, 18, 3.6, leaves.mid, leaves.bright, leaves.dark, out, false);
      disc(ctx, 24, 18, 3.6, leaves.mid, leaves.bright, leaves.dark, out, false);
      drawCropProduceCore30(ctx, spec, 15, 16, 0.74, out);
    } else {
      // Bush & Vine: layered fruiting shrub with wooden trellis stake
      if (spec.archetype === 'vine') {
        rect(ctx, 14, 4, 2, 18, '#78350f');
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
    // Full 30x30 High-Detail Harvested Produce Sprite
    drawCropProduceCore30(ctx, spec, 15, 16, 1.0, out);
    if (spec.rarity === 'legendary') {
      px(ctx, 4, 5, '#fef08a');
      px(ctx, 25, 6, '#a7f3d0');
    }
    return true;
  }

  return false;
}

/**
 * Draws the in-world 5-stage animated crop growth sprite (planted -> sprout -> young -> developing -> mature)
 * tailored to each crop's archetype, palette, wind sway, and applied Fertilizer indicator.
 */
export function drawPlantedCropStage(
  ctx: CanvasRenderingContext2D,
  plant: PlantedTree,
  sx: number,
  sy: number,
  animNowMs: number,
  wallNowMs: number,
  getTileSprite: (itemId: number) => HTMLCanvasElement
): void {
  const spec = getCropSpec(plant.seedId);
  const { stage } = getPlantGrowthState(plant, wallNowMs);
  const scale = TILE_SIZE / 48;
  const sway = Math.round(
    Math.sin(animNowMs * 0.0026 + plant.x * 0.73 + plant.y * 0.31) * (stage === 'mature' ? 2.4 : 1.2)
  );
  const primary = spec?.colorPrimary ?? '#22c55e';
  const secondary = spec?.colorSecondary ?? '#15803d';
  const accent = spec?.colorAccent ?? '#bbf7d0';
  const leaves = spec
    ? getLeafPalette(spec)
    : { dark: '#14532d', mid: '#16a34a', bright: '#4ade80', tip: '#bbf7d0' };
  const archetype = spec?.archetype ?? 'bush';

  // Sculpted loamy soil mound shared base
  const moundW = Math.round(38 * scale);
  const moundH = Math.round(8 * scale);
  const moundX = sx + Math.round((TILE_SIZE - moundW) / 2);
  const moundY = sy + TILE_SIZE - moundH - Math.round(1 * scale);
  ctx.fillStyle = '#151b26';
  ctx.fillRect(moundX - 1, moundY - 1, moundW + 2, moundH + 2);
  ctx.fillStyle = '#5a351b';
  ctx.fillRect(moundX, moundY, moundW, moundH);
  ctx.fillStyle = plant.fertilizerKind === 'speed' ? '#10b981' : plant.fertilizerKind === 'yield' ? '#f59e0b' : '#8b5a2b';
  ctx.fillRect(moundX + 2, moundY + 1, moundW - 4, Math.max(2, Math.round(2 * scale)));
  ctx.fillStyle = '#3b2110';
  ctx.fillRect(moundX + 3, moundY + moundH - Math.round(2 * scale), moundW - 6, Math.max(1, Math.round(2 * scale)));

  if (stage === 'planted') {
    const seedSize = Math.round(15 * scale);
    ctx.drawImage(
      getTileSprite(plant.seedId),
      Math.round(sx + (TILE_SIZE - seedSize) * 0.5),
      sy + TILE_SIZE - Math.round(17 * scale),
      seedSize,
      seedSize
    );
    const seedY = moundY - Math.round(2 * scale);
    ctx.fillStyle = primary;
    ctx.fillRect(sx + Math.round(18 * scale), seedY, Math.round(3 * scale), Math.round(3 * scale));
    ctx.fillRect(sx + Math.round(27 * scale), seedY + 1, Math.round(3 * scale), Math.round(2 * scale));
    return;
  }

  if (stage === 'sprout') {
    const cx = sx + Math.round(24 * scale) + sway;
    const baseStemY = moundY - Math.round(11 * scale);
    ctx.fillStyle = '#151b26';
    ctx.fillRect(cx - 2, baseStemY - 1, Math.round(5 * scale), Math.round(12 * scale));
    ctx.fillStyle = leaves.mid;
    ctx.fillRect(cx - 1, baseStemY, Math.round(3 * scale), Math.round(11 * scale));

    if (archetype === 'stalk') {
      ctx.fillStyle = leaves.bright;
      ctx.fillRect(cx - Math.round(4 * scale), baseStemY - Math.round(3 * scale), Math.round(3 * scale), Math.round(7 * scale));
      ctx.fillRect(cx + Math.round(2 * scale), baseStemY - Math.round(4 * scale), Math.round(3 * scale), Math.round(8 * scale));
    } else if (archetype === 'ground') {
      ctx.fillStyle = leaves.bright;
      ctx.fillRect(cx - Math.round(8 * scale), baseStemY + Math.round(4 * scale), Math.round(7 * scale), Math.round(4 * scale));
      ctx.fillRect(cx + Math.round(2 * scale), baseStemY + Math.round(3 * scale), Math.round(7 * scale), Math.round(4 * scale));
    } else {
      ctx.fillStyle = leaves.bright;
      ctx.fillRect(cx - Math.round(6 * scale), baseStemY, Math.round(5 * scale), Math.round(4 * scale));
      ctx.fillRect(cx + Math.round(2 * scale), baseStemY + 1, Math.round(5 * scale), Math.round(4 * scale));
      ctx.fillStyle = accent;
      ctx.fillRect(cx - Math.round(1 * scale), baseStemY - Math.round(2 * scale), Math.round(3 * scale), Math.round(2 * scale));
    }
    return;
  }

  const isYoung = stage === 'young';
  const isDev = stage === 'developing';
  const isMature = stage === 'mature';
  const stageScale = isYoung ? 0.56 : isDev ? 0.8 : 1.0;

  if (archetype === 'root') {
    const fanCount = isYoung ? 3 : 5;
    for (let i = 0; i < fanCount; i++) {
      const offset = i - (fanCount - 1) / 2;
      const fx = sx + Math.round(24 * scale + offset * 6 * stageScale * scale) + sway;
      const fh = Math.round((13 + (2 - Math.abs(offset)) * 3) * stageScale * scale);
      const fy = moundY - fh;
      ctx.fillStyle = '#151b26';
      ctx.fillRect(fx - 3, fy - 1, Math.round(6 * scale), fh + 2);
      ctx.fillStyle = i % 2 === 0 ? leaves.mid : leaves.dark;
      ctx.fillRect(fx - 2, fy, Math.round(4 * scale), fh);
      ctx.fillStyle = leaves.bright;
      ctx.fillRect(fx - 1, fy, Math.round(2 * scale), Math.max(3, Math.round(fh * 0.55)));
    }
    if (isDev || isMature) {
      const rootW = Math.round((isMature ? 14 : 9) * scale);
      const rootH = Math.round((isMature ? 8 : 5) * scale);
      const rx = sx + Math.round((TILE_SIZE - rootW) / 2);
      const ry = moundY - Math.round(rootH * 0.65);
      ctx.fillStyle = '#151b26';
      ctx.fillRect(rx - 1, ry - 1, rootW + 2, rootH + 2);
      ctx.fillStyle = isMature ? primary : mixHex(primary, '#a3e635', 0.55);
      ctx.fillRect(rx, ry, rootW, rootH);
      ctx.fillStyle = accent;
      ctx.fillRect(rx + 2, ry + 1, Math.max(2, Math.round(rootW * 0.45)), Math.max(2, Math.round(rootH * 0.4)));
    }
  } else if (archetype === 'leafy') {
    const headW = Math.round((16 + stageScale * 20) * scale);
    const headH = Math.round((10 + stageScale * 14) * scale);
    const hx = sx + Math.round((TILE_SIZE - headW) / 2) + Math.round(sway * 0.5);
    const hy = moundY - headH;
    ctx.fillStyle = '#151b26';
    ctx.fillRect(hx - 2, hy - 2, headW + 4, headH + 4);
    ctx.fillStyle = leaves.dark;
    ctx.fillRect(hx, hy, headW, headH);
    ctx.fillStyle = isMature ? primary : leaves.mid;
    ctx.fillRect(hx + 3, hy + 2, Math.max(4, headW - 6), Math.max(4, headH - 4));
    ctx.fillStyle = isMature ? accent : leaves.bright;
    ctx.fillRect(hx + Math.round(headW * 0.25), hy + 3, Math.max(3, Math.round(headW * 0.5)), Math.max(2, Math.round(headH * 0.35)));
    if (isDev || isMature) {
      ctx.fillStyle = secondary;
      ctx.fillRect(hx + Math.round(headW * 0.45), hy + Math.round(headH * 0.4), Math.round(3 * scale), Math.round(headH * 0.45));
    }
  } else if (archetype === 'stalk') {
    const stalkH = Math.round((14 + stageScale * 20) * scale);
    const stalkX = sx + Math.round(22 * scale) + sway;
    const stalkY = moundY - stalkH;
    ctx.fillStyle = '#151b26';
    ctx.fillRect(stalkX - 1, stalkY - 1, Math.round(6 * scale), stalkH + 2);
    ctx.fillStyle = leaves.dark;
    ctx.fillRect(stalkX, stalkY, Math.round(4 * scale), stalkH);
    ctx.fillStyle = leaves.bright;
    ctx.fillRect(stalkX + 1, stalkY + 1, Math.round(2 * scale), stalkH - 2);
    const bladeW = Math.round((7 + stageScale * 6) * scale);
    ctx.fillStyle = leaves.mid;
    ctx.fillRect(stalkX - bladeW, stalkY + Math.round(stalkH * 0.45), bladeW, Math.round(4 * scale));
    ctx.fillRect(stalkX + Math.round(4 * scale), stalkY + Math.round(stalkH * 0.28), bladeW, Math.round(4 * scale));
    if (isDev || isMature) {
      const fSize = Math.round((isMature ? 10 : 6) * scale);
      const fx = stalkX - Math.round((fSize - 4 * scale) / 2);
      const fy = stalkY - Math.round(fSize * 0.5);
      ctx.fillStyle = '#151b26';
      ctx.fillRect(fx - 1, fy - 1, fSize + 2, fSize + 2);
      ctx.fillStyle = isMature ? primary : '#bef264';
      ctx.fillRect(fx, fy, fSize, fSize);
      ctx.fillStyle = accent;
      ctx.fillRect(fx + 1, fy + 1, Math.max(2, Math.round(fSize * 0.45)), Math.max(2, Math.round(fSize * 0.45)));
    }
  } else if (archetype === 'ground') {
    const vineSpan = Math.round((20 + stageScale * 18) * scale);
    const vx = sx + Math.round((TILE_SIZE - vineSpan) / 2);
    ctx.fillStyle = leaves.dark;
    ctx.fillRect(vx, moundY - Math.round(4 * scale), vineSpan, Math.round(4 * scale));
    ctx.fillStyle = leaves.bright;
    ctx.fillRect(vx + 2, moundY - Math.round(6 * scale), Math.round(7 * scale), Math.round(4 * scale));
    ctx.fillRect(vx + vineSpan - Math.round(9 * scale), moundY - Math.round(6 * scale), Math.round(7 * scale), Math.round(4 * scale));
    if (isYoung) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx + Math.round(22 * scale), moundY - Math.round(8 * scale), Math.round(4 * scale), Math.round(4 * scale));
    } else {
      const fruitW = Math.round((isMature ? 20 : 12) * scale);
      const fruitH = Math.round((isMature ? 17 : 10) * scale);
      const fx = sx + Math.round((TILE_SIZE - fruitW) / 2);
      const fy = moundY - fruitH - Math.round(1 * scale);
      ctx.fillStyle = '#151b26';
      ctx.fillRect(fx - 2, fy - 2, fruitW + 4, fruitH + 4);
      ctx.fillStyle = isMature ? secondary : '#3f6212';
      ctx.fillRect(fx, fy, fruitW, fruitH);
      ctx.fillStyle = isMature ? primary : '#84cc16';
      ctx.fillRect(fx + 2, fy + 2, Math.max(4, fruitW - 4), Math.max(4, fruitH - 4));
      ctx.fillStyle = accent;
      ctx.fillRect(fx + 3, fy + 2, Math.max(3, Math.round(fruitW * 0.35)), Math.max(2, Math.round(fruitH * 0.3)));
    }
  } else {
    if (archetype === 'vine') {
      const stakeH = Math.round((16 + stageScale * 18) * scale);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(sx + Math.round(22 * scale), moundY - stakeH, Math.round(4 * scale), stakeH);
    }
    const bushW = Math.round((16 + stageScale * 22) * scale);
    const bushH = Math.round((10 + stageScale * 19) * scale);
    const bushX = sx + Math.round((TILE_SIZE - bushW) / 2) + sway;
    const bushY = moundY - bushH;

    ctx.fillStyle = '#151b26';
    ctx.fillRect(bushX - 2, bushY - 2, bushW + 4, bushH + 4);
    ctx.fillStyle = leaves.dark;
    ctx.fillRect(bushX, bushY, bushW, bushH);
    ctx.fillStyle = leaves.mid;
    ctx.fillRect(bushX + 2, bushY + 2, Math.max(4, bushW - 4), Math.max(3, Math.floor(bushH * 0.65)));
    ctx.fillStyle = leaves.bright;
    ctx.fillRect(bushX + 4, bushY + 2, Math.max(3, Math.floor(bushW * 0.55)), Math.max(2, Math.floor(bushH * 0.3)));

    if (isYoung) {
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(bushX + Math.round(bushW * 0.25), bushY + Math.round(bushH * 0.4), Math.round(3 * scale), Math.round(3 * scale));
      ctx.fillRect(bushX + Math.round(bushW * 0.65), bushY + Math.round(bushH * 0.3), Math.round(3 * scale), Math.round(3 * scale));
    } else {
      const fruitSize = Math.round((isMature ? 7.5 : 4.5) * scale);
      for (const [fx, fy] of [
        [bushX + Math.round(bushW * 0.18), bushY + Math.round(bushH * 0.45)],
        [bushX + Math.round(bushW * 0.48), bushY + Math.round(bushH * 0.26)],
        [bushX + Math.round(bushW * 0.7), bushY + Math.round(bushH * 0.52)],
      ]) {
        ctx.fillStyle = '#151b26';
        ctx.fillRect(fx - 1, fy - 1, fruitSize + 2, fruitSize + 2);
        ctx.fillStyle = isMature ? primary : '#bef264';
        ctx.fillRect(fx, fy, fruitSize, fruitSize);
        ctx.fillStyle = accent;
        ctx.fillRect(fx, fy, Math.max(2, Math.floor(fruitSize * 0.48)), Math.max(2, Math.floor(fruitSize * 0.48)));
      }
    }
  }

  if (plant.fertilizerKind && !isMature) {
    const pulse = (Math.sin(animNowMs * 0.008 + plant.x * 1.1) + 1) * 0.5;
    if (pulse > 0.3) {
      const px0 = sx + Math.round((12 + pulse * 22) * scale);
      const py0 = moundY - Math.round((10 + pulse * 14) * scale);
      ctx.fillStyle = plant.fertilizerKind === 'speed' ? '#6ee7b7' : '#fde047';
      ctx.fillRect(px0, py0, Math.max(2, Math.round(2 * scale)), Math.max(2, Math.round(2 * scale)));
    }
  }

  if (isMature) {
    const pulse = (Math.sin(animNowMs * 0.006 + plant.x * 1.7) + 1) * 0.5;
    if (pulse > 0.35) {
      const gx = sx + Math.round(14 * scale + pulse * 18 * scale);
      const gy = moundY - Math.round((18 + pulse * 10) * scale);
      ctx.fillStyle = spec?.rarity === 'legendary' ? '#fef08a' : '#ffffff';
      ctx.fillRect(gx, gy, Math.max(2, Math.round(2 * scale)), Math.max(2, Math.round(2 * scale)));
    }
    const bounce = Math.sin(animNowMs * 0.007 + plant.x) * 2;
    const badgeTop = sy + Math.round(2 * scale + bounce);
    ctx.font = COSMIC_CANVAS_FONTS.mono(8, 700);
    const tag = 'READY!';
    const tw = ctx.measureText(tag).width;
    const bx = Math.round(sx + TILE_SIZE / 2 - tw / 2 - 4);
    const by = Math.round(badgeTop - 6);
    ctx.fillStyle = '#052e16';
    ctx.fillRect(bx - 1, by - 1, tw + 8, 13);
    ctx.fillStyle = spec?.rarity === 'legendary' ? '#b45309' : '#15803d';
    ctx.fillRect(bx, by, tw + 6, 11);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(tag, bx + 3, by + 8);
  }
}

