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

export function applyTemplateAccent(hex: string, isDark: boolean): void {
  const rgb = hexToRgb(hex) ?? { r: 37, g: 99, b: 235 };
  const luminance = getRelativeLuminance(rgb.r, rgb.g, rgb.b);
  const contrast = luminance > 0.45 ? '#0F172A' : '#FFFFFF';
  const softAlpha = isDark ? 0.18 : 0.1;
  const borderAlpha = isDark ? 0.38 : 0.28;

  const root = document.documentElement;
  root.style.setProperty('--theme-accent', hex);
  root.style.setProperty('--theme-accent-contrast', contrast);
  root.style.setProperty('--theme-accent-soft', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${softAlpha})`);
  root.style.setProperty('--theme-accent-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${borderAlpha})`);
}
