import React, { createContext, useContext, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark';
export type ThemePalette = 'emerald' | 'cobalt' | 'copper' | 'crimson';

export interface PaletteOption {
  id: ThemePalette;
  label: string;
  subtitle: string;
  swatchClass: string;
  secondaryClass: string;
}

export const THEME_PALETTES: PaletteOption[] = [
  {
    id: 'emerald',
    label: 'Teal Laboratory',
    subtitle: 'Deep engineering teal & mineral neutrals',
    swatchClass: 'bg-[#0f766e]',
    secondaryClass: 'bg-[#d97706]',
  },
  {
    id: 'cobalt',
    label: 'Cobalt Blueprint',
    subtitle: 'Architectural cobalt & cool slate',
    swatchClass: 'bg-[#1d4ed8]',
    secondaryClass: 'bg-[#d97706]',
  },
  {
    id: 'copper',
    label: 'Copper & Charcoal',
    subtitle: 'Warm copper coil & neutral charcoal',
    swatchClass: 'bg-[#b45309]',
    secondaryClass: 'bg-[#0f766e]',
  },
  {
    id: 'crimson',
    label: 'Academic Crimson',
    subtitle: 'University garnet & crisp graphite',
    swatchClass: 'bg-[#9f1239]',
    secondaryClass: 'bg-[#b45309]',
  },
];

const MODE_STORAGE_KEY = 'eie_learn_theme_mode';
const PALETTE_STORAGE_KEY = 'eie_learn_theme_palette';

function getInitialMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function getInitialPalette(): ThemePalette {
  try {
    const saved = localStorage.getItem(PALETTE_STORAGE_KEY);
    if (
      saved === 'emerald' ||
      saved === 'cobalt' ||
      saved === 'copper' ||
      saved === 'crimson'
    ) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'emerald';
}

function applyThemeToDom(mode: ThemeMode, palette: ThemePalette) {
  const root = document.documentElement;
  root.dataset.palette = palette;
  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

interface ThemeContextValue {
  mode: ThemeMode;
  palette: ThemePalette;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  setPalette: (palette: ThemePalette) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// Apply initial saved theme synchronously before first render
if (typeof document !== 'undefined') {
  applyThemeToDom(getInitialMode(), getInitialPalette());
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(getInitialMode);
  const [palette, setPaletteState] = useState<ThemePalette>(getInitialPalette);

  useEffect(() => {
    applyThemeToDom(mode, palette);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, mode);
      localStorage.setItem(PALETTE_STORAGE_KEY, palette);
    } catch {
      // ignore storage errors
    }
  }, [mode, palette]);

  const setMode = (next: ThemeMode) => setModeState(next);
  const toggleMode = () => setModeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  const setPalette = (next: ThemePalette) => setPaletteState(next);

  return (
    <ThemeContext.Provider
      value={{ mode, palette, setMode, toggleMode, setPalette }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
