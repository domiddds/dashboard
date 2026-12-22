function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function getRelativeLuminance(r: number, g: number, b: number): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function mixWithColor(
  rgb: { r: number; g: number; b: number },
  target: { r: number; g: number; b: number },
  amount: number
): string {
  const blend = (c: number, t: number) => Math.round(c + (t - c) * amount);
  return `rgb(${blend(rgb.r, target.r)}, ${blend(rgb.g, target.g)}, ${blend(rgb.b, target.b)})`;
}

function mixWithWhite(
  rgb: { r: number; g: number; b: number },
  amount: number
): string {
  return mixWithColor(rgb, { r: 255, g: 255, b: 255 }, amount);
}

function getReadableAccentText(
  hex: string,
  rgb: { r: number; g: number; b: number },
  luminance: number,
  isDark: boolean
): string {
  if (!isDark && luminance > 0.42) {
    // Darken bright colors toward slate-900 while preserving their hue so icons/text stay visible
    const amount = Math.min(0.75, Math.max(0.32, (luminance - 0.3) * 1.1));
    return mixWithColor(rgb, { r: 15, g: 23, b: 42 }, amount);
  }
  if (isDark && luminance < 0.08) {
    return mixWithWhite(rgb, 0.55);
  }
  return hex;
}

export function applyTemplateAccent(hex: string, isDark: boolean): void {
  const rgb = hexToRgb(hex) ?? { r: 37, g: 99, b: 235 };
  const luminance = getRelativeLuminance(rgb.r, rgb.g, rgb.b);
  const contrast = luminance > 0.24 ? '#0F172A' : '#FFFFFF';
  const brightAmount = isDark ? 0.42 : 0.28;
  const bright = mixWithWhite(rgb, brightAmount);
  const accentText = getReadableAccentText(hex, rgb, luminance, isDark);
  const softAlpha = isDark ? 0.18 : 0.1;
  const borderAlpha = isDark ? 0.38 : 0.28;

  const root = document.documentElement;
  root.style.setProperty('--theme-accent', hex);
  root.style.setProperty('--theme-accent-bright', bright);
  root.style.setProperty('--theme-accent-contrast', contrast);
  root.style.setProperty('--theme-accent-text', accentText);
  root.style.setProperty('--theme-accent-soft', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${softAlpha})`);
  root.style.setProperty('--theme-accent-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${borderAlpha})`);
}

export function getContrastTextForHex(hex: string): string {
  const rgb = hexToRgb(hex) ?? { r: 37, g: 99, b: 235 };
  const luminance = getRelativeLuminance(rgb.r, rgb.g, rgb.b);
  return luminance > 0.24 ? '#0F172A' : '#FFFFFF';
}

export function getSoftTintForHex(hex: string, alpha = 0.14): string {
  const rgb = hexToRgb(hex) ?? { r: 37, g: 99, b: 235 };
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}
