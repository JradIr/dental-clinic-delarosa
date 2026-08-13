import { FiMoon, FiSun } from 'react-icons/fi';
import { useTheme } from '../../hooks/useTheme';

/**
 * @param {object} props
 * @param {string} [props.className]
 * @param {boolean} [props.showLabel] — labeled switch control (auth pages)
 */
export default function ThemeToggle({ className = '', showLabel = false }) {
  const { isDark, toggleTheme } = useTheme();

  if (showLabel) {
    // Show only the mode they can switch to (not the current mode).
    const label = isDark ? 'Light mode' : 'Dark mode';
    const Icon = isDark ? FiSun : FiMoon;

    return (
      <button
        type="button"
        className={`theme-mode-switch theme-mode-switch--single ${className}`.trim()}
        onClick={toggleTheme}
        aria-label={`Switch to ${label.toLowerCase()}`}
        title={label}
      >
        <Icon className="theme-mode-switch__icon" aria-hidden />
        <span>{label}</span>
      </button>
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
