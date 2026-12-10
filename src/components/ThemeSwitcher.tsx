import { useEffect, useRef, useState } from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { THEME_PALETTES, useTheme } from '../context/ThemeContext';

interface ThemeSwitcherProps {
  variant?: 'compact' | 'inline' | 'rail';
  align?: 'left' | 'right';
  direction?: 'up' | 'down';
}

export function ThemeSwitcher({
  variant = 'compact',
  align = 'right',
  direction = 'down',
}: ThemeSwitcherProps) {
  const { mode, palette, setMode, setPalette } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const activePalette =
    THEME_PALETTES.find((p) => p.id === palette) || THEME_PALETTES[0];

  if (variant === 'inline') {
    return (
      <div className="bg-surface border border-line rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-brand-ink mb-0.5">
            Interface Appearance
          </p>
          <p className="text-sm font-semibold text-ink">
            Theme Mode &amp; Color Combination
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Light / Dark Segmented Control */}
          <div className="inline-flex items-center p-1 bg-surface-alt border border-line rounded-lg">
            <button
              type="button"
              onClick={() => setMode('light')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'light'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('dark')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                mode === 'dark'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Dark</span>
            </button>
          </div>

          {/* Color Combination Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {THEME_PALETTES.map((option) => {
              const selected = option.id === palette;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPalette(option.id)}
                  className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'border-brand bg-brand-soft text-brand-ink'
                      : 'border-line bg-surface text-ink-secondary hover:text-ink hover:bg-surface-hover'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-3 h-3 rounded-xs ${option.swatchClass}`}
                  />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const isRail = variant === 'rail';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Change theme and color combination"
        className={`inline-flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
          isRail
            ? 'w-full text-white/80 border-rail-border hover:bg-rail-hover hover:text-white'
            : 'text-ink-secondary bg-surface border-line-strong hover:bg-surface-hover hover:text-ink'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className={`w-3 h-3 rounded-xs shrink-0 ${activePalette.swatchClass}`}
          />
          <span className="truncate">{activePalette.label}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 opacity-80 shrink-0">
          {mode === 'dark' ? (
            <Moon className="w-3.5 h-3.5" />
          ) : (
            <Sun className="w-3.5 h-3.5" />
          )}
          <Palette className="w-3.5 h-3.5" />
        </span>
      </button>

      {open && (
        <div
          className={`absolute z-50 w-72 bg-surface text-ink border border-line rounded-xl shadow-lg p-4 space-y-4 ${
            direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
          } ${align === 'left' ? 'left-0' : 'right-0'}`}
        >
          <div>
            <p className="text-xs font-semibold text-ink mb-2">Appearance Mode</p>
            <div className="grid grid-cols-2 gap-1 p-1 bg-surface-alt border border-line rounded-lg">
              <button
                type="button"
                onClick={() => setMode('light')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'light'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('dark')}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'dark'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-ink mb-2">
              Color Combination
            </p>
            <div className="space-y-1.5">
              {THEME_PALETTES.map((option) => {
                const selected = option.id === palette;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setPalette(option.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-brand bg-brand-soft'
                        : 'border-line hover:bg-surface-hover'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex items-center gap-0.5 shrink-0">
                        <span
                          aria-hidden="true"
                          className={`w-3.5 h-3.5 rounded-xs ${option.swatchClass}`}
                        />
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-3.5 rounded-xs ${option.secondaryClass}`}
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink truncate">
                          {option.label}
                        </p>
                        <p className="text-[11px] text-ink-muted truncate">
                          {option.subtitle}
                        </p>
                      </div>
                    </div>
                    {selected && (
                      <Check className="w-3.5 h-3.5 text-brand-ink shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
