import React from 'react';
import { Palette, RotateCcw, X } from 'lucide-react';
import { ThemePreferences } from '../types/lunaria';

export const THEME_PRESETS: { name: string; theme: ThemePreferences }[] = [
  {
    name: 'Rosa Nocturna ♡',
    theme: {
      presetId: 'rosa-nocturna',
      bgPrimary: '#fbf5f6',
      bgSurface: '#fffdfd',
      bgBlush: '#f6ecee',
      bgDark: '#271521',
      textPrimary: '#3d1f31',
      accentPrimary: '#b86b84',
      accentSecondary: '#c98299',
    },
  },
  {
    name: 'Violeta Estelar ☾',
    theme: {
      presetId: 'violeta-estelar',
      bgPrimary: '#f5f3fb',
      bgSurface: '#fcfbff',
      bgBlush: '#ebe6f7',
      bgDark: '#1b152b',
      textPrimary: '#291f42',
      accentPrimary: '#7d5fb2',
      accentSecondary: '#9b7fd1',
    },
  },
  {
    name: 'Bosque Esmeralda ✦',
    theme: {
      presetId: 'bosque-esmeralda',
      bgPrimary: '#f2f7f4',
      bgSurface: '#fbfdfc',
      bgBlush: '#e5efe9',
      bgDark: '#14241e',
      textPrimary: '#1d362c',
      accentPrimary: '#4a856b',
      accentSecondary: '#65a187',
    },
  },
  {
    name: 'Carmesí Gótico 🌹',
    theme: {
      presetId: 'carmesi-gotico',
      bgPrimary: '#fbf3f4',
      bgSurface: '#fffcfc',
      bgBlush: '#f4e3e6',
      bgDark: '#291015',
      textPrimary: '#421820',
      accentPrimary: '#a63e52',
      accentSecondary: '#c45c70',
    },
  },
  {
    name: 'Marfil Dorado ☀',
    theme: {
      presetId: 'marfil-dorado',
      bgPrimary: '#faf6ef',
      bgSurface: '#fffdf9',
      bgBlush: '#f2eadc',
      bgDark: '#261d14',
      textPrimary: '#3b2c1d',
      accentPrimary: '#a87840',
      accentSecondary: '#c4965e',
    },
  },
];

interface ColorCustomizerModalProps {
  open: boolean;
  theme: ThemePreferences;
  onChange: (next: ThemePreferences) => void;
  onSave: (next: ThemePreferences) => Promise<void>;
  onClose: () => void;
}

export function ColorCustomizerModal({
  open,
  theme,
  onChange,
  onSave,
  onClose,
}: ColorCustomizerModalProps) {
  if (!open) return null;

  const fields: { key: keyof Omit<ThemePreferences, 'presetId'>; label: string }[] = [
    { key: 'bgPrimary', label: 'Fondo principal' },
    { key: 'bgSurface', label: 'Tarjetas / Pergamino' },
    { key: 'bgBlush', label: 'Paneles suaves' },
    { key: 'bgDark', label: 'Barra nocturna' },
    { key: 'textPrimary', label: 'Texto principal' },
    { key: 'accentPrimary', label: 'Color de acento' },
    { key: 'accentSecondary', label: 'Acento secundario' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="parchment-card rounded-t-3xl sm:rounded-3xl w-full max-w-lg p-5 sm:p-6 space-y-5 max-h-[90dvh] overflow-y-auto pb-safe">
        <div className="flex items-center justify-between border-b border-[var(--lunaria-border)] pb-3">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 text-[var(--lunaria-accent)]" />
            <h3 className="font-serif font-bold text-lg text-[var(--lunaria-ink)]">
              Personalizar colores de Lunaria
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--lunaria-blush)] text-[var(--lunaria-ink-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-[var(--lunaria-ink)]">
            Paletas curadas:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {THEME_PRESETS.map((preset) => {
              const active = theme.presetId === preset.theme.presetId;
              return (
                <button
                  key={preset.theme.presetId}
                  type="button"
                  onClick={() => onChange(preset.theme)}
                  className={`flex items-center justify-between p-2.5 rounded-2xl border text-left transition-all ${
                    active
                      ? 'border-[var(--lunaria-accent)] bg-[var(--lunaria-blush)] ring-1 ring-[var(--lunaria-accent)]'
                      : 'border-[var(--lunaria-border)] bg-[var(--lunaria-surface)] hover:bg-[var(--lunaria-blush)]/60'
                  }`}
                >
                  <span className="text-xs font-semibold text-[var(--lunaria-ink)]">
                    {preset.name}
                  </span>
                  <div className="flex items-center gap-1">
                    {[
                      preset.theme.bgDark,
                      preset.theme.accentPrimary,
                      preset.theme.bgBlush,
                    ].map((c, i) => (
                      <span
                        key={i}
                        style={{ backgroundColor: c }}
                        className="w-4 h-4 rounded-full border border-black/15"
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[var(--lunaria-ink)]">
            Ajuste fino de colores:
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {fields.map((f) => (
              <label
                key={f.key}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--lunaria-blush)] border border-[var(--lunaria-border)] text-xs cursor-pointer"
              >
                <span className="font-medium text-[var(--lunaria-ink)]">{f.label}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[var(--lunaria-ink-muted)] uppercase">
                    {theme[f.key]}
                  </span>
                  <input
                    type="color"
                    value={theme[f.key]}
                    onChange={(e) =>
                      onChange({ ...theme, presetId: 'custom', [f.key]: e.target.value })
                    }
                    className="w-7 h-7 rounded-lg border-0 bg-transparent cursor-pointer"
                  />
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--lunaria-border)]">
          <button
            type="button"
            onClick={() => onChange(THEME_PRESETS[0].theme)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-[var(--lunaria-border)] text-xs font-medium text-[var(--lunaria-ink-muted)] hover:text-[var(--lunaria-ink)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-[var(--lunaria-blush)] text-xs font-semibold text-[var(--lunaria-ink)]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={async () => {
                await onSave(theme);
                onClose();
              }}
              className="px-5 py-2 rounded-full bg-[var(--lunaria-accent)] text-white text-xs font-semibold shadow-sm hover:brightness-95"
            >
              Guardar colores ✦
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
