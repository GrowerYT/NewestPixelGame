import React, { useMemo, useState } from 'react';
import { getItemDef, ITEM_IDS } from '../../game/catalog.ts';
import {
  getSortedCraftingRecipes,
  type CraftingRecipeCategory,
} from '../../game/catalogRecipes.ts';
import type { InventorySlot } from '../../game/network.ts';
import { getItemIconUrl } from '../../game/pixelArt.ts';
import { AlteriaWindow } from '../AlteriaWindow.tsx';

export interface CraftingStationModalProps {
  open: boolean;
  inventory: InventorySlot[];
  onClose: () => void;
  onCraft: (recipeId: string) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string } | void;
}

export const CraftingStationModal: React.FC<CraftingStationModalProps> = ({
  open,
  inventory,
  onClose,
  onCraft,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | CraftingRecipeCategory>('all');
  const [busyRecipeId, setBusyRecipeId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const groups = useMemo(() => getSortedCraftingRecipes(), []);

  const ownedByItemId = useMemo(() => {
    const counts = new Map<number, number>();
    for (const slot of inventory) {
      counts.set(slot.itemId, (counts.get(slot.itemId) ?? 0) + slot.qty);
    }
    return counts;
  }, [inventory]);

  if (!open) return null;

  const visibleGroups =
    activeCategory === 'all'
      ? groups
      : groups.filter((group) => group.category === activeCategory);

  const handleCraft = async (recipeId: string, recipeName: string, outputQty: number) => {
    if (busyRecipeId !== null) return;
    setBusyRecipeId(recipeId);
    setFeedback(null);
    try {
      const res = await onCraft(recipeId);
      if (!res) {
        setFeedback({ text: 'Crafting action unavailable.', tone: 'err' });
      } else if (!res.ok) {
        setFeedback({ text: res.error ?? 'Could not craft item.', tone: 'err' });
      } else {
        setFeedback({ text: `Crafted ${outputQty}× ${recipeName}.`, tone: 'ok' });
      }
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Crafting failed.',
        tone: 'err',
      });
    } finally {
      setBusyRecipeId(null);
    }
  };

  return (
    <AlteriaWindow
      testId="crafting-station-modal"
      closeTestId="crafting-station-close-btn"
      closeAriaLabel="Close Crafting Station"
      title="Crafting Station"
      subtitle="Process raw materials, forge tool parts, and assemble Scavenger tools"
      accent="teal"
      maxWidthClass="max-w-[660px]"
      heightClass="max-h-[84dvh]"
      onClose={onClose}
      icon={
        <img
          src={getItemIconUrl(ITEM_IDS.CRAFTING_STATION)}
          alt=""
          className="w-7 h-7 pixelated object-contain rounded-[4px] border border-[#2dd4bf]/50 bg-[#071824] p-0.5"
        />
      }
    >
      {/* Category filter tabs */}
      <div className="px-3 py-2 border-b border-[#2c537e]/60 bg-[#071326]/90 flex items-center gap-1.5 overflow-x-auto shrink-0">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`px-2.5 py-1 rounded-[6px] border text-[11px] font-bold uppercase tracking-wide whitespace-nowrap transition-colors ${
            activeCategory === 'all'
              ? 'border-[#2dd4bf] bg-[#0f3b3e] text-[#ccfbf1]'
              : 'border-[#2c537e]/70 bg-[#0b1f38] text-[#96b7d8] hover:text-[#ecf6ff]'
          }`}
        >
          All Recipes
        </button>
        {groups.map((group) => (
          <button
            key={group.category}
            type="button"
            data-testid={`crafting-tab-${group.category}`}
            onClick={() => setActiveCategory(group.category)}
            className={`px-2.5 py-1 rounded-[6px] border text-[11px] font-bold uppercase tracking-wide whitespace-nowrap transition-colors ${
              activeCategory === group.category
                ? 'border-[#2dd4bf] bg-[#0f3b3e] text-[#ccfbf1]'
                : 'border-[#2c537e]/70 bg-[#0b1f38] text-[#96b7d8] hover:text-[#ecf6ff]'
            }`}
          >
            {group.label}
          </button>
        ))}
      </div>

      {/* Scrollable recipe list */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3 bg-[#061121]/95">
        {feedback && (
          <div
            data-testid="crafting-station-feedback"
            role="status"
            className={`px-3 py-1.5 rounded-[7px] border text-xs font-bold ${
              feedback.tone === 'ok'
                ? 'border-[#34d399]/60 bg-[#064e3b]/55 text-[#a7f3d0]'
                : 'border-[#f87171]/60 bg-[#450a0a]/65 text-[#fecaca]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {visibleGroups.map((group) => (
          <section
            key={group.category}
            data-testid={`crafting-group-${group.category}`}
            className="flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between px-1">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#5eead4]">
                {group.label}
              </h3>
              <span className="text-[10px] font-mono-num text-[#7ea1c4]">
                {group.recipes.length} {group.recipes.length === 1 ? 'recipe' : 'recipes'}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {group.recipes.map((recipe) => {
                const outputDef = getItemDef(recipe.outputItemId);
                const canCraft = recipe.inputs.every(
                  (inp) => (ownedByItemId.get(inp.itemId) ?? 0) >= inp.qty
                );
                const isBusy = busyRecipeId === recipe.id;

                return (
                  <div
                    key={recipe.id}
                    data-testid={`crafting-recipe-${recipe.id}`}
                    className={`rounded-[9px] border p-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5 transition-colors ${
                      canCraft
                        ? 'border-[#2dd4bf]/45 bg-[#0a1f36]/95'
                        : 'border-[#254061]/70 bg-[#071426]/85'
                    }`}
                  >
                    {/* Output icon & name */}
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-[7px] border border-[#346094]/80 bg-[#050e1c] flex items-center justify-center shrink-0 relative">
                        <img
                          src={getItemIconUrl(recipe.outputItemId)}
                          alt={recipe.name}
                          className="w-8 h-8 pixelated object-contain"
                        />
                        {recipe.outputQty > 1 && (
                          <span className="absolute -bottom-1 -right-1 px-1 rounded-[4px] border border-[#2dd4bf]/60 bg-[#0f3b3e] text-[9px] font-mono-num font-bold text-[#99f6e4] leading-tight">
                            ×{recipe.outputQty}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-[13px] font-extrabold text-[#ecf6ff] truncate">
                          {recipe.name}
                        </div>
                        {outputDef?.description && (
                          <div className="text-[10.5px] text-[#8aaed1] truncate">
                            {outputDef.description}
                          </div>
                        )}

                        {/* Ingredient chips */}
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {recipe.inputs.map((inp) => {
                            const owned = ownedByItemId.get(inp.itemId) ?? 0;
                            const met = owned >= inp.qty;
                            const inpName = getItemDef(inp.itemId)?.name ?? `Item #${inp.itemId}`;
                            return (
                              <span
                                key={`${recipe.id}-${inp.itemId}`}
                                data-testid={`crafting-ingredient-${recipe.id}-${inp.itemId}`}
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] border text-[10px] font-semibold ${
                                  met
                                    ? 'border-[#34d399]/55 bg-[#064e3b]/50 text-[#a7f3d0]'
                                    : 'border-[#f87171]/45 bg-[#3b1219]/60 text-[#fca5a5]'
                                }`}
                              >
                                <img
                                  src={getItemIconUrl(inp.itemId)}
                                  alt=""
                                  className="w-3.5 h-3.5 pixelated object-contain shrink-0"
                                />
                                <span className="truncate max-w-[110px]">{inpName}</span>
                                <span className="font-mono-num font-bold">
                                  {owned}/{inp.qty}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Craft button */}
                    <button
                      type="button"
                      data-testid={`crafting-btn-${recipe.id}`}
                      disabled={!canCraft || busyRecipeId !== null}
                      onClick={() => void handleCraft(recipe.id, recipe.name, recipe.outputQty)}
                      className={`px-3.5 py-2 rounded-[7px] border text-xs font-extrabold uppercase tracking-wider shrink-0 transition-colors ${
                        canCraft && busyRecipeId === null
                          ? 'border-[#2dd4bf] bg-[#0f766e] hover:bg-[#115e59] text-[#f0fdfa] cursor-pointer active:translate-y-[1px]'
                          : 'border-[#334155]/80 bg-[#0f172a]/90 text-[#64748b] cursor-not-allowed'
                      }`}
                    >
                      {isBusy ? 'Crafting…' : 'Craft'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </AlteriaWindow>
  );
};

export default CraftingStationModal;
