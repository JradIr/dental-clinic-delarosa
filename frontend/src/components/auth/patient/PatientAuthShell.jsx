import { FaClock, FaMapMarkerAlt, FaTooth } from 'react-icons/fa';
import PatientAuthBrand from './PatientAuthBrand';
import ThemeToggle from '../../common/ThemeToggle';
import { useTheme } from '../../../hooks/useTheme';
import { CLINIC_CONTACT, CLINIC_HOURS } from '../../../config/publicContent';

/**
 * @param {'showcase' | 'compact'} [variant]
 * showcase = professional split panel (login)
 * compact = glass card over soft clinic scene (register / forgot password)
 */
export default function PatientAuthShell({ children, wide = false, variant = 'compact' }) {
  const { theme } = useTheme();
  const isShowcase = variant === 'showcase';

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
      className={[
        'public-page',
        'patient-auth-page',
        'portal-shell',
        isShowcase ? 'patient-auth-page--showcase' : 'patient-auth-page--compact',
      ].join(' ')}
      data-portal="patient"
      data-theme={theme}
    >
      <div className="patient-auth-theme-bar">
        <ThemeToggle />
      </div>

      {isShowcase ? (
        <div className="patient-auth-split">
          <aside className="patient-auth-aside" aria-label="About Barnabas Dental">
            <div className="patient-auth-aside__photo" />
            <div className="patient-auth-aside__wash" />
            <div className="patient-auth-aside__content">
              <div className="patient-auth-aside__mark" aria-hidden>
                <FaTooth />
              </div>
              <p className="patient-auth-aside__eyebrow">Patient portal</p>
              <h1 className="patient-auth-aside__title">
                Care for your smile,
                <span> made simple</span>
              </h1>
              <p className="patient-auth-aside__lead">
                Book appointments, review visits, and manage billing securely — the same
                compassionate care we have provided in Cainta since 2006.
              </p>
              <ul className="patient-auth-aside__trust">
                <li>
                  <FaMapMarkerAlt aria-hidden />
                  <span>
                    {CLINIC_CONTACT.addressLine2}
                  </span>
                </li>
                <li>
                  <FaClock aria-hidden />
                  <span>
                    {CLINIC_HOURS.days} · {CLINIC_HOURS.open} – {CLINIC_HOURS.close}
                  </span>
                </li>
              </ul>
            </div>
          </aside>

          <section className="patient-auth-panel">
            <div className="patient-auth-panel__inner">
              <PatientAuthBrand />
              {children}
            </div>
          </section>
        </div>
      ) : (
        <>
          <div className="patient-auth-scene" aria-hidden>
            <div className="patient-auth-scene__photo" />
            <div className="patient-auth-scene__wash" />
            <div className="patient-auth-scene__glow patient-auth-scene__glow--a" />
            <div className="patient-auth-scene__glow patient-auth-scene__glow--b" />
          </div>
          <div className={cardClass}>
            <PatientAuthBrand />
            {children}
          </div>
        </>
      )}
    </div>
  );
}
