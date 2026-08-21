import { useEffect, useId, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FaBars, FaCalendarCheck, FaSignInAlt, FaTimes } from 'react-icons/fa';
import ThemeToggle from '../common/ThemeToggle';
import BarnabasLogo from './BarnabasLogo';
import { useAuth } from '../../hooks/useAuth';
import { scrollPublicTo } from '../../utils/publicScroll';

const PUBLIC_NAV = [
  { to: '/', hash: '', label: 'Home', hint: 'Start here' },
  { to: '/#about', hash: 'about', label: 'About', hint: 'Our clinic' },
  { to: '/#services', hash: 'services', label: 'Services', hint: 'Care we offer' },
  { to: '/#visit', hash: 'visit', label: 'Visit', hint: 'Location & hours' },
];

function navLinkClass(active) {
  return active ? 'public-nav-link public-nav-link--active' : 'public-nav-link';
}

export default function PublicHeader() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const bookPath = isAuthenticated ? '/patient/book' : '/login';
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();

  const currentHash = location.hash.replace('#', '');
  const onHome = location.pathname === '/';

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

  const isNavActive = (item) => {
    if (!onHome) return false;
    if (!item.hash) return !currentHash || currentHash === 'top';
    return currentHash === item.hash;
  };

  const goHome = (event) => {
    closeMenu();
    if (!onHome) return;
    event.preventDefault();
    navigate('/', { replace: true });
    scrollPublicTo({ top: 0, behavior: 'smooth' });
  };

  const goSection = (event, hash) => {
    closeMenu();
    if (!onHome || currentHash !== hash) return;
    event.preventDefault();
    document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
    <header className="public-site-header">
      <div className="public-container public-header-inner">
        <Link to="/" className="public-logo" onClick={goHome}>
          <div className="public-logo-icon">
            <BarnabasLogo className="public-logo-mark" decorative />
          </div>
          <div className="public-logo-text">
            Barnabas Dental
          </div>
        </Link>

        <nav className="public-nav-desktop" aria-label="Primary">
          {PUBLIC_NAV.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={navLinkClass(isNavActive(item))}
              title={item.hint}
              onClick={item.hash ? (event) => goSection(event, item.hash) : goHome}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="public-header-actions">
          <ThemeToggle className="public-theme-toggle" />
          <Link
            to={isAuthenticated ? '/patient/dashboard' : '/login'}
            className="public-btn public-btn-primary public-btn-sm public-header-book"
            aria-current={location.pathname === '/login' ? 'page' : undefined}
          >
            <span className="public-header-book-label">Login</span>
          </Link>
          {!isAuthenticated && (
            <Link
              to="/register"
              className="public-btn public-btn-ghost public-btn-sm public-header-signup"
              aria-current={location.pathname === '/register' ? 'page' : undefined}
            >
              Sign up
            </Link>
          )}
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
          {PUBLIC_NAV.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={navLinkClass(isNavActive(item))}
              onClick={item.hash ? (event) => goSection(event, item.hash) : goHome}
            >
              <span className="public-nav-link-label">{item.label}</span>
              <span className="public-nav-link-hint">{item.hint}</span>
            </Link>
          ))}
          <div className="public-nav-drawer-actions">
            <div className="public-nav-drawer-theme">
              <ThemeToggle className="public-theme-toggle" />
            </div>
            <Link to={bookPath} className="public-btn public-btn-primary" onClick={closeMenu}>
              <FaCalendarCheck aria-hidden />
              Book appointment
            </Link>
            <Link to="/login" className="public-btn public-btn-outline" onClick={closeMenu}>
              <FaSignInAlt aria-hidden />
              Patient login
            </Link>
            <Link to="/register" className="public-btn public-btn-ghost" onClick={closeMenu}>
              Sign up
            </Link>
          </div>
        </nav>
      </div>
    </header>
    </>
  );
}
