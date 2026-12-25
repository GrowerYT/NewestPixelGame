import React, { useMemo, useState } from 'react';
import { Hammer, Sparkles } from 'lucide-react';
import { useGameActions } from '../../contexts/GameActionsContext.tsx';
import { ITEM_IDS } from '../../game/catalog.ts';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import {
  MAX_ROD_MK_RANK,
  MAX_ROD_PERSONAL_LEVEL,
  POND_ROD_SPECS,
  ROD_MK_LABELS,
  computeEffectivePondRodStats,
  getPondFishSpec,
  getRodMkUpgradeRecipe,
  isRodUpgradeReady,
  rodXpForNextLevel,
  type RodMkRank,
} from '../../game/pondCatalog.ts';
import { WindowCloseButton } from '../WindowCloseButton.tsx';

export interface FishingStationModalProps {
  tx: number;
  ty: number;
  inventory: InventorySlot[];
  alterbits: number;
  onClose: () => void;
}

export const FishingStationModal: React.FC<FishingStationModalProps> = ({
  tx,
  ty,
  inventory,
  alterbits,
  onClose,
}) => {
  const { dispatchTileAction } = useGameActions();

  const ownedRods = useMemo(
    () =>
      POND_ROD_SPECS.map((spec) => {
        const slot = inventory.find((s) => s.itemId === spec.itemId && s.qty > 0);
        return slot ? { spec, slot } : null;
      }).filter((x): x is { spec: (typeof POND_ROD_SPECS)[number]; slot: InventorySlot } => Boolean(x)),
    [inventory]
  );

  const [selectedRodId, setSelectedRodId] = useState<number | null>(null);
  const activeEntry =
    ownedRods.find((r) => r.spec.itemId === selectedRodId) ?? ownedRods[0] ?? null;

  const bioCrystalQty = inventory.find((s) => s.itemId === ITEM_IDS.BIO_CATALYST)?.qty ?? 0;

  return (
    <div
      data-testid="fishing-station-modal"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#030a17]/78 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-amber-400/35 bg-[#081728]/95 p-4 text-sky-50 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Hammer className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="text-sm font-bold text-white">Fishing Station</h2>
              <p className="text-[11px] text-sky-200/70">
                Upgrade leveled Pond Rods from Mk I to Mk V Masterwork
              </p>
            </div>
          </div>
          <WindowCloseButton onClick={onClose} />
        </div>

        {ownedRods.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-slate-900/60 p-5 text-center text-xs text-sky-200/75">
            No Pond Rods in your backpack yet. Claim the Starter Pond Kit to get your Bamboo Pond Rod!
          </div>
        ) : (
          <div className="space-y-3">
            {/* Owned Rod Selector Tabs */}
            <div className="grid grid-cols-3 gap-1.5">
              {ownedRods.map(({ spec, slot }) => {
                const lv = Math.max(1, Math.min(MAX_ROD_PERSONAL_LEVEL, slot.rodLevel ?? 1));
                const mk = Math.max(1, Math.min(MAX_ROD_MK_RANK, slot.rodUpgradeRank ?? 1)) as RodMkRank;
                const ready = isRodUpgradeReady(lv, mk);
                const active = activeEntry?.spec.itemId === spec.itemId;
                return (
                  <button
                    key={spec.itemId}
                    type="button"
                    data-testid={`station-rod-${spec.itemId}`}
                    onClick={() => setSelectedRodId(spec.itemId)}
                    className={`relative flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition cursor-pointer ${
                      active
                        ? 'border-amber-300/75 bg-amber-500/18 text-white'
                        : 'border-white/10 bg-slate-900/60 text-sky-100/80 hover:border-sky-300/40'
                    }`}
                  >
                    <img
                      src={getItemIconUrl(spec.itemId)}
                      alt={spec.name}
                      className="h-8 w-8 object-contain [image-rendering:pixelated]"
                    />
                    <span className="truncate w-full text-[10px] font-bold">{spec.name}</span>
                    <span className="font-mono-num text-[9px] text-amber-200">
                      {ROD_MK_LABELS[mk]} · Lv.{lv}
                    </span>
                    {ready && (
                      <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                    )}
                  </button>
                );
              })}
            </div>

            {activeEntry && (() => {
              const { spec, slot } = activeEntry;
              const lv = Math.max(1, Math.min(MAX_ROD_PERSONAL_LEVEL, slot.rodLevel ?? 1));
              const xp = Math.max(0, slot.rodXp ?? 0);
              const nextXp = rodXpForNextLevel(lv);
              const xpPct = lv >= MAX_ROD_PERSONAL_LEVEL ? 100 : Math.min(100, Math.round((xp / Math.max(1, nextXp)) * 100));
              const mk = Math.max(1, Math.min(MAX_ROD_MK_RANK, slot.rodUpgradeRank ?? 1)) as RodMkRank;
              const curStats = computeEffectivePondRodStats(spec.itemId, lv, mk);
              const isMaxMk = mk >= MAX_ROD_MK_RANK;
              const nextMk = isMaxMk ? 5 : ((mk + 1) as 2 | 3 | 4 | 5);
              const nextStats = computeEffectivePondRodStats(spec.itemId, lv, nextMk);
              const recipe = isMaxMk ? null : getRodMkUpgradeRecipe(spec.itemId, nextMk as 2 | 3 | 4 | 5);
              const sigFish = recipe?.signatureFishItemId ? getPondFishSpec(recipe.signatureFishItemId) : null;
              const sigFishQty = recipe?.signatureFishItemId
                ? (inventory.find((s) => s.itemId === recipe.signatureFishItemId)?.qty ?? 0)
                : 0;

              const hasLevel = recipe ? lv >= recipe.requiredRodLevel : false;
              const hasCrystals = recipe ? bioCrystalQty >= recipe.bioCrystals : false;
              const hasBits = recipe ? alterbits >= recipe.digibits : false;
              const hasFish = recipe?.signatureFishItemId ? sigFishQty >= 1 : true;
              const canUpgrade = Boolean(recipe && hasLevel && hasCrystals && hasBits && hasFish);

              return (
                <div className="space-y-3 rounded-xl border border-white/10 bg-slate-900/70 p-3">
                  {/* Rod XP Header */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-white">
                        {spec.name} <span className="text-amber-300">{curStats.mkLabel}</span>
                      </span>
                      <span className="font-mono-num text-[11px] text-cyan-200">
                        Lv.{lv}/{MAX_ROD_PERSONAL_LEVEL}
                        {lv < MAX_ROD_PERSONAL_LEVEL ? ` (${xp}/${nextXp} XP)` : ' MAX'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-black/50 border border-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-[width] duration-300"
                        style={{ width: `${xpPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Current -> Next Mk Stats */}
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    {[
                      { label: 'Cast Range', cur: `${curStats.castRangeTiles}t`, nxt: `${nextStats.castRangeTiles}t` },
                      { label: 'Catch Bar', cur: `${Math.round(curStats.catchBarWidthMult * 100)}%`, nxt: `${Math.round(nextStats.catchBarWidthMult * 100)}%` },
                      { label: 'Stamina Drain', cur: `${curStats.reelStaminaDrain}/s`, nxt: `${nextStats.reelStaminaDrain}/s` },
                      { label: 'Crank DMG', cur: `${curStats.reelerDamagePower}`, nxt: `${nextStats.reelerDamagePower}` },
                      { label: 'Line Tension', cur: `${curStats.lineTensionCapacity}`, nxt: `${nextStats.lineTensionCapacity}` },
                      { label: 'Trophy Odds', cur: `+${curStats.trophyOddsBonusPct}%`, nxt: `+${nextStats.trophyOddsBonusPct}%` },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between rounded-lg border border-white/5 bg-black/30 px-2 py-1"
                      >
                        <span className="text-sky-200/75">{row.label}</span>
                        <span className="font-mono-num font-bold text-white">
                          {row.cur}
                          {!isMaxMk && row.cur !== row.nxt && (
                            <span className="text-emerald-300"> → {row.nxt}</span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>

                  {isMaxMk ? (
                    <div className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 py-2 text-xs font-bold text-amber-200">
                      <Sparkles className="h-4 w-4" />
                      Mk V Masterwork Forged
                    </div>
                  ) : (
                    recipe && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                          <span
                            className={`rounded-md border px-2 py-0.5 ${
                              hasLevel
                                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                : 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                            }`}
                          >
                            Rod Lv.{recipe.requiredRodLevel}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 ${
                              hasCrystals
                                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                : 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                            }`}
                          >
                            Bio-Crystals: {bioCrystalQty}/{recipe.bioCrystals}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 ${
                              hasBits
                                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                : 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                            }`}
                          >
                            DigiBits: {alterbits.toLocaleString()}/{recipe.digibits.toLocaleString()}
                          </span>
                          {sigFish && (
                            <span
                              className={`rounded-md border px-2 py-0.5 ${
                                hasFish
                                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                  : 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                              }`}
                            >
                              {sigFish.name}: {sigFishQty}/1
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          data-testid="fishing-station-upgrade-btn"
                          disabled={!canUpgrade}
                          onClick={() =>
                            dispatchTileAction('fishing_station_upgrade', tx, ty, {
                              rodItemId: spec.itemId,
                            })
                          }
                          className="w-full rounded-xl border border-amber-300/60 bg-amber-500/25 py-2 text-xs font-bold text-white hover:bg-amber-500/40 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                        >
                          Forge {ROD_MK_LABELS[nextMk as RodMkRank]} Upgrade
                        </button>
                      </div>
                    )
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
};
