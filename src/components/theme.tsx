'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { themeStorageKey, type Theme, type ThemePreference } from '@/lib/theme';

type ThemeState = {
  preference: ThemePreference;
  theme: Theme;
  setPreference: (preference: ThemePreference) => void;
};
const ThemeContext = createContext<ThemeState>({
  preference: 'system',
  theme: 'light',
  setPreference: () => {},
});
export const useTheme = () => useContext(ThemeContext);

const systemTheme = (): Theme =>
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

function storedPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(themeStorageKey);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

export function ThemeScope({ children }: { children: ReactNode }) {
  // null until the stored choice is read, so the first paint keeps what the head script applied.
  const [preference, setPreferenceState] = useState<ThemePreference | null>(null);
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    setPreferenceState(storedPreference());
  }, []);

  useEffect(() => {
    if (!preference) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const next = preference === 'system' ? systemTheme() : preference;
      document.documentElement.dataset.theme = next;
      setTheme(next);
    };
    apply();
    if (preference !== 'system') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [preference]);

  // Leaving staff pages (for example to the customer portal) returns the document to light.
  useEffect(() => () => void delete document.documentElement.dataset.theme, []);

  function setPreference(next: ThemePreference) {
    try {
      if (next === 'system') localStorage.removeItem(themeStorageKey);
      else localStorage.setItem(themeStorageKey, next);
    } catch {
      // Storage can be unavailable in private windows; the choice still applies to this visit.
    }
    setPreferenceState(next);
  }

  return (
    <ThemeContext.Provider value={{ preference: preference ?? 'system', theme, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function ThemeToggle() {
  const { theme, setPreference } = useTheme();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <Button
      size="icon"
      variant="ghost"
      aria-label={next === 'dark' ? 'Switch to dark theme' : 'Switch to light theme'}
      title={next === 'dark' ? 'Dark theme' : 'Light theme'}
      onClick={() => setPreference(next)}
    >
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </Button>
  );
}

const choices = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const;

export function ThemeChoice() {
  const { preference, setPreference } = useTheme();
  return (
    <div className="theme-choice" role="group" aria-label="Theme">
      <span>Theme</span>
      <div>
        {choices.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={preference === value}
            onClick={() => setPreference(value)}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
