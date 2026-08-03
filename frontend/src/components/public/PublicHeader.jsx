import { useEffect, useId, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { FaBars, FaCalendarCheck, FaSignInAlt, FaTimes, FaTooth } from 'react-icons/fa';
import { useAuth } from '../../hooks/useAuth';

const navClass = ({ isActive }) =>
  isActive ? 'public-nav-link public-nav-link--active' : 'public-nav-link';

export default function PublicHeader() {
  const { isAuthenticated } = useAuth();
  const bookPath = isAuthenticated ? '/patient/book' : '/login';
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('public-menu-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('public-menu-open');
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="public-site-header">
      <div className="public-container public-header-inner">
        <Link to="/" className="public-logo" onClick={closeMenu}>
          <div className="public-logo-icon">
            <FaTooth aria-hidden />
          </div>
          <div className="public-logo-text">
            Barnabas <span>Dental</span>
          </div>
        </Link>

        <nav className="public-nav-desktop" aria-label="Primary">
          <NavLink to="/" end className={navClass}>
            Home
          </NavLink>
          <a href="/#about" className="public-nav-link">
            About
          </a>
          <a href="/#services" className="public-nav-link">
            Services
          </a>
          <a href="/#visit" className="public-nav-link">
            Visit
          </a>
        </nav>

        <div className="public-header-actions">
          <Link to={bookPath} className="public-btn public-btn-primary public-btn-sm">
            <FaCalendarCheck aria-hidden />
            Book
          </Link>
          <Link to="/login" className="public-btn public-btn-outline public-btn-sm public-header-login">
            <FaSignInAlt aria-hidden />
            Login
          </Link>
          <button
            type="button"
            className="public-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <FaTimes aria-hidden /> : <FaBars aria-hidden />}
          </button>
        </div>
      </div>

      <div
        id={menuId}
        className={`public-nav-drawer${menuOpen ? ' is-open' : ''}`}
        hidden={!menuOpen}
      >
        <nav className="public-nav-drawer-inner" aria-label="Mobile">
          <NavLink to="/" end className={navClass} onClick={closeMenu}>
            Home
          </NavLink>
          <a href="/#about" className="public-nav-link" onClick={closeMenu}>
            About
          </a>
          <a href="/#services" className="public-nav-link" onClick={closeMenu}>
            Services
          </a>
          <a href="/#visit" className="public-nav-link" onClick={closeMenu}>
            Visit
          </a>
          <a href="/#hours" className="public-nav-link" onClick={closeMenu}>
            Hours
          </a>
          <div className="public-nav-drawer-actions">
            <Link to={bookPath} className="public-btn public-btn-primary" onClick={closeMenu}>
              <FaCalendarCheck aria-hidden />
              Book appointment
            </Link>
            <Link to="/login" className="public-btn public-btn-outline" onClick={closeMenu}>
              <FaSignInAlt aria-hidden />
              Patient login
            </Link>
            <Link to="/register" className="public-text-link" onClick={closeMenu}>
              Create an account →
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
