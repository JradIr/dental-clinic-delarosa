import { FiMoon, FiSun } from 'react-icons/fi';
import { useTheme } from '../../hooks/useTheme';

/**
 * @param {object} props
 * @param {string} [props.className]
 * @param {boolean} [props.showLabel] — show Dark mode / Light mode names (auth pages)
 */
export default function ThemeToggle({ className = '', showLabel = false }) {
  const { isDark, setTheme, toggleTheme } = useTheme();

  if (showLabel) {
    return (
      <div
        className={`theme-mode-switch ${className}`.trim()}
        role="group"
        aria-label="Color theme"
      >
        <button
          type="button"
          className={`theme-mode-switch__btn${!isDark ? ' is-active' : ''}`}
          onClick={() => setTheme('light')}
          aria-pressed={!isDark}
        >
          <FiSun className="theme-mode-switch__icon" aria-hidden />
          <span>Light mode</span>
        </button>
        <button
          type="button"
          className={`theme-mode-switch__btn${isDark ? ' is-active' : ''}`}
          onClick={() => setTheme('dark')}
          aria-pressed={isDark}
        >
          <FiMoon className="theme-mode-switch__icon" aria-hidden />
          <span>Dark mode</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`rounded-lg p-2 text-clinic-muted transition-colors hover:bg-clinic-50 hover:text-clinic-heading ${className}`}
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
    >
      {isDark ? <FiSun className="h-5 w-5" /> : <FiMoon className="h-5 w-5" />}
    </button>
  );
}
