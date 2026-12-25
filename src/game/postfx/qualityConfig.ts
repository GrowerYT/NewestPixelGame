export type VisualQualityTier = 'off' | 'low' | 'medium' | 'high' | 'ultra';

export interface VisualSettings {
  quality: VisualQualityTier;
  retroCrt: boolean;
  reducedMotion: boolean;
}

const STORAGE_KEY = 'alterbit_visual_settings';

export const VISUAL_QUALITY_TIERS: readonly VisualQualityTier[] = [
  'off',
  'low',
  'medium',
  'high',
  'ultra',
] as const;

export function detectDefaultQualityTier(): VisualQualityTier {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'high';
  }
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 8;
  if (isMobileUa || hasCoarsePointer || cores <= 4) {
    return 'medium';
  }
  return 'high';
}

export function detectPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function getDefaultVisualSettings(): VisualSettings {
  return {
    quality: detectDefaultQualityTier(),
    retroCrt: false,
    reducedMotion: detectPrefersReducedMotion(),
  };
}

function isValidQualityTier(value: unknown): value is VisualQualityTier {
  return (
    value === 'off' ||
    value === 'low' ||
    value === 'medium' ||
    value === 'high' ||
    value === 'ultra'
  );
}

export function loadVisualSettings(): VisualSettings {
  const defaults = getDefaultVisualSettings();
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<VisualSettings>;
    return {
      quality: isValidQualityTier(parsed.quality) ? parsed.quality : defaults.quality,
      retroCrt: typeof parsed.retroCrt === 'boolean' ? parsed.retroCrt : defaults.retroCrt,
      reducedMotion:
        typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : defaults.reducedMotion,
    };
  } catch {
    return defaults;
  }
}

export function saveVisualSettings(settings: VisualSettings): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or privacy errors
  }
}
