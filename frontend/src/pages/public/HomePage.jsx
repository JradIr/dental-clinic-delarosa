import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaArrowUp,
  FaCalendarCheck,
  FaCheck,
  FaClock,
  FaEnvelope,
  FaHeart,
  FaMapPin,
  FaPhoneAlt,
  FaSignInAlt,
  FaUserPlus,
} from 'react-icons/fa';
import {
  CLINIC_CONTACT,
  CLINIC_HOURS,
  HOME_COPY,
  SERVICE_GROUPS,
} from '../../config/publicContent';
import { useAuth } from '../../hooks/useAuth';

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
    <div className="public-home public-home--care">
      {/* 1. Hero — brand + one promise + CTAs + clinic atmosphere */}
      <section className="public-hero-care" id="top">
        <div className="public-hero-care__photo" aria-hidden />
        <div className="public-hero-care__wash" aria-hidden />
        <div className="public-container public-hero-care__inner">
          <p className="public-hero-care__brand">Barnabas Dental</p>
          <h1 className="public-hero-care__title">{HOME_COPY.heroTitle}</h1>
          <p className="public-hero-care__lead">{HOME_COPY.heroLead}</p>
          <div className="public-hero-care__actions">
            <Link to={bookPath} className="public-btn public-btn-primary">
              <FaCalendarCheck aria-hidden />
              Book appointment
            </Link>
            <Link to="/login" className="public-btn public-btn-ghost-light">
              <FaSignInAlt aria-hidden />
              Patient login
            </Link>
          </div>
        </div>
      </section>

      <main>
        {/* 2. Encouragement — emotional meaning of the brand */}
        <section className="public-block public-promise" id="about" aria-labelledby="promise-heading">
          <div className="public-container public-promise__inner">
            <span className="public-promise__icon" aria-hidden>
              <FaHeart />
            </span>
            <p className="public-section-kicker">Our promise</p>
            <h2 id="promise-heading" className="public-block-title">
              {HOME_COPY.promiseTitle}
            </h2>
            <p className="public-promise__lead">{HOME_COPY.promiseLead}</p>
          </div>
        </section>

        {/* 3. Clinic story — one clear story beat */}
        <section className="public-block public-story-care" aria-labelledby="story-heading">
          <div className="public-container">
            <div className="public-story-care__layout">
              <figure className="public-story-care__media">
                <img
                  src="/images/home-about.jpg"
                  alt="Bright, welcoming treatment room at Barnabas Dental Clinic"
                  width={960}
                  height={540}
                  loading="lazy"
                />
              </figure>
              <div className="public-story-care__body">
                <p className="public-section-kicker">Our clinic</p>
                <h2 id="story-heading" className="public-block-title">
                  {HOME_COPY.aboutTitle}
                </h2>
                <p className="public-story-care__lead">{HOME_COPY.aboutLead}</p>
                <ul className="public-story-care__points">
                  <li>Compassionate care for every age</li>
                  <li>Clear explanations before every treatment</li>
                  <li>A calm place to feel at ease</li>
                </ul>
                <Link to="/about" className="public-text-link">
                  Read our full story →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Services — easy to scan, encouraging titles */}
        <section className="public-block public-services-care" id="services" aria-labelledby="services-heading">
          <div className="public-container">
            <header className="public-block-header public-services-care__header">
              <p className="public-section-kicker">How we help</p>
              <h2 id="services-heading" className="public-block-title">
                {HOME_COPY.servicesTitle}
              </h2>
              <p className="public-block-lead">{HOME_COPY.servicesLead}</p>
            </header>

            <div className="public-services-care__visual">
              <img
                src="/images/home-services.jpg"
                alt="Professional dental care prepared with care"
                width={1200}
                height={480}
                loading="lazy"
              />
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

        {/* 5. Visit — practical + welcoming */}
        <section className="public-block public-visit-care" id="visit" aria-labelledby="visit-heading">
          <div className="public-container">
            <header className="public-block-header">
              <p className="public-section-kicker">Visit us</p>
              <h2 id="visit-heading" className="public-block-title">
                {HOME_COPY.visitTitle}
              </h2>
              <p className="public-block-lead">{HOME_COPY.visitLead}</p>
            </header>

            <div className="public-visit-care__layout">
              <figure className="public-visit-care__media">
                <img
                  src="/images/home-visit.jpg"
                  alt="Welcoming reception area at Barnabas Dental Clinic"
                  width={960}
                  height={540}
                  loading="lazy"
                />
              </figure>

              <div className="public-visit-care__details">
                <div className="public-visit-v3-contact-card">
                  <header className="public-visit-v3-card-head">
                    <FaMapPin aria-hidden />
                    <h3>Find &amp; reach us</h3>
                  </header>
                  <ul className="public-visit-v3-list">
                    <li>
                      <span className="public-visit-v3-icon" aria-hidden>
                        <FaMapPin />
                      </span>
                      <div className="public-visit-copy">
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
                      <div className="public-visit-copy">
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
                      <div className="public-visit-copy">
                        <span className="public-visit-label">Email</span>
                        <a href={`mailto:${CLINIC_CONTACT.email}`} className="public-visit-value">
                          {CLINIC_CONTACT.email}
                        </a>
                      </div>
                    </li>
                  </ul>
                </div>

                <div className="public-visit-v3-hours" id="hours">
                  <header className="public-visit-v3-card-head">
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
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Closing encouragement + portal CTA */}
        <section className="public-cta-band public-cta-band--care" id="portal">
          <div className="public-container public-cta-band-inner">
            <div className="public-cta-band-copy">
              <p className="public-cta-band-kicker">We are with you</p>
              <h2>{HOME_COPY.ctaTitle}</h2>
              <p>{HOME_COPY.ctaLead}</p>
            </div>
            <div className="public-cta-band-actions">
              <Link to={bookPath} className="public-btn public-btn-on-teal public-btn-sm">
                <FaCalendarCheck aria-hidden />
                Book now
              </Link>
              <Link to="/register" className="public-btn public-btn-ghost-light public-btn-sm">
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
