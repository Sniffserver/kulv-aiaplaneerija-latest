import type { ColorPalette } from '../types';

const PALETTE_THEME_COLORS: Record<ColorPalette, { light: string; dark: string }> = {
  meadow: { light: '#F7F1E8', dark: '#131914' },
  kulv: { light: '#F7F1E8', dark: '#131914' },
  gruvbox: { light: '#FBF1C7', dark: '#282828' },
  catppuccin: { light: '#EFF1F5', dark: '#1E1E2E' }
};

export function syncThemeColorMeta(palette?: ColorPalette, isDarkOverride?: boolean) {
  if (typeof document === 'undefined') return;
  const activePalette = (palette || (document.documentElement.dataset.palette as ColorPalette) || 'meadow') as ColorPalette;
  const isDark =
    typeof isDarkOverride === 'boolean'
      ? isDarkOverride
      : document.documentElement.classList.contains('dark');
  const entry = PALETTE_THEME_COLORS[activePalette] || PALETTE_THEME_COLORS.meadow;
  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])')
    || document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute('content', entry[isDark ? 'dark' : 'light']);
  }
}

export function applyPaletteToDOM(palette: ColorPalette) {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.palette = palette;
    try {
      localStorage.setItem('kulv-palette', palette);
    } catch {
      // Storage unavailable in restricted sandbox
    }
    syncThemeColorMeta(palette);
  }
}
