import PatientAuthBrand from './PatientAuthBrand';
import ThemeToggle from '../../common/ThemeToggle';
import { useTheme } from '../../../hooks/useTheme';

/**
 * Professional patient auth with a calm live ambient background.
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
      className="public-page patient-auth-page patient-auth-page--live portal-shell"
      data-portal="patient"
      data-theme={theme}
    >
      <div className="patient-auth-live" aria-hidden>
        <div className="patient-auth-live__base" />
        <div className="patient-auth-live__aurora" />
        <div className="patient-auth-live__orb patient-auth-live__orb--a" />
        <div className="patient-auth-live__orb patient-auth-live__orb--b" />
        <div className="patient-auth-live__orb patient-auth-live__orb--c" />
        <div className="patient-auth-live__beam" />
        <div className="patient-auth-live__grid" />
        <span className="patient-auth-live__spark patient-auth-live__spark--1" />
        <span className="patient-auth-live__spark patient-auth-live__spark--2" />
        <span className="patient-auth-live__spark patient-auth-live__spark--3" />
        <span className="patient-auth-live__spark patient-auth-live__spark--4" />
        <span className="patient-auth-live__spark patient-auth-live__spark--5" />
        <div className="patient-auth-live__accent" />
      </div>

      <div className="patient-auth-theme-bar">
        <span className="patient-auth-theme-hint">
          {theme === 'dark' ? 'Light mode optional' : 'Dark mode'}
        </span>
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
