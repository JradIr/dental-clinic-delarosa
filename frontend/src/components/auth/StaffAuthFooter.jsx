import { Link } from 'react-router-dom';
import {
  FaClock,
  FaEnvelope,
  FaFacebookF,
  FaInstagram,
  FaMapPin,
  FaPhoneAlt,
  FaTiktok,
  FaYoutube,
} from 'react-icons/fa';
import BarnabasLogo from '../public/BarnabasLogo';
import { CLINIC_CONTACT, CLINIC_HOURS } from '../../config/publicContent';

export default function StaffAuthFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="staff-auth-footer">
      <div className="staff-auth-footer-inner">
        <div className="staff-auth-footer-grid">
          <div className="staff-auth-footer-col staff-auth-footer-col--brand">
            <Link to="/" className="staff-auth-footer-brand">
              <div className="staff-auth-footer-mark" aria-hidden>
                <BarnabasLogo className="public-logo-mark" decorative />
              </div>
              <div>
                <p className="staff-auth-footer-name">Barnabas Dental</p>
                <p className="staff-auth-footer-tag">Encouragement in every smile</p>
              </div>
            </Link>
            <p className="staff-auth-footer-blurb">
              Gentle, affordable dental care in Cainta — since 2006.
            </p>
          </div>

          <nav className="staff-auth-footer-col" aria-label="Clinic">
            <h2 className="staff-auth-footer-heading">Clinic</h2>
            <Link to="/">Home</Link>
            <Link to="/#about">About</Link>
            <Link to="/#services">Services</Link>
            <Link to="/#visit">Visit</Link>
            <Link to="/login">Patient login</Link>
          </nav>

          <div className="staff-auth-footer-col">
            <h2 className="staff-auth-footer-heading">Visit</h2>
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

          <div className="staff-auth-footer-col">
            <h2 className="staff-auth-footer-heading">Connect</h2>
            <div className="staff-auth-footer-social" aria-label="Social media">
              <a href="#" aria-label="Facebook">
                <FaFacebookF aria-hidden />
              </a>
              <a href="#" aria-label="Instagram">
                <FaInstagram aria-hidden />
              </a>
              <a href="#" aria-label="YouTube">
                <FaYoutube aria-hidden />
              </a>
              <a href="#" aria-label="TikTok">
                <FaTiktok aria-hidden />
              </a>
            </div>
          </div>
        </div>

        <p className="staff-auth-footer-copy">
          &copy; {year} Barnabas Dental Clinic. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
