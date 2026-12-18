import { useEffect, useRef, useState } from 'react';
import { Check, Moon, RotateCcw, Sun } from 'lucide-react';
import { THEME_COLOR_PRESETS } from '../data/reservedData';

interface BottomToolbarProps {
  accentColor: string;
  onChangeAccentColor: (hex: string) => void;
  isDark: boolean;
  onToggleDark: () => void;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function parseHexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 37, g: 99, b: 235 };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function clampByte(val: number): number {
  if (Number.isNaN(val)) return 0;
  return Math.max(0, Math.min(255, Math.round(val)));
}

function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function BottomToolbar({
  accentColor,
  onChangeAccentColor,
  isDark,
  onToggleDark,
}: BottomToolbarProps) {
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState(accentColor.toLowerCase());
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const rgb = parseHexToRgb(accentColor);

  useEffect(() => {
    setHexDraft(accentColor.toLowerCase());
  }, [accentColor]);

  useEffect(() => {
    if (!isPaletteOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsPaletteOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsPaletteOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isPaletteOpen]);

  const handleChannelChange = (channel: 'r' | 'g' | 'b', rawValue: string) => {
    const parsed = rawValue === '' ? 0 : Number(rawValue);
    const nextRgb: RgbColor = {
      ...rgb,
      [channel]: clampByte(parsed),
    };
    onChangeAccentColor(rgbToHex(nextRgb));
  };

  const handleHexInputChange = (rawValue: string) => {
    setHexDraft(rawValue);
    const cleaned = rawValue.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
      onChangeAccentColor(`#${cleaned.toLowerCase()}`);
    }
  };

  const handleHexBlur = () => {
    setHexDraft(accentColor.toLowerCase());
  };

  const channels: Array<{
    key: 'r' | 'g' | 'b';
    label: string;
    value: number;
    gradient: string;
  }> = [
    {
      key: 'r',
      label: 'R',
      value: rgb.r,
      gradient: `linear-gradient(to right, rgb(0, ${rgb.g}, ${rgb.b}), rgb(255, ${rgb.g}, ${rgb.b}))`,
    },
    {
      key: 'g',
      label: 'G',
      value: rgb.g,
      gradient: `linear-gradient(to right, rgb(${rgb.r}, 0, ${rgb.b}), rgb(${rgb.r}, 255, ${rgb.b}))`,
    },
    {
      key: 'b',
      label: 'B',
      value: rgb.b,
      gradient: `linear-gradient(to right, rgb(${rgb.r}, ${rgb.g}, 0), rgb(${rgb.r}, ${rgb.g}, 255))`,
    },
  ];

  return (
    <footer className="h-[40px] shrink-0 w-full border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 md:px-4 flex items-center justify-between gap-4 relative z-30 transition-colors duration-200">
      {/* Bottom Left: Circular Color Theme Picker */}
      <div ref={popoverRef} className="relative flex items-center shrink-0">
        <button
          type="button"
          onClick={() => setIsPaletteOpen((prev) => !prev)}
          aria-expanded={isPaletteOpen}
          aria-label="Pilih warna tema template"
          title="Pilih warna tema template"
          className="p-1.5 rounded-full flex items-center justify-center hover:scale-110 transition-transform shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <span
            className="w-4 h-4 rounded-full border border-black/20 dark:border-white/25 block"
            style={{ backgroundColor: accentColor }}
          />
        </button>

        {isPaletteOpen && (
          <div
            role="dialog"
            aria-label="Pemilih warna RGB tema"
            className="absolute bottom-[36px] left-0 w-56 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-40"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                Warna Tema (RGB)
              </span>
              <button
                type="button"
                onClick={() => onChangeAccentColor(THEME_COLOR_PRESETS[0].hex)}
                title="Reset ke Cobalt Blue"
                className="text-[10px] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                Reset
              </button>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-6 gap-1.5 mb-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              {THEME_COLOR_PRESETS.map((preset) => {
                const isSelected = preset.hex.toLowerCase() === accentColor.toLowerCase();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.label}
                    aria-label={preset.label}
                    onClick={() => onChangeAccentColor(preset.hex)}
                    className="w-6 h-6 rounded-full border border-black/15 dark:border-white/20 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
                    style={{ backgroundColor: preset.hex }}
                  >
                    {isSelected && <Check className="w-3 h-3 text-white drop-shadow-sm" />}
                  </button>
                );
              })}
            </div>

            {/* R, G, B Horizontal Sliders + 0-255 Number Boxes */}
            <div className="space-y-1.5">
              {channels.map((ch) => (
                <div key={ch.key} className="flex items-center gap-1.5">
                  <label
                    htmlFor={`rgb-slider-${ch.key}`}
                    className="w-3 text-[11px] font-bold font-mono-tabular text-slate-700 dark:text-slate-300 shrink-0"
                  >
                    {ch.label}
                  </label>

                  <input
                    id={`rgb-slider-${ch.key}`}
                    type="range"
                    min={0}
                    max={255}
                    value={ch.value}
                    onChange={(e) => handleChannelChange(ch.key, e.target.value)}
                    aria-label={`Slider warna ${ch.label}`}
                    className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer border border-black/10 dark:border-white/15 accent-slate-900 dark:accent-white"
                    style={{ background: ch.gradient }}
                  />

                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={ch.value}
                    onChange={(e) => handleChannelChange(ch.key, e.target.value)}
                    aria-label={`Nilai ${ch.label} (0-255)`}
                    className="w-12 h-6 px-1 text-center font-mono-tabular text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1"
                  />
                </div>
              ))}
            </div>

            {/* Hexcode Input Box */}
            <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="w-4 h-4 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                  style={{ backgroundColor: accentColor }}
                />
                <label
                  htmlFor="rgb-hex-input"
                  className="text-[11px] font-medium text-slate-700 dark:text-slate-300"
                >
                  Hex
                </label>
              </div>

              <input
                id="rgb-hex-input"
                type="text"
                value={hexDraft}
                onChange={(e) => handleHexInputChange(e.target.value)}
                onBlur={handleHexBlur}
                placeholder="#ff00ff"
                maxLength={7}
                spellCheck={false}
                aria-label="Kode warna hex"
                className="w-24 h-6 px-2 font-mono-tabular text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1"
              />
            </div>
          </div>
        )}
      </div>

      {/* Center: Copyright */}
      <div className="text-[11px] md:text-xs text-slate-600 dark:text-slate-400 truncate text-center">
        Copyright by Dominikus Situngkir with Google Studio AI
      </div>

      {/* Bottom Right: Dark / Light Theme Switch */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          aria-label="Ubah tema gelap atau terang"
          onClick={onToggleDark}
          className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isDark ? (
            <>
              <Moon className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden sm:inline">Dark</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden sm:inline">Light</span>
            </>
          )}
          <span
            aria-hidden="true"
            className="w-7 h-4 rounded-full p-0.5 transition-colors flex items-center"
            style={{
              backgroundColor: isDark ? 'var(--theme-accent)' : '#CBD5E1',
            }}
          >
            <span
              className={`w-3 h-3 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                isDark ? 'translate-x-3' : 'translate-x-0'
              }`}
            />
          </span>
        </button>
      </div>
    </footer>
  );
}
