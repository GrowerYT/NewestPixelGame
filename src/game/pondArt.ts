import { POND_ITEM_IDS } from './pondCatalog.ts';

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function applySelectivePondOutline30(
  ctx: CanvasRenderingContext2D,
  outlineRgb: [number, number, number] = [21, 27, 38]
) {
  if (typeof ctx.getImageData !== 'function') return;
  const img = ctx.getImageData(0, 0, 30, 30);
  const src = new Uint8ClampedArray(img.data);
  const dst = img.data;
  for (let y = 0; y < 30; y++) {
    for (let x = 0; x < 30; x++) {
      const i = (y * 30 + x) * 4;
      if (src[i + 3] > 32) continue;
      const n =
        (y > 0 && src[((y - 1) * 30 + x) * 4 + 3] > 180) ||
        (y < 29 && src[((y + 1) * 30 + x) * 4 + 3] > 180) ||
        (x > 0 && src[(y * 30 + (x - 1)) * 4 + 3] > 180) ||
        (x < 29 && src[(y * 30 + (x + 1)) * 4 + 3] > 180);
      if (n) {
        dst[i] = outlineRgb[0];
        dst[i + 1] = outlineRgb[1];
        dst[i + 2] = outlineRgb[2];
        dst[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

function drawGlossyEye30(ctx: CanvasRenderingContext2D, x: number, y: number, iris = '#fef08a') {
  px(ctx, x, y, 3, 3, iris);
  px(ctx, x + 1, y + 1, 2, 2, '#0b1220');
  px(ctx, x + 1, y, 1, 1, '#ffffff');
}

function drawScaleShimmer30(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  hi: string,
  sh: string
) {
  for (let py = y; py < y + h; py++) {
    for (let rx = x; rx < x + w; rx++) {
      const phase = (rx + py * 2) % 4;
      if (phase === 0) px(ctx, rx, py, 1, 1, hi);
      else if (phase === 2 && (py - y) % 2 === 1) px(ctx, rx, py, 1, 1, sh);
    }
  }
}

/**
 * Distinct 2.5D Ready-to-Harvest Tackle Box sprite: hinged top lid flipped open,
 * dual cantilevered brass arms extended, multi-tier organizer trays exposed with
 * bright red/white bobbers, spinner lures, and coiled cyan line.
 */
export function drawTackleBoxOpen30(ctx: CanvasRenderingContext2D): void {
  ctx.clearRect(0, 0, 30, 30);

  // 1. Ground shadow & protective feet
  px(ctx, 3, 27, 24, 2, '#0b0c10');
  px(ctx, 4, 26, 3, 2, '#0f172a');
  px(ctx, 23, 26, 3, 2, '#0f172a');

  // 2. Tilted Open Rear Lid (y=2..9)
  px(ctx, 5, 2, 20, 7, '#7f1d1d'); // Interior crimson shell
  px(ctx, 6, 3, 18, 5, '#450a0a'); // Recessed lid pocket
  px(ctx, 5, 2, 20, 1, '#fca5a5'); // Specular upper edge
  // Lid organizer compartments & stowed spools
  px(ctx, 7, 4, 4, 3, '#38bdf8');
  px(ctx, 12, 4, 5, 3, '#fde047');
  px(ctx, 18, 4, 5, 3, '#ef4444');
  px(ctx, 20, 4, 3, 2, '#ffffff');
  // Rear handle silhouette behind open lid
  px(ctx, 11, 1, 8, 1, '#94a3b8');

  // 3. Deployed Cantilever Side Trays (mid tier y=8..15)
  px(ctx, 2, 9, 26, 6, '#1e293b'); // Dark tray outer housing
  px(ctx, 3, 10, 24, 4, '#334155'); // Metallic divider tray floor
  // Left brass scissor hinge
  px(ctx, 3, 13, 2, 5, '#d97706');
  px(ctx, 4, 14, 1, 2, '#fde68a');
  // Right brass scissor hinge
  px(ctx, 25, 13, 2, 5, '#b45309');
  px(ctx, 25, 14, 1, 2, '#fde68a');

  // Exposed tackle inside open tray
  px(ctx, 5, 10, 3, 2, '#ef4444'); // Red bobber top
  px(ctx, 5, 12, 3, 2, '#ffffff'); // White bobber bottom
  px(ctx, 10, 10, 3, 3, '#fbbf24'); // Gold spoon lure
  px(ctx, 11, 11, 1, 1, '#ffffff'); // Specular glint
  px(ctx, 15, 10, 4, 3, '#34d399'); // Emerald glowing jig
  px(ctx, 16, 11, 2, 1, '#a7f3d0');
  px(ctx, 21, 10, 4, 3, '#38bdf8'); // Neon cyan line spool
  px(ctx, 22, 11, 2, 1, '#e0f2fe');

  // 4. Lower Storage Tub (y=16..26) with opened unlatched clasp
  px(ctx, 4, 16, 2, 10, '#450a0a');
  px(ctx, 6, 16, 20, 10, '#991b1b');
  px(ctx, 6, 17, 19, 8, '#b91c1c');
  px(ctx, 6, 19, 19, 1, '#ef4444');
  px(ctx, 6, 23, 19, 1, '#7f1d1d');
  // Brass corner brackets
  px(ctx, 4, 23, 3, 3, '#b45309');
  px(ctx, 5, 24, 1, 1, '#fde047');
  px(ctx, 23, 23, 3, 3, '#92400e');
  px(ctx, 24, 24, 1, 1, '#fef08a');
  // Open draw latch hanging down
  px(ctx, 13, 17, 4, 3, '#f59e0b');
  px(ctx, 14, 18, 2, 2, '#fde68a');

  applySelectivePondOutline30(ctx);
}

/**
 * Crisp 30x30 procedural pixel art renderer for all Pond & Fishing Core items (1300..1328).
 * Returns true if the itemId was rendered.
 */
export function drawPondItem30(ctx: CanvasRenderingContext2D, itemId: number): boolean {
  if (itemId < 1300 || itemId > 1328) return false;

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

  // -------------------------------------------------------------------------
  // 3 Distinct Pond Rods (1301..1303)
  // -------------------------------------------------------------------------
  if (itemId === POND_ITEM_IDS.POND_ROD_BAMBOO) {
    // Segmented Bamboo blank
    for (let i = 0; i < 20; i++) {
      const x = 4 + i;
      const y = 25 - i;
      px(ctx, x, y, 3, 2, '#78350f');
      px(ctx, x, y, 2, 2, i % 5 === 0 ? '#a16207' : '#d9a441');
      if (i % 5 === 2) px(ctx, x, y, 1, 1, '#fef08a');
    }
    // Cross-lashed twine grip
    px(ctx, 4, 22, 4, 4, '#92400e');
    px(ctx, 5, 21, 2, 1, '#fde68a');
    // Bronze reel
    px(ctx, 7, 19, 5, 5, '#78350f');
    px(ctx, 8, 20, 3, 3, '#d97706');
    px(ctx, 9, 21, 1, 1, '#fef3c7');
    // Braided line & cork-crimson float
    px(ctx, 24, 6, 1, 12, '#e2e8f0');
    px(ctx, 22, 18, 5, 3, '#dc2626');
    px(ctx, 23, 18, 2, 1, '#fca5a5');
    px(ctx, 22, 21, 5, 2, '#d6a165');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.POND_ROD_RIVERGLASS) {
    // Translucent sea-glass teal tapered blank
    for (let i = 0; i < 21; i++) {
      const x = 4 + i;
      const y = 25 - i;
      px(ctx, x, y, 3, 2, '#0f766e');
      px(ctx, x, y, 2, 1, '#2dd4bf');
      if (i % 3 === 0) px(ctx, x, y, 1, 1, '#ccfbf1');
    }
    // Dark slate grip & silver reel
    px(ctx, 4, 22, 4, 4, '#1e293b');
    px(ctx, 7, 18, 6, 6, '#475569');
    px(ctx, 8, 19, 4, 4, '#cbd5e1');
    px(ctx, 9, 20, 2, 2, '#06b6d4');
    // Line & glowing aqua teardrop float
    px(ctx, 25, 5, 1, 12, '#bae6fd');
    px(ctx, 24, 17, 3, 2, '#67e8f9');
    px(ctx, 23, 19, 5, 3, '#0284c7');
    px(ctx, 24, 20, 2, 1, '#e0f2fe');
    px(ctx, 24, 22, 3, 2, '#0f766e');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.POND_ROD_PRISMATIC) {
    // Ornate indigo-violet master blank with gilded ferrule collars
    for (let i = 0; i < 21; i++) {
      const x = 4 + i;
      const y = 25 - i;
      const isCollar = i === 4 || i === 10 || i === 16;
      px(ctx, x, y, 3, 2, isCollar ? '#b45309' : '#312e81');
      px(ctx, x, y, 2, 1, isCollar ? '#fde047' : '#c084fc');
      if (i % 4 === 1) px(ctx, x, y, 1, 1, '#67e8f9');
    }
    // Starlight tip ferrule
    px(ctx, 24, 4, 3, 3, '#fde047');
    px(ctx, 25, 5, 1, 1, '#ffffff');
    // Crystal prism reel
    px(ctx, 7, 18, 6, 6, '#4c1d95');
    px(ctx, 8, 19, 4, 4, '#e879f9');
    px(ctx, 9, 20, 2, 2, '#fde047');
    // Golden thread line & winged prism float
    px(ctx, 25, 7, 1, 10, '#fef08a');
    px(ctx, 22, 18, 7, 2, '#fde047');
    px(ctx, 24, 17, 3, 6, '#a855f7');
    px(ctx, 25, 19, 1, 2, '#67e8f9');
    applySelectivePondOutline30(ctx);
    return true;
  }

  // Pond Watering Can (1304)
  if (itemId === POND_ITEM_IDS.POND_WATERING_CAN) {
    px(ctx, 18, 9, 6, 2, '#075985');
    px(ctx, 22, 11, 2, 8, '#075985');
    px(ctx, 18, 18, 6, 2, '#075985');
    px(ctx, 8, 12, 12, 12, '#0369a1');
    px(ctx, 9, 13, 10, 10, '#0ea5e9');
    px(ctx, 10, 14, 4, 8, '#38bdf8');
    px(ctx, 10, 14, 2, 4, '#bae6fd');
    px(ctx, 7, 10, 14, 3, '#075985');
    px(ctx, 9, 11, 10, 2, '#7dd3fc');
    px(ctx, 3, 14, 5, 2, '#0369a1');
    px(ctx, 2, 12, 3, 3, '#38bdf8');
    px(ctx, 1, 11, 2, 2, '#e0f2fe');
    applySelectivePondOutline30(ctx);
    return true;
  }

  // Bio-Crystal (1305) — Redesigned glowing crystal cluster
  if (itemId === POND_ITEM_IDS.BIO_CATALYST) {
    // Mineral base
    px(ctx, 6, 21, 18, 6, '#1e293b');
    px(ctx, 8, 22, 14, 4, '#334155');
    px(ctx, 10, 23, 8, 2, '#475569');
    // Left crystal spire
    px(ctx, 6, 14, 6, 9, '#0f766e');
    px(ctx, 7, 12, 4, 10, '#14b8a6');
    px(ctx, 8, 13, 2, 6, '#5eead4');
    px(ctx, 8, 12, 1, 2, '#ccfbf1');
    // Right crystal spire
    px(ctx, 18, 12, 6, 11, '#0369a1');
    px(ctx, 19, 10, 4, 12, '#0ea5e9');
    px(ctx, 20, 11, 2, 7, '#7dd3fc');
    px(ctx, 20, 10, 1, 2, '#e0f2fe');
    // Center tall prism spire
    px(ctx, 11, 6, 8, 17, '#0f766e');
    px(ctx, 12, 4, 6, 18, '#2dd4bf');
    px(ctx, 13, 5, 3, 14, '#99f6e4');
    px(ctx, 14, 3, 2, 3, '#f0fdfa');
    // Glowing golden-white energy core
    px(ctx, 13, 12, 4, 4, '#fde047');
    px(ctx, 14, 13, 2, 2, '#ffffff');
    // Floating sparkle motes
    px(ctx, 5, 8, 2, 2, '#99f6e4');
    px(ctx, 23, 6, 2, 2, '#fde68a');
    applySelectivePondOutline30(ctx);
    return true;
  }

  // Bio-Infuser Station (1306) — Redesigned 2.5D Alchemical Bio-Refinery Apparatus
  if (itemId === POND_ITEM_IDS.BIO_INFUSER) {
    // 1. Foundation & Heavy Obsidian/Slate Plinth (y=22..28)
    px(ctx, 3, 27, 24, 2, '#050b14'); // Ground shadow
    px(ctx, 3, 25, 24, 2, '#0f172a'); // Lower plinth base
    px(ctx, 4, 25, 22, 1, '#334155'); // Lower plinth top bevel
    px(ctx, 5, 22, 20, 3, '#1e293b'); // Upper pedestal core
    px(ctx, 6, 22, 18, 1, '#475569'); // Pedestal top rim highlight

    // Polished brass corner brackets & rivets
    px(ctx, 4, 23, 3, 4, '#b45309');
    px(ctx, 5, 24, 1, 1, '#fde047'); // Left rivet
    px(ctx, 23, 23, 3, 4, '#92400e');
    px(ctx, 24, 24, 1, 1, '#fef08a'); // Right rivet

    // Center brass relief plate with pressure dial/port
    px(ctx, 12, 23, 6, 3, '#78350f');
    px(ctx, 13, 23, 4, 1, '#d97706');
    px(ctx, 14, 24, 2, 2, '#fef08a');
    px(ctx, 14, 24, 1, 1, '#dc2626'); // Pressure gauge needle

    // 2. Dual Structural Copper Pylons & Conduits (Left & Right)
    // Left Pylon (x=4..7)
    px(ctx, 4, 9, 3, 13, '#78350f');
    px(ctx, 5, 9, 1, 13, '#f59e0b'); // Polished copper highlight
    px(ctx, 5, 11, 1, 1, '#fef08a'); // Rivet stud
    px(ctx, 5, 17, 1, 1, '#fef08a'); // Rivet stud
    px(ctx, 6, 19, 2, 2, '#d97706'); // Intake elbow
    // Right Pylon (x=23..26)
    px(ctx, 23, 9, 3, 13, '#78350f');
    px(ctx, 23, 9, 1, 13, '#d97706'); // Shadowed copper
    px(ctx, 24, 11, 1, 1, '#fef08a'); // Rivet stud
    px(ctx, 24, 17, 1, 1, '#fef08a'); // Rivet stud
    px(ctx, 22, 19, 2, 2, '#b45309'); // Exhaust valve

    // 3. Cylindrical Glass Retort with Bioluminescent Plasma (x=7..22, y=8..21)
    px(ctx, 7, 9, 16, 13, '#042f2e'); // Deep reaction chamber background
    // Bioluminescent plasma fluid core
    px(ctx, 8, 12, 14, 9, '#0f766e');
    px(ctx, 9, 13, 12, 7, '#0d9488');
    px(ctx, 11, 14, 8, 5, '#14b8a6');
    px(ctx, 12, 15, 6, 3, '#2dd4bf');
    px(ctx, 13, 16, 4, 2, '#5eead4');
    px(ctx, 14, 16, 2, 1, '#ffffff'); // Pure luminous core glint
    // Bubbling catalytic effervescence motes
    px(ctx, 10, 18, 1, 1, '#ccfbf1');
    px(ctx, 18, 17, 1, 1, '#99f6e4');
    px(ctx, 16, 13, 1, 1, '#ffffff');
    px(ctx, 11, 13, 1, 1, '#5eead4');
    px(ctx, 13, 11, 4, 1, '#a7f3d0'); // Meniscus surface glow

    // Cylindrical curved glass highlights
    px(ctx, 8, 9, 1, 12, '#99f6e4'); // Left glass rim specular
    px(ctx, 8, 9, 14, 1, '#67e8f9'); // Top glass curvature rim
    px(ctx, 21, 9, 1, 12, '#0e7490'); // Right glass edge rim
    px(ctx, 10, 10, 2, 3, '#e0f2fe'); // Diagonal glass sheen

    // 4. Top Condenser & Catalytic Focal Crown (y=1..8)
    // Brass condenser manifold collar
    px(ctx, 6, 7, 18, 2, '#78350f');
    px(ctx, 7, 7, 16, 1, '#f59e0b');
    px(ctx, 8, 6, 14, 2, '#b45309');
    px(ctx, 10, 7, 1, 2, '#451a03'); // Cooling vent
    px(ctx, 15, 7, 1, 2, '#451a03'); // Cooling vent
    px(ctx, 19, 7, 1, 2, '#451a03'); // Cooling vent

    // Stepped condenser dome
    px(ctx, 9, 4, 12, 3, '#92400e');
    px(ctx, 10, 4, 10, 1, '#fde047');

    // Catalytic Bio-Crystal Spire Crown
    px(ctx, 13, 3, 4, 2, '#d97706');
    px(ctx, 13, 1, 4, 3, '#14b8a6');
    px(ctx, 14, 1, 2, 2, '#5eead4');
    px(ctx, 14, 1, 1, 1, '#ffffff');
    px(ctx, 13, 3, 4, 1, '#0f766e');

    // Induction coil tube looping down left
    px(ctx, 6, 5, 3, 2, '#d97706');
    px(ctx, 5, 6, 2, 3, '#f59e0b');

    applySelectivePondOutline30(ctx);
    return true;
  }

  // Tackle Box Provider (1307) — Redesigned 2.5D Cantilevered Angler Chest
  if (itemId === POND_ITEM_IDS.TACKLE_BOX) {
    // 1. Ground Shadow & Vulcanized Base Bumpers (y=26..28)
    px(ctx, 4, 27, 22, 2, '#0b0c10'); // Ground shadow
    px(ctx, 4, 26, 3, 2, '#0f172a'); // Left protective foot
    px(ctx, 23, 26, 3, 2, '#0f172a'); // Right protective foot
    px(ctx, 13, 26, 4, 2, '#1e293b'); // Center support foot

    // 2. Main Deep Storage Tub (y=16..26)
    px(ctx, 4, 16, 2, 10, '#450a0a'); // 2.5D left shadow edge
    px(ctx, 6, 16, 20, 10, '#991b1b'); // Front vermilion casing
    px(ctx, 6, 17, 19, 8, '#b91c1c'); // Front face midtone

    // Molded horizontal structural ribs
    px(ctx, 6, 18, 19, 1, '#ef4444');
    px(ctx, 6, 19, 19, 1, '#7f1d1d');
    px(ctx, 6, 22, 19, 1, '#ef4444');
    px(ctx, 6, 23, 19, 1, '#7f1d1d');

    // Reinforced brass corner brackets with micro-rivets
    px(ctx, 4, 23, 3, 3, '#b45309');
    px(ctx, 5, 24, 1, 1, '#fde047'); // Left rivet
    px(ctx, 23, 23, 3, 3, '#92400e');
    px(ctx, 24, 24, 1, 1, '#fef08a'); // Right rivet

    // 3. Cantilever Tray Seam & Heavy-Duty Draw Latch (y=14..18)
    px(ctx, 4, 15, 22, 1, '#1e293b'); // Gasket line
    // Center brass draw latch
    px(ctx, 12, 14, 6, 4, '#78350f');
    px(ctx, 13, 14, 4, 3, '#f59e0b');
    px(ctx, 14, 15, 2, 2, '#fde68a'); // Chrome toggle
    px(ctx, 14, 16, 2, 1, '#451a03'); // Keyhole slot
    // Flanking clasp catches
    px(ctx, 8, 15, 2, 2, '#b45309');
    px(ctx, 8, 15, 1, 1, '#fde047');
    px(ctx, 20, 15, 2, 2, '#b45309');
    px(ctx, 21, 15, 1, 1, '#fde047');

    // 4. Upper Cantilever Lid with Inset Organizer Tray (y=8..15)
    px(ctx, 4, 9, 2, 6, '#7f1d1d'); // Lid left shadow
    px(ctx, 6, 9, 20, 6, '#dc2626'); // Lid front vermilion
    px(ctx, 5, 8, 20, 1, '#f87171'); // Lid top rim highlight
    px(ctx, 6, 9, 18, 1, '#fca5a5'); // Specular rim reflection
    // Brass scissor hinges on outer flanks
    px(ctx, 4, 11, 2, 3, '#d97706');
    px(ctx, 24, 11, 2, 3, '#d97706');

    // Inset smoked tackle organizer window
    px(ctx, 8, 10, 14, 3, '#180e14');
    px(ctx, 9, 10, 12, 1, '#475569'); // Smoked acrylic rim
    // Miniature tackle items visible inside
    // Red & white spherical cork bobber
    px(ctx, 10, 11, 2, 1, '#ef4444');
    px(ctx, 10, 12, 2, 1, '#ffffff');
    // Golden spinner lure blade
    px(ctx, 14, 11, 2, 2, '#fde047');
    px(ctx, 15, 11, 1, 1, '#ffffff');
    // Coiled cyan monofilament line
    px(ctx, 18, 11, 3, 2, '#38bdf8');
    px(ctx, 19, 11, 1, 1, '#e0f2fe');

    // 5. Chrome / Heavy-Duty Folding Carry Handle (y=3..8)
    px(ctx, 10, 7, 10, 2, '#450a0a'); // Recessed handle pocket
    // Steel pivot brackets
    px(ctx, 9, 6, 2, 3, '#94a3b8');
    px(ctx, 9, 7, 1, 1, '#f8fafc');
    px(ctx, 19, 6, 2, 3, '#64748b');
    px(ctx, 20, 7, 1, 1, '#f8fafc');
    // Arched carry handle
    px(ctx, 10, 4, 2, 3, '#cbd5e1');
    px(ctx, 18, 4, 2, 3, '#94a3b8');
    px(ctx, 10, 3, 10, 2, '#334155');
    px(ctx, 12, 3, 6, 2, '#0f172a'); // Ergonomic rubber hand-grip
    px(ctx, 11, 3, 8, 1, '#94a3b8'); // Handle highlight

    applySelectivePondOutline30(ctx);
    return true;
  }

  // Aquarium Tank (1308)
  if (itemId === POND_ITEM_IDS.AQUARIUM_TANK) {
    px(ctx, 2, 4, 26, 3, '#1e293b');
    px(ctx, 3, 5, 24, 1, '#475569');
    px(ctx, 2, 24, 26, 4, '#1e293b');
    px(ctx, 3, 25, 24, 2, '#334155');
    px(ctx, 3, 7, 24, 17, '#0c4a6e');
    px(ctx, 4, 8, 22, 15, '#0284c7');
    px(ctx, 4, 19, 22, 4, '#0369a1');
    px(ctx, 4, 21, 22, 2, '#78716c');
    px(ctx, 7, 15, 2, 6, '#22c55e');
    px(ctx, 21, 14, 2, 7, '#16a34a');
    px(ctx, 6, 9, 2, 8, '#bae6fd');
    px(ctx, 9, 9, 4, 1, '#e0f2fe');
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
    px(ctx, 18, 18, 6, 3, '#0ea5e9');
    px(ctx, 10, 11, 8, 6, '#db2777');
    px(ctx, 11, 10, 6, 6, '#f472b6');
    px(ctx, 12, 11, 4, 4, '#fbcfe8');
    px(ctx, 13, 12, 2, 2, '#fde047');
    px(ctx, 8, 13, 2, 3, '#ec4899');
    px(ctx, 18, 13, 2, 3, '#ec4899');
    applySelectivePondOutline30(ctx);
    return true;
  }

  // Koi Paper Lantern (1310)
  if (itemId === POND_ITEM_IDS.KOI_LANTERN) {
    px(ctx, 14, 20, 2, 8, '#451a03');
    px(ctx, 10, 26, 10, 2, '#78350f');
    px(ctx, 9, 4, 12, 3, '#451a03');
    px(ctx, 11, 2, 8, 2, '#92400e');
    px(ctx, 7, 7, 16, 13, '#c2410c');
    px(ctx, 8, 8, 14, 11, '#fb923c');
    px(ctx, 10, 9, 10, 9, '#fef08a');
    px(ctx, 12, 11, 6, 5, '#fef9c3');
    px(ctx, 7, 11, 16, 1, '#9a3412');
    px(ctx, 7, 15, 16, 1, '#9a3412');
    px(ctx, 9, 19, 12, 2, '#451a03');
    applySelectivePondOutline30(ctx);
    return true;
  }

  // Mossy Stepping Stone (1311)
  if (itemId === POND_ITEM_IDS.POND_STEPPING_STONE) {
    px(ctx, 4, 20, 22, 6, '#334155');
    px(ctx, 5, 18, 20, 6, '#64748b');
    px(ctx, 7, 17, 16, 5, '#94a3b8');
    px(ctx, 9, 18, 10, 2, '#cbd5e1');
    px(ctx, 6, 18, 5, 2, '#22c55e');
    px(ctx, 18, 19, 5, 2, '#4ade80');
    px(ctx, 11, 22, 4, 2, '#16a34a');
    px(ctx, 7, 23, 3, 2, '#1e293b');
    px(ctx, 16, 23, 4, 2, '#1e293b');
    px(ctx, 13, 18, 2, 1, '#e2e8f0');
    applySelectivePondOutline30(ctx);
    return true;
  }

  // Fishing Station Workbench (1328)
  if (itemId === POND_ITEM_IDS.FISHING_STATION) {
    // Back pegboard / rod rack holding vertical blanks
    px(ctx, 4, 3, 4, 15, '#451a03');
    px(ctx, 5, 4, 2, 13, '#78350f');
    px(ctx, 6, 2, 1, 14, '#d9a441'); // bamboo rod blank
    px(ctx, 8, 3, 1, 13, '#2dd4bf'); // riverglass rod blank
    // Timber legs
    px(ctx, 4, 19, 3, 8, '#451a03');
    px(ctx, 23, 19, 3, 8, '#451a03');
    // Lower sea-glass storage shelf
    px(ctx, 7, 22, 16, 3, '#1e293b');
    px(ctx, 8, 23, 14, 1, '#0284c7');
    // Main workbench tabletop
    px(ctx, 3, 15, 24, 5, '#78350f');
    px(ctx, 4, 16, 22, 3, '#b45309');
    px(ctx, 4, 15, 22, 1, '#d9a441');
    // Brass clamping vise on left
    px(ctx, 10, 12, 5, 4, '#b45309');
    px(ctx, 11, 11, 3, 2, '#fde047');
    px(ctx, 12, 13, 1, 2, '#451a03');
    // Line spool winder on center-right
    px(ctx, 17, 10, 4, 6, '#334155');
    px(ctx, 18, 11, 2, 4, '#38bdf8');
    px(ctx, 19, 12, 1, 1, '#e0f2fe');
    // Bio-Crystal lamp post on right
    px(ctx, 23, 6, 2, 10, '#334155');
    px(ctx, 21, 5, 5, 5, '#0f766e');
    px(ctx, 22, 6, 3, 3, '#5eead4');
    px(ctx, 23, 7, 1, 1, '#fef08a');
    applySelectivePondOutline30(ctx);
    return true;
  }

  // -------------------------------------------------------------------------
  // 6 Distinct Pond Baits (1312..1317)
  // -------------------------------------------------------------------------
  if (itemId === POND_ITEM_IDS.BAIT_WORM_GRUB) {
    // Barbed steel hook
    px(ctx, 20, 4, 2, 12, '#cbd5e1');
    px(ctx, 20, 4, 1, 10, '#ffffff');
    px(ctx, 14, 16, 8, 2, '#94a3b8');
    // Plump segmented C-curled grub
    px(ctx, 8, 10, 11, 4, '#d97706');
    px(ctx, 7, 13, 12, 5, '#f59e0b');
    px(ctx, 8, 17, 10, 4, '#b45309');
    for (const sx of [10, 13, 16]) {
      px(ctx, sx, 11, 1, 8, '#78350f');
      px(ctx, sx + 1, 12, 1, 3, '#fef3c7');
    }
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.BAIT_MOSS_CRUMB) {
    // Bronze hook shank & curved bend
    px(ctx, 19, 4, 2, 11, '#d97706');
    px(ctx, 14, 15, 7, 2, '#b45309');
    // Hook eyelet loop at top
    px(ctx, 18, 2, 4, 2, '#fde68a');
    px(ctx, 19, 3, 2, 1, '#78350f');
    // Barbed hook point
    px(ctx, 13, 13, 2, 3, '#f59e0b');
    px(ctx, 13, 12, 1, 1, '#fef08a');
    // Layered emerald moss dough cluster
    px(ctx, 7, 11, 14, 10, '#14532d');
    px(ctx, 8, 10, 12, 10, '#16a34a');
    px(ctx, 9, 12, 8, 6, '#4ade80');
    px(ctx, 10, 12, 3, 2, '#bbf7d0');
    px(ctx, 12, 14, 2, 2, '#86efac');
    px(ctx, 16, 15, 2, 2, '#bbf7d0');
    px(ctx, 8, 16, 2, 2, '#166534');
    px(ctx, 13, 19, 3, 2, '#15803d');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.BAIT_DEWDROP_PELLET) {
    // Silver hook shank & bend
    px(ctx, 19, 4, 2, 10, '#e2e8f0');
    px(ctx, 14, 14, 7, 2, '#94a3b8');
    // Hook eyelet loop at top
    px(ctx, 18, 2, 4, 2, '#f8fafc');
    px(ctx, 19, 3, 2, 1, '#64748b');
    // Barbed hook tip
    px(ctx, 13, 12, 2, 3, '#cbd5e1');
    px(ctx, 13, 11, 1, 1, '#ffffff');
    // Translucent faceted aqua sphere with golden core
    px(ctx, 9, 10, 11, 11, '#0284c7');
    px(ctx, 8, 12, 13, 7, '#0ea5e9');
    px(ctx, 10, 11, 9, 8, '#38bdf8');
    px(ctx, 12, 13, 5, 5, '#fde047');
    px(ctx, 13, 14, 2, 2, '#fef9c3');
    px(ctx, 10, 11, 3, 2, '#e0f2fe');
    px(ctx, 11, 11, 2, 2, '#ffffff'); // Glint
    px(ctx, 11, 19, 7, 2, '#0369a1'); // Sphere bottom shadow
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.BAIT_RIVER_SHRIMP) {
    // Hook shank & swept antennae
    px(ctx, 20, 4, 2, 9, '#cbd5e1');
    px(ctx, 20, 10, 4, 1, '#fda4af');
    px(ctx, 18, 9, 4, 1, '#fda4af');
    // Curved coral prawn body segments
    px(ctx, 11, 10, 9, 5, '#fb7185');
    px(ctx, 8, 13, 9, 5, '#f43f5e');
    px(ctx, 7, 17, 7, 4, '#e11d48');
    px(ctx, 12, 11, 5, 2, '#ffe4e6');
    px(ctx, 9, 14, 5, 2, '#fecdd3');
    // Tail fan
    px(ctx, 4, 19, 4, 4, '#be123c');
    px(ctx, 5, 20, 2, 2, '#fda4af');
    // Bead eye
    px(ctx, 17, 11, 2, 2, '#0f172a');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.BAIT_HEAVY_CHUM) {
    // Heavy forged trophy hook
    px(ctx, 20, 3, 3, 13, '#475569');
    px(ctx, 21, 4, 1, 10, '#cbd5e1');
    px(ctx, 13, 16, 10, 3, '#334155');
    // Hook eyelet
    px(ctx, 19, 1, 5, 3, '#94a3b8');
    px(ctx, 20, 2, 3, 1, '#1e293b');
    // Barbed point
    px(ctx, 11, 14, 3, 3, '#94a3b8');
    px(ctx, 11, 13, 2, 1, '#f1f5f9');
    // Marbled meaty chunk lashed with twine
    px(ctx, 6, 10, 15, 11, '#7f1d1d');
    px(ctx, 7, 11, 13, 9, '#b91c1c');
    px(ctx, 9, 12, 5, 3, '#fca5a5');
    px(ctx, 8, 14, 3, 2, '#fecaca');
    px(ctx, 13, 16, 4, 3, '#f59e0b');
    px(ctx, 10, 10, 2, 11, '#fde68a'); // twine wrap
    px(ctx, 15, 10, 2, 11, '#fde68a');
    px(ctx, 9, 8, 3, 3, '#fef08a'); // twine knot
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.BAIT_PRISMATIC_LURE) {
    // Gold split-ring & treble hook
    px(ctx, 19, 4, 3, 3, '#fde047');
    px(ctx, 19, 7, 2, 7, '#cbd5e1');
    px(ctx, 11, 21, 5, 3, '#e2e8f0');
    // Faceted iridescent spoon/spinner body
    px(ctx, 10, 9, 10, 12, '#4c1d95');
    px(ctx, 11, 10, 8, 10, '#a855f7');
    px(ctx, 12, 11, 4, 5, '#67e8f9');
    px(ctx, 15, 14, 3, 4, '#fde047');
    px(ctx, 12, 11, 2, 2, '#ffffff');
    // Red strike feather tassel
    px(ctx, 6, 17, 5, 4, '#ef4444');
    px(ctx, 5, 19, 3, 2, '#fca5a5');
    applySelectivePondOutline30(ctx);
    return true;
  }

  // -------------------------------------------------------------------------
  // 10 Species-Accurate Pond Fish (1318..1327)
  // -------------------------------------------------------------------------
  if (itemId === POND_ITEM_IDS.FISH_SUNLEAF_MINNOW) {
    // Slender golden minnow
    px(ctx, 2, 11, 4, 8, '#d97706');
    px(ctx, 3, 12, 3, 6, '#fbbf24');
    px(ctx, 6, 11, 17, 8, '#d97706');
    px(ctx, 7, 12, 15, 6, '#fbbf24');
    px(ctx, 8, 15, 13, 2, '#fef3c7');
    px(ctx, 12, 9, 5, 2, '#fde047');
    px(ctx, 23, 12, 3, 6, '#fbbf24');
    drawScaleShimmer30(ctx, 8, 12, 11, 4, '#fef3c7', '#b45309');
    drawGlossyEye30(ctx, 20, 13, '#fef9c3');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.FISH_MOSS_LOACH) {
    // Elongated sinuous mossy loach with snout barbels
    px(ctx, 2, 12, 4, 6, '#14532d');
    px(ctx, 3, 13, 3, 4, '#22c55e');
    px(ctx, 6, 12, 18, 7, '#166534');
    px(ctx, 7, 13, 16, 5, '#4ade80');
    // Dark saddle bands
    for (const bx of [9, 14, 19]) {
      px(ctx, bx, 12, 2, 4, '#14532d');
    }
    px(ctx, 8, 16, 14, 2, '#bbf7d0');
    // Snout barbels
    px(ctx, 25, 16, 3, 1, '#86efac');
    px(ctx, 25, 18, 2, 1, '#22c55e');
    drawGlossyEye30(ctx, 21, 13, '#fde68a');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.FISH_COPPER_CARP) {
    // Deep-bodied arched copper carp
    px(ctx, 2, 9, 4, 12, '#9a3412');
    px(ctx, 3, 10, 3, 10, '#f97316');
    px(ctx, 6, 9, 17, 13, '#9a3412');
    px(ctx, 7, 10, 15, 11, '#ea580c');
    px(ctx, 9, 11, 12, 6, '#fb923c');
    px(ctx, 9, 18, 11, 2, '#fed7aa');
    px(ctx, 10, 6, 8, 3, '#c2410c');
    px(ctx, 11, 7, 6, 2, '#fdba74');
    px(ctx, 23, 12, 3, 7, '#ea580c');
    px(ctx, 25, 17, 2, 2, '#fed7aa'); // corner barbel
    drawScaleShimmer30(ctx, 9, 11, 10, 7, '#fed7aa', '#9a3412');
    drawGlossyEye30(ctx, 20, 12, '#fef08a');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.FISH_DEWDROP_DACE) {
    // Sleek torpedo cyan-silver darter
    px(ctx, 2, 10, 5, 10, '#0369a1');
    px(ctx, 3, 11, 3, 3, '#38bdf8');
    px(ctx, 3, 16, 3, 3, '#38bdf8');
    px(ctx, 7, 11, 16, 8, '#0c4a6e');
    px(ctx, 8, 12, 15, 6, '#38bdf8');
    px(ctx, 8, 11, 14, 2, '#0284c7');
    px(ctx, 8, 15, 15, 2, '#e0f2fe');
    px(ctx, 13, 8, 5, 3, '#7dd3fc');
    px(ctx, 23, 13, 4, 4, '#bae6fd');
    drawGlossyEye30(ctx, 20, 12, '#e0f2fe');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.FISH_LANTERN_KOI) {
    // Flowing rose-and-ivory ornamental koi with warm gold crown
    px(ctx, 1, 8, 6, 14, '#fda4af');
    px(ctx, 2, 9, 4, 12, '#fff1f2');
    px(ctx, 7, 9, 16, 12, '#be123c');
    px(ctx, 8, 10, 14, 10, '#fff1f2'); // ivory base
    // Kohaku rose markings
    px(ctx, 10, 10, 5, 5, '#fb7185');
    px(ctx, 16, 11, 5, 6, '#f43f5e');
    px(ctx, 20, 10, 3, 4, '#fef08a'); // glowing crown
    // Trailing veil fins
    px(ctx, 12, 6, 7, 3, '#fecdd3');
    px(ctx, 13, 21, 6, 4, '#fef08a');
    px(ctx, 23, 12, 3, 6, '#ffe4e6');
    drawGlossyEye30(ctx, 20, 13, '#fef08a');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.FISH_JADE_PERCH) {
    // Predatory hunch-backed emerald-teal perch with tiger bars
    px(ctx, 2, 10, 5, 10, '#0f766e');
    px(ctx, 3, 11, 3, 8, '#2dd4bf');
    px(ctx, 7, 8, 16, 14, '#0f766e');
    px(ctx, 8, 9, 14, 12, '#14b8a6');
    px(ctx, 9, 11, 12, 8, '#2dd4bf');
    // Dark vertical tiger bars
    for (const bx of [10, 14, 18]) {
      px(ctx, bx, 9, 2, 9, '#115e59');
    }
    // Twin spiny dorsal fins
    px(ctx, 9, 5, 4, 3, '#5eead4');
    px(ctx, 14, 6, 5, 2, '#99f6e4');
    px(ctx, 11, 21, 5, 3, '#fde68a');
    px(ctx, 23, 12, 3, 7, '#14b8a6');
    drawGlossyEye30(ctx, 20, 11, '#fde047');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.FISH_AMBER_CATFISH) {
    // Broad flat-headed whiskered amber catfish
    px(ctx, 2, 11, 4, 9, '#78350f');
    px(ctx, 3, 12, 3, 7, '#d97706');
    px(ctx, 6, 10, 18, 11, '#78350f');
    px(ctx, 7, 11, 16, 9, '#f59e0b');
    px(ctx, 8, 17, 15, 3, '#fde68a');
    px(ctx, 11, 7, 4, 3, '#b45309'); // dorsal
    px(ctx, 6, 9, 3, 2, '#d97706'); // adipose fin
    px(ctx, 23, 12, 3, 8, '#d97706');
    // Long sweeping whiskers
    px(ctx, 25, 16, 4, 1, '#fef3c7');
    px(ctx, 24, 19, 4, 1, '#fde68a');
    px(ctx, 22, 20, 3, 2, '#f59e0b');
    drawGlossyEye30(ctx, 20, 12, '#fef08a');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.FISH_PRISM_ANGELFISH) {
    // Tall diamond-bodied violet angelfish with ribbon streamers
    px(ctx, 2, 12, 5, 6, '#5b21b6');
    px(ctx, 3, 13, 3, 4, '#c084fc');
    // Sweeping dorsal & anal ribbon streamers
    px(ctx, 10, 2, 5, 7, '#7e22ce');
    px(ctx, 11, 1, 3, 8, '#c084fc');
    px(ctx, 10, 21, 5, 7, '#7e22ce');
    px(ctx, 11, 21, 3, 8, '#c084fc');
    // Tall diamond body
    px(ctx, 7, 8, 16, 14, '#5b21b6');
    px(ctx, 9, 7, 12, 16, '#a855f7');
    px(ctx, 12, 9, 3, 12, '#67e8f9'); // prism band 1
    px(ctx, 17, 10, 2, 10, '#f0abfc'); // prism band 2
    px(ctx, 23, 13, 4, 4, '#c084fc');
    drawGlossyEye30(ctx, 20, 13, '#67e8f9');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.FISH_OPAL_STURGEON) {
    // Ancient armored slate-opal giant with diamond scute plates
    px(ctx, 1, 8, 5, 13, '#334155');
    px(ctx, 2, 6, 3, 7, '#94a3b8'); // heterocercal upper lobe
    px(ctx, 6, 10, 19, 10, '#334155');
    px(ctx, 7, 11, 17, 8, '#64748b');
    px(ctx, 8, 16, 16, 3, '#cbd5e1');
    // Gleaming white-opal diamond scutes along back & flank
    for (const sx of [9, 13, 17, 21]) {
      px(ctx, sx, 9, 2, 2, '#f0f9ff');
      px(ctx, sx - 1, 13, 2, 2, '#e2e8f0');
    }
    // Upturned shovel snout
    px(ctx, 24, 12, 4, 4, '#94a3b8');
    px(ctx, 26, 11, 2, 2, '#f0f9ff');
    drawGlossyEye30(ctx, 21, 12, '#bae6fd');
    applySelectivePondOutline30(ctx);
    return true;
  }

  if (itemId === POND_ITEM_IDS.FISH_STARLIGHT_AROWANA) {
    // Regal elongated indigo-violet dragonfish with gilded starlight scales
    px(ctx, 1, 10, 5, 10, '#312e81');
    px(ctx, 2, 11, 4, 8, '#818cf8');
    px(ctx, 5, 9, 20, 12, '#312e81');
    px(ctx, 6, 10, 18, 10, '#6366f1');
    px(ctx, 7, 12, 16, 6, '#818cf8');
    // Continuous rear fin fringe
    px(ctx, 5, 7, 10, 2, '#c084fc');
    px(ctx, 5, 21, 11, 2, '#fde047');
    // Gilded star-flecked scales
    drawScaleShimmer30(ctx, 7, 11, 14, 7, '#fde047', '#3730a3');
    // Upturned dragon jaw + twin barbels
    px(ctx, 24, 11, 4, 6, '#6366f1');
    px(ctx, 26, 10, 2, 2, '#fde047');
    px(ctx, 26, 17, 3, 1, '#fde047');
    drawGlossyEye30(ctx, 21, 11, '#fde047');
    applySelectivePondOutline30(ctx);
    return true;
  }

  return false;
}
