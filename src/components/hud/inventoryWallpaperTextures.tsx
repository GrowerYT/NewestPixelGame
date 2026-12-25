import React from 'react';

/**
 * Custom 32x32 pixel-art dreamy celestial wallpaper pattern for Backpack Inventory.
 * Features lighter pastel coloring, soft cloud stipples, celestial sparklets,
 * and delicate luminous nodes designed for a lively glass polish.
 */
export const INVENTORY_DREAMY_GLASS_WALLPAPER_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' shape-rendering='crispEdges'%3E" +
  // Airy pastel base grid
  "%3Crect x='0' y='0' width='32' height='1' fill='%23bae6fd' fill-opacity='0.2'/%3E" +
  "%3Crect x='0' y='16' width='32' height='1' fill='%2338bdf8' fill-opacity='0.12'/%3E" +
  "%3Crect x='16' y='0' width='1' height='32' fill='%237dd3fc' fill-opacity='0.15'/%3E" +
  // Dreamy celestial star / cloud cluster (center)
  "%3Crect x='15' y='7' width='2' height='4' fill='%23e0f2fe' fill-opacity='0.45'/%3E" +
  "%3Crect x='13' y='9' width='6' height='2' fill='%237dd3fc' fill-opacity='0.35'/%3E" +
  "%3Crect x='15' y='9' width='2' height='2' fill='%23ffffff' fill-opacity='0.65'/%3E" +
  // Floating lively stardust clusters (corners)
  "%3Crect x='6' y='6' width='3' height='3' fill='%2338bdf8' fill-opacity='0.22'/%3E" +
  "%3Crect x='7' y='7' width='1' height='1' fill='%23ffffff' fill-opacity='0.5'/%3E" +
  "%3Crect x='23' y='6' width='3' height='3' fill='%2338bdf8' fill-opacity='0.22'/%3E" +
  "%3Crect x='24' y='7' width='1' height='1' fill='%23ffffff' fill-opacity='0.5'/%3E" +
  "%3Crect x='6' y='23' width='3' height='3' fill='%2338bdf8' fill-opacity='0.22'/%3E" +
  "%3Crect x='7' y='24' width='1' height='1' fill='%23ffffff' fill-opacity='0.5'/%3E" +
  "%3Crect x='23' y='23' width='3' height='3' fill='%2338bdf8' fill-opacity='0.22'/%3E" +
  "%3Crect x='24' y='24' width='1' height='1' fill='%23ffffff' fill-opacity='0.5'/%3E" +
  // Soft dreamy cloud wisps
  "%3Crect x='3' y='14' width='4' height='1' fill='%23bae6fd' fill-opacity='0.28'/%3E" +
  "%3Crect x='25' y='14' width='4' height='1' fill='%23bae6fd' fill-opacity='0.28'/%3E" +
  "%3Crect x='14' y='3' width='1' height='4' fill='%23bae6fd' fill-opacity='0.28'/%3E" +
  "%3Crect x='14' y='25' width='1' height='4' fill='%23bae6fd' fill-opacity='0.28'/%3E" +
  "%3C/svg%3E";

/**
 * Custom 32x32 pixel-art dreamy celestial wallpaper pattern for Player Wardrobe.
 * Matches the lively dreamy glassy aesthetic with crystalline crest geometry.
 */
export const WARDROBE_DREAMY_GLASS_WALLPAPER_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' shape-rendering='crispEdges'%3E" +
  // Airy pastel base grid
  "%3Crect x='0' y='0' width='32' height='1' fill='%23bae6fd' fill-opacity='0.2'/%3E" +
  "%3Crect x='0' y='16' width='32' height='1' fill='%2338bdf8' fill-opacity='0.12'/%3E" +
  "%3Crect x='16' y='0' width='1' height='32' fill='%237dd3fc' fill-opacity='0.15'/%3E" +
  // Luminous crystalline crest cluster
  "%3Crect x='14' y='5' width='4' height='6' fill='%237dd3fc' fill-opacity='0.35'/%3E" +
  "%3Crect x='12' y='8' width='8' height='3' fill='%2338bdf8' fill-opacity='0.28'/%3E" +
  "%3Crect x='15' y='7' width='2' height='2' fill='%23ffffff' fill-opacity='0.7'/%3E" +
  // Floating lively stardust clusters
  "%3Crect x='5' y='5' width='3' height='3' fill='%23e0f2fe' fill-opacity='0.28'/%3E" +
  "%3Crect x='24' y='5' width='3' height='3' fill='%23e0f2fe' fill-opacity='0.28'/%3E" +
  "%3Crect x='5' y='24' width='3' height='3' fill='%23e0f2fe' fill-opacity='0.28'/%3E" +
  "%3Crect x='24' y='24' width='3' height='3' fill='%23e0f2fe' fill-opacity='0.28'/%3E" +
  "%3C/svg%3E";

export const WARDROBE_FOGGY_GLASS_WALLPAPER_DATA_URI = WARDROBE_DREAMY_GLASS_WALLPAPER_DATA_URI;
export const INVENTORY_FOGGY_GLASS_WALLPAPER_DATA_URI = INVENTORY_DREAMY_GLASS_WALLPAPER_DATA_URI;

/**
 * Full-coverage underlying wallpaper layer for the overall modal drawer.
 * Renders a much lighter, airy, dreamy lively glass polish surface with
 * luminous celestial gradients and vibrant specular highlight beams.
 */
export const InventoryGlassWallpaperLayer: React.FC<{
  mode?: 'backpack' | 'wardrobe';
}> = React.memo(({ mode = 'backpack' }) => {
  const isWardrobe = mode === 'wardrobe';
  const wallpaperUri = isWardrobe
    ? WARDROBE_DREAMY_GLASS_WALLPAPER_DATA_URI
    : INVENTORY_DREAMY_GLASS_WALLPAPER_DATA_URI;

  return (
    <div
      data-testid="inventory-glass-wallpaper-layer"
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0 rounded-[inherit]"
    >
      {/* 1. Much Lighter, Airy, Dreamy Luminous Glass Gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#1b4b7d]/92 via-[#12365e]/95 to-[#0b223d]/97" />

      {/* 2. Custom Pixel-Art Dreamy Wallpaper Texture (32x32 repeating pixel template) */}
      <div
        data-testid="inventory-pixelart-wallpaper-pattern"
        className="absolute inset-0 pixelated opacity-85 mix-blend-screen"
        style={{
          backgroundImage: `url("${wallpaperUri}")`,
          backgroundRepeat: 'repeat',
          backgroundSize: '32px 32px',
        }}
      />

      {/* 3. Lively Dreamy Nebula Haze (soft glowing pastel cyan-azure cloud effect) */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_18%,rgba(56,189,248,0.38)_0%,rgba(14,165,233,0.18)_42%,transparent_80%)]" />

      {/* 4. Strong Layer of Dreamy Lively Glass Polish (Multi-layered glossy light beams & specular shimmer) */}
      <div
        data-testid="inventory-glass-specular-sheen"
        className="absolute inset-0 opacity-95"
        style={{
          background:
            'linear-gradient(125deg, transparent 12%, rgba(255, 255, 255, 0.12) 32%, rgba(186, 230, 253, 0.28) 44%, rgba(255, 255, 255, 0.14) 52%, transparent 70%)',
        }}
      />

      {/* 5. Top Luminous Specular Glass Reflection Rail */}
      <div className="absolute top-0 inset-x-2 h-[2px] bg-gradient-to-r from-transparent via-[#f0f9ff] to-transparent shadow-[0_0_8px_rgba(56,189,248,0.8)]" />

      {/* 6. Bottom Luminous Counter-Reflection Bevel */}
      <div className="absolute bottom-0 inset-x-2 h-[1px] bg-gradient-to-r from-transparent via-[#7dd3fc]/70 to-transparent" />
    </div>
  );
});

InventoryGlassWallpaperLayer.displayName = 'InventoryGlassWallpaperLayer';

/**
 * Bespoke 20x20 pixel-art Traveler's Cosmic Satchel / Backpack Emblem
 * used on the Backpack Backdrop Banner.
 */
export const PixelBackpackBannerIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 20 20"
    className={`${className} pixelated shrink-0`}
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <rect x="4" y="3" width="12" height="15" fill="#0b223d" />
    <rect x="3" y="5" width="14" height="12" fill="#0b223d" />
    <rect x="4" y="5" width="12" height="11" fill="#1b4b7d" />
    <rect x="3" y="6" width="14" height="9" fill="#153b66" />
    <rect x="4" y="4" width="12" height="3" fill="#2a609f" />
    <rect x="5" y="3" width="10" height="1" fill="#e0f2fe" />
    <rect x="5" y="7" width="2" height="8" fill="#1d487a" />
    <rect x="13" y="7" width="2" height="8" fill="#1d487a" />
    <rect x="5" y="10" width="2" height="2" fill="#38bdf8" />
    <rect x="5" y="10" width="1" height="1" fill="#f0f9ff" />
    <rect x="13" y="10" width="2" height="2" fill="#38bdf8" />
    <rect x="13" y="10" width="1" height="1" fill="#f0f9ff" />
    <rect x="9" y="8" width="2" height="4" fill="#38bdf8" />
    <rect x="8" y="9" width="4" height="2" fill="#38bdf8" />
    <rect x="9" y="9" width="2" height="2" fill="#ffffff" />
    <rect x="4" y="15" width="12" height="1" fill="#7dd3fc" />
    <rect x="6" y="14" width="8" height="1" fill="#38bdf8" />
  </svg>
);

/**
 * Bespoke 20x20 pixel-art Crystalline Crest & Armor Helm
 * used on the Wardrobe Backdrop Banner.
 */
export const PixelWardrobeBannerIcon: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg
    viewBox="0 0 20 20"
    className={`${className} pixelated shrink-0`}
    shapeRendering="crispEdges"
    aria-hidden="true"
  >
    <rect x="4" y="2" width="12" height="16" fill="#0b223d" />
    <rect x="2" y="4" width="16" height="12" fill="#0b223d" />
    <rect x="6" y="2" width="8" height="3" fill="#38bdf8" />
    <rect x="7" y="2" width="6" height="1" fill="#e0f2fe" />
    <rect x="3" y="4" width="3" height="5" fill="#1b4b7d" />
    <rect x="14" y="4" width="3" height="5" fill="#1b4b7d" />
    <rect x="3" y="4" width="1" height="3" fill="#bae6fd" />
    <rect x="16" y="4" width="1" height="3" fill="#bae6fd" />
    <rect x="6" y="5" width="8" height="3" fill="#030914" />
    <rect x="7" y="6" width="6" height="1" fill="#38bdf8" />
    <rect x="9" y="6" width="2" height="1" fill="#ffffff" />
    <rect x="5" y="9" width="10" height="7" fill="#1b4b7d" />
    <rect x="6" y="9" width="8" height="6" fill="#25609f" />
    <rect x="8" y="10" width="4" height="4" fill="#38bdf8" />
    <rect x="9" y="11" width="2" height="2" fill="#f0f9ff" />
    <rect x="3" y="10" width="2" height="4" fill="#1b4b7d" />
    <rect x="15" y="10" width="2" height="4" fill="#1b4b7d" />
    <rect x="3" y="10" width="2" height="1" fill="#bae6fd" />
    <rect x="15" y="10" width="2" height="1" fill="#bae6fd" />
    <rect x="7" y="15" width="6" height="2" fill="#123459" />
    <rect x="9" y="15" width="2" height="2" fill="#38bdf8" />
  </svg>
);

/**
 * Backpack Backdrop Banner:
 * Placed at the top of the Backpack internal container behind/above the category bar.
 * Features a lively dreamy glass polish finish and luminous celestial lighting.
 */
export const InventoryBackpackBackdropBanner: React.FC<{
  children?: React.ReactNode;
  subtitle?: string;
  totalSlotsCount?: number;
  maxSlotsCount?: number;
}> = ({
  children,
  subtitle = 'Explorer Satchel & Field Pockets',
  totalSlotsCount,
  maxSlotsCount,
}) => {
  return (
    <div
      data-testid="inventory-backpack-backdrop-banner"
      className="relative rounded-[10px] border-2 border-[#bae6fd]/90 bg-gradient-to-b from-[#246bb5]/96 via-[#19528f]/98 to-[#103b6e]/99 p-2.5 flex flex-col gap-1.5 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_20px_rgba(56,189,248,0.28)] select-none shrink-0"
    >
      {/* Repeating 32x32 Dreamy Pixel-Art Wallpaper Texture */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pixelated opacity-65 mix-blend-screen pointer-events-none"
        style={{
          backgroundImage: `url("${INVENTORY_DREAMY_GLASS_WALLPAPER_DATA_URI}")`,
          backgroundRepeat: 'repeat',
          backgroundSize: '32px 32px',
        }}
      />

      {/* Strong Layer of Dreamy Lively Feel Glass Polish Sheen */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-90"
        style={{
          background:
            'linear-gradient(125deg, transparent 10%, rgba(255, 255, 255, 0.16) 30%, rgba(186, 230, 253, 0.35) 45%, rgba(255, 255, 255, 0.18) 55%, transparent 72%)',
        }}
      />

      {/* Top Luminous Specular Reflection Rail */}
      <div
        aria-hidden="true"
        className="absolute top-0 inset-x-2 h-[2px] bg-gradient-to-r from-transparent via-[#f0f9ff] to-transparent pointer-events-none shadow-[0_0_10px_rgba(56,189,248,0.9)]"
      />

      {/* Banner Header Info Row */}
      <div className="relative z-[1] flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-[7px] border-2 border-[#bae6fd]/90 bg-gradient-to-b from-[#2d7fd1] to-[#154c87] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_3px_8px_rgba(0,0,0,0.4)]">
            <PixelBackpackBannerIcon className="w-5 h-5" />
          </div>
          <div className="flex flex-col min-w-0 leading-tight">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-pixel text-[12px] sm:text-[13px] font-bold text-[#ffffff] tracking-wide ui-text-shadow truncate">
                Backpack Inventory
              </span>
              <span className="hidden sm:inline-block px-1.5 py-0.2 rounded-[4px] border border-[#7dd3fc]/60 bg-[#1d5fb0]/90 text-[8.5px] font-mono-num font-bold text-[#e0f2fe] tracking-wider uppercase shadow-sm">
                Smart Sort
              </span>
            </div>
            <span className="text-[9.5px] text-[#bae6fd] font-medium truncate">{subtitle}</span>
          </div>
        </div>

        {totalSlotsCount !== undefined && maxSlotsCount !== undefined && (
          <div className="flex items-center gap-1 shrink-0">
            <span className="px-2 py-0.5 rounded-[6px] border border-[#bae6fd]/60 bg-[#144782]/90 text-[10px] font-mono-num font-bold text-[#6ee7b7] tabular-nums shadow-sm">
              {totalSlotsCount}/{maxSlotsCount}
            </span>
          </div>
        )}
      </div>

      {/* Children content nested inside banner glass frame */}
      {children && <div className="relative z-[1]">{children}</div>}
    </div>
  );
};

/**
 * Wardrobe Backdrop Banner:
 * Placed at the top of the Wardrobe internal container.
 * Features a lively dreamy glass polish finish and luminous celestial lighting.
 */
export const WardrobeBackdropBanner: React.FC<{
  children?: React.ReactNode;
  subtitle?: string;
  equippedCount?: number;
  totalSockets?: number;
}> = ({
  children,
  subtitle = 'Modular Vanity & Armor Loadout',
  equippedCount,
  totalSockets,
}) => {
  return (
    <div
      data-testid="wardrobe-backdrop-banner"
      className="relative rounded-[10px] border-2 border-[#38bdf8]/80 bg-gradient-to-b from-[#1c548f]/95 via-[#133d6b]/98 to-[#0b2442]/99 p-2 flex flex-col gap-1.5 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_4px_18px_rgba(0,0,0,0.5)] select-none shrink-0"
    >
      {/* Repeating 32x32 Dreamy Pixel-Art Wallpaper Texture */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pixelated opacity-55 mix-blend-overlay pointer-events-none"
        style={{
          backgroundImage: `url("${WARDROBE_DREAMY_GLASS_WALLPAPER_DATA_URI}")`,
          backgroundRepeat: 'repeat',
          backgroundSize: '32px 32px',
        }}
      />

      {/* Smoothly Polished Dreamy Glass Diagonal Sheen Bar */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-85"
        style={{
          background:
            'linear-gradient(130deg, transparent 12%, rgba(255, 255, 255, 0.1) 28%, rgba(186, 230, 253, 0.22) 40%, rgba(255, 255, 255, 0.1) 50%, transparent 68%)',
        }}
      />

      {/* Top Luminous Specular Reflection Rail */}
      <div
        aria-hidden="true"
        className="absolute top-0 inset-x-2 h-[1.5px] bg-gradient-to-r from-transparent via-[#f0f9ff]/90 to-transparent pointer-events-none"
      />

      {/* Banner Header Info Row */}
      <div className="relative z-[1] flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-[7px] border border-[#38bdf8]/90 bg-gradient-to-b from-[#2260a2] to-[#123861] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.38),0_2px_6px_rgba(0,0,0,0.4)]">
            <PixelWardrobeBannerIcon className="w-4.5 h-4.5" />
          </div>
          <div className="flex flex-col min-w-0 leading-tight">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-pixel text-[11px] sm:text-[12px] font-bold text-[#f0f9ff] tracking-wide ui-text-shadow truncate">
                Player Wardrobe &amp; Gear Vault
              </span>
              <span className="hidden sm:inline-block px-1.5 py-0.2 rounded-[4px] border border-[#38bdf8]/60 bg-[#154173]/90 text-[8px] font-mono-num font-bold text-[#bae6fd] tracking-wider uppercase">
                Vanity &amp; Tools
              </span>
            </div>
            <span className="text-[9px] text-[#bae6fd] truncate">{subtitle}</span>
          </div>
        </div>

        {equippedCount !== undefined && totalSockets !== undefined && (
          <div className="flex items-center gap-1 shrink-0">
            <span className="px-2 py-0.5 rounded-[5px] border border-[#38bdf8]/60 bg-[#0e2c52]/90 text-[9.5px] font-mono-num font-bold text-[#bae6fd] tabular-nums shadow-sm">
              {equippedCount}/{totalSockets} Equipped
            </span>
          </div>
        )}
      </div>

      {/* Children content nested inside banner glass frame */}
      {children && <div className="relative z-[1]">{children}</div>}
    </div>
  );
};

/**
 * Reusable Internal Foggy Glass Container Wrapper:
 * Wraps internal panels with a dreamy, lively polished glass finish.
 */
export const InternalFoggyGlassContainer: React.FC<{
  children: React.ReactNode;
  theme?: 'cyan' | 'gold';
  className?: string;
  testId?: string;
}> = ({ children, theme = 'cyan', className = '', testId }) => {
  const isGold = theme === 'gold';
  const wallpaperUri = isGold
    ? WARDROBE_DREAMY_GLASS_WALLPAPER_DATA_URI
    : INVENTORY_DREAMY_GLASS_WALLPAPER_DATA_URI;

  return (
    <div
      data-testid={testId}
      className={`relative rounded-[9px] border-2 border-[#38bdf8]/70 bg-gradient-to-b from-[#184a7e]/92 to-[#0d2f56]/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_4px_16px_rgba(0,0,0,0.45)] overflow-hidden ${className}`}
    >
      {/* 1. Seamless 32x32 Dreamy Pixelart Wallpaper Pattern */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pixelated opacity-50 mix-blend-overlay pointer-events-none"
        style={{
          backgroundImage: `url("${wallpaperUri}")`,
          backgroundRepeat: 'repeat',
          backgroundSize: '32px 32px',
        }}
      />

      {/* 2. Strong Layer of Dreamy Lively Glass Polish Sheen */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-80"
        style={{
          background:
            'linear-gradient(135deg, transparent 15%, rgba(255, 255, 255, 0.08) 35%, rgba(186, 230, 253, 0.2) 46%, rgba(255, 255, 255, 0.08) 56%, transparent 70%)',
        }}
      />

      {/* 3. Top Luminous Specular Reflection Rail */}
      <div
        aria-hidden="true"
        className="absolute top-0 inset-x-1.5 h-[1.5px] bg-gradient-to-r from-transparent via-[#f0f9ff]/85 to-transparent pointer-events-none"
      />

      {/* Container Content */}
      <div className="relative z-[1] w-full h-full flex flex-col">{children}</div>
    </div>
  );
};
