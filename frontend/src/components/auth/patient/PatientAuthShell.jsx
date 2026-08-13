import PatientAuthBrand from './PatientAuthBrand';
import AuthParticles from './AuthParticles';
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
      <div className="patient-auth-scene" aria-hidden>
        <div className="patient-auth-scene__photo" />
        <div className="patient-auth-scene__wash" />
        <div className="patient-auth-scene__glow patient-auth-scene__glow--a" />
        <div className="patient-auth-scene__glow patient-auth-scene__glow--b" />
        <div className="patient-auth-scene__ring patient-auth-scene__ring--lg" />
        <div className="patient-auth-scene__ring patient-auth-scene__ring--sm" />
        <AuthParticles count={36} />
      </div>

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
