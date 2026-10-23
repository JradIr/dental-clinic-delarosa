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
import BarnabasLogo from './BarnabasLogo';
import { CLINIC_CONTACT, CLINIC_HOURS, CLINIC_SOCIAL_LINKS } from '../../config/publicContent';
import { useAuth } from '../../hooks/useAuth';

export default function PublicFooter() {
  const { isAuthenticated } = useAuth();
  const bookPath = isAuthenticated ? '/patient/book' : '/login';

  return (
    <footer className="public-site-footer">
      <div className="public-container public-footer-inner">
        <div className="public-footer-grid">
          <div className="public-footer-col public-footer-col--brand">
            <Link to="/" className="public-footer-brand">
              <div className="public-logo-icon" aria-hidden>
                <BarnabasLogo className="public-logo-mark" decorative />
              </div>
              <div className="public-footer-brand-text">
                <p className="public-footer-name">Barnabas Dental</p>
                <p className="public-footer-tagline">Encouragement in every smile</p>
              </div>
            </Link>
            <p className="public-footer-blurb">
              Gentle, affordable dental care in Cainta — since 2006.
            </p>
            <div className="public-footer-social" aria-label="Social media">
              <a
                href={CLINIC_SOCIAL_LINKS.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook (opens in a new tab)"
                title="Facebook"
              >
                <FaFacebookF aria-hidden />
              </a>
              <a
                href={CLINIC_SOCIAL_LINKS.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram (opens in a new tab)"
                title="Instagram"
              >
                <FaInstagram aria-hidden />
              </a>
              <a
                href={CLINIC_SOCIAL_LINKS.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube (opens in a new tab)"
                title="YouTube"
              >
                <FaYoutube aria-hidden />
              </a>
              <a
                href={CLINIC_SOCIAL_LINKS.tiktok}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="TikTok (opens in a new tab)"
                title="TikTok"
              >
                <FaTiktok aria-hidden />
              </a>
            </div>
          </div>

          <nav className="public-footer-col public-footer-col--explore" aria-label="Explore">
            <h2 className="public-footer-heading">Explore</h2>
            <Link to="/">Home</Link>
            <Link to="/#about">About</Link>
            <Link to="/#services">Services</Link>
            <Link to="/#visit">Visit</Link>
            <Link to="/#feedback">Feedback</Link>
          </nav>

          <div className="public-footer-col public-footer-col--visit">
            <h2 className="public-footer-heading">Visit</h2>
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

          <div className="public-footer-col public-footer-col--account">
            <h2 className="public-footer-heading">Account</h2>
            <Link to="/login">Login</Link>
            {!isAuthenticated && <Link to="/register">Sign up</Link>}
            <Link to={bookPath}>Book appointment</Link>
          </div>
        </div>

        <p className="public-footer-copy">
          &copy; {new Date().getFullYear()} Barnabas Dental Clinic. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
