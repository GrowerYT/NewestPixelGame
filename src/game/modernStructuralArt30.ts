import { ITEM_IDS } from './catalogIds.ts';
import { hueShiftHex, selectOutlineColor } from './characterArtStyle.ts';

/**
 * Ground-Up 2.5D 30x30 Hand-Crafted Pixel-Art Renderer for:
 * - 20 Modern Processed Structural Foreground Blocks (1140..1159)
 * - 10 Modern Architectural Background Walls (1160..1169)
 *
 * Design Grammar:
 * - Unified 45deg top-left sunlit key light + cool indigo/plum underside occlusion.
 * - Selective hue-shifted outer contours (`sel-out`) matching characters & terrain blocks.
 * - Deterministic 4-variant surface diversity (`variant = 0..3`; `0` is canonical icon face).
 */

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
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
): void {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(30, Math.round(x + w));
  const y1 = Math.min(30, Math.round(y + h));
  if (x1 <= x0 || y1 <= y0) return;
  ctx.fillStyle = color;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

function prng(seed: number): () => number {
  let s = (Math.imul(seed | 0, 2654435761) + 1013904223) >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * 2.5D Architectural Frame with selective hue-shifted outline, warm top-left chamfer,
 * subtle inner shoulder light, and cool recessed lower-right lip.
 */
function frameArchBlock30(
  ctx: CanvasRenderingContext2D,
  base: string,
  hi: string,
  sh: string,
  out: string,
  seamless = false
): void {
  if (seamless) {
    rect(ctx, 0, 0, 30, 30, base);
    return;
  }
  const outLit = selectOutlineColor(base, true, out);
  const outDark = selectOutlineColor(base, false, out);
  const rim = hueShiftHex(hi, 6, -0.05, 0.12);
  const innerTop = hueShiftHex(base, 4, -0.02, 0.06);
  const innerBot = hueShiftHex(base, -8, 0.04, -0.07);
  const deepSh = hueShiftHex(sh, -12, 0.08, -0.1);

  rect(ctx, 0, 0, 30, 30, outDark);
  rect(ctx, 0, 0, 29, 1, outLit);
  rect(ctx, 0, 0, 1, 29, outLit);
  rect(ctx, 1, 1, 28, 28, base);

  // Sculpted 2.5D top-left lit shoulder & specular glint
  rect(ctx, 1, 1, 28, 1, hi);
  rect(ctx, 1, 1, 1, 28, hi);
  rect(ctx, 2, 1, 13, 1, rim);
  px(ctx, 1, 2, rim);
  rect(ctx, 2, 2, 26, 1, innerTop);

  // Sculpted lower-right underside shadow shelf
  rect(ctx, 2, 27, 26, 1, innerBot);
  rect(ctx, 1, 28, 28, 1, sh);
  rect(ctx, 28, 1, 1, 28, sh);
  px(ctx, 28, 28, deepSh);
}

function addArchitecturalSpeckle(
  ctx: CanvasRenderingContext2D,
  seed: number,
  count: number,
  lightColor: string,
  darkColor: string,
  inset = 2
): void {
  const rand = prng(seed);
  const span = 30 - inset * 2;
  for (let i = 0; i < count; i++) {
    const x = inset + Math.floor(rand() * span);
    const y = inset + Math.floor(rand() * span);
    px(ctx, x, y, rand() > 0.5 ? lightColor : darkColor);
  }
}

/**
 * Hand-crafted 2.5D running-bond masonry courses with deep mortar under-shadows,
 * hue-shifted brick faces, weathered micro-chips, and variant offset/texture diversity.
 */
function drawCraftedMasonry30(
  ctx: CanvasRenderingContext2D,
  out: string,
  mortar: string,
  mortarDeep: string,
  bricks: readonly [string, string, string, string],
  hi: string,
  sh: string,
  rowHeight: number,
  seed: number,
  withBorder: boolean,
  variant: number,
  seamless = false
): void {
  const effectiveBorder = withBorder && !seamless;
  const rand = prng(seed + variant * 997);
  const outLit = selectOutlineColor(bricks[0], true, out);
  const outDark = selectOutlineColor(bricks[0], false, out);

  rect(ctx, 0, 0, 30, 30, effectiveBorder ? outDark : mortar);
  if (effectiveBorder) {
    rect(ctx, 0, 0, 29, 1, outLit);
    rect(ctx, 0, 0, 1, 29, outLit);
  }
  const start = effectiveBorder ? 1 : 0;
  const end = effectiveBorder ? 29 : 30;
  rect(ctx, start, start, end - start, end - start, mortar);

  // Seamless mode uses exact divisors of 30 so bricks & mortar wrap across every tile edge
  const effRowH = seamless ? (rowHeight <= 6 ? 6 : 6) : rowHeight;
  const brickW = seamless ? 15 : 14;
  const variantShift = seamless ? 0 : (variant * 3) % 7;
  let rowIdx = 0;
  for (let y = start; y < end; y += effRowH) {
    const bh = Math.min(effRowH - 1, end - y);
    if (bh <= 0) break;
    const offset = ((rowIdx % 2 === 0 ? 0 : Math.floor(brickW / 2)) + variantShift) % brickW;
    for (let bx = start - offset; bx < end; bx += brickW) {
      const x0 = Math.max(start, bx);
      const x1 = Math.min(end, bx + brickW - 1);
      const bw = x1 - x0;
      if (bw <= 0) continue;
      const body = bricks[Math.floor(rand() * bricks.length)];
      const bHi = hueShiftHex(hi, (rand() - 0.5) * 6, -0.02, 0.04);
      const bRim = hueShiftHex(bHi, 5, -0.05, 0.12);
      const bSh = hueShiftHex(sh, -10, 0.06, -0.06);
      const bDeep = hueShiftHex(sh, -14, 0.08, -0.14);

      rect(ctx, x0, y, bw, bh, body);
      rect(ctx, x0, y, bw, 1, bHi);
      if (bx >= start) rect(ctx, x0, y, 1, bh, bHi);
      if (bw >= 5) rect(ctx, x0 + 1, y, Math.min(4, bw - 3), 1, bRim);
      if (bh >= 3) {
        rect(ctx, x0, y + bh - 1, bw, 1, bSh);
        if (bx + brickW - 1 <= end) {
          rect(ctx, x0 + bw - 1, y, 1, bh, bSh);
          px(ctx, x0 + bw - 1, y + bh - 1, bDeep);
        }
      }
      // Cast shadow onto mortar bed directly under each brick
      if (y + bh < end) {
        rect(ctx, x0, y + bh, bw, 1, mortarDeep);
      }
      // Subtle weathered texture nick inside wider bricks
      if (bw >= 5 && bh >= 4) {
        const nx = x0 + 2 + Math.floor(rand() * (bw - 4));
        const ny = y + 1 + Math.floor(rand() * (bh - 2));
        px(ctx, nx, ny, rand() > 0.45 ? bSh : bHi);
      }
    }
    rowIdx += 1;
  }
}

export function drawModernStructuralTile30(
  ctx: CanvasRenderingContext2D,
  itemId: number,
  out: string,
  variant = 0,
  seamless = false
): boolean {
  const v = ((variant % 4) + 4) % 4;

  switch (itemId) {
    // =========================================================================
    // 20 MODERN PROCESSED FOREGROUND STRUCTURAL BLOCKS (1140..1159)
    // =========================================================================
    case ITEM_IDS.MODERN_POURED_CONCRETE: {
      // Architectural cast-in-place board-formed concrete with chamfered expansion joint & recessed cones
      frameArchBlock30(ctx, '#95a3b5', '#d0dce8', '#5e6d82', out, seamless);
      // Subtle board-pour horizontal tonal strata
      rect(ctx, seamless ? 0 : 2, 7, seamless ? 30 : 26, 5, '#8c9bad');
      rect(ctx, seamless ? 0 : 2, 19, seamless ? 30 : 26, 5, '#9eaab9');
      // Crisp horizontal & vertical formwork reveal seams (locked in seamless mode)
      const seamY = seamless ? 14 : (v === 1 ? 12 : v === 2 ? 17 : 14);
      const seamX = seamless ? 15 : (v === 2 ? 12 : v === 3 ? 18 : 15);
      rect(ctx, seamless ? 0 : 2, seamY, seamless ? 30 : 26, 1, '#68778c');
      rect(ctx, seamless ? 0 : 2, seamY + 1, seamless ? 30 : 26, 1, '#bcc8d6');
      rect(ctx, seamX, seamless ? 0 : 2, 1, seamless ? 30 : 26, '#68778c');
      rect(ctx, seamX + 1, seamless ? 0 : 2, 1, seamless ? 30 : 26, '#bcc8d6');
      // Fine aggregate & air-pocket porosity
      addArchitecturalSpeckle(ctx, 11400 + v * 31, 56, '#c2cedb', '#6d7c91', 2);
      // 4 deep recessed formwork tie-rod cones with specular lower-right rim catch
      const cones: Array<[number, number]> = [
        [5, 5],
        [22, 5],
        [5, 22],
        [22, 22],
      ];
      for (const [cx, cy] of cones) {
        rect(ctx, cx, cy, 3, 3, '#4e5d72');
        rect(ctx, cx, cy, 2, 2, '#334155');
        px(ctx, cx + 1, cy + 1, '#1e293b');
        px(ctx, cx + 2, cy + 2, '#d5e0ec');
      }
      if (v === 1 || v === 3) {
        // Hairline weathered concrete micro-check
        const fx = v === 1 ? 8 : 19;
        px(ctx, fx, 10, '#5a687c');
        px(ctx, fx + 1, 11, '#5a687c');
        px(ctx, fx + 1, 12, '#6d7b90');
      }
      return true;
    }

    case ITEM_IDS.MODERN_RED_BRICK: {
      // Rich kiln-fired crimson-terracotta running bond bricks with warm sunlit edges & deep mortar joints
      drawCraftedMasonry30(
        ctx,
        out,
        '#d9d4cc',
        '#a8a196',
        ['#b84839', '#a53d30', '#c75645', '#99372c'],
        '#e38270',
        '#72271e',
        7,
        1141,
        true,
        v,
        seamless
      );
      return true;
    }

    case ITEM_IDS.MODERN_CINDER_BLOCK: {
      // Heavy coarse-aggregate industrial CMU masonry with sculpted recessed mortar beds
      frameArchBlock30(ctx, '#7e7872', '#b0aaa3', '#494540', out, seamless);
      const midY = v === 2 ? 15 : 14;
      const topSplit = v === 1 ? 11 : v === 3 ? 17 : 14;
      const botLeft = v === 1 ? 6 : 8;
      const botRight = v === 3 ? 23 : 21;

      // Recessed mortar channels
      rect(ctx, 1, midY, 28, 2, '#4a4642');
      rect(ctx, 1, midY + 1, 28, 1, '#635e59');
      rect(ctx, topSplit, 1, 2, midY - 1, '#4a4642');
      rect(ctx, botLeft, midY + 2, 2, 27 - midY, '#4a4642');
      rect(ctx, botRight, midY + 2, 2, 27 - midY, '#4a4642');

      // Sculpted upper sunlit lips inside each CMU block face
      rect(ctx, 2, 2, topSplit - 2, 1, '#bcb6ae');
      rect(ctx, topSplit + 2, 2, 26 - topSplit, 1, '#bcb6ae');
      rect(ctx, 2, midY + 2, botLeft - 2, 1, '#bcb6ae');
      rect(ctx, botLeft + 2, midY + 2, botRight - botLeft - 2, 1, '#bcb6ae');
      rect(ctx, botRight + 2, midY + 2, 26 - botRight, 1, '#bcb6ae');

      // Deep underside shadows above the mid mortar seam
      rect(ctx, 2, midY - 1, topSplit - 2, 1, '#58534e');
      rect(ctx, topSplit + 2, midY - 1, 26 - topSplit, 1, '#58534e');

      // Heavy porous slag-aggregate texture
      addArchitecturalSpeckle(ctx, 11420 + v * 53, 86, '#a29b94', '#4a4541', 2);
      return true;
    }

    case ITEM_IDS.MODERN_TRAVERTINE: {
      // Sun-warmed Roman travertine ashlar with layered sedimentary bands & porous mineral pits
      frameArchBlock30(ctx, '#e2d4ba', '#faf4e6', '#b19c7b', out, seamless);
      const shift = v * 2;
      const bands: Array<[number, number, string]> = [
        [3 + (shift % 3), 2, '#d4c3a4'],
        [7 + (shift % 2), 1, '#f3ebd8'],
        [10 + (shift % 3), 2, '#c8b493'],
        [16, 1, '#f5efe0'],
        [19 + (shift % 2), 2, '#ceb996'],
        [24, 2, '#bc9f7c'],
      ];
      for (const [y, h, c] of bands) {
        rect(ctx, seamless ? 0 : 2, y, seamless ? 30 : 26, h, c);
      }
      // Recessed ashlar course joint + sunlit lip below
      const jointY = seamless ? 15 : (v === 2 ? 14 : 15);
      rect(ctx, seamless ? 0 : 2, jointY, seamless ? 30 : 26, 1, '#9c8665');
      rect(ctx, seamless ? 0 : 2, jointY + 1, seamless ? 30 : 26, 1, '#f4ecdb');
      const vJointX = v === 0 ? 18 : v === 1 ? 11 : v === 2 ? 21 : 14;
      rect(ctx, vJointX, 2, 1, jointY - 2, '#9c8665');
      rect(ctx, vJointX + 1, 2, 1, jointY - 2, '#f0e7d4');

      // Natural horizontal travertine cavities with warm rim highlight
      const rand = prng(11430 + v * 71);
      for (let i = 0; i < 20; i++) {
        const px0 = 2 + Math.floor(rand() * 22);
        const py0 = 3 + Math.floor(rand() * 23);
        if (py0 === jointY || py0 === jointY + 1) continue;
        const pw = 2 + Math.floor(rand() * 4);
        rect(ctx, px0, py0, pw, 1, '#9f8967');
        px(ctx, px0, py0 + 1, '#efe7d6');
      }
      return true;
    }

    case ITEM_IDS.MODERN_CARRARA_MARBLE: {
      // Polished Italian Carrara marble with luminous alabaster base & organic feathering mineral veins
      frameArchBlock30(ctx, '#f2f5f9', '#ffffff', '#c1cddb', out, seamless);
      // Soft mineral clouding patches
      rect(ctx, 4, 5, 8, 5, '#e8eef5');
      rect(ctx, 16, 16, 10, 7, '#e6edf4');
      const flip = v % 2 === 1;
      const yShift = v >= 2 ? 3 : 0;
      const veins: Array<[number, number, number, string]> = [
        [2, 6, 2, '#cfd9e5'],
        [4, 7, 2, '#9aa8ba'],
        [6, 9, 3, '#cbd5e1'],
        [9, 11, 2, '#8d9cb0'],
        [11, 13, 3, '#c6d1de'],
        [14, 15, 3, '#94a3b8'],
        [17, 17, 2, '#cbd5e1'],
        [19, 19, 3, '#8897ab'],
        [22, 22, 3, '#c7d2df'],
        [25, 24, 3, '#9aa8ba'],
        // Delicate branching capillary veins
        [13, 4, 2, '#cfd8e3'],
        [16, 6, 3, '#9aa8ba'],
        [19, 8, 2, '#cbd5e1'],
        [22, 10, 3, '#94a3b8'],
        [4, 19, 3, '#cbd5e1'],
        [8, 21, 3, '#9aa8ba'],
        [12, 23, 2, '#cfd8e3'],
      ];
      for (const [vx, vy, vw, col] of veins) {
        const dx = flip ? 28 - vx - vw : vx;
        const dy = Math.min(26, Math.max(2, vy + (vy < 14 ? yShift : -Math.floor(yShift / 2))));
        rect(ctx, dx, dy, vw, 1, col);
        px(ctx, dx + 1, dy + 1, '#dde5ef');
      }
      // Crisp diagonal mirror-polish sheen near sunlit top-left corner
      rect(ctx, 3, 3, 7, 1, '#ffffff');
      rect(ctx, 3, 4, 4, 1, '#ffffff');
      rect(ctx, 4, 5, 2, 1, '#ffffff');
      return true;
    }

    case ITEM_IDS.MODERN_HONED_BASALT: {
      // Honed dark volcanic ashlar coursing with crisp cool-slate catchlights & fine basalt grain
      frameArchBlock30(ctx, '#3b3e47', '#676d7c', '#21242b', out, seamless);
      const c1 = seamless ? 10 : (v === 1 ? 11 : 10);
      const c2 = seamless ? 20 : (v === 2 ? 21 : 20);
      const s1 = [17, 11, 20, 14][v];
      const s2 = [9, 19, 12, 21][v];
      const s3 = [20, 14, 22, 10][v];

      // Subtle stone block value variation per dressed course
      rect(ctx, seamless ? 0 : 2, seamless ? 0 : 2, s1 - (seamless ? 0 : 2), c1 - (seamless ? 0 : 2), '#414550');
      rect(ctx, s2 + 1, c1 + 1, (seamless ? 30 : 28) - s2 - 1, c2 - c1 - 1, '#363942');
      rect(ctx, seamless ? 0 : 2, c2 + 1, s3 - (seamless ? 0 : 2), (seamless ? 30 : 28) - c2 - 1, '#40444f');

      // Deep precision cut joints + sunlit bevel lips
      rect(ctx, seamless ? 0 : 2, c1, seamless ? 30 : 26, 1, '#1c1f26');
      rect(ctx, seamless ? 0 : 2, c1 + 1, seamless ? 30 : 26, 1, '#585e6c');
      rect(ctx, seamless ? 0 : 2, c2, seamless ? 30 : 26, 1, '#1c1f26');
      rect(ctx, seamless ? 0 : 2, c2 + 1, seamless ? 30 : 26, 1, '#585e6c');
      rect(ctx, s1, seamless ? 0 : 2, 1, c1 - (seamless ? 0 : 2), '#1c1f26');
      rect(ctx, s1 + 1, seamless ? 0 : 2, 1, c1 - (seamless ? 0 : 2), '#535966');
      rect(ctx, s2, c1 + 1, 1, c2 - c1 - 1, '#1c1f26');
      rect(ctx, s2 + 1, c1 + 1, 1, c2 - c1 - 1, '#535966');
      rect(ctx, s3, c2 + 1, 1, (seamless ? 29 : 26) - c2, '#1c1f26');
      rect(ctx, s3 + 1, c2 + 1, 1, (seamless ? 29 : 26) - c2, '#535966');

      addArchitecturalSpeckle(ctx, 11450 + v * 43, 62, '#565c6a', '#24272f', 2);
      return true;
    }

    case ITEM_IDS.MODERN_OAK_PLANK: {
      // Precision-milled tongue-and-groove honey oak floorboards with grain waves & subtle wood knots
      frameArchBlock30(ctx, '#c89253', '#ebbf84', '#865728', out, seamless);
      // Per-board warm tone shifts
      rect(ctx, seamless ? 0 : 2, seamless ? 0 : 2, seamless ? 30 : 26, seamless ? 8 : 6, '#cc9758');
      rect(ctx, seamless ? 0 : 2, 9, seamless ? 30 : 26, 6, '#c18a4c');
      rect(ctx, seamless ? 0 : 2, 16, seamless ? 30 : 26, 6, '#ca9455');
      rect(ctx, seamless ? 0 : 2, 23, seamless ? 30 : 26, seamless ? 7 : 5, '#be874a');

      for (const y of [8, 15, 22]) {
        rect(ctx, seamless ? 0 : 1, y, seamless ? 30 : 28, 1, '#6f451d');
        rect(ctx, seamless ? 0 : 1, y + 1, seamless ? 30 : 28, 1, '#e6b87c');
      }
      // Staggered tongue-and-groove butt joints per variant
      const joints = [
        [18, 9, 22, 13],
        [11, 21, 7, 19],
        [23, 14, 17, 8],
        [9, 18, 12, 22],
      ][v];
      rect(ctx, joints[0], 2, 1, 6, '#6f451d');
      rect(ctx, joints[0] + 1, 2, 1, 6, '#dfaf73');
      rect(ctx, joints[1], 9, 1, 6, '#6f451d');
      rect(ctx, joints[1] + 1, 9, 1, 6, '#dfaf73');
      rect(ctx, joints[2], 16, 1, 6, '#6f451d');
      rect(ctx, joints[2] + 1, 16, 1, 6, '#dfaf73');
      rect(ctx, joints[3], 23, 1, 5, '#6f451d');
      rect(ctx, joints[3] + 1, 23, 1, 5, '#dfaf73');

      // Flowing horizontal oak woodgrain streaks
      const rand = prng(11460 + v * 67);
      for (let i = 0; i < 28; i++) {
        const gx = 2 + Math.floor(rand() * 20);
        const gy = 2 + Math.floor(rand() * 25);
        if (gy === 8 || gy === 15 || gy === 22) continue;
        rect(ctx, gx, gy, 3 + Math.floor(rand() * 6), 1, rand() > 0.5 ? '#b0783d' : '#dba86b');
      }
      // Subtle oak knot on variants 1 & 3
      if (v === 1 || v === 3) {
        const kx = v === 1 ? 15 : 6;
        const ky = v === 1 ? 11 : 18;
        rect(ctx, kx, ky, 3, 2, '#7d4e23');
        px(ctx, kx + 1, ky, '#5e3716');
        px(ctx, kx, ky - 1, '#dfa96a');
      }
      return true;
    }

    case ITEM_IDS.MODERN_WALNUT_TIMBER: {
      // Heavy architectural espresso-walnut beams with satin sheen & rich dark grain
      frameArchBlock30(ctx, '#5e3b26', '#916344', '#361f13', out, seamless);
      rect(ctx, seamless ? 0 : 2, seamless ? 0 : 2, seamless ? 30 : 26, seamless ? 10 : 8, '#633f29');
      rect(ctx, seamless ? 0 : 2, 11, seamless ? 30 : 26, 9, '#583622');
      rect(ctx, seamless ? 0 : 2, 21, seamless ? 30 : 26, seamless ? 9 : 7, '#603d27');

      for (const y of [10, 20]) {
        rect(ctx, seamless ? 0 : 1, y, seamless ? 30 : 28, 1, '#26140b');
        rect(ctx, seamless ? 0 : 1, y + 1, seamless ? 30 : 28, 1, '#82563a');
      }
      const j = [
        [12, 21, 8],
        [19, 10, 16],
        [8, 17, 22],
        [15, 7, 13],
      ][v];
      rect(ctx, j[0], 2, 1, 8, '#26140b');
      rect(ctx, j[0] + 1, 2, 1, 8, '#7c5136');
      rect(ctx, j[1], 11, 1, 9, '#26140b');
      rect(ctx, j[1] + 1, 11, 1, 9, '#7c5136');
      rect(ctx, j[2], 21, 1, 7, '#26140b');
      rect(ctx, j[2] + 1, 21, 1, 7, '#7c5136');

      const rand = prng(11470 + v * 41);
      for (let i = 0; i < 30; i++) {
        const gx = 2 + Math.floor(rand() * 19);
        const gy = 2 + Math.floor(rand() * 25);
        if (gy === 10 || gy === 20) continue;
        rect(ctx, gx, gy, 3 + Math.floor(rand() * 7), 1, rand() > 0.48 ? '#452818' : '#784e34');
      }
      return true;
    }

    case ITEM_IDS.MODERN_WHITEWASH_PINE: {
      // Coastal bleached whitewashed pine planks with soft linen-cream bevels & weathered grain
      frameArchBlock30(ctx, '#e5e1d6', '#fbf9f4', '#b3aba0', out, seamless);
      rect(ctx, seamless ? 0 : 2, 9, seamless ? 30 : 26, 6, '#dfdacf');
      rect(ctx, seamless ? 0 : 2, 23, seamless ? 30 : 26, seamless ? 7 : 5, '#ddd8cd');

      for (const y of [8, 15, 22]) {
        rect(ctx, seamless ? 0 : 1, y, seamless ? 30 : 28, 1, '#9f988b');
        rect(ctx, seamless ? 0 : 1, y + 1, seamless ? 30 : 28, 1, '#f7f5ee');
      }
      const j = [
        [15, 6, 21, 11],
        [9, 20, 13, 23],
        [22, 12, 8, 17],
        [12, 18, 24, 7],
      ][v];
      rect(ctx, j[0], 2, 1, 6, '#9f988b');
      rect(ctx, j[1], 9, 1, 6, '#9f988b');
      rect(ctx, j[2], 16, 1, 6, '#9f988b');
      rect(ctx, j[3], 23, 1, 5, '#9f988b');

      const rand = prng(11480 + v * 59);
      for (let i = 0; i < 26; i++) {
        const gx = 2 + Math.floor(rand() * 20);
        const gy = 2 + Math.floor(rand() * 25);
        if (gy === 8 || gy === 15 || gy === 22) continue;
        rect(ctx, gx, gy, 3 + Math.floor(rand() * 6), 1, rand() > 0.45 ? '#cdc7ba' : '#f5f2ea');
      }
      return true;
    }

    case ITEM_IDS.MODERN_TERRACOTTA_TILE: {
      // Hand-glazed 2x2 Mediterranean terracotta pavers with deep warm grout & glossy kiln highlights
      const outLit = selectOutlineColor('#c8683c', true, out);
      const outDark = selectOutlineColor('#c8683c', false, out);
      rect(ctx, 0, 0, 30, 30, seamless ? '#4e2b1b' : outDark);
      if (!seamless) {
        rect(ctx, 0, 0, 29, 1, outLit);
        rect(ctx, 0, 0, 1, 29, outLit);
      }
      rect(ctx, seamless ? 0 : 1, seamless ? 0 : 1, seamless ? 30 : 28, seamless ? 30 : 28, '#4e2b1b');
      // Subtle grout midtone
      rect(ctx, 14, seamless ? 0 : 1, 2, seamless ? 30 : 28, '#663a26');
      rect(ctx, seamless ? 0 : 1, 14, seamless ? 30 : 28, 2, '#663a26');

      const palette = [
        ['#cc6a3c', '#bf5e33', '#c26135', '#d37244'],
        ['#bf5e33', '#d37244', '#cc6a3c', '#b9582e'],
        ['#d37244', '#c26135', '#b9582e', '#cc6a3c'],
        ['#c26135', '#cc6a3c', '#d37244', '#bf5e33'],
      ][v];
      const coords: Array<[number, number]> = seamless
        ? [
            [1, 1],
            [16, 1],
            [1, 16],
            [16, 16],
          ]
        : [
            [2, 2],
            [16, 2],
            [2, 16],
            [16, 16],
          ];
      const tSz = seamless ? 13 : 12;
      coords.forEach(([tx, ty], i) => {
        const body = palette[i];
        rect(ctx, tx, ty, tSz, tSz, body);
        rect(ctx, tx, ty, tSz, 1, '#ee9f73');
        rect(ctx, tx, ty, 1, tSz, '#e69468');
        rect(ctx, tx, ty + tSz - 1, tSz, 1, '#8b3e1f');
        rect(ctx, tx + tSz - 1, ty, 1, tSz, '#8b3e1f');
        px(ctx, tx + tSz - 1, ty + tSz - 1, '#682b13');
        // Hand-fired kiln glaze specular glint
        rect(ctx, tx + 2, ty + 2, 5, 1, '#f7bfa0');
        rect(ctx, tx + 2, ty + 3, 2, 1, '#f3b28e');
        px(ctx, tx + 8, ty + 8, '#a84f29');
      });
      return true;
    }

    case ITEM_IDS.MODERN_STEEL_GIRDER: {
      // Sculpted structural bolted I-beam girder with recessed cross-bracing & specular rivets
      if (!seamless) {
        const outLit = selectOutlineColor('#64748b', true, out);
        const outDark = selectOutlineColor('#334155', false, out);
        rect(ctx, 0, 0, 30, 30, outDark);
        rect(ctx, 0, 0, 29, 1, outLit);
        rect(ctx, 0, 0, 1, 29, outLit);
      }
      const x0 = seamless ? 0 : 1;
      const w0 = seamless ? 30 : 28;
      // Deep recessed gunmetal interior cavity
      rect(ctx, x0, x0, w0, w0, '#263244');
      rect(ctx, 5, 6, 20, 18, '#1e293b');
      // Sculpted diagonal X-truss struts with sunlit top edge & dark underside
      for (let i = 0; i < 18; i++) {
        rect(ctx, 5 + i, 6 + i, 2, 1, '#4f6078');
        px(ctx, 5 + i, 5 + i, '#7c8fa8');
        rect(ctx, 23 - i, 6 + i, 2, 1, '#435368');
      }
      // Heavy top & bottom I-beam flanges
      rect(ctx, x0, x0, w0, seamless ? 6 : 5, '#687990');
      rect(ctx, x0, x0, w0, 1, seamless ? '#94a6bd' : '#dce5f0');
      rect(ctx, x0, x0 + 1, w0, 1, '#94a6bd');
      rect(ctx, x0, 5, w0, 1, '#1a2332');
      rect(ctx, x0, 24, w0, seamless ? 6 : 5, '#5c6c82');
      rect(ctx, x0, 24, w0, 1, '#a3b3c7');
      if (!seamless) rect(ctx, x0, 28, w0, 1, '#1a2332');
      // Heavy vertical side gussets (inner steel ribs only when framed; centered gussets when seamless)
      if (!seamless) {
        rect(ctx, 1, 6, 4, 18, '#64758c');
        rect(ctx, 1, 6, 1, 18, '#cbd5e1');
        rect(ctx, 4, 6, 1, 18, '#1a2332');
        rect(ctx, 25, 6, 4, 18, '#55657a');
        rect(ctx, 25, 6, 1, 18, '#8fa1b8');
        rect(ctx, 28, 6, 1, 18, '#1a2332');
      } else {
        rect(ctx, 0, 6, 3, 18, '#5e6f86');
        rect(ctx, 27, 6, 3, 18, '#5e6f86');
        rect(ctx, 3, 6, 1, 18, '#1a2332');
        rect(ctx, 26, 6, 1, 18, '#1a2332');
      }
      // Forged domed rivet bolts
      for (const rx of [3, 9, 15, 21, 26]) {
        px(ctx, rx, 3, '#f1f5f9');
        px(ctx, rx + 1, 3, '#1e293b');
        px(ctx, rx, 26, '#e2e8f0');
        px(ctx, rx + 1, 26, '#1e293b');
      }
      return true;
    }

    case ITEM_IDS.MODERN_CORRUGATED_ZINC: {
      // Galvanized fluted sheet metal with crisp cylindrical crest speculars & fastener rows
      if (!seamless) {
        const outLit = selectOutlineColor('#94a3b8', true, out);
        const outDark = selectOutlineColor('#475569', false, out);
        rect(ctx, 0, 0, 30, 30, outDark);
        rect(ctx, 0, 0, 29, 1, outLit);
        rect(ctx, 0, 0, 1, 29, outLit);
      }
      const phaseOffset = !seamless && v % 2 === 1 ? 2 : 0;
      const sx0 = seamless ? 0 : 1;
      const sx1 = seamless ? 30 : 29;
      for (let x = sx0; x < sx1; x++) {
        const phase = (x - sx0 + phaseOffset) % (seamless ? 5 : 4);
        const col = seamless
          ? phase === 0 ? '#d4dee9' : phase === 1 ? '#a4b2c4' : phase === 2 ? '#78889d' : phase === 3 ? '#4c5b70' : '#8a99ad'
          : phase === 0 ? '#d4dee9' : phase === 1 ? '#9ba9bc' : phase === 2 ? '#68778c' : '#445265';
        rect(ctx, x, seamless ? 0 : 1, 1, seamless ? 30 : 28, col);
      }
      if (!seamless) {
        // Sunlit top cut lip + cool bottom shadow shelf
        rect(ctx, 1, 1, 28, 1, '#eef3f8');
        rect(ctx, 1, 2, 28, 1, '#b8c5d4');
        rect(ctx, 1, 27, 28, 1, '#4c5a6e');
        rect(ctx, 1, 28, 28, 1, '#2b3646');
      }
      // Hex washer screws along mounting purlins
      for (const ry of [5, 24]) {
        for (const rx of [5, 13, 21]) {
          px(ctx, rx, ry, '#f8fafc');
          px(ctx, rx + 1, ry, '#1e293b');
          px(ctx, rx, ry + 1, '#475569');
        }
      }
      return true;
    }

    case ITEM_IDS.MODERN_CORTEN_PLATE: {
      // Architectural weathered Corten steel plate with deep recessed weld frame & oxidized patina streaks
      frameArchBlock30(ctx, '#9f4a26', '#d67847', '#5a2511', out, seamless);
      // Recessed bevel weld panel
      rect(ctx, 3, 3, 24, 1, '#713015');
      rect(ctx, 3, 26, 24, 1, '#bf6033');
      rect(ctx, 3, 3, 1, 24, '#713015');
      rect(ctx, 26, 3, 1, 24, '#bf6033');
      // Rich vertical rain-washed rust patina streaks
      const rand = prng(11520 + v * 37);
      for (let i = 0; i < 48; i++) {
        const sx = 4 + Math.floor(rand() * 22);
        const sy = 4 + Math.floor(rand() * 20);
        const h = 2 + Math.floor(rand() * 4);
        const r = rand();
        rect(ctx, sx, sy, 1, h, r < 0.38 ? '#763016' : r < 0.78 ? '#c96535' : '#de8450');
      }
      // Heavy corner recessed hex bolts
      for (const [bx, by] of [
        [5, 5],
        [23, 5],
        [5, 23],
        [23, 23],
      ]) {
        rect(ctx, bx, by, 2, 2, '#3a1609');
        px(ctx, bx, by, '#f0b690');
      }
      return true;
    }

    case ITEM_IDS.MODERN_COPPER_CLADDING: {
      // Standing-seam architectural copper panels with satin brushed luster & natural verdigris accents
      frameArchBlock30(ctx, '#cc7445', '#f2ba92', '#7a3c1f', out, seamless);
      // Standing vertical fold ribs with lit shoulder + dark crease
      for (const sx of [10, 20]) {
        rect(ctx, sx - 1, seamless ? 0 : 1, 1, seamless ? 30 : 28, '#984e2b');
        rect(ctx, sx, seamless ? 0 : 1, 1, seamless ? 30 : 28, '#5e2b14');
        rect(ctx, sx + 1, seamless ? 0 : 1, 1, seamless ? 30 : 28, '#f0b084');
      }
      // Brushed horizontal sheen bands
      const bandShift = v * 2;
      rect(ctx, 2, 5 + (bandShift % 5), 7, 1, '#e6a67b');
      rect(ctx, 12, 12 + (bandShift % 4), 7, 1, '#e6a67b');
      rect(ctx, 22, 18 + (bandShift % 5), 6, 1, '#e6a67b');
      // Subtle turquoise verdigris patina creeping along standing seams
      const patinas: Array<[number, number]> = [
        [9, 4 + v],
        [9, 23 - v],
        [19, 15 + v],
        [21, 7 + v],
      ];
      for (const [px0, py0] of patinas) {
        px(ctx, px0, py0, '#5eead4');
        px(ctx, px0, py0 + 1, '#2dd4bf');
      }
      return true;
    }

    case ITEM_IDS.MODERN_REBAR_CONCRETE: {
      // Bunker-grade reinforced concrete block with chamfered steel armor collar & recessed rebar lattice
      if (!seamless) {
        const outLit = selectOutlineColor('#64748b', true, out);
        const outDark = selectOutlineColor('#1e293b', false, out);
        rect(ctx, 0, 0, 30, 30, outDark);
        rect(ctx, 0, 0, 29, 1, outLit);
        rect(ctx, 0, 0, 1, 29, outLit);
        rect(ctx, 1, 1, 28, 28, '#737c88');

        // Armored dark-steel perimeter chassis
        rect(ctx, 1, 1, 28, 3, '#3b4452');
        rect(ctx, 1, 26, 28, 3, '#313946');
        rect(ctx, 1, 1, 3, 28, '#3b4452');
        rect(ctx, 26, 1, 3, 28, '#313946');
        rect(ctx, 1, 1, 28, 1, '#a7b2c2');
        rect(ctx, 1, 1, 1, 28, '#a7b2c2');
        rect(ctx, 1, 28, 28, 1, '#1a2029');
        rect(ctx, 28, 1, 1, 28, '#1a2029');

        // Concrete inner beveled face
        rect(ctx, 4, 4, 22, 1, '#a3adb9');
        rect(ctx, 4, 4, 1, 22, '#a3adb9');
        rect(ctx, 4, 25, 22, 1, '#4b5563');
        rect(ctx, 25, 4, 1, 22, '#4b5563');
      } else {
        rect(ctx, 0, 0, 30, 30, '#737c88');
      }
      addArchitecturalSpeckle(ctx, 1154, 34, '#929ca8', '#545d69', seamless ? 2 : 5);

      // Deep shadowed recessed rebar inspection bay
      rect(ctx, 9, 10, 12, 10, '#1e242d');
      rect(ctx, 10, 11, 10, 8, '#2b323d');
      rect(ctx, 10, 13, 10, 1, '#b6c0ce');
      rect(ctx, 10, 16, 10, 1, '#9ca6b5');
      rect(ctx, 13, 11, 1, 8, '#7c8696');
      rect(ctx, 16, 11, 1, 8, '#7c8696');
      px(ctx, 13, 13, '#e2e8f0');
      px(ctx, 16, 13, '#e2e8f0');
      return true;
    }

    case ITEM_IDS.MODERN_ASPHALT_PAVING: {
      // Compacted dark bitumen tarmac with crisp micro-granite aggregate & subtle wear variation
      frameArchBlock30(ctx, '#38414f', '#525e70', '#1d2430', out, seamless);
      addArchitecturalSpeckle(ctx, 11550 + v * 73, 118, '#667385', '#1f2633', 2);
      const rand = prng(11559 + v * 97);
      for (let i = 0; i < 18; i++) {
        px(ctx, 2 + Math.floor(rand() * 26), 2 + Math.floor(rand() * 26), '#9ca8b8');
      }
      if (v === 2) {
        // Subtle tar-sealed hairline crack
        for (let i = 0; i < 7; i++) {
          px(ctx, 7 + i, 12 + (i >> 1), '#151b24');
        }
      }
      return true;
    }

    case ITEM_IDS.MODERN_SUBWAY_CERAMIC: {
      // Glossy beveled white subway ceramic tiles with cool slate grout & clean glaze glints
      drawCraftedMasonry30(
        ctx,
        out,
        '#94a3b8',
        '#64748b',
        ['#f8fafc', '#f1f5f9', '#edf2f7', '#e8eef5'],
        '#ffffff',
        '#bcc9d9',
        7,
        1156,
        true,
        v,
        seamless
      );
      return true;
    }

    case ITEM_IDS.MODERN_TERRAZZO_SLAB: {
      // Polished warm-ivory Venetian terrazzo inlaid with multi-mineral faceted stone chips
      frameArchBlock30(ctx, '#e8e2d7', '#fbf9f4', '#b6ae9e', out, seamless);
      const chipColors = ['#c8683c', '#475569', '#d97706', '#0f766e', '#334155', '#b45309'];
      const rand = prng(11570 + v * 89);
      for (let i = 0; i < 18; i++) {
        const cx = 3 + Math.floor(rand() * 22);
        const cy = 3 + Math.floor(rand() * 22);
        const cw = 2 + Math.floor(rand() * 2);
        const ch = 2 + Math.floor(rand() * 2);
        const col = chipColors[Math.floor(rand() * chipColors.length)];
        rect(ctx, cx, cy, cw, ch, col);
        px(ctx, cx, cy, hueShiftHex(col, 6, -0.04, 0.14));
      }
      addArchitecturalSpeckle(ctx, 11579 + v * 29, 28, '#faf7f0', '#cfc8ba', 2);
      if (!seamless) {
        rect(ctx, 3, 3, 5, 1, '#ffffff');
      }
      return true;
    }

    case ITEM_IDS.MODERN_CURTAIN_GLASS: {
      // Translucent architectural blue-emerald curtain glass with anodized mullions & diagonal reflection
      if (seamless) {
        ctx.clearRect(0, 0, 30, 30);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.fillRect(0, 0, 30, 30);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
        for (let i = 0; i < 11; i++) {
          ctx.fillRect(4 + i, 14 - i, 2, 1);
        }
        return true;
      }
      rect(ctx, 0, 0, 30, 30, '#1a3352');
      ctx.clearRect(2, 2, 26, 26);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(2, 2, 26, 26);
      // Slender anodized aluminum inner frame
      rect(ctx, 1, 1, 28, 1, '#7c93ad');
      rect(ctx, 1, 1, 1, 28, '#7c93ad');
      rect(ctx, 1, 28, 28, 1, '#0f1d30');
      rect(ctx, 28, 1, 1, 28, '#0f1d30');
      // Crisp sky reflection streaks
      ctx.fillStyle = 'rgba(224, 242, 254, 0.68)';
      for (let i = 0; i < 11; i++) {
        ctx.fillRect(4 + i, 14 - i, 2, 1);
      }
      ctx.fillStyle = 'rgba(224, 242, 254, 0.38)';
      for (let i = 0; i < 9; i++) {
        ctx.fillRect(15 + i, 24 - i, 2, 1);
      }
      return true;
    }

    case ITEM_IDS.MODERN_HAZARD_CURB: {
      // Sculpted precast concrete safety bumper with high-contrast amber/charcoal chevron band
      const outLit = selectOutlineColor('#94a3b8', true, out);
      const outDark = selectOutlineColor('#1e293b', false, out);
      const sx = seamless ? 0 : 1;
      const sw = seamless ? 30 : 28;
      if (!seamless) {
        rect(ctx, 0, 0, 30, 30, outDark);
        rect(ctx, 0, 0, 29, 1, outLit);
        rect(ctx, 0, 0, 1, 29, outLit);
      } else {
        rect(ctx, 0, 0, 30, 30, '#475569');
      }
      // Top precast deck cap
      rect(ctx, sx, seamless ? 0 : 1, sw, seamless ? 7 : 6, '#94a3b8');
      if (!seamless) rect(ctx, sx, 1, sw, 1, '#dce5f0');
      rect(ctx, sx, 6, sw, 1, '#475569');
      // Bottom concrete plinth
      rect(ctx, sx, 23, sw, seamless ? 7 : 6, '#64748b');
      rect(ctx, sx, 23, sw, 1, '#94a3b8');
      if (!seamless) rect(ctx, sx, 28, sw, 1, '#293548');
      // Diagonal safety chevron strip (period 8; use x0%30 aligned cleanly)
      for (let y = 7; y < 23; y++) {
        for (let x = sx; x < sx + sw; x++) {
          const stripe = ((x + y) >> 2) % 2 === 0;
          px(ctx, x, y, stripe ? '#eab308' : '#1b2434');
        }
      }
      // Sunlit specular ridge along upper chevron shoulder & underside shadow
      for (let x = sx; x < sx + sw; x++) {
        if (((x + 8) >> 2) % 2 === 0) px(ctx, x, 8, '#fef08a');
        if (((x + 21) >> 2) % 2 === 0) px(ctx, x, 21, '#b45309');
      }
      return true;
    }

    // =========================================================================
    // 10 MODERN ARCHITECTURAL BACKGROUND WALLS (1160..1169)
    // =========================================================================
    case ITEM_IDS.MODERN_PLASTER_WALL: {
      // Recessed warm alabaster Venetian plaster wall with delicate trowel arcs
      rect(ctx, 0, 0, 30, 30, '#d8d2c6');
      if (!seamless) {
        rect(ctx, 0, 0, 30, 1, '#e6e0d5');
        rect(ctx, 0, 29, 30, 1, '#bfb8aa');
      }
      // Subtle trowel sweep strokes per variant
      const sy = 6 + v * 5;
      rect(ctx, 3 + v * 2, sy, 12, 1, '#e4dfd4');
      rect(ctx, 10 - v, sy + 1, 10, 1, '#ccc5b7');
      addArchitecturalSpeckle(ctx, 11600 + v * 41, 52, '#eae5db', '#c5beb0', 2);
      return true;
    }

    case ITEM_IDS.MODERN_LOFT_BRICK_WALL: {
      // Recessed weathered loft brickwork (edge-to-edge tiling with deep mortar shadow)
      drawCraftedMasonry30(
        ctx,
        out,
        '#bdb1a6',
        '#91857a',
        ['#995142', '#8a4638', '#a65c4c', '#824034'],
        '#b86d5c',
        '#622e24',
        6,
        1161,
        false,
        v,
        seamless
      );
      return true;
    }

    case ITEM_IDS.MODERN_CONCRETE_WALL: {
      // Recessed board-formed architectural concrete wall with tie-rod dimples
      rect(ctx, 0, 0, 30, 30, '#788290');
      const vJoint = seamless ? 14 : [14, 9, 20, 14][v];
      for (const y of [0, 10, 20]) {
        rect(ctx, 0, y, 30, 1, '#525c6b');
        rect(ctx, 0, y + 1, 30, 1, '#8f99a7');
      }
      rect(ctx, vJoint, 0, 1, 30, '#525c6b');
      rect(ctx, vJoint + 1, 0, 1, 30, '#8d97a6');
      for (const [tx, ty] of [
        [5, 5],
        [22, 5],
        [5, 15],
        [22, 15],
        [5, 25],
        [22, 25],
      ]) {
        rect(ctx, tx, ty, 2, 2, '#434c59');
        px(ctx, tx + 1, ty + 1, '#929ca9');
      }
      addArchitecturalSpeckle(ctx, 11620 + v * 37, 40, '#909aa8', '#606a78', 2);
      return true;
    }

    case ITEM_IDS.MODERN_CEDAR_SLAT_WALL: {
      // Vertical acoustic warm cedar slats over recessed charcoal acoustic felt
      rect(ctx, 0, 0, 30, 30, '#1b1f26');
      for (let x = 1; x < 30; x += 5) {
        rect(ctx, x, 0, 3, 30, '#b27746');
        rect(ctx, x, 0, 1, 30, '#d69e6b');
        rect(ctx, x + 2, 0, 1, 30, '#7d4e28');
      }
      // Subtle acoustic woodgrain notches & horizontal butt seam on variant 2
      const rand = prng(11630 + v * 53);
      for (let i = 0; i < 20; i++) {
        const slat = Math.floor(rand() * 6);
        const y = Math.floor(rand() * 27);
        rect(ctx, 1 + slat * 5 + 1, y, 1, 3, rand() > 0.5 ? '#966135' : '#c68c59');
      }
      if (v === 1 || v === 3) {
        const slat = v === 1 ? 2 : 4;
        rect(ctx, 1 + slat * 5, 14, 3, 1, '#613a1c');
      }
      return true;
    }

    case ITEM_IDS.MODERN_SLATE_TILE_WALL: {
      // Stacked cleft blue-charcoal ledger slate wall with stepped depth shadows
      rect(ctx, 0, 0, 30, 30, '#1f2836');
      const shift = seamless ? 0 : v * 4;
      const baseCourses: Array<[number, number, number, string]> = [
        [0, 0, 14, '#475569'],
        [15, 0, 15, '#3a475a'],
        [0, 6, 9, '#3d4b5f'],
        [10, 6, 13, '#4f5e73'],
        [24, 6, 6, '#414f63'],
        [0, 12, 18, '#455367'],
        [19, 12, 11, '#374456'],
        [0, 18, 11, '#4c5b6f'],
        [12, 18, 12, '#3c4a5d'],
        [25, 18, 5, '#465468'],
        [0, 24, 16, '#3a475a'],
        [17, 24, 13, '#4b5a6e'],
      ];
      for (const [cx0, cy, cw, col] of baseCourses) {
        const cx = (cx0 + shift) % 30;
        const w1 = Math.min(cw, 30 - cx);
        rect(ctx, cx, cy, w1, 5, col);
        rect(ctx, cx, cy, w1, 1, '#69798f');
        rect(ctx, cx, cy + 4, w1, 1, '#1c2430');
        if (w1 < cw) {
          const w2 = cw - w1;
          rect(ctx, 0, cy, w2, 5, col);
          rect(ctx, 0, cy, w2, 1, '#69798f');
          rect(ctx, 0, cy + 4, w2, 1, '#1c2430');
        }
      }
      return true;
    }

    case ITEM_IDS.MODERN_RIBBED_METAL_WALL: {
      // Fluted anodized architectural steel wall siding with crisp specular ribs
      for (let x = 0; x < 30; x++) {
        const p = x % 5;
        const col =
          p === 0 ? '#a1aab7' : p === 1 ? '#6e7785' : p === 2 ? '#505865' : p === 3 ? '#3b424e' : '#7d8694';
        rect(ctx, x, 0, 1, 30, col);
      }
      const seamY = seamless ? 15 : [15, 10, 20, 15][v];
      rect(ctx, 0, seamY, 30, 1, '#2c323d');
      rect(ctx, 0, seamY + 1, 30, 1, '#949eab');
      return true;
    }

    case ITEM_IDS.MODERN_FROSTED_GLASS_WALL: {
      // Translucent sandblasted studio partition grid with graphite aluminum mullions
      rect(ctx, 0, 0, 30, 30, '#445266');
      if (!seamless) {
        rect(ctx, 0, 0, 30, 1, '#64748b');
        rect(ctx, 0, 0, 1, 30, '#64748b');
      }
      const panes: Array<[number, number]> = [
        [1, 1],
        [16, 1],
        [1, 16],
        [16, 16],
      ];
      const glintShift = v % 2;
      for (const [px0, py0] of panes) {
        rect(ctx, px0, py0, 13, 13, '#b8e3fb');
        rect(ctx, px0, py0, 13, 2, '#dff2fe');
        rect(ctx, px0, py0 + 11, 13, 2, '#8fc1f6');
        for (let i = 0; i < 6; i++) {
          rect(ctx, px0 + 2 + i + glintShift, py0 + 8 - i, 2, 1, '#f2faff');
        }
      }
      return true;
    }

    case ITEM_IDS.MODERN_PARQUET_WALL: {
      // Warm inlaid chevron herringbone hardwood paneling
      rect(ctx, 0, 0, 30, 30, '#734824');
      const yOff = seamless ? 0 : v * 2;
      for (let y = 0; y < 30; y++) {
        for (let x = 0; x < 30; x++) {
          const colGroup = Math.floor(x / 6);
          const localX = x % 6;
          const dir = colGroup % 2 === 0 ? localX : 5 - localX;
          const stripe = (y + yOff + dir) % 6;
          if (stripe === 0 || localX === 0) {
            px(ctx, x, y, '#633c1c');
          } else if (stripe === 1) {
            px(ctx, x, y, colGroup % 2 === 0 ? '#d8a773' : '#c7935e');
          } else {
            px(ctx, x, y, colGroup % 2 === 0 ? '#b7814e' : '#a36e3e');
          }
        }
      }
      return true;
    }

    case ITEM_IDS.MODERN_SAGE_TILE_WALL: {
      // Celadon-sage glazed ceramic mosaic tiles with crisp cream grout & soft glaze variation
      rect(ctx, 0, 0, 30, 30, '#dae3e0');
      const shades = ['#82a49c', '#779a92', '#8db0a8', '#71938b'];
      const rand = prng(11680 + v * 61);
      for (let ty = 0; ty < 30; ty += 6) {
        for (let tx = 0; tx < 30; tx += 6) {
          const base = shades[Math.floor(rand() * shades.length)];
          rect(ctx, tx, ty, 5, 5, base);
          rect(ctx, tx, ty, 5, 1, '#abc6bf');
          rect(ctx, tx, ty, 1, 5, '#9ebbb3');
          rect(ctx, tx, ty + 4, 5, 1, '#58766e');
          rect(ctx, tx + 4, ty, 1, 5, '#58766e');
          px(ctx, tx + 1, ty + 1, '#d3e2de');
        }
      }
      return true;
    }

    case ITEM_IDS.MODERN_CONDUIT_WALL: {
      // Recessed industrial mechanical wall with brushed steel & copper service pipes + gauge box
      if (seamless) {
        rect(ctx, 0, 0, 30, 30, '#263346');
      } else {
        rect(ctx, 0, 0, 30, 30, '#1c2636');
        rect(ctx, 1, 1, 28, 28, '#263346');
      }
      rect(ctx, 15, 0, 1, 30, '#161f2e');
      rect(ctx, 0, 15, 30, 1, '#161f2e');
      // Top horizontal steel conduit
      rect(ctx, 0, 5, 30, 4, '#64748b');
      rect(ctx, 0, 5, 30, 1, '#d1dce8');
      rect(ctx, 0, 8, 30, 1, '#2f3d52');
      // Lower horizontal copper utility line
      rect(ctx, 0, 20, 30, 4, '#c86d3b');
      rect(ctx, 0, 20, 30, 1, '#f2b894');
      rect(ctx, 0, 23, 30, 1, '#753415');
      // Vertical steel riser conduit (locked in seamless mode so vertical runs stay continuous)
      const riserX = seamless ? 21 : (v === 2 ? 7 : 21);
      rect(ctx, riserX, 0, 4, 30, '#49586e');
      rect(ctx, riserX, 0, 1, 30, '#9eb0c4');
      rect(ctx, riserX + 3, 0, 1, 30, '#1a2332');
      // Clamps & junction indicator box
      for (const bx of [6, 15]) {
        if (Math.abs(bx - riserX) < 3) continue;
        rect(ctx, bx, 4, 2, 6, '#334155');
        px(ctx, bx, 4, '#94a3b8');
        rect(ctx, bx, 19, 2, 6, '#334155');
        px(ctx, bx, 19, '#94a3b8');
      }
      rect(ctx, riserX - 1, 12, 6, 5, '#334155');
      rect(ctx, riserX, 13, 4, 3, '#64748b');
      px(ctx, riserX + 1, 14, v % 2 === 0 ? '#f59e0b' : '#38bdf8');
      return true;
    }

    default:
      return false;
  }
}
