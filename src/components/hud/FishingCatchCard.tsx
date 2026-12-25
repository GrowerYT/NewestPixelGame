import React from 'react';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import { anglerXpForNextLevel } from '../../game/pondCatalog.ts';

export interface PondCatchCardData {
  fishItemId: number;
  fishName: string;
  weightGrams: number;
  sizeTier: 'tiny' | 'small' | 'medium' | 'large' | 'huge';
  anglerXpGained: number;
  anglerMasteryLevel: number;
  anglerMasteryXp: number;
  isNewSpecies: boolean;
  isNewRecord: boolean;
  isPerfect: boolean;
  bonusCatalystGranted: boolean;
  screenX?: number;
  screenY?: number;
}

export interface FishingCatchCardProps {
  data: PondCatchCardData;
  onDismiss: () => void;
}

/**
 * Compact Catch Card morphing out of the 3-stage fish leap apex.
 * Dismisses instantly on tap/click or when starting the next cast.
 */
export const FishingCatchCard: React.FC<FishingCatchCardProps> = ({ data, onDismiss }) => {
  const nextXp = anglerXpForNextLevel(data.anglerMasteryLevel);
  const xpPct = Math.min(100, Math.round((data.anglerMasteryXp / Math.max(1, nextXp)) * 100));

  return (
    <button
      type="button"
      data-testid="fishing-catch-card"
      onClick={onDismiss}
      className="fixed left-1/2 top-24 -translate-x-1/2 z-50 w-72 rounded-2xl border border-sky-300/50 bg-[#061529]/95 p-3.5 text-left text-sky-50 shadow-2xl transition hover:border-sky-200/80"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-950/80">
          <img
            src={getItemIconUrl(data.fishItemId)}
            alt={data.fishName}
            className="h-11 w-11 [image-rendering:pixelated]"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1 mb-0.5">
            {data.isNewSpecies && (
              <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                New
              </span>
            )}
            {data.isNewRecord && !data.isNewSpecies && (
              <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                Record
              </span>
            )}
            {data.isPerfect && (
              <span className="rounded bg-fuchsia-500/25 px-1.5 py-0.5 text-[9px] font-bold uppercase text-fuchsia-200">
                Perfect!
              </span>
            )}
          </div>
          <div className="truncate text-sm font-bold text-white">{data.fishName}</div>
          <div className="text-xs text-sky-200/90 capitalize">
            {data.sizeTier} · <span className="font-mono font-semibold">{data.weightGrams}g</span>
          </div>
        </div>
      </div>

      {data.bonusCatalystGranted && (
        <div className="mt-2 rounded-lg border border-teal-400/35 bg-teal-500/15 px-2.5 py-1 text-[11px] font-semibold text-teal-200">
          +1 Bonus Bio-Catalyst from Perfect Catch!
        </div>
      )}

      <div className="mt-2.5">
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-sky-200/80">
          <span>Angler Mastery Lv.{data.anglerMasteryLevel}</span>
          <span className="text-emerald-300">+{data.anglerXpGained} XP</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-teal-300"
            style={{ width: `${xpPct}%` }}
          />
        </div>
      </div>

      <div className="mt-1.5 text-center text-[9px] uppercase tracking-wider text-sky-300/60">
        Tap to dismiss
      </div>
    </button>
  );
};
