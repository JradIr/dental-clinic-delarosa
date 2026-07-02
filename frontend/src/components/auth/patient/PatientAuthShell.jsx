import PatientAuthBrand from './PatientAuthBrand';
import ThemeToggle from '../../common/ThemeToggle';
import { useTheme } from '../../../hooks/useTheme';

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
      className="public-page patient-auth-page portal-shell"
      data-portal="patient"
      data-theme={theme}
    >
      <div className="patient-auth-theme-bar">
        <ThemeToggle />
      </div>
      <div className={cardClass}>
        <PatientAuthBrand />
        {children}
      </div>
    </div>
  );
}
