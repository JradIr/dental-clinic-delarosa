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
    <div className="public-home">
      <section className="public-hero" id="top">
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
            <Link to="/login" className="public-btn public-btn-outline">
              <FaSignInAlt aria-hidden />
              Patient login
            </Link>
          </div>
        </div>
      </section>

      <section className="public-visit-strip" id="visit" aria-label="Visit us">
        <div className="public-container public-visit-strip-grid">
          <div className="public-visit-item">
            <FaMapPin aria-hidden />
            <div>
              <p className="public-visit-label">Address</p>
              <p className="public-visit-value">
                {CLINIC_CONTACT.addressLine1}, {CLINIC_CONTACT.addressLine2}
              </p>
            </div>
          </div>
          <div className="public-visit-item">
            <FaPhoneAlt aria-hidden />
            <div>
              <p className="public-visit-label">Phone</p>
              <a href={`tel:${CLINIC_CONTACT.phone}`} className="public-visit-value">
                {CLINIC_CONTACT.phoneDisplay}
              </a>
            </div>
          </div>
          <div className="public-visit-item">
            <FaEnvelope aria-hidden />
            <div>
              <p className="public-visit-label">Email</p>
              <a href={`mailto:${CLINIC_CONTACT.email}`} className="public-visit-value">
                {CLINIC_CONTACT.email}
              </a>
            </div>
          </div>
          <div className="public-visit-item">
            <FaClock aria-hidden />
            <div>
              <p className="public-visit-label">Hours</p>
              <p className="public-visit-value">
                {CLINIC_HOURS.days} · {CLINIC_HOURS.open} – {CLINIC_HOURS.close}
              </p>
            </div>
          </div>
        </div>
      </section>

      <main>
        <section className="public-home-section public-reveal" id="about">
          <div className="public-container public-home-about">
            <header className="public-home-section-header">
              <p className="public-section-kicker">About</p>
              <h2>Care you can trust</h2>
            </header>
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

        <section className="public-home-section public-home-section--muted public-reveal" id="services">
          <div className="public-container">
            <header className="public-home-section-header public-home-section-header--center">
              <p className="public-section-kicker">Services</p>
              <h2>What we offer</h2>
              <p className="public-home-section-lead">
                Preventive, restorative, and cosmetic care for the whole family.
              </p>
            </header>
            <ul className="public-home-services">
              {DENTAL_SERVICES.map((service) => (
                <li key={service}>
                  <span className="public-service-check" aria-hidden>
                    <FaCheck />
                  </span>
                  <span>{service}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="public-home-section public-reveal" id="hours">
          <div className="public-container public-home-split">
            <article className="public-home-panel">
              <header className="public-home-panel-header">
                <FaClock aria-hidden />
                <h3>Clinic hours</h3>
              </header>
              <table className="public-hours-table">
                <tbody>
                  <tr>
                    <td className="public-hours-day">{CLINIC_HOURS.days}</td>
                    <td className="public-hours-time">
                      {CLINIC_HOURS.open} – {CLINIC_HOURS.close}
                    </td>
                  </tr>
                  <tr className="public-hours-lunch">
                    <td className="public-hours-day">Lunch break</td>
                    <td className="public-hours-time">{CLINIC_HOURS.lunch}</td>
                  </tr>
                </tbody>
              </table>
              <p className="public-hours-note-small">
                <FaInfoCircle aria-hidden />
                <span>No appointments during lunch break.</span>
              </p>
            </article>

            <article className="public-home-panel">
              <header className="public-home-panel-header">
                <FaBullhorn aria-hidden />
                <h3>Announcements</h3>
              </header>
              <div className="public-home-announcements">
                {CLINIC_ANNOUNCEMENTS.map((item) => (
                  <div key={item.id} className="public-announce-item">
                    <div className="public-announce-date">
                      <FaCalendarAlt aria-hidden />
                      {formatDate(item.date)}
                    </div>
                    <h4>{item.title}</h4>
                    <p>{item.body}</p>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </section>

        <section className="public-home-section public-home-cta public-reveal" id="portal">
          <div className="public-container">
            <div className="public-home-cta-inner">
              <div className="public-home-cta-copy">
                <p className="public-section-kicker">Patient portal</p>
                <h2>Ready to book your visit?</h2>
                <p>
                  Create an account or sign in to reserve a slot, track appointments, and manage
                  billing online.
                </p>
              </div>
              <div className="public-home-cta-actions">
                <Link to={bookPath} className="public-btn public-btn-primary">
                  <FaCalendarCheck aria-hidden />
                  Book now
                </Link>
                <Link to="/register" className="public-btn public-btn-outline">
                  <FaUserPlus aria-hidden />
                  Register
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <BackToTopButton />
    </div>
  );
}
