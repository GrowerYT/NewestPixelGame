import { POND_FISH_SPECS, POND_ITEM_IDS } from './pondCatalog.ts';

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/**
 * Crisp 30x30 procedural pixel art renderer for all Pond & Fishing Core items (1300..1327).
 * Returns true if the itemId was rendered.
 */
export function drawPondItem30(ctx: CanvasRenderingContext2D, itemId: number): boolean {
  if (itemId < 1300 || itemId > 1327) return false;

  ctx.clearRect(0, 0, 30, 30);

  // Pond Water (1300)
  if (itemId === POND_ITEM_IDS.POND_WATER) {
    px(ctx, 0, 0, 30, 30, '#0284c7');
    px(ctx, 0, 0, 30, 5, '#0ea5e9');
    px(ctx, 2, 2, 8, 2, '#bae6fd');
    px(ctx, 16, 1, 9, 2, '#e0f2fe');
    px(ctx, 0, 12, 30, 18, '#0369a1');
    px(ctx, 0, 22, 30, 8, '#075985');
    px(ctx, 4, 9, 7, 2, '#38bdf8');
    px(ctx, 18, 14, 8, 2, '#38bdf8');
    px(ctx, 7, 19, 6, 2, '#0ea5e9');
    px(ctx, 20, 24, 5, 2, '#0284c7');
    return true;
  }

  // Pond Rods (1301..1303)
  if (
    itemId === POND_ITEM_IDS.POND_ROD_BAMBOO ||
    itemId === POND_ITEM_IDS.POND_ROD_RIVERGLASS ||
    itemId === POND_ITEM_IDS.POND_ROD_PRISMATIC
  ) {
    const shaft =
      itemId === POND_ITEM_IDS.POND_ROD_BAMBOO
        ? '#d9a441'
        : itemId === POND_ITEM_IDS.POND_ROD_RIVERGLASS
          ? '#2dd4bf'
          : '#c084fc';
    const shade =
      itemId === POND_ITEM_IDS.POND_ROD_BAMBOO
        ? '#78350f'
        : itemId === POND_ITEM_IDS.POND_ROD_RIVERGLASS
          ? '#0f766e'
          : '#4c1d95';
    const accent =
      itemId === POND_ITEM_IDS.POND_ROD_BAMBOO
        ? '#fef08a'
        : itemId === POND_ITEM_IDS.POND_ROD_RIVERGLASS
          ? '#ccfbf1'
          : '#fde047';

    // Diagonal shaft
    for (let i = 0; i < 18; i++) {
      const x = 5 + i;
      const y = 24 - i;
      px(ctx, x, y, 3, 3, shade);
      px(ctx, x, y, 2, 2, shaft);
      if (i % 5 === 0) px(ctx, x, y, 2, 1, accent);
    }
    // Reel
    px(ctx, 6, 18, 6, 6, '#1e293b');
    px(ctx, 7, 19, 4, 4, accent);
    px(ctx, 8, 20, 2, 2, shade);
    // Fishing line & bobber
    px(ctx, 23, 7, 1, 12, '#e2e8f0');
    px(ctx, 21, 18, 5, 3, '#ef4444');
    px(ctx, 21, 21, 5, 2, '#f8fafc');
    px(ctx, 22, 19, 2, 1, '#fecaca');
    return true;
  }

  // Pond Watering Can (1304)
  if (itemId === POND_ITEM_IDS.POND_WATERING_CAN) {
    // Handle
    px(ctx, 18, 9, 6, 2, '#075985');
    px(ctx, 22, 11, 2, 8, '#075985');
    px(ctx, 18, 18, 6, 2, '#075985');
    // Body
    px(ctx, 8, 12, 12, 12, '#0369a1');
    px(ctx, 9, 13, 10, 10, '#0ea5e9');
    px(ctx, 10, 14, 4, 8, '#38bdf8');
    px(ctx, 10, 14, 2, 4, '#bae6fd');
    // Rim & top water
    px(ctx, 7, 10, 14, 3, '#075985');
    px(ctx, 9, 11, 10, 2, '#7dd3fc');
    // Spout
    px(ctx, 3, 14, 5, 2, '#0369a1');
    px(ctx, 2, 12, 3, 3, '#38bdf8');
    px(ctx, 1, 11, 2, 2, '#e0f2fe');
    return true;
  }

  // Bio-Catalyst (1305)
  if (itemId === POND_ITEM_IDS.BIO_CATALYST) {
    px(ctx, 10, 4, 10, 4, '#334155');
    px(ctx, 11, 5, 8, 2, '#94a3b8');
    px(ctx, 8, 8, 14, 17, '#0f172a');
    px(ctx, 9, 9, 12, 15, '#134e4a');
    px(ctx, 10, 11, 10, 12, '#14b8a6');
    px(ctx, 11, 13, 8, 8, '#5eead4');
    px(ctx, 13, 15, 4, 4, '#fde047');
    px(ctx, 14, 16, 2, 2, '#fef9c3');
    px(ctx, 11, 10, 2, 4, '#e0f2fe');
    px(ctx, 17, 11, 2, 2, '#cffafe');
    px(ctx, 10, 21, 2, 2, '#0f766e');
    px(ctx, 10, 25, 10, 2, '#334155');
    return true;
  }

  // Bio-Infuser Station (1306)
  if (itemId === POND_ITEM_IDS.BIO_INFUSER) {
    // Base pedestal
    px(ctx, 4, 22, 22, 6, '#1e293b');
    px(ctx, 5, 23, 20, 4, '#334155');
    // Glass bio-chamber
    px(ctx, 6, 7, 18, 16, '#0f172a');
    px(ctx, 7, 8, 16, 14, '#0f766e');
    px(ctx, 8, 10, 14, 11, '#14b8a6');
    px(ctx, 10, 12, 10, 7, '#67e8f9');
    px(ctx, 12, 13, 4, 4, '#e0f2fe');
    // Bubbles
    px(ctx, 16, 11, 2, 2, '#fef08a');
    px(ctx, 10, 17, 2, 2, '#cffafe');
    // Top cap
    px(ctx, 5, 4, 20, 4, '#1e293b');
    px(ctx, 7, 5, 16, 2, '#475569');
    px(ctx, 12, 2, 6, 3, '#2dd4bf');
    return true;
  }

  // Tackle Box Provider (1307) — walk-through red & brass chest
  if (itemId === POND_ITEM_IDS.TACKLE_BOX) {
    // Handle
    px(ctx, 10, 6, 10, 2, '#475569');
    px(ctx, 10, 8, 2, 3, '#475569');
    px(ctx, 18, 8, 2, 3, '#475569');
    // Lid
    px(ctx, 4, 10, 22, 7, '#7f1d1d');
    px(ctx, 5, 11, 20, 5, '#ef4444');
    px(ctx, 6, 12, 18, 2, '#f87171');
    // Base
    px(ctx, 4, 17, 22, 10, '#450a0a');
    px(ctx, 5, 18, 20, 8, '#b91c1c');
    px(ctx, 5, 22, 20, 4, '#991b1b');
    // Brass latch & trim
    px(ctx, 4, 16, 22, 2, '#f59e0b');
    px(ctx, 12, 15, 6, 5, '#fde68a');
    px(ctx, 13, 16, 4, 3, '#b45309');
    // Tiny lure sticker
    px(ctx, 7, 20, 3, 2, '#38bdf8');
    px(ctx, 20, 20, 3, 2, '#4ade80');
    return true;
  }

  // Aquarium Tank (1308)
  if (itemId === POND_ITEM_IDS.AQUARIUM_TANK) {
    px(ctx, 2, 4, 26, 3, '#1e293b');
    px(ctx, 3, 5, 24, 1, '#475569');
    px(ctx, 2, 24, 26, 4, '#1e293b');
    px(ctx, 3, 25, 24, 2, '#334155');
    // Glass interior
    px(ctx, 3, 7, 24, 17, '#0c4a6e');
    px(ctx, 4, 8, 22, 15, '#0284c7');
    px(ctx, 4, 19, 22, 4, '#0369a1');
    // Gravel & kelp
    px(ctx, 4, 21, 22, 2, '#78716c');
    px(ctx, 7, 15, 2, 6, '#22c55e');
    px(ctx, 21, 14, 2, 7, '#16a34a');
    // Specular shine
    px(ctx, 6, 9, 2, 8, '#bae6fd');
    px(ctx, 9, 9, 4, 1, '#e0f2fe');
    // Side glass borders
    px(ctx, 2, 7, 2, 17, '#334155');
    px(ctx, 26, 7, 2, 17, '#334155');
    return true;
  }

  // Glowing Lily Pad (1309)
  if (itemId === POND_ITEM_IDS.POND_LILY_PAD) {
    px(ctx, 4, 18, 22, 6, '#14532d');
    px(ctx, 6, 16, 18, 8, '#16a34a');
    px(ctx, 8, 17, 14, 5, '#22c55e');
    px(ctx, 9, 17, 6, 2, '#4ade80');
    // Notch
    px(ctx, 18, 18, 6, 3, '#0ea5e9');
    // Lotus bloom
    px(ctx, 10, 11, 8, 6, '#db2777');
    px(ctx, 11, 10, 6, 6, '#f472b6');
    px(ctx, 12, 11, 4, 4, '#fbcfe8');
    px(ctx, 13, 12, 2, 2, '#fde047');
    px(ctx, 8, 13, 2, 3, '#ec4899');
    px(ctx, 18, 13, 2, 3, '#ec4899');
    return true;
  }

  // Koi Paper Lantern (1310)
  if (itemId === POND_ITEM_IDS.KOI_LANTERN) {
    // Stand post
    px(ctx, 14, 20, 2, 8, '#451a03');
    px(ctx, 10, 26, 10, 2, '#78350f');
    // Hanging top cap
    px(ctx, 9, 4, 12, 3, '#451a03');
    px(ctx, 11, 2, 8, 2, '#92400e');
    // Paper body
    px(ctx, 7, 7, 16, 13, '#c2410c');
    px(ctx, 8, 8, 14, 11, '#fb923c');
    px(ctx, 10, 9, 10, 9, '#fef08a');
    px(ctx, 12, 11, 6, 5, '#fef9c3');
    // Ribs
    px(ctx, 7, 11, 16, 1, '#9a3412');
    px(ctx, 7, 15, 16, 1, '#9a3412');
    // Bottom rim
    px(ctx, 9, 19, 12, 2, '#451a03');
    return true;
  }

  // Mossy Stepping Stone (1311)
  if (itemId === POND_ITEM_IDS.POND_STEPPING_STONE) {
    px(ctx, 4, 20, 22, 6, '#334155');
    px(ctx, 5, 18, 20, 6, '#64748b');
    px(ctx, 7, 17, 16, 5, '#94a3b8');
    px(ctx, 9, 18, 10, 2, '#cbd5e1');
    // Moss tufts
    px(ctx, 6, 18, 5, 2, '#22c55e');
    px(ctx, 18, 19, 5, 2, '#4ade80');
    px(ctx, 11, 22, 4, 2, '#16a34a');
    px(ctx, 7, 23, 3, 2, '#1e293b');
    px(ctx, 16, 23, 4, 2, '#1e293b');
    px(ctx, 13, 18, 2, 1, '#e2e8f0');
    return true;
  }

  // 6 Baits (1312..1317)
  if (itemId >= POND_ITEM_IDS.BAIT_WORM_GRUB && itemId <= POND_ITEM_IDS.BAIT_PRISMATIC_LURE) {
    const idx = itemId - POND_ITEM_IDS.BAIT_WORM_GRUB;
    const primary = ['#d97706', '#22c55e', '#38bdf8', '#fb7185', '#f59e0b', '#c084fc'][idx];
    const secondary = ['#78350f', '#14532d', '#0369a1', '#9f1239', '#78350f', '#5b21b6'][idx];
    const accent = ['#fef3c7', '#bbf7d0', '#e0f2fe', '#ffe4e6', '#fde68a', '#fde047'][idx];

    // Hook curve
    px(ctx, 19, 5, 2, 10, '#cbd5e1');
    px(ctx, 19, 5, 1, 8, '#f8fafc');
    px(ctx, 14, 15, 7, 2, '#94a3b8');
    // Bait body
    px(ctx, 7, 11, 13, 11, secondary);
    px(ctx, 8, 12, 11, 9, primary);
    px(ctx, 10, 14, 5, 4, accent);
    px(ctx, 15, 16, 2, 2, accent);
    px(ctx, 9, 19, 3, 2, secondary);
    px(ctx, 12, 12, 3, 2, accent);
    px(ctx, 6, 14, 2, 5, secondary);
    return true;
  }

  // 10 Pond Fish (1318..1327)
  const fish = POND_FISH_SPECS.find((f) => f.itemId === itemId);
  if (fish) {
    // Tail fin
    px(ctx, 3, 10, 4, 10, fish.secondaryHex);
    px(ctx, 4, 11, 3, 8, fish.primaryHex);
    // Main body outline + fill
    px(ctx, 7, 9, 16, 12, fish.secondaryHex);
    px(ctx, 8, 10, 14, 10, fish.primaryHex);
    px(ctx, 10, 11, 10, 4, fish.accentHex);
    // Dorsal & bottom fin
    px(ctx, 11, 6, 6, 3, fish.secondaryHex);
    px(ctx, 12, 7, 4, 2, fish.accentHex);
    px(ctx, 12, 21, 5, 2, fish.secondaryHex);
    // Snout
    px(ctx, 23, 11, 3, 8, fish.secondaryHex);
    px(ctx, 23, 12, 2, 6, fish.primaryHex);
    // Eye
    px(ctx, 20, 12, 3, 3, '#0f172a');
    px(ctx, 21, 12, 1, 1, '#ffffff');
    // Side fin stripe
    px(ctx, 12, 15, 5, 2, fish.accentHex);
    return true;
  }

  return false;
}
