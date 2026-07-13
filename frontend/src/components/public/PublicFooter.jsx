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
      <div className="public-container">
        <div className="public-footer-main">
          <div className="public-footer-brand">
            <div className="public-logo-icon" aria-hidden>
              <FaTooth />
            </div>
            <div>
              <p className="public-footer-name">Barnabas Dental</p>
              <p className="public-footer-tagline">Quality care, personal touch.</p>
            </div>
          </div>

          <nav className="public-footer-nav" aria-label="Footer">
            <a href="/#about">About</a>
            <a href="/#services">Services</a>
            <Link to={bookPath}>Book</Link>
            <Link to="/login">Patient login</Link>
            <Link to="/register">Register</Link>
          </nav>

          <div className="public-footer-social">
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

        <div className="public-footer-bottom">
          <span>
            &copy; {new Date().getFullYear()} Barnabas Dental Clinic. All rights reserved.
          </span>
        </div>
      </div>
    </footer>
  );
}
