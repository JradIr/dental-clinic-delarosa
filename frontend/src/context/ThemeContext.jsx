import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'barnabas-theme';
const LEGACY_STORAGE_KEY = 'barnabas-patient-theme';
const DARK_FIRST_MIGRATION_KEY = 'barnabas-theme-dark-first-v1';

const ThemeContext = createContext(null);

function getInitialTheme() {
  try {
    // One-time: make dark the first experience; light remains optional via toggle.
    if (!localStorage.getItem(DARK_FIRST_MIGRATION_KEY)) {
      localStorage.setItem(DARK_FIRST_MIGRATION_KEY, '1');
      localStorage.setItem(STORAGE_KEY, 'dark');
      return 'dark';
    }

    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === 'light' || legacy === 'dark') return legacy;
  } catch {
    /* ignore */
  }
  return 'dark';
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);

  const setTheme = useCallback((next) => {
    setThemeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* ignore */
    }

    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
  }, [theme]);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme, isDark: theme === 'dark' }),
    [theme, setTheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** @deprecated Use ThemeProvider */
export const PatientThemeProvider = ThemeProvider;

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}

/** @deprecated Use useTheme */
export const usePatientTheme = useTheme;
