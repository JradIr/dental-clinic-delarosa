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
  SERVICE_GROUPS,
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
    <div className="public-home public-home--v3">
      <section className="public-hero-v3" id="top">
        <div className="public-hero-v3-glow" aria-hidden />
        <div className="public-container public-hero-v3-inner">
          <p className="public-hero-v3-brand">Barnabas Dental</p>
          <h1 className="public-hero-v3-title">Care for your smile, made simple</h1>
          <p className="public-hero-v3-lead">
            Compassionate dental care in Cainta — book online and manage your visits with
            confidence.
          </p>
          <div className="public-hero-v3-actions">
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

      <main>
        <section className="public-block public-about-v3" id="about">
          <div className="public-container">
            <div className="public-feature-panel">
              <figure className="public-feature-panel__media">
                <img
                  src="/images/home-about.jpg"
                  alt="Bright treatment room at Barnabas Dental Clinic"
                  width={960}
                  height={540}
                  loading="lazy"
                />
              </figure>
              <div className="public-feature-panel__body">
                <p className="public-section-kicker">Our clinic</p>
                <h2 className="public-block-title">Care you can trust since 2006</h2>
                <div className="public-about-v3-rule" aria-hidden />
                <div className="public-about-v3-copy">
                  {CLINIC_STORY.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </div>
                <Link to="/about" className="public-text-link">
                  Full story &amp; mission →
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="public-block public-services-v3" id="services">
          <div className="public-container">
            <div className="public-feature-panel public-feature-panel--reverse">
              <figure className="public-feature-panel__media">
                <img
                  src="/images/home-services.jpg"
                  alt="Professional dental care instruments prepared for treatment"
                  width={960}
                  height={540}
                  loading="lazy"
                />
              </figure>
              <div className="public-feature-panel__body">
                <header className="public-block-header public-block-header--flush">
                  <p className="public-section-kicker">Our services</p>
                  <h2 className="public-block-title">What we offer</h2>
                  <p className="public-block-lead">
                    Preventive, restorative, and cosmetic care for the whole family.
                  </p>
                </header>
              </div>
            </div>

            <div className="public-services-v3-grid">
              {SERVICE_GROUPS.map((group) => (
                <article key={group.id} className="public-service-group">
                  <h3 className="public-service-group-title">{group.title}</h3>
                  <p className="public-service-group-desc">{group.description}</p>
                  <ul className="public-service-group-list">
                    {group.items.map((item) => (
                      <li key={item}>
                        <span className="public-service-group-check" aria-hidden>
                          <FaCheck />
                        </span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="public-block public-visit-v3" id="visit">
          <div className="public-container">
            <div className="public-feature-panel">
              <figure className="public-feature-panel__media">
                <img
                  src="/images/home-visit.jpg"
                  alt="Welcoming reception area at Barnabas Dental Clinic"
                  width={960}
                  height={540}
                  loading="lazy"
                />
              </figure>
              <div className="public-feature-panel__body">
                <header className="public-block-header public-block-header--flush">
                  <p className="public-section-kicker">Visit us</p>
                  <h2 className="public-block-title">Plan your visit</h2>
                  <p className="public-block-lead">
                    Find us in Cainta, check clinic hours, and stay updated on announcements.
                  </p>
                </header>
              </div>
            </div>

            <div className="public-visit-v3-layout">
              <div className="public-visit-v3-contact">
                <ul className="public-visit-v3-list">
                  <li>
                    <span className="public-visit-v3-icon" aria-hidden>
                      <FaMapPin />
                    </span>
                    <div>
                      <span className="public-visit-label">Address</span>
                      <span className="public-visit-value">
                        {CLINIC_CONTACT.addressLine1}
                        <br />
                        {CLINIC_CONTACT.addressLine2}
                      </span>
                    </div>
                  </li>
                  <li>
                    <span className="public-visit-v3-icon" aria-hidden>
                      <FaPhoneAlt />
                    </span>
                    <div>
                      <span className="public-visit-label">Phone</span>
                      <a href={`tel:${CLINIC_CONTACT.phone}`} className="public-visit-value">
                        {CLINIC_CONTACT.phoneDisplay}
                      </a>
                    </div>
                  </li>
                  <li>
                    <span className="public-visit-v3-icon" aria-hidden>
                      <FaEnvelope />
                    </span>
                    <div>
                      <span className="public-visit-label">Email</span>
                      <a href={`mailto:${CLINIC_CONTACT.email}`} className="public-visit-value">
                        {CLINIC_CONTACT.email}
                      </a>
                    </div>
                  </li>
                </ul>

                <div className="public-visit-v3-hours" id="hours">
                  <header>
                    <FaClock aria-hidden />
                    <h3>Clinic hours</h3>
                  </header>
                  <dl>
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
                </div>
              </div>

              <aside className="public-visit-v3-news" aria-label="Announcements">
                <header>
                  <FaBullhorn aria-hidden />
                  <h3>Announcements</h3>
                </header>
                <div className="public-visit-v3-timeline">
                  {CLINIC_ANNOUNCEMENTS.map((item) => (
                    <article key={item.id}>
                      <time dateTime={item.date}>
                        <FaCalendarAlt aria-hidden />
                        {formatDate(item.date)}
                      </time>
                      <h4>{item.title}</h4>
                      <p>{item.body}</p>
                    </article>
                  ))}
                </div>
              </aside>
            </div>
          </div>
        </section>

        <section className="public-cta-band public-cta-band--v3" id="portal">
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
