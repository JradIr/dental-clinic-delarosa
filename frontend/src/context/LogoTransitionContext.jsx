import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from './ThemeContext';

const LogoTransitionContext = createContext(null);

const FADE_MS = 450;
const HOLD_MS = 140;

function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function nextFrame() {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.requestAnimationFrame(resolve));
  });
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function canvasColorForPath(pathname, isDark) {
  if (pathname.startsWith('/dentist')) return isDark ? '#100c14' : '#e8e4ec';
  if (pathname.startsWith('/receptionist')) return isDark ? '#071018' : '#e4eef4';
  if (pathname.startsWith('/admin')) return isDark ? '#0c1016' : '#e6e8eb';
  return isDark ? '#0c1414' : '#e4e8e8';
}

export function navbarOffset() {
  const header =
    document.querySelector('.public-site-header') ||
    document.querySelector('.portal-header');
  if (!header) return 0;
  return Math.max(0, Math.round(header.getBoundingClientRect().bottom));
}

export function scrollAppToTop() {
  document.querySelector('.public-site-scroll')?.scrollTo(0, 0);
  document.querySelector('.patient-portal-scroll')?.scrollTo(0, 0);
  document.querySelector('.staff-portal-main')?.scrollTo(0, 0);
  window.scrollTo(0, 0);
}

export function LogoTransitionProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark } = useTheme();
  const busyRef = useRef(false);
  const runRef = useRef(0);
  const [active, setActive] = useState(false);
  const [opaque, setOpaque] = useState(false);
  const [canvas, setCanvas] = useState(() => canvasColorForPath('/', isDark));
  const [insetTop, setInsetTop] = useState(0);

  const fadeTo = useCallback(
    async (to) => {
      if (busyRef.current) return;
      busyRef.current = true;
      const run = ++runRef.current;
      const dest = (to || '/').split('#')[0] || '/';
      setCanvas(canvasColorForPath(dest, isDark));
      setInsetTop(navbarOffset());

      const go = () => {
        navigate(dest, dest === location.pathname ? { replace: true } : undefined);
        scrollAppToTop();
      };

      if (prefersReducedMotion()) {
        go();
        busyRef.current = false;
        return;
      }

      setActive(true);
      await nextFrame();
      if (run !== runRef.current) return;
      setOpaque(true);
      await wait(FADE_MS);
      if (run !== runRef.current) return;

      go();
      await wait(HOLD_MS);
      if (run !== runRef.current) return;

      setInsetTop(navbarOffset());
      scrollAppToTop();
      setOpaque(false);
      await wait(FADE_MS);
      if (run !== runRef.current) return;
      setActive(false);
      busyRef.current = false;
    },
    [isDark, location.pathname, navigate]
  );

  const value = useMemo(() => ({ fadeTo }), [fadeTo]);

  return (
    <LogoTransitionContext.Provider value={value}>
      {children}
      <div
        className={`logo-fade-overlay${active ? ' is-active' : ''}${opaque ? ' is-opaque' : ''}`}
        style={{ backgroundColor: canvas, top: insetTop }}
        aria-hidden
      />
    </LogoTransitionContext.Provider>
  );
}

export function useLogoTransition() {
  const ctx = useContext(LogoTransitionContext);
  if (!ctx) {
    throw new Error('useLogoTransition must be used within LogoTransitionProvider');
  }
  return ctx;
}
