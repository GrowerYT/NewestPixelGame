import React, { useMemo } from 'react';
import { Award, Droplets, Fish, Gift, Package } from 'lucide-react';
import { useGameActions } from '../../contexts/GameActionsContext.tsx';
import { findLargestWorldPond } from '../../game/fluids.ts';
import { formatPowerUnits, getProviderStatus } from '../../game/homeworld.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import {
  FISH_ARCHETYPE_SPECS,
  POND_CODEX_MILESTONES,
  POND_FISH_SPECS,
  POND_TIER_SPECS,
  TACKLE_BOX_POWER_MILLI_UNITS,
} from '../../game/pondCatalog.ts';
import type { WorldState } from '../../game/worldGen.ts';

export interface HomeworldPondTabProps {
  world: WorldState;
  coreTx: number;
  coreTy: number;
  onInspectTileCoords: (tx: number, ty: number) => void;
}

export const HomeworldPondTab: React.FC<HomeworldPondTabProps> = ({
  world,
  coreTx,
  coreTy,
  onInspectTileCoords,
}) => {
  const { dispatchTileAction } = useGameActions();

  const pondInfo = useMemo(() => findLargestWorldPond(world), [world]);
  const tierSpec = POND_TIER_SPECS[pondInfo.tier];
  const codex = world.pondCodex ?? {};
  const discoveredCount = Object.keys(codex).length;
  const claimedSet = useMemo(
    () => new Set(world.pondMilestonesClaimed ?? []),
    [world.pondMilestonesClaimed]
  );
  const tackleBoxes = useMemo(
    () => Object.values(world.tackleBoxes ?? {}).sort((a, b) => a.x - b.x || a.y - b.y),
    [world.tackleBoxes]
  );

  return (
    <div className="space-y-4">
      {/* Free Starter Pond Kit Claim for Existing Saves */}
      {!world.pondStarterKitClaimed && (
        <div className="alteria-card-textured flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/45 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">Starter Pond Kit Ready</div>
              <div className="text-xs text-sky-200/80">
                Free claim: Bamboo Rod, Watering Can, 6× Pond Water, Bio-Infuser &amp; Tackle Box.
              </div>
            </div>
          </div>
          <button
            type="button"
            data-testid="claim-pond-starter-kit-btn"
            onClick={() => dispatchTileAction('claim_pond_starter_kit', coreTx, coreTy, {})}
            className="rounded-xl border border-sky-300/60 bg-sky-500/25 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500/40"
          >
            Claim Free Kit
          </button>
        </div>
      )}

      {/* Largest Pond Telemetry */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="alteria-card-textured rounded-2xl p-4">
          <div className="mb-2 flex items-center gap-2 text-sky-300">
            <Droplets className="h-4 w-4" />
            <span className="text-xs font-bold uppercase tracking-wider">Largest World Pond</span>
          </div>
          {pondInfo.isPond ? (
            <div>
              <div className="text-lg font-extrabold" style={{ color: tierSpec.accentHex }}>
                {tierSpec.name}
              </div>
              <div className="mt-1 text-xs text-sky-100/80">
                {pondInfo.poolSize} connected water tiles · Depth {pondInfo.depth}
              </div>
              <div className="mt-2 text-[11px] text-sky-200/70">
                {pondInfo.tier === 'shallow'
                  ? 'Deep Basin unlocks at 6+ tiles & depth 2+.'
                  : pondInfo.tier === 'deep'
                    ? 'Sunken Grotto unlocks at 15+ tiles & depth 3+.'
                    : 'Maximum pond tier reached — all 10 fish species available!'}
              </div>
            </div>
          ) : (
            <div className="text-xs text-sky-200/75">
              No Pond Water placed yet. Dig a basin in a buildable wing and place Pond Water tiles
              to unlock fishing, Watering Can hydration, and rare pond tiers.
            </div>
          )}
        </div>

        {/* Tackle Box Providers */}
        <div className="alteria-card-textured rounded-2xl p-4">
          <div className="mb-2 flex items-center gap-2 text-rose-300">
            <Package className="h-4 w-4" />
            <span className="text-xs font-bold uppercase tracking-wider">
              Tackle Boxes ({tackleBoxes.length}/5)
            </span>
          </div>
          {tackleBoxes.length === 0 ? (
            <div className="text-xs text-sky-200/70">
              Place a walk-through Tackle Box ({formatPowerUnits(TACKLE_BOX_POWER_MILLI_UNITS)} U) to
              generate weighted Fishing Baits every 1–3 hours.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
              {tackleBoxes.map((tb) => {
                const status = getProviderStatus(tb);
                return (
                  <button
                    key={`${tb.x},${tb.y}`}
                    type="button"
                    onClick={() => onInspectTileCoords(tb.x, tb.y)}
                    className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-slate-900/60 px-2.5 py-1.5 text-xs hover:border-sky-300/40"
                  >
                    <span className="font-mono text-sky-100/90">
                      ({tb.x}, {tb.y})
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase ${
                        status === 'ready'
                          ? 'text-emerald-300'
                          : status === 'active'
                            ? 'text-sky-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {status}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Pond Codex Grid (10 Species) */}
      <div className="alteria-card-textured rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sky-200">
            <Fish className="h-4 w-4 text-sky-300" />
            <span className="text-xs font-bold uppercase tracking-wider">Pond Codex</span>
          </div>
          <span className="font-mono text-xs font-bold text-emerald-300">
            {discoveredCount} / {POND_FISH_SPECS.length} Species
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {POND_FISH_SPECS.map((fish) => {
            const entry = codex[fish.itemId];
            return (
              <div
                key={fish.itemId}
                className={`flex flex-col items-center rounded-xl border p-2 text-center ${
                  entry
                    ? 'border-sky-400/35 bg-sky-950/45'
                    : 'border-white/5 bg-slate-950/50 opacity-60'
                }`}
              >
                <img
                  src={getItemIconUrl(fish.itemId)}
                  alt={entry ? fish.name : 'Undiscovered fish'}
                  className={`h-9 w-9 [image-rendering:pixelated] ${entry ? '' : 'brightness-0 opacity-40'}`}
                />
                <div className="mt-1 truncate w-full text-[10px] font-bold text-white">
                  {entry ? fish.name : '???'}
                </div>
                <div className="text-[9px] capitalize text-sky-200/70">
                  {entry ? `${entry.bestWeightGrams}g · ${entry.bestSizeTier}` : fish.tier}
                </div>
                {entry && (
                  <div className="mt-0.5 text-[8px] font-bold text-amber-200/85 truncate w-full">
                    {FISH_ARCHETYPE_SPECS[fish.archetype].label} · {fish.baseHealth} HP
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Cosmetic & Rod Milestones */}
      <div className="alteria-card-textured rounded-2xl p-4">
        <div className="mb-3 flex items-center gap-2 text-amber-300">
          <Award className="h-4 w-4" />
          <span className="text-xs font-bold uppercase tracking-wider">Codex Milestones</span>
        </div>
        <div className="space-y-2">
          {POND_CODEX_MILESTONES.map((m) => {
            const claimed = claimedSet.has(m.id);
            const ready = !claimed && discoveredCount >= m.requiredSpecies;
            return (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2"
              >
                <div>
                  <div className="text-xs font-bold text-white">
                    {m.requiredSpecies} Species · {m.title}
                  </div>
                  <div className="text-[10px] text-sky-200/75">{m.rewardLabel}</div>
                </div>
                {claimed ? (
                  <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-300">
                    Claimed
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() =>
                      dispatchTileAction('claim_pond_milestone', coreTx, coreTy, {
                        milestoneId: m.id,
                      })
                    }
                    className="rounded-lg border border-amber-400/45 bg-amber-500/20 px-3 py-1 text-[10px] font-bold uppercase text-amber-100 disabled:opacity-35"
                  >
                    {ready ? 'Claim' : `${discoveredCount}/${m.requiredSpecies}`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
