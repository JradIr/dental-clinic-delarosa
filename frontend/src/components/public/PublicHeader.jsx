import { useEffect, useId, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { FaBars, FaCalendarCheck, FaSignInAlt, FaTimes, FaTooth } from 'react-icons/fa';
import ThemeToggle from '../common/ThemeToggle';
import { useAuth } from '../../hooks/useAuth';

const navClass = ({ isActive }) =>
  isActive ? 'public-nav-link public-nav-link--active' : 'public-nav-link';

const PUBLIC_NAV = [
  { to: '/', end: true, label: 'Home', hint: 'Start here' },
  { href: '/#about', label: 'About', hint: 'Our clinic' },
  { href: '/#services', label: 'Services', hint: 'Care we offer' },
  { href: '/#visit', label: 'Visit', hint: 'Location & hours' },
];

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
          {PUBLIC_NAV.map((item) =>
            item.to ? (
              <NavLink key={item.label} to={item.to} end={item.end} className={navClass} title={item.hint}>
                {item.label}
              </NavLink>
            ) : (
              <a key={item.label} href={item.href} className="public-nav-link" title={item.hint}>
                {item.label}
              </a>
            ),
          )}
        </nav>

        <div className="public-header-actions">
          <ThemeToggle showLabel className="public-theme-toggle" />
          <Link
            to={bookPath}
            className="public-btn public-btn-primary public-btn-sm public-header-book"
          >
            <FaCalendarCheck aria-hidden />
            <span className="public-header-book-label">Book</span>
          </Link>
          <Link
            to="/login"
            className="public-btn public-btn-outline public-btn-sm public-header-login"
          >
            <FaSignInAlt aria-hidden />
            <span>Login</span>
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
          {PUBLIC_NAV.map((item) =>
            item.to ? (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.end}
                className={navClass}
                onClick={closeMenu}
              >
                <span className="public-nav-link-label">{item.label}</span>
                <span className="public-nav-link-hint">{item.hint}</span>
              </NavLink>
            ) : (
              <a
                key={item.label}
                href={item.href}
                className="public-nav-link public-nav-link--drawer"
                onClick={closeMenu}
              >
                <span className="public-nav-link-label">{item.label}</span>
                <span className="public-nav-link-hint">{item.hint}</span>
              </a>
            ),
          )}
          <div className="public-nav-drawer-actions">
            <div className="public-nav-drawer-theme">
              <ThemeToggle showLabel />
            </div>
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
