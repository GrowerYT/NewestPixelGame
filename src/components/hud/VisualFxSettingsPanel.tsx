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
    <div className="rounded-xl border border-white/10 bg-slate-900/80 p-3 text-xs text-slate-100 backdrop-blur">
      <div className="mb-2 font-semibold tracking-wide text-cyan-300">Visual FX Quality</div>
      <div className="mb-3 grid grid-cols-5 gap-1">
        {VISUAL_QUALITY_TIERS.map((tier) => {
          const active = settings.quality === tier;
          return (
            <button
              key={tier}
              type="button"
              onClick={() => update({ quality: tier })}
              className={`rounded-md px-2 py-1 font-medium transition ${
                active
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {TIER_LABELS[tier]}
            </button>
          );
        })}
      </div>

      <label className="mb-2 flex cursor-pointer items-center justify-between gap-2">
        <span className="text-slate-200">Retro CRT Scanlines</span>
        <input
          type="checkbox"
          checked={settings.retroCrt}
          onChange={(e) => update({ retroCrt: e.target.checked })}
          className="h-4 w-4 accent-cyan-400"
        />
      </label>

      <label className="flex cursor-pointer items-center justify-between gap-2">
        <span className="text-slate-200">Reduced Motion</span>
        <input
          type="checkbox"
          checked={settings.reducedMotion}
          onChange={(e) => update({ reducedMotion: e.target.checked })}
          className="h-4 w-4 accent-cyan-400"
        />
      </label>
    </div>
  );
};
