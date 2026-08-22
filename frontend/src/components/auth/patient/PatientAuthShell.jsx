import PatientAuthBrand from './PatientAuthBrand';
import ThemeToggle from '../../common/ThemeToggle';
import PublicBackground from '../../public/PublicBackground';
import StaffAuthFooter from '../StaffAuthFooter';
import { useTheme } from '../../../hooks/useTheme';

/**
 * Patient auth split layout: logo + copy on one side, glass card on the other.
 */
export default function PatientAuthShell({
  children,
  heading,
  copy,
  title,
  wide = false,
  cardLeft = false,
  footer = false,
}) {
  const { theme } = useTheme();
  const layoutClass = [
    'patient-auth-layout',
    cardLeft ? 'patient-auth-layout--card-left' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const cardClass = ['patient-auth-card', wide ? 'patient-auth-card--wide' : '']
    .filter(Boolean)
    .join(' ');

  const intro = <PatientAuthBrand heading={heading} copy={copy} />;
  const card = (
    <div className={cardClass}>
      {title ? <h2 className="patient-auth-card-title">{title}</h2> : null}
      {children}
    </div>
  );

  return (
    <div className="patient-auth-page portal-shell" data-portal="patient" data-theme={theme}>
      <PublicBackground />

      <div className="patient-auth-theme-bar">
        <ThemeToggle />
      </div>

      <div className="patient-auth-main">
        <div className={layoutClass}>
          {cardLeft ? (
            <>
              {card}
              {intro}
            </>
          ) : (
            <>
              {intro}
              {card}
            </>
          )}
        </div>
      </div>
      {footer ? <StaffAuthFooter /> : null}
    </div>
  );
}
