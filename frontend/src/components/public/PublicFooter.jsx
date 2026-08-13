import { Link } from 'react-router-dom';
import {
  FaFacebookF,
  FaInstagram,
  FaTiktok,
  FaTooth,
  FaYoutube,
} from 'react-icons/fa';
import { useAuth } from '../../hooks/useAuth';

export default function PublicFooter() {
  const { isAuthenticated } = useAuth();
  const bookPath = isAuthenticated ? '/patient/book' : '/login';

  return (
    <footer className="public-site-footer">
      <div className="public-container public-footer-inner">
        <div className="public-footer-grid">
          <Link to="/" className="public-footer-brand">
            <div className="public-logo-icon" aria-hidden>
              <FaTooth />
            </div>
            <div className="public-footer-brand-text">
              <p className="public-footer-name">Barnabas Dental</p>
              <p className="public-footer-tagline">Encouragement in every smile</p>
            </div>
          </Link>

          <nav className="public-footer-nav" aria-label="Footer">
            <Link to="/about">About</Link>
            <Link to="/services">Services</Link>
            <Link to="/visit">Visit</Link>
            <Link to={bookPath}>Book</Link>
            <Link to="/login">Login</Link>
          </nav>

          <div className="public-footer-social" aria-label="Social media">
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

        <p className="public-footer-copy">
          &copy; {new Date().getFullYear()} Barnabas Dental Clinic. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
