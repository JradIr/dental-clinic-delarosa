import PatientAuthBrand from './PatientAuthBrand';
import ThemeToggle from '../../common/ThemeToggle';
import { useTheme } from '../../../hooks/useTheme';

/**
 * Simple professional patient auth shell.
 * Soft clinic background + clean white card. No heavy photo/effects.
 */
export default function PatientAuthShell({ children, wide = false }) {
  const { theme } = useTheme();
  const cardClass = [
    'public-main-card',
    'public-main-card--auth',
    'patient-auth-card',
    wide ? 'public-main-card--auth-wide' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className="public-page patient-auth-page patient-auth-page--simple portal-shell"
      data-portal="patient"
      data-theme={theme}
    >
      <div className="patient-auth-simple-bg" aria-hidden>
        <div className="patient-auth-simple-bg__accent" />
        <div className="patient-auth-simple-bg__soft" />
      </div>

      <div className="patient-auth-theme-bar">
        <ThemeToggle />
      </div>

      <div className={cardClass}>
        <div className="patient-auth-card-accent" aria-hidden />
        <PatientAuthBrand />
        {children}
      </div>
    </div>
  );
}
