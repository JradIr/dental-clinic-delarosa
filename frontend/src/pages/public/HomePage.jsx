import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaArrowUp,
  FaCalendarCheck,
  FaClock,
  FaEnvelope,
  FaHeart,
  FaMapPin,
  FaPhoneAlt,
  FaSignInAlt,
  FaSmile,
  FaTooth,
  FaUserPlus,
} from 'react-icons/fa';
import {
  CLINIC_CONTACT,
  CLINIC_HOURS,
  HOME_COPY,
  SERVICE_PILLARS,
} from '../../config/publicContent';
import { useAuth } from '../../hooks/useAuth';

const PILLAR_ICONS = {
  preventive: FaTooth,
  restorative: FaHeart,
  cosmetic: FaSmile,
};

function BackToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 420);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      className="public-back-to-top"
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
    >
      <FaArrowUp aria-hidden />
      <span>Top</span>
    </button>
  );
}

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const bookPath = isAuthenticated ? '/patient/book' : '/login';

  useEffect(() => {
    if (!window.location.hash) return;
    const id = window.location.hash.slice(1);
    const el = document.getElementById(id);
    if (el) {
      requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }, []);

  return (
    <div className="home-page">
      <section className="home-hero" id="top">
        <div className="home-hero__bg" aria-hidden>
          <span className="home-hero__glow home-hero__glow--1" />
          <span className="home-hero__glow home-hero__glow--2" />
          <span className="home-hero__glow home-hero__glow--3" />
          <span className="home-hero__grid" />
        </div>

        <div className="public-container home-hero__content">
          <p className="home-hero__brand">Barnabas Dental</p>
          <h1 className="home-hero__title">{HOME_COPY.heroTitle}</h1>
          <p className="home-hero__lead">{HOME_COPY.heroLead}</p>
          <div className="home-hero__actions">
            <Link to={bookPath} className="public-btn public-btn-primary">
              <FaCalendarCheck aria-hidden />
              Book appointment
            </Link>
            <Link to="/login" className="public-btn public-btn-outline">
              <FaSignInAlt aria-hidden />
              Patient login
            </Link>
          </div>
        </div>
      </section>

      <main className="home-main">
        <section className="home-section home-promise" id="about">
          <div className="public-container home-promise__inner">
            <p className="home-promise__text">{HOME_COPY.promiseLine}</p>
            <Link to="/about" className="public-text-link">
              Our story →
            </Link>
          </div>
        </section>

        <section className="home-section home-help" id="services">
          <div className="public-container">
            <h2 className="home-section__title">{HOME_COPY.servicesTitle}</h2>
            <div className="home-help__grid">
              {SERVICE_PILLARS.map((pillar) => {
                const Icon = PILLAR_ICONS[pillar.id] || FaTooth;
                return (
                  <article key={pillar.id} className="home-help__card">
                    <span className="home-help__icon" aria-hidden>
                      <Icon />
                    </span>
                    <h3>{pillar.title}</h3>
                    <p>{pillar.line}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="home-section home-visit" id="visit">
          <div className="public-container">
            <h2 className="home-section__title">{HOME_COPY.visitTitle}</h2>
            <div className="home-visit__grid">
              <div className="home-visit__item">
                <FaMapPin aria-hidden />
                <div>
                  <p className="home-visit__label">Address</p>
                  <p>
                    {CLINIC_CONTACT.addressLine1}
                    <br />
                    {CLINIC_CONTACT.addressLine2}
                  </p>
                </div>
              </div>
              <div className="home-visit__item">
                <FaPhoneAlt aria-hidden />
                <div>
                  <p className="home-visit__label">Phone</p>
                  <a href={`tel:${CLINIC_CONTACT.phone}`}>{CLINIC_CONTACT.phoneDisplay}</a>
                </div>
              </div>
              <div className="home-visit__item">
                <FaEnvelope aria-hidden />
                <div>
                  <p className="home-visit__label">Email</p>
                  <a href={`mailto:${CLINIC_CONTACT.email}`}>{CLINIC_CONTACT.email}</a>
                </div>
              </div>
              <div className="home-visit__item" id="hours">
                <FaClock aria-hidden />
                <div>
                  <p className="home-visit__label">Hours</p>
                  <p>
                    {CLINIC_HOURS.days}
                    <br />
                    {CLINIC_HOURS.open} – {CLINIC_HOURS.close}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="home-cta" id="portal">
          <div className="public-container home-cta__inner">
            <h2>{HOME_COPY.ctaTitle}</h2>
            <div className="home-cta__actions">
              <Link to={bookPath} className="public-btn public-btn-on-teal">
                <FaCalendarCheck aria-hidden />
                Book now
              </Link>
              <Link to="/register" className="public-btn public-btn-ghost-light">
                <FaUserPlus aria-hidden />
                Create account
              </Link>
            </div>
          </div>
        </section>
      </main>

      <BackToTopButton />
    </div>
  );
}
