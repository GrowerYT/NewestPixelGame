export type UiTextureAccent = 'cyan' | 'gold' | 'emerald' | 'teal' | 'ruby';

export interface UiTextureTokenSpec {
  accent: UiTextureAccent;
  borderHex: string;
  highlightHex: string;
  headerBgClass: string;
  surfaceClass: string;
  badgeTextClass: string;
}

const UI_TEXTURE_SPECS: Record<UiTextureAccent, UiTextureTokenSpec> = {
  cyan: {
    accent: 'cyan',
    borderHex: '#38bdf8',
    highlightHex: '#bae6fd',
    headerBgClass: 'alteria-header-weave',
    surfaceClass: 'alteria-card-textured',
    badgeTextClass: 'text-[#7dd3fc]',
  },
  gold: {
    accent: 'gold',
    borderHex: '#f5b942',
    highlightHex: '#fde68a',
    headerBgClass: 'alteria-header-weave alteria-header-weave--gold',
    surfaceClass: 'alteria-card-textured alteria-card-textured--gold',
    badgeTextClass: 'text-[#fde68a]',
  },
  emerald: {
    accent: 'emerald',
    borderHex: '#34d399',
    highlightHex: '#a7f3d0',
    headerBgClass: 'alteria-header-weave alteria-header-weave--emerald',
    surfaceClass: 'alteria-card-textured alteria-card-textured--emerald',
    badgeTextClass: 'text-[#6ee7b7]',
  },
  teal: {
    accent: 'teal',
    borderHex: '#2dd4bf',
    highlightHex: '#99f6e4',
    headerBgClass: 'alteria-header-weave alteria-header-weave--teal',
    surfaceClass: 'alteria-card-textured alteria-card-textured--teal',
    badgeTextClass: 'text-[#5eead4]',
  },
  ruby: {
    accent: 'ruby',
    borderHex: '#f87171',
    highlightHex: '#fecaca',
    headerBgClass: 'alteria-header-weave',
    surfaceClass: 'alteria-card-textured alteria-card-textured--ruby',
    badgeTextClass: 'text-[#fca5a5]',
  },
};

export function getUiTextureSpec(accent: UiTextureAccent = 'cyan'): UiTextureTokenSpec {
  return UI_TEXTURE_SPECS[accent] ?? UI_TEXTURE_SPECS.cyan;
}

/**
 * Formats an integer currency or counter safely for pixel HUD readouts while avoiding NaN/negatives.
 */
export function normalizeHudCounter(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

/**
 * Resolves the crisp bevel & trim class for an interactive pixel slot based on active/equipped state.
 */
export function resolvePixelSlotStateClass(opts: {
  isEmpty?: boolean;
  isActive?: boolean;
  isWrench?: boolean;
  isEquipped?: boolean;
}): string {
  if (opts.isActive) {
    return opts.isWrench
      ? 'alteria-slot-active-cyan'
      : 'alteria-slot-active-gold';
  }
  if (opts.isEquipped) {
    return 'alteria-slot-equipped';
  }
  if (opts.isEmpty) {
    return 'alteria-empty-slot';
  }
  return '';
}
