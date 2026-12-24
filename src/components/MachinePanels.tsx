import React, { useEffect, useMemo, useState } from 'react';
import { Coins, Lock, Package, Power } from 'lucide-react';
import { getItemDef, ITEM_IDS } from '../game/catalog.ts';
import type { InventorySlot } from '../game/network.ts';
import { getItemIconUrl } from '../game/pixelArt.ts';
import { formatHudNumber } from '../game/format.ts';
import {
  VAULTBOX_SLOT_COUNT,
  type AtmMachineRecord,
  type VaultboxRecord,
} from '../game/worldGen.ts';
import { RedGemIcon } from './RedGemIcon.tsx';
import {
  ATM_POWER_MILLI_UNITS,
  formatPowerUnits,
  getProviderStatus,
  type HomeworldPowerSummary,
} from '../game/homeworld.ts';

interface AtmPanelProps {
  atm: AtmMachineRecord;
  nowMs: number;
  canManage?: boolean;
  powerSummary?: HomeworldPowerSummary | null;
  onToggleActive?: (active: boolean) => void;
}

export const AtmPanel: React.FC<AtmPanelProps> = ({
  atm,
  nowMs,
  canManage = false,
  powerSummary = null,
  onToggleActive,
}) => {
  const intervalMs = Math.max(1, atm.intervalMs || 30 * 60 * 1000);
  const status = getProviderStatus(atm);
  const lastMs = atm.cycleStartedAtMs || atm.lastHarvestMs || atm.placedAtMs || nowMs;
  const elapsedMs = status === 'active' ? Math.max(0, nowMs - lastMs) : 0;
  const remSec =
    status === 'active'
      ? Math.max(0, Math.ceil((intervalMs - elapsedMs) / 1000))
      : Math.ceil(intervalMs / 1000);
  const remMin = Math.floor(remSec / 60);
  const remS = remSec % 60;
  const pct =
    status === 'ready'
      ? 100
      : status === 'active'
        ? Math.min(100, Math.round((elapsedMs / intervalMs) * 100))
        : 0;
  const hasEnoughPower = !powerSummary || powerSummary.availableMilliUnits >= ATM_POWER_MILLI_UNITS;
  const atmCostLabel = formatPowerUnits(ATM_POWER_MILLI_UNITS);

  return (
    <div data-testid="atm-panel" className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-pixel text-[10px] text-[#fde68a]">
          <Coins className="w-3.5 h-3.5 text-[#f5b942] shrink-0" />
          <span>ATM Machine</span>
        </div>
        <span
          data-testid="atm-status-badge"
          className={`px-1.5 py-0.5 rounded-[6px] border text-[9px] font-mono-num font-bold uppercase ${
            status === 'idle'
              ? 'bg-[#3b0b12]/80 border-[#f87171]/60 text-[#fca5a5]'
              : status === 'ready'
                ? 'bg-[#052e16]/80 border-[#34d399]/65 text-[#6ee7b7]'
                : 'bg-[#082c4f]/80 border-[#38bdf8]/55 text-[#7dd3fc]'
          }`}
        >
          {status === 'idle' ? 'IDLE' : status === 'ready' ? 'READY' : 'ACTIVE'}
        </span>
      </div>
      <div className="flex items-center justify-between text-[10px] text-[#96b7d8] font-mono-num">
        <span>Draw: {atmCostLabel} U · 5–125 Gems</span>
        {powerSummary && (
          <span className={hasEnoughPower ? 'text-[#7dd3fc] font-bold' : 'text-[#fca5a5] font-bold'}>
            Free: {formatPowerUnits(powerSummary.availableMilliUnits)} U
          </span>
        )}
      </div>
      {status === 'idle' ? (
        <div className="rounded-[8px] bg-[#2a0a10]/85 border border-[#f87171]/60 p-2 text-[11px] font-bold text-[#fca5a5]">
          Standby Mode — Activate to run one mint cycle ({atmCostLabel} U reserved while active).
        </div>
      ) : status === 'ready' ? (
        <div className="rounded-[8px] bg-[#052e16]/80 border border-[#34d399]/70 p-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-pixel text-[10px] text-[#6ee7b7]">
              READY! PUNCH ATM TO COLLECT
            </div>
            <div className="text-[10px] text-[#96b7d8]">
              Power released · Returns to Idle on collect
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] bg-[#3b2506]/80 border border-[#f5b942]/55 text-xs font-mono-num font-bold text-[#fde68a] shrink-0">
            <RedGemIcon className="w-3.5 h-3.5 shrink-0" />
            <span>+{formatHudNumber(atm.storedGems)}</span>
          </span>
        </div>
      ) : (
        <div className="hud-subpanel p-2 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#96b7d8]">Mint Cycle ({Math.round(intervalMs / 60000)}m)</span>
            <span className="font-mono-num font-bold text-[#38bdf8]">
              {remMin}m {String(remS).padStart(2, '0')}s
            </span>
          </div>
          <div className="h-2 rounded-[6px] bg-[#060d1b] border border-[#2c537e] overflow-hidden">
            <div
              className="h-full rounded-[4px] bg-[#f5b942] transition-[width]"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}
      {canManage && onToggleActive && status !== 'ready' && (
        <button
          type="button"
          data-testid="atm-power-toggle"
          disabled={status === 'idle' && !hasEnoughPower}
          onClick={() => onToggleActive(status === 'idle')}
          className={`pixel-btn w-full disabled:opacity-45 !py-1.5 !text-[10px] gap-1.5 ${
            status === 'idle' ? 'pixel-btn-emerald' : 'pixel-btn-primary'
          }`}
        >
          <Power className="w-3.5 h-3.5" />
          <span>
            {status === 'idle'
              ? hasEnoughPower
                ? `Activate Cycle (-${atmCostLabel} U)`
                : `Insufficient Power (Need ${atmCostLabel} U)`
              : `Deactivate to Idle (+${atmCostLabel} U)`}
          </span>
        </button>
      )}
    </div>
  );
};

interface VaultboxPanelProps {
  vaultbox: VaultboxRecord;
  worldOwnerId?: string | null;
  playerId: string;
  isAdminBypass?: boolean;
  inventory: InventorySlot[];
  onDeposit: (
    itemId: number,
    qty: number,
    slotIndex?: number,
    invIndex?: number,
    rodInstanceId?: string,
    fishInstanceId?: string
  ) => void;
  onWithdraw: (slotIndex: number, qty?: number) => void;
}

export const VaultboxPanel: React.FC<VaultboxPanelProps> = ({
  vaultbox,
  worldOwnerId = null,
  playerId,
  isAdminBypass = false,
  inventory,
  onDeposit,
  onWithdraw,
}) => {
  const effectiveOwnerId = worldOwnerId ?? vaultbox.ownerId;
  const isOwner = effectiveOwnerId === playerId || isAdminBypass;
  const occupiedSlots = useMemo(
    () =>
      (vaultbox.slots ?? []).filter(
        (s): s is NonNullable<typeof s> => Boolean(s && s.qty > 0)
      ),
    [vaultbox.slots]
  );
  const usedCount = occupiedSlots.length;
  const canAddMore = usedCount < VAULTBOX_SLOT_COUNT;

  const depositable = inventory
    .map((slot, invIndex) => ({ slot, invIndex }))
    .filter(
      ({ slot }) =>
        slot.qty > 0 && slot.itemId !== ITEM_IDS.FIST && slot.itemId !== ITEM_IDS.WRENCH
    );

  const [view, setView] = useState<'vault' | 'inventory'>('vault');
  const [selectedWithdrawIdx, setSelectedWithdrawIdx] = useState<number | null>(null);
  const [withdrawCustomQty, setWithdrawCustomQty] = useState<string>('1');
  const [selectedInvKey, setSelectedInvKey] = useState<string | null>(null);
  const [depositCustomQty, setDepositCustomQty] = useState<string>('1');

  const selectedWithdrawSlot =
    selectedWithdrawIdx !== null ? occupiedSlots[selectedWithdrawIdx] ?? null : null;

  const selectedDepositEntry =
    selectedInvKey !== null
      ? depositable.find(
          ({ slot, invIndex }) => `${slot.itemId}-${invIndex}` === selectedInvKey
        ) ?? null
      : null;

  useEffect(() => {
    if (selectedWithdrawIdx !== null && !occupiedSlots[selectedWithdrawIdx]) {
      setSelectedWithdrawIdx(null);
    }
  }, [occupiedSlots, selectedWithdrawIdx]);

  if (view === 'inventory' && isOwner) {
    return (
      <div
        data-testid="vaultbox-inventory-view"
        className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-pixel text-[10px] text-[#38bdf8]">
            Store Item From Backpack
          </span>
          <button
            type="button"
            data-testid="vaultbox-inventory-back"
            onClick={() => {
              setSelectedInvKey(null);
              setView('vault');
            }}
            className="pixel-btn !py-0.5 !px-2 !text-[10px]"
          >
            Back
          </button>
        </div>

        {depositable.length === 0 ? (
          <div className="pixel-slot p-3 text-center text-[11px] text-[#96b7d8]">
            No items available in Backpack to store.
          </div>
        ) : (
          <div
            data-testid="vaultbox-inventory-grid"
            className="grid grid-cols-4 gap-1.5 max-h-40 overflow-y-auto pr-0.5"
          >
            {depositable.map(({ slot, invIndex }) => {
              const key = `${slot.itemId}-${invIndex}`;
              const def = getItemDef(slot.itemId);
              const isSelected = selectedInvKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  data-testid={`vaultbox-inv-item-${slot.itemId}`}
                  title={`${def?.name ?? `#${slot.itemId}`} ×${formatHudNumber(slot.qty)}`}
                  onClick={() => {
                    if (isSelected) {
                      setSelectedInvKey(null);
                    } else {
                      setSelectedInvKey(key);
                      setDepositCustomQty(String(Math.min(slot.qty, 1)));
                    }
                  }}
                  className={`pixel-slot relative h-12 flex flex-col items-center justify-center p-1 cursor-pointer ${
                    isSelected ? '!border-[#38bdf8] !bg-[#0c3559] ring-2 ring-[#38bdf8]/50' : ''
                  }`}
                >
                  <img
                    src={getItemIconUrl(slot.itemId)}
                    alt={def?.name ?? 'Item'}
                    className="w-6 h-6 pixelated object-contain"
                    referrerPolicy="no-referrer"
                  />
                  <span className="absolute bottom-0.5 right-1 text-[8px] font-mono-num font-bold text-[#ecf6ff] leading-none">
                    {formatHudNumber(slot.qty)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {selectedDepositEntry && (
          <div
            data-testid="vaultbox-deposit-controls"
            className="hud-subpanel p-2 flex flex-col gap-1.5"
          >
            <div className="flex items-center justify-between text-[10px] gap-2">
              <span className="font-bold text-[#ecf6ff] truncate">
                {getItemDef(selectedDepositEntry.slot.itemId)?.name ?? 'Item'}
              </span>
              <span className="font-mono-num font-bold text-[#38bdf8]">
                Owned: ×{formatHudNumber(selectedDepositEntry.slot.qty)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="vaultbox-deposit-all"
                onClick={() => {
                  onDeposit(
                    selectedDepositEntry.slot.itemId,
                    selectedDepositEntry.slot.qty,
                    undefined,
                    selectedDepositEntry.invIndex
                  );
                  setSelectedInvKey(null);
                  setView('vault');
                }}
                className="pixel-btn pixel-btn-emerald flex-1 !py-1 !px-2.5 !text-[10px] shrink-0"
              >
                All Stack
              </button>
              <input
                type="number"
                data-testid="vaultbox-deposit-qty"
                min={1}
                max={selectedDepositEntry.slot.qty}
                value={depositCustomQty}
                onChange={(e) => setDepositCustomQty(e.target.value)}
                aria-label="Custom Amount to Store"
                className="hud-input w-16 px-1.5 py-1 text-[11px] font-mono-num text-center"
              />
              <button
                type="button"
                data-testid="vaultbox-deposit-confirm"
                onClick={() => {
                  const parsed = Math.max(
                    1,
                    Math.min(
                      selectedDepositEntry.slot.qty,
                      Math.floor(Number(depositCustomQty) || 1)
                    )
                  );
                  onDeposit(
                    selectedDepositEntry.slot.itemId,
                    parsed,
                    undefined,
                    selectedDepositEntry.invIndex
                  );
                  setSelectedInvKey(null);
                  setView('vault');
                }}
                className="pixel-btn pixel-btn-primary flex-1 !py-1 !px-2 !text-[10px]"
              >
                Custom
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div data-testid="vaultbox-panel" className="border-t border-[#2c537e]/60 pt-2 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-pixel text-[10px] text-[#fde68a]">
          <Package className="w-3.5 h-3.5 text-[#f5b942] shrink-0" />
          <span>Vaultbox</span>
        </div>
        <span className="px-1.5 py-0.5 rounded-[6px] bg-[#0a2744] border border-[#38bdf8]/55 text-[10px] font-mono-num font-bold text-[#7dd3fc]">
          {usedCount}/{VAULTBOX_SLOT_COUNT} Tiles
        </span>
      </div>

      <div className="flex items-center justify-between text-[10px] text-[#96b7d8]">
        <span>
          Owner: <strong className="text-[#ecf6ff]">{vaultbox.ownerName}</strong>
        </span>
        {isOwner ? (
          <span className="text-[#6ee7b7] font-semibold">Tap item to take or + to add</span>
        ) : (
          <span className="flex items-center gap-1 text-[#fca5a5] font-semibold">
            <Lock className="w-3 h-3" />
            <span>Owner Only</span>
          </span>
        )}
      </div>

      <div data-testid="vaultbox-grid" className="grid grid-cols-3 gap-1.5">
        {occupiedSlots.map((slot, idx) => {
          const def = getItemDef(slot.itemId);
          const isSelected = selectedWithdrawIdx === idx;
          return (
            <button
              key={`vb-slot-${idx}-${slot.itemId}`}
              type="button"
              data-testid={`vaultbox-tile-${idx}`}
              disabled={!isOwner}
              title={`${def?.name ?? 'Item'} ×${formatHudNumber(slot.qty)}`}
              onClick={() => {
                if (!isOwner) return;
                if (isSelected) {
                  setSelectedWithdrawIdx(null);
                } else {
                  setSelectedWithdrawIdx(idx);
                  setWithdrawCustomQty(String(Math.min(slot.qty, 1)));
                }
              }}
              className={`pixel-slot relative h-12 flex flex-col items-center justify-center p-1 ${
                isOwner ? 'cursor-pointer hover:!border-[#f5b942]' : 'cursor-default'
              } ${isSelected ? '!border-[#f5b942] !bg-[#3b2506]/80 ring-2 ring-[#f5b942]/45' : ''}`}
            >
              <img
                src={getItemIconUrl(slot.itemId)}
                alt={def?.name ?? 'Stored'}
                className="w-6 h-6 pixelated object-contain"
                referrerPolicy="no-referrer"
              />
              <span className="absolute bottom-0.5 right-1 text-[8px] font-mono-num font-bold text-[#fde68a] leading-none">
                {formatHudNumber(slot.qty)}
              </span>
            </button>
          );
        })}

        {isOwner && canAddMore && (
          <button
            type="button"
            data-testid="vaultbox-add-tile"
            aria-label="Add item to Vaultbox"
            title="Store item from Backpack"
            onClick={() => {
              setSelectedWithdrawIdx(null);
              setSelectedInvKey(null);
              setView('inventory');
            }}
            className="pixel-slot h-12 flex items-center justify-center border-dashed !border-[#38bdf8] text-[#38bdf8] hover:!bg-[#0c3559]/80 cursor-pointer"
          >
            <span className="font-pixel text-xl leading-none font-bold">+</span>
          </button>
        )}
      </div>

      {!isOwner && usedCount === 0 && (
        <div className="text-[10px] text-[#96b7d8] text-center py-1">Vaultbox is empty.</div>
      )}

      {isOwner && selectedWithdrawSlot && selectedWithdrawIdx !== null && (
        <div
          data-testid="vaultbox-withdraw-controls"
          className="hud-subpanel p-2 flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between text-[10px] gap-2">
            <span className="font-bold text-[#ecf6ff] truncate">
              {getItemDef(selectedWithdrawSlot.itemId)?.name ?? 'Stored Item'}
            </span>
            <span className="font-mono-num font-bold text-[#fde68a]">
              Stored: ×{formatHudNumber(selectedWithdrawSlot.qty)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="vaultbox-withdraw-all"
              onClick={() => {
                onWithdraw(selectedWithdrawIdx, selectedWithdrawSlot.qty);
                setSelectedWithdrawIdx(null);
              }}
              className="pixel-btn pixel-btn-gold flex-1 !py-1 !px-2.5 !text-[10px] shrink-0"
            >
              All Stack
            </button>
            <input
              type="number"
              data-testid="vaultbox-withdraw-qty"
              min={1}
              max={selectedWithdrawSlot.qty}
              value={withdrawCustomQty}
              onChange={(e) => setWithdrawCustomQty(e.target.value)}
              aria-label="Custom Amount to Take"
              className="hud-input w-16 px-1.5 py-1 text-[11px] font-mono-num text-center"
            />
            <button
              type="button"
              data-testid="vaultbox-withdraw-confirm"
              onClick={() => {
                const parsed = Math.max(
                  1,
                  Math.min(
                    selectedWithdrawSlot.qty,
                    Math.floor(Number(withdrawCustomQty) || 1)
                  )
                );
                onWithdraw(selectedWithdrawIdx, parsed);
                setSelectedWithdrawIdx(null);
              }}
              className="pixel-btn pixel-btn-primary flex-1 !py-1 !px-2 !text-[10px]"
            >
              Custom
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
