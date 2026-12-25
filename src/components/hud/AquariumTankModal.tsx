import React, { useMemo } from 'react';
import { Fish } from 'lucide-react';
import { useGameActions } from '../../contexts/GameActionsContext.tsx';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import { getPondFishSpec, isPondFishItemId } from '../../game/pondCatalog.ts';
import type { AquariumTankRecord } from '../../game/worldGen.ts';
import { WindowCloseButton } from '../WindowCloseButton.tsx';

export interface AquariumTankModalProps {
  tx: number;
  ty: number;
  tank: AquariumTankRecord | null;
  inventory: InventorySlot[];
  onClose: () => void;
}

export const AquariumTankModal: React.FC<AquariumTankModalProps> = ({
  tx,
  ty,
  tank,
  inventory,
  onClose,
}) => {
  const { dispatchTileAction } = useGameActions();
  const ownedFish = useMemo(
    () => inventory.filter((s) => s.qty > 0 && isPondFishItemId(s.itemId)),
    [inventory]
  );

  const currentFish = tank?.fishItemId ? getPondFishSpec(tank.fishItemId) : null;

  return (
    <div
      data-testid="aquarium-tank-modal"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#030a17]/75 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-sky-400/35 bg-[#07182c]/95 p-4 text-sky-50 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Fish className="h-5 w-5 text-sky-300" />
            <div>
              <h2 className="text-sm font-bold text-white">Aquarium Tank</h2>
              <p className="text-[11px] text-sky-200/70">Showcase a caught pond fish swimming live</p>
            </div>
          </div>
          <WindowCloseButton onClick={onClose} />
        </div>

        <div className="mb-3 rounded-xl border border-sky-400/30 bg-gradient-to-b from-sky-900/60 to-cyan-950/70 p-3 flex items-center justify-between gap-3">
          {currentFish ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={getItemIconUrl(currentFish.itemId)}
                  alt={currentFish.name}
                  className="h-12 w-12 shrink-0 [image-rendering:pixelated]"
                />
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-white">{currentFish.name}</div>
                  <div className="text-xs text-sky-200/80 capitalize">
                    {tank?.fishSizeTier ?? 'medium'}
                    {tank?.fishWeightGrams ? ` · ${tank.fishWeightGrams}g` : ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => dispatchTileAction('aquarium_tank', tx, ty, { action: 'withdraw' })}
                className="shrink-0 rounded-lg border border-amber-400/45 bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-500/35"
              >
                Retrieve
              </button>
            </>
          ) : (
            <div className="w-full py-2 text-center text-xs text-sky-200/75">
              Tank is empty — choose a fish below to release inside!
            </div>
          )}
        </div>

        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
          {ownedFish.length === 0 ? (
            <div className="text-center text-xs text-sky-200/60 py-3">
              No pond fish in your backpack.
            </div>
          ) : (
            ownedFish.map((slot) => {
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
                      className="h-8 w-8 shrink-0 [image-rendering:pixelated]"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">
                        {spec.name} <span className="text-sky-300/70">×{slot.qty}</span>
                      </div>
                      <div className="text-[10px] capitalize text-sky-200/65">{spec.tier} tier</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      dispatchTileAction('aquarium_tank', tx, ty, {
                        action: 'store',
                        fishItemId: slot.itemId,
                      })
                    }
                    className="shrink-0 rounded-lg border border-sky-400/45 bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-100 hover:bg-sky-500/35"
                  >
                    Display
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
