import React, { useState } from 'react';
import {
  VISUAL_QUALITY_TIERS,
  loadVisualSettings,
  saveVisualSettings,
  type VisualQualityTier,
  type VisualSettings,
} from '../../game/postfx/qualityConfig.ts';

export interface VisualFxSettingsPanelProps {
  onChange?: (settings: VisualSettings) => void;
}

const TIER_LABELS: Record<VisualQualityTier, string> = {
  off: 'Off',
  low: 'Low',
  medium: 'Med',
  high: 'High',
  ultra: 'Ultra',
};

export const VisualFxSettingsPanel: React.FC<VisualFxSettingsPanelProps> = ({ onChange }) => {
  const [settings, setSettings] = useState<VisualSettings>(() => loadVisualSettings());

  const update = (partial: Partial<VisualSettings>) => {
    const next: VisualSettings = { ...settings, ...partial };
    setSettings(next);
    saveVisualSettings(next);
    onChange?.(next);
  };

  return (
    <div
      data-testid="hub-visual-fx-settings"
      className="rounded-[10px] bg-[#06142a]/85 p-2.5 text-xs text-slate-100 flex flex-col gap-2 shrink-0"
    >
      <div className="flex items-center justify-between">
        <span className="font-semibold tracking-wide text-[#7dd3fc]">Visual FX & Lighting</span>
        <span className="text-[10px] uppercase tracking-wider text-slate-400">
          {TIER_LABELS[settings.quality]}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1">
        {VISUAL_QUALITY_TIERS.map((tier) => {
          const active = settings.quality === tier;
          return (
            <button
              key={tier}
              type="button"
              data-testid={`hub-vfx-tier-${tier}`}
              onClick={() => update({ quality: tier })}
              className={`min-h-[30px] rounded-md px-1.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? 'bg-[#38bdf8] text-[#041226] shadow-sm'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {TIER_LABELS[tier]}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="hub-vfx-toggle-crt"
          onClick={() => update({ retroCrt: !settings.retroCrt })}
          className={`min-h-[32px] rounded-md px-2 py-1 text-[11px] font-medium flex items-center justify-between gap-1.5 transition ${
            settings.retroCrt
              ? 'bg-[#38bdf8]/20 text-[#7dd3fc] border border-[#38bdf8]/50'
              : 'bg-white/5 text-slate-300 border border-transparent hover:bg-white/10'
          }`}
        >
          <span>Retro CRT</span>
          <span className="text-[10px] font-bold">{settings.retroCrt ? 'ON' : 'OFF'}</span>
        </button>

        <button
          type="button"
          data-testid="hub-vfx-toggle-reduced-motion"
          onClick={() => update({ reducedMotion: !settings.reducedMotion })}
          className={`min-h-[32px] rounded-md px-2 py-1 text-[11px] font-medium flex items-center justify-between gap-1.5 transition ${
            settings.reducedMotion
              ? 'bg-[#38bdf8]/20 text-[#7dd3fc] border border-[#38bdf8]/50'
              : 'bg-white/5 text-slate-300 border border-transparent hover:bg-white/10'
          }`}
        >
          <span>Reduced Motion</span>
          <span className="text-[10px] font-bold">{settings.reducedMotion ? 'ON' : 'OFF'}</span>
        </button>
      </div>
    </div>
  );
};
