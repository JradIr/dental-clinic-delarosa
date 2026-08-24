import { Link } from 'react-router-dom';
import { FaClock, FaEnvelope, FaMapPin, FaPhoneAlt } from 'react-icons/fa';
import BarnabasLogo from '../public/BarnabasLogo';
import { CLINIC_CONTACT, CLINIC_HOURS } from '../../config/publicContent';
import { PATIENT_NAV_ITEMS } from '../../utils/constants';

export default function PatientFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="patient-portal-footer">
      <div className="patient-portal-footer-inner">
        <div className="patient-portal-footer-grid">
          <div className="patient-portal-footer-brand">
            <Link to="/patient/dashboard" className="patient-portal-footer-logo">
              <div className="patient-portal-footer-mark" aria-hidden>
                <BarnabasLogo className="public-logo-mark" decorative />
              </div>
              <div>
                <p className="patient-portal-footer-name">Barnabas Dental</p>
                <p className="patient-portal-footer-tag">Encouragement in every smile</p>
              </div>
            </Link>
            <p className="patient-portal-footer-blurb">
              Gentle, affordable dental care in Cainta — since 2006.
            </p>
          </div>

          <nav className="patient-portal-footer-col patient-portal-footer-col--portal" aria-label="Patient portal">
            <h2 className="patient-portal-footer-heading">Portal</h2>
            {PATIENT_NAV_ITEMS.map((item) => (
              <Link key={item.path} to={item.path}>
                {item.label}
              </Link>
            ))}
            <Link to="/patient/profile">Profile</Link>
            <Link to="/">Clinic website</Link>
          </nav>

          <div className="patient-portal-footer-col patient-portal-footer-col--visit">
            <h2 className="patient-portal-footer-heading">Visit</h2>
            <p>
              <FaMapPin aria-hidden />
              <span>
                {CLINIC_CONTACT.addressLine1}
                <br />
                {CLINIC_CONTACT.addressLine2}
              </span>
            </p>
            <p>
              <FaClock aria-hidden />
              <span>
                {CLINIC_HOURS.days}
                <br />
                {CLINIC_HOURS.open} – {CLINIC_HOURS.close}
              </span>
            </p>
            <a href={`tel:${CLINIC_CONTACT.phone}`}>
              <FaPhoneAlt aria-hidden />
              {CLINIC_CONTACT.phoneDisplay}
            </a>
            <a href={`mailto:${CLINIC_CONTACT.email}`}>
              <FaEnvelope aria-hidden />
              {CLINIC_CONTACT.email}
            </a>
          </div>
        </div>

        <p className="patient-portal-footer-copy">
          &copy; {year} Barnabas Dental Clinic. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
