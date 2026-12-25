import React, { useMemo, useState } from 'react';
import { FlaskConical, Sparkles } from 'lucide-react';
import { useGameActions } from '../../contexts/GameActionsContext.tsx';
import { getItemDef } from '../../game/catalog.ts';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import {
  FISHING_STATION_BIO_CRYSTAL_COST,
  POND_CRAFTABLE_DECOR_IDS,
  POND_ITEM_IDS,
  getPondFishSpec,
  getUnlockedPondDecorIds,
  isPondFishItemId,
} from '../../game/pondCatalog.ts';
import type { WorldState } from '../../game/worldGen.ts';
import { WindowCloseButton } from '../WindowCloseButton.tsx';

export interface BioInfuserModalProps {
  world: WorldState;
  tx: number;
  ty: number;
  inventory: InventorySlot[];
  onClose: () => void;
}

export const BioInfuserModal: React.FC<BioInfuserModalProps> = ({
  world,
  tx,
  ty,
  inventory,
  onClose,
}) => {
  const { dispatchTileAction } = useGameActions();
  const [tab, setTab] = useState<'catalyst' | 'decor'>('catalyst');
  const [selectedFishId, setSelectedFishId] = useState<number | null>(null);

  const ownedFish = useMemo(
    () => inventory.filter((s) => s.qty > 0 && isPondFishItemId(s.itemId)),
    [inventory]
  );

  const bioCrystalQty = inventory.find((s) => s.itemId === POND_ITEM_IDS.BIO_CRYSTAL)?.qty ?? 0;

  const activeFishId =
    selectedFishId && ownedFish.some((f) => f.itemId === selectedFishId)
      ? selectedFishId
      : ownedFish[0]?.itemId ?? null;

  const unlockedDecor = useMemo(
    () => getUnlockedPondDecorIds(world.pondMilestonesClaimed),
    [world.pondMilestonesClaimed]
  );

  return (
    <div
      data-testid="bio-infuser-modal"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030a17]/75 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-teal-400/35 bg-[#081728]/95 p-4 text-sky-50 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-teal-300" />
            <div>
              <h2 className="text-sm font-bold text-white">Bio-Infuser</h2>
              <p className="text-[11px] text-sky-200/70">Refine pond fish into Bio-Crystals or craft Stations &amp; Decor</p>
            </div>
          </div>
          <WindowCloseButton onClick={onClose} />
        </div>

        <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-900/80 p-1">
          <button
            type="button"
            onClick={() => setTab('catalyst')}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'catalyst' ? 'bg-teal-500/25 text-teal-200 border border-teal-400/40' : 'text-sky-200/70 hover:text-white'
            }`}
          >
            Bio-Crystals
          </button>
          <button
            type="button"
            onClick={() => setTab('decor')}
            className={`rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'decor' ? 'bg-teal-500/25 text-teal-200 border border-teal-400/40' : 'text-sky-200/70 hover:text-white'
            }`}
          >
            Craft &amp; Decor
          </button>
        </div>

        {/* Always-unlocked Fishing Station crafting card in Craft & Decor tab */}
        {tab === 'decor' && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-950/25 p-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={getItemIconUrl(POND_ITEM_IDS.FISHING_STATION)}
                alt="Fishing Station"
                className="h-9 w-9 shrink-0 [image-rendering:pixelated]"
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-white">Fishing Station</div>
                <div className="text-[10px] text-amber-200/85">
                  Cost: {FISHING_STATION_BIO_CRYSTAL_COST}× Bio-Crystal ({bioCrystalQty} owned)
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="craft-fishing-station-btn"
              disabled={bioCrystalQty < FISHING_STATION_BIO_CRYSTAL_COST}
              onClick={() =>
                dispatchTileAction('bio_infuser_refine', tx, ty, { mode: 'fishing_station' })
              }
              className="rounded-lg border border-amber-300/50 bg-amber-500/25 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-500/40 disabled:opacity-40 cursor-pointer shrink-0"
            >
              Craft
            </button>
          </div>
        )}

        {ownedFish.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-slate-900/60 p-5 text-center text-xs text-sky-200/75">
            No pond fish in your backpack yet. Cast your Pond Rod into a pond to catch some!
          </div>
        ) : tab === 'catalyst' ? (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {ownedFish.map((slot) => {
              const spec = getPondFishSpec(slot.itemId);
              if (!spec) return null;
              return (
                <div
                  key={slot.itemId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/60 p-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={getItemIconUrl(slot.itemId)}
                      alt={spec.name}
                      className="h-9 w-9 shrink-0 [image-rendering:pixelated]"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">
                        {spec.name} <span className="text-sky-300/70">×{slot.qty}</span>
                      </div>
                      <div className="text-[10px] text-teal-300">
                        Yields +{spec.catalystYield} Bio-Crystal
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      dispatchTileAction('bio_infuser_refine', tx, ty, {
                        mode: 'catalyst',
                        fishItemId: slot.itemId,
                      })
                    }
                    className="shrink-0 rounded-lg border border-teal-400/45 bg-teal-500/20 px-2.5 py-1.5 text-[11px] font-bold text-teal-100 hover:bg-teal-500/35"
                  >
                    Refine
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-sky-300/75">
                Fish Ingredient
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ownedFish.map((slot) => {
                  const spec = getPondFishSpec(slot.itemId);
                  if (!spec) return null;
                  const active = activeFishId === slot.itemId;
                  return (
                    <button
                      key={slot.itemId}
                      type="button"
                      onClick={() => setSelectedFishId(slot.itemId)}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] ${
                        active
                          ? 'border-teal-300 bg-teal-500/25 text-white'
                          : 'border-white/10 bg-slate-900/60 text-sky-200/80'
                      }`}
                    >
                      <img src={getItemIconUrl(slot.itemId)} alt="" className="h-5 w-5 [image-rendering:pixelated]" />
                      <span>×{slot.qty}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {POND_CRAFTABLE_DECOR_IDS.map((decorId) => {
                const def = getItemDef(decorId);
                const isUnlocked = unlockedDecor.has(decorId);
                return (
                  <div
                    key={decorId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/60 p-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={getItemIconUrl(decorId)}
                        alt={def?.name ?? ''}
                        className={`h-9 w-9 shrink-0 [image-rendering:pixelated] ${isUnlocked ? '' : 'opacity-35 grayscale'}`}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-white">{def?.name ?? decorId}</div>
                        <div className="text-[10px] text-sky-200/70">
                          {isUnlocked ? '1× Any Pond Fish' : 'Unlock in Pond Codex'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!isUnlocked || !activeFishId}
                      onClick={() => {
                        if (!activeFishId) return;
                        dispatchTileAction('bio_infuser_refine', tx, ty, {
                          mode: 'decor',
                          fishItemId: activeFishId,
                          decorItemId: decorId,
                        });
                      }}
                      className="shrink-0 flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-bold text-sky-100 disabled:opacity-40"
                    >
                      <Sparkles className="h-3 w-3" /> Craft
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
