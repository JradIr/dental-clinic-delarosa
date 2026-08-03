import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaArrowUp,
  FaBullhorn,
  FaCalendarAlt,
  FaCalendarCheck,
  FaCheck,
  FaClock,
  FaEnvelope,
  FaInfoCircle,
  FaMapPin,
  FaPhoneAlt,
  FaSignInAlt,
  FaUserPlus,
} from 'react-icons/fa';
import {
  CLINIC_ANNOUNCEMENTS,
  CLINIC_CONTACT,
  CLINIC_HOURS,
  CLINIC_STORY,
  DENTAL_SERVICES,
} from '../../config/publicContent';
import { useAuth } from '../../hooks/useAuth';
import { formatDate } from '../../utils/formatters';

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
    <div className="public-home public-home--v2">
      <section className="public-hero public-hero--v2" id="top">
        <div className="public-hero-glow" aria-hidden />
        <div className="public-container public-hero-inner">
          <p className="public-hero-brand">Barnabas Dental</p>
          <h1>Care for your smile, made simple</h1>
          <p className="public-hero-lead">
            Compassionate dental care in Cainta — book online and manage your visits with
            confidence.
          </p>
          <div className="public-hero-buttons">
            <Link to={bookPath} className="public-btn public-btn-primary">
              <FaCalendarCheck aria-hidden />
              Book appointment
            </Link>
            <Link to="/login" className="public-btn public-btn-ghost">
              <FaSignInAlt aria-hidden />
              Patient login
            </Link>
          </div>
        </div>
      </section>

      <section className="public-visit-strip public-visit-strip--v2" id="visit" aria-label="Visit us">
        <div className="public-container">
          <ul className="public-visit-meta">
            <li>
              <FaMapPin aria-hidden />
              <div>
                <span className="public-visit-label">Address</span>
                <span className="public-visit-value">
                  {CLINIC_CONTACT.addressLine1}, {CLINIC_CONTACT.addressLine2}
                </span>
              </div>
            </li>
            <li>
              <FaPhoneAlt aria-hidden />
              <div>
                <span className="public-visit-label">Phone</span>
                <a href={`tel:${CLINIC_CONTACT.phone}`} className="public-visit-value">
                  {CLINIC_CONTACT.phoneDisplay}
                </a>
              </div>
            </li>
            <li>
              <FaEnvelope aria-hidden />
              <div>
                <span className="public-visit-label">Email</span>
                <a href={`mailto:${CLINIC_CONTACT.email}`} className="public-visit-value">
                  {CLINIC_CONTACT.email}
                </a>
              </div>
            </li>
            <li>
              <FaClock aria-hidden />
              <div>
                <span className="public-visit-label">Hours</span>
                <span className="public-visit-value">
                  {CLINIC_HOURS.days} · {CLINIC_HOURS.open} – {CLINIC_HOURS.close}
                </span>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <main>
        <section className="public-home-section public-about-v2" id="about">
          <div className="public-container public-about-v2-inner">
            <div className="public-about-v2-intro">
              <p className="public-section-kicker">About</p>
              <h2>Care you can trust</h2>
              <div className="public-about-accent" aria-hidden />
            </div>
            <div className="public-home-about-copy">
              {CLINIC_STORY.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
              <Link to="/about" className="public-text-link">
                Full story &amp; mission →
              </Link>
            </div>
          </div>
        </section>

        <section className="public-home-section public-services-v2" id="services">
          <div className="public-container">
            <header className="public-services-v2-header">
              <div>
                <p className="public-section-kicker">Services</p>
                <h2>What we offer</h2>
              </div>
              <p className="public-home-section-lead">
                Preventive, restorative, and cosmetic care for the whole family.
              </p>
            </header>
            <ol className="public-services-v2-list">
              {DENTAL_SERVICES.map((service, index) => (
                <li key={service}>
                  <span className="public-services-v2-num" aria-hidden>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="public-services-v2-name">{service}</span>
                  <span className="public-services-v2-mark" aria-hidden>
                    <FaCheck />
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="public-home-section public-info-v2" id="hours">
          <div className="public-container public-info-v2-grid">
            <article className="public-info-v2-hours">
              <header>
                <FaClock aria-hidden />
                <h3>Clinic hours</h3>
              </header>
              <dl className="public-info-v2-schedule">
                <div>
                  <dt>{CLINIC_HOURS.days}</dt>
                  <dd>
                    {CLINIC_HOURS.open} – {CLINIC_HOURS.close}
                  </dd>
                </div>
                <div>
                  <dt>Lunch break</dt>
                  <dd>{CLINIC_HOURS.lunch}</dd>
                </div>
              </dl>
              <p className="public-hours-note-small">
                <FaInfoCircle aria-hidden />
                <span>No appointments during lunch break.</span>
              </p>
            </article>

            <article className="public-info-v2-news">
              <header>
                <FaBullhorn aria-hidden />
                <h3>Announcements</h3>
              </header>
              <div className="public-info-v2-timeline">
                {CLINIC_ANNOUNCEMENTS.map((item) => (
                  <article key={item.id} className="public-info-v2-item">
                    <time dateTime={item.date}>
                      <FaCalendarAlt aria-hidden />
                      {formatDate(item.date)}
                    </time>
                    <h4>{item.title}</h4>
                    <p>{item.body}</p>
                  </article>
                ))}
              </div>
            </article>
          </div>
        </section>

        <section className="public-cta-band" id="portal">
          <div className="public-container public-cta-band-inner">
            <div className="public-cta-band-copy">
              <p className="public-cta-band-kicker">Patient portal</p>
              <h2>Ready to book your visit?</h2>
              <p>
                Create an account or sign in to reserve a slot, track appointments, and manage
                billing online.
              </p>
            </div>
            <div className="public-cta-band-actions">
              <Link to={bookPath} className="public-btn public-btn-on-teal">
                <FaCalendarCheck aria-hidden />
                Book now
              </Link>
              <Link to="/register" className="public-btn public-btn-ghost-light">
                <FaUserPlus aria-hidden />
                Register
              </Link>
            </div>
          </div>
        </section>
      </main>

      <BackToTopButton />
    </div>
  );
}
