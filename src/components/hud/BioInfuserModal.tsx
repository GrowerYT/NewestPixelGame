import React, { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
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
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#030712]/82 backdrop-blur-xs p-3 sm:p-4"
    >
      {/* Outer 2.5D Antique Brass & Obsidian Steampunk Frame */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-xl border-2 border-[#d97706] bg-gradient-to-b from-[#171219] via-[#0c101b] to-[#060911] p-[3px] text-sky-50 shadow-[0_0_38px_rgba(245,158,11,0.18),0_24px_60px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(254,240,138,0.45)]"
      >
        {/* Corner Brass Plates + Rivets */}
        <span aria-hidden="true" className="pointer-events-none absolute -top-1.5 -left-1.5 h-3.5 w-3.5 rounded-[3px] border border-[#fde68a] bg-gradient-to-br from-[#fbbf24] to-[#78350f] shadow-md flex items-center justify-center">
          <span className="h-1 w-1 rounded-full bg-[#451a03]" />
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute -top-1.5 -right-1.5 h-3.5 w-3.5 rounded-[3px] border border-[#fde68a] bg-gradient-to-br from-[#fbbf24] to-[#78350f] shadow-md flex items-center justify-center">
          <span className="h-1 w-1 rounded-full bg-[#451a03]" />
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-1.5 -left-1.5 h-3.5 w-3.5 rounded-[3px] border border-[#fde68a] bg-gradient-to-br from-[#fbbf24] to-[#78350f] shadow-md flex items-center justify-center">
          <span className="h-1 w-1 rounded-full bg-[#451a03]" />
        </span>
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 rounded-[3px] border border-[#fde68a] bg-gradient-to-br from-[#fbbf24] to-[#78350f] shadow-md flex items-center justify-center">
          <span className="h-1 w-1 rounded-full bg-[#451a03]" />
        </span>

        {/* Inner Obsidian Chamber with Etched Bronze Rim & Runic Telemetry */}
        <div className="relative rounded-[9px] border border-[#78350f]/80 bg-[radial-gradient(circle_at_top,#132032_0%,#090e1a_58%,#05070e_100%)] p-3.5 sm:p-4">
          {/* Glowing Alchemical Rune Trim Strip */}
          <div className="mb-2.5 flex items-center justify-between border-b border-[#b45309]/50 pb-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-[#d97706]/80 bg-gradient-to-b from-[#1e1b24] to-[#080d18] p-1 shadow-[inset_0_0_12px_rgba(45,212,191,0.32)]">
                <img
                  src={getItemIconUrl(POND_ITEM_IDS.BIO_INFUSER)}
                  alt="Bio-Infuser"
                  className="h-8 w-8 [image-rendering:pixelated]"
                />
                <span aria-hidden="true" className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full border border-[#0f172a] bg-[#2dd4bf] shadow-[0_0_8px_#2dd4bf]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-sm font-black uppercase tracking-wider text-[#fef3c7] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
                    Bio-Infuser
                  </h2>
                  <span
                    aria-hidden="true"
                    className="font-mono text-[11px] tracking-[0.2em] text-[#5eead4] drop-shadow-[0_0_6px_rgba(45,212,191,0.85)] select-none"
                  >
                    🜂 🜄 🝤
                  </span>
                </div>
                <p className="text-[11px] text-[#99f6e4]/80 truncate">
                  Transmute pond catches into Bio-Crystals &amp; relics
                </p>
              </div>
            </div>
            <WindowCloseButton onClick={onClose} ariaLabel="Close Bio-Infuser" />
          </div>

          {/* Steampunk Tab Switchers & Crystal Retort Counter */}
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="grid flex-1 grid-cols-2 gap-1 rounded-lg border border-[#92400e]/70 bg-[#060912]/90 p-1 shadow-inner">
              <button
                type="button"
                onClick={() => setTab('catalyst')}
                className={`rounded-md py-1.5 text-xs font-bold tracking-wide transition cursor-pointer ${
                  tab === 'catalyst'
                    ? 'border border-[#2dd4bf]/70 bg-gradient-to-b from-[#115e59]/80 to-[#0f3f3c]/90 text-[#ccfbf1] shadow-[0_0_12px_rgba(45,212,191,0.28)]'
                    : 'text-[#cbd5e1]/70 hover:text-[#fef3c7]'
                }`}
              >
                Bio-Crystals
              </button>
              <button
                type="button"
                onClick={() => setTab('decor')}
                className={`rounded-md py-1.5 text-xs font-bold tracking-wide transition cursor-pointer ${
                  tab === 'decor'
                    ? 'border border-[#f59e0b]/75 bg-gradient-to-b from-[#92400e]/85 to-[#451a03]/90 text-[#fef3c7] shadow-[0_0_12px_rgba(245,158,11,0.28)]'
                    : 'text-[#cbd5e1]/70 hover:text-[#fef3c7]'
                }`}
              >
                Craft &amp; Decor
              </button>
            </div>
            <div
              title="Owned Bio-Crystals"
              className="flex items-center gap-1.5 rounded-lg border border-[#d97706]/65 bg-gradient-to-b from-[#151e2e] to-[#090e1a] px-2.5 py-1.5 text-xs font-mono font-bold text-[#5eead4] shadow-[inset_0_0_10px_rgba(45,212,191,0.2)] shrink-0"
            >
              <img
                src={getItemIconUrl(POND_ITEM_IDS.BIO_CATALYST)}
                alt="Bio-Crystal"
                className="h-5 w-5 [image-rendering:pixelated]"
              />
              <span>{bioCrystalQty}</span>
            </div>
          </div>

          {/* Always-unlocked Fishing Station crafting card in Craft & Decor tab */}
          {tab === 'decor' && (
            <div className="mb-2.5 flex items-center justify-between gap-2 rounded-lg border border-[#d97706]/65 bg-gradient-to-r from-[#291709]/85 via-[#17121b]/90 to-[#0e1422]/90 p-2.5 shadow-[inset_0_1px_0_rgba(253,230,138,0.2)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#b45309]/70 bg-[#080c16] p-1">
                  <img
                    src={getItemIconUrl(POND_ITEM_IDS.FISHING_STATION)}
                    alt="Fishing Station"
                    className="h-8 w-8 [image-rendering:pixelated]"
                  />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#fef3c7]">Fishing Station</div>
                  <div className="text-[10.5px] text-[#fcd34d]/85">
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
                className="rounded-md border border-[#fbbf24]/80 bg-gradient-to-b from-[#d97706] to-[#92400e] px-3 py-1.5 text-[11px] font-black uppercase tracking-wide text-[#fefce8] shadow hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
              >
                Forge
              </button>
            </div>
          )}

          {ownedFish.length === 0 ? (
            <div className="rounded-lg border border-[#78350f]/55 bg-[#070b14]/85 p-5 text-center text-xs text-[#94a3b8]">
              <span className="block mb-1 font-mono text-sm text-[#5eead4]/75">🜍</span>
              No pond fish in your backpack yet. Cast your Pond Rod into a pond to gather reagent catches!
            </div>
          ) : tab === 'catalyst' ? (
            <div className="space-y-2 max-h-68 overflow-y-auto pr-1">
              {ownedFish.map((slot) => {
                const spec = getPondFishSpec(slot.itemId);
                if (!spec) return null;
                return (
                  <div
                    key={slot.itemId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#92400e]/55 bg-[#0a101d]/90 px-2.5 py-2 hover:border-[#2dd4bf]/60 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#334155] bg-[#060911]">
                        <img
                          src={getItemIconUrl(slot.itemId)}
                          alt={spec.name}
                          className="h-8 w-8 [image-rendering:pixelated]"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-[#f8fafc]">
                          {spec.name} <span className="text-[#fcd34d]">×{slot.qty}</span>
                        </div>
                        <div className="text-[10.5px] font-medium text-[#5eead4]">
                          Distills +{spec.catalystYield} Bio-Crystal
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
                      className="shrink-0 rounded-md border border-[#2dd4bf]/75 bg-gradient-to-b from-[#0d9488] to-[#115e59] px-3 py-1.5 text-[11px] font-bold text-[#f0fdfa] shadow hover:brightness-110 cursor-pointer"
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
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#fcd34d]/85">
                  Select Fish Reagent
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
                        className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-bold cursor-pointer transition ${
                          active
                            ? 'border-[#2dd4bf] bg-[#115e59]/65 text-white shadow-[0_0_8px_rgba(45,212,191,0.35)]'
                            : 'border-[#78350f]/55 bg-[#0a101d]/85 text-[#cbd5e1] hover:border-[#d97706]'
                        }`}
                      >
                        <img src={getItemIconUrl(slot.itemId)} alt="" className="h-5 w-5 [image-rendering:pixelated]" />
                        <span>×{slot.qty}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {POND_CRAFTABLE_DECOR_IDS.map((decorId) => {
                  const def = getItemDef(decorId);
                  const isUnlocked = unlockedDecor.has(decorId);
                  return (
                    <div
                      key={decorId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#92400e]/50 bg-[#0a101d]/90 p-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#334155] bg-[#060911]">
                          <img
                            src={getItemIconUrl(decorId)}
                            alt={def?.name ?? ''}
                            className={`h-8 w-8 [image-rendering:pixelated] ${isUnlocked ? '' : 'opacity-35 grayscale'}`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">{def?.name ?? decorId}</div>
                          <div className="text-[10px] text-[#94a3b8]">
                            {isUnlocked ? 'Requires 1× Selected Fish' : 'Unlock in Pond Codex'}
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
                        className="shrink-0 flex items-center gap-1 rounded-md border border-[#f59e0b]/70 bg-gradient-to-b from-[#b45309] to-[#78350f] px-2.5 py-1.5 text-[11px] font-bold text-[#fef3c7] hover:brightness-110 disabled:opacity-40 cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3 text-[#5eead4]" /> Infuse
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Bottom Alchemical Rune Telemetry Footer */}
          <div className="mt-2.5 flex items-center justify-between border-t border-[#78350f]/45 pt-1.5 text-[10px] font-mono text-[#64748b] select-none">
            <span className="text-[#2dd4bf]/75">🜍 AETHER RETORT ({tx}, {ty})</span>
            <span className="text-[#d97706]/80">BRASS-OBSIDIAN MK.II</span>
          </div>
        </div>
      </div>
    </div>
  );
};
