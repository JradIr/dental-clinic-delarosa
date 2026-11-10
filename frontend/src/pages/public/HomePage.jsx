import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  FaArrowUp,
  FaChevronLeft,
  FaChevronRight,
  FaClipboardCheck,
  FaClock,
  FaEnvelope,
  FaExternalLinkAlt,
  FaFlask,
  FaMapPin,
  FaPaperPlane,
  FaPhoneAlt,
} from 'react-icons/fa';
import {
  BETA_FEEDBACK_CONFIG,
  CLINIC_CONTACT,
  CLINIC_HOURS,
  CLINIC_MISSION,
  CLINIC_STORY,
  CLINIC_VISION,
  HOME_COPY,
  HOME_FAQS,
  SERVICE_DESCRIPTIONS,
  SERVICE_GROUPS,
} from '../../config/publicContent';
import { useAuth } from '../../hooks/useAuth';
import { useHomeScrollReveal } from '../../hooks/useHomeScrollReveal';
import Toast from '../../components/common/Toast';
import { buildFeedbackMailLinks, openFeedbackMail } from '../../utils/feedbackMail';
import { getPublicScrollRoot, scrollPublicTo } from '../../utils/publicScroll';

function usesFineHover() {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

function HomeServiceItem({ name, description }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  const toggleFromTouch = (event) => {
    if (usesFineHover()) return;
    event.preventDefault();
    setOpen((current) => {
      if (current) event.currentTarget.blur();
      return !current;
    });
  };

  return (
    <li className={`home-service-item${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="home-service-item__name"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggleFromTouch}
      >
        {name}
      </button>
      <div className="home-service-item__reveal" id={panelId}>
        <div className="home-service-item__clip">
          <p className="home-service-item__copy">{description}</p>
        </div>
      </div>
    </li>
  );
}

const HOME_PHOTOS = {
  about: '/pictureone.jpg',
  hero: '/picturetwo.jpg',
  visit: '/picturethree.jpg',
};

function FaqCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = HOME_FAQS.length;

  useEffect(() => {
    if (paused) return undefined;
    const timer = window.setTimeout(() => {
      setIndex((current) => (current + 1) % count);
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [index, paused, count]);

  const goTo = (next) => {
    setIndex((next + count) % count);
  };

  return (
    <section className="home-section home-faq" id="faq">
      <div className="public-container">
        <h2 className="home-section__title" data-scroll-reveal>
          {HOME_COPY.faqTitle}
        </h2>
        <div
          className="home-faq__carousel"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <button
            type="button"
            className="home-faq__nav"
            aria-label="Previous question"
            onClick={() => goTo(index - 1)}
          >
            <FaChevronLeft aria-hidden />
          </button>

          <div className="home-faq__viewport">
            <div
              className="home-faq__track"
              style={{ transform: `translateX(-${index * 100}%)` }}
            >
              {HOME_FAQS.map((item) => (
                <article key={item.question} className="home-faq__card">
                  <p className="home-faq__kicker">FAQ</p>
                  <h3>{item.question}</h3>
                  <p>{item.answer}</p>
                </article>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="home-faq__nav"
            aria-label="Next question"
            onClick={() => goTo(index + 1)}
          >
            <FaChevronRight aria-hidden />
          </button>
        </div>

        <div className="home-faq__dots" role="tablist" aria-label="FAQ slides">
          {HOME_FAQS.map((item, itemIndex) => (
            <button
              key={item.question}
              type="button"
              role="tab"
              aria-selected={itemIndex === index}
              aria-label={`Show question ${itemIndex + 1}`}
              className={itemIndex === index ? 'is-active' : ''}
              onClick={() => goTo(itemIndex)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function validateFeedbackForm(form) {
  if (!String(form.name || '').trim()) {
    return 'Please enter your name.';
  }
  const email = String(form.email || '').trim();
  if (!email) {
    return 'Please enter your email.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'Please enter a valid email address.';
  }
  if (!String(form.message || '').trim()) {
    return 'Please enter your message.';
  }
  return '';
}

function FeedbackSection() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [toast, setToast] = useState(null);
  const feedbackTo = CLINIC_CONTACT.email;

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationError = validateFeedbackForm(form);
    if (validationError) {
      setToast({
        variant: 'error',
        title: 'Unable to send feedback',
        message: validationError,
      });
      return;
    }

    try {
      const links = buildFeedbackMailLinks({
        to: feedbackTo,
        name: form.name,
        fromEmail: form.email,
        message: form.message,
      });
      if (!links?.mailto || !feedbackTo) {
        throw new Error('Mail link could not be created.');
      }
      openFeedbackMail(links);
      setForm({ name: '', email: '', message: '' });
      setToast({
        variant: 'success',
        title: 'Feedback sent successfully',
        message: 'Finish by tapping Send in your email app if it opened.',
      });
    } catch {
      setToast({
        variant: 'error',
        title: 'Feedback not sent',
        message: 'Something went wrong opening your email app. Please try again.',
      });
    }
  };

  return (
    <section className="home-feedback" id="feedback">
      {toast && (
        <Toast
          variant={toast.variant}
          title={toast.title}
          message={toast.message}
          onDismiss={() => setToast(null)}
          position="bottom"
        />
      )}
      <div className="public-container">
        <h2 className="home-section__title" data-scroll-reveal>
          {HOME_COPY.feedbackTitle}
        </h2>
        {BETA_FEEDBACK_CONFIG?.enabled && (
          <div className="home-feedback__beta-card" data-scroll-reveal>
            <div className="home-feedback__beta-header">
              <span className="home-feedback__beta-badge">
                <FaFlask aria-hidden />
                {BETA_FEEDBACK_CONFIG.badge}
              </span>
              {BETA_FEEDBACK_CONFIG.badgePill && (
                <span className="home-feedback__beta-pill">
                  {BETA_FEEDBACK_CONFIG.badgePill}
                </span>
              )}
            </div>
            <div className="home-feedback__beta-content">
              <h3 className="home-feedback__beta-title">{BETA_FEEDBACK_CONFIG.title}</h3>
              <p className="home-feedback__beta-desc">{BETA_FEEDBACK_CONFIG.description}</p>
            </div>
            <div className="home-feedback__beta-action">
              <a
                href={BETA_FEEDBACK_CONFIG.formUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="public-btn public-btn-primary home-feedback__beta-btn"
                id="beta-feedback-link"
              >
                <FaClipboardCheck aria-hidden />
                <span>{BETA_FEEDBACK_CONFIG.buttonText}</span>
                <FaExternalLinkAlt aria-hidden className="home-feedback__beta-icon-ext" />
              </a>
              {BETA_FEEDBACK_CONFIG.helperText && (
                <span className="home-feedback__beta-helper">
                  {BETA_FEEDBACK_CONFIG.helperText}
                </span>
              )}
            </div>
          </div>
        )}
        <div className="home-feedback__grid">
        <div className="home-feedback__form-wrap" data-scroll-reveal>
          <p>{HOME_COPY.feedbackLead}</p>
          <form className="home-feedback__form" onSubmit={handleSubmit} noValidate>
            <label>
              Name
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                autoComplete="name"
                inputMode="text"
                required
              />
            </label>
            <label>
              Email
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                inputMode="email"
                required
              />
            </label>
            <label>
              Message
              <textarea
                name="message"
                value={form.message}
                onChange={handleChange}
                rows={4}
                required
              />
            </label>
            <button type="submit" className="public-btn public-btn-primary">
              <FaPaperPlane aria-hidden />
              Send feedback
            </button>
          </form>
        </div>

        <aside className="home-feedback__mail" data-scroll-reveal>
          <h3>Email us</h3>
          <p>Prefer to write us directly? We are here.</p>
          <a href={`mailto:${feedbackTo}`}>
            <FaEnvelope aria-hidden />
            {feedbackTo}
          </a>
          <a href={`tel:${CLINIC_CONTACT.phone}`}>
            <FaPhoneAlt aria-hidden />
            {CLINIC_CONTACT.phoneDisplay}
          </a>
        </aside>
        </div>
      </div>
    </section>
  );
}

function BackToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const root = getPublicScrollRoot();
    const onScroll = () => setVisible((root?.scrollTop ?? window.scrollY) > 420);
    onScroll();
    const target = root || window;
    target.addEventListener('scroll', onScroll, { passive: true });
    return () => target.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      className="public-back-to-top"
      aria-label="Back to top"
      onClick={() => scrollPublicTo({ top: 0, behavior: 'smooth' })}
    >
      <FaArrowUp aria-hidden />
    </button>
  );
}

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const { hash } = useLocation();
  const pageRef = useRef(null);
  const bookPath = isAuthenticated ? '/patient/book' : '/login';
  useHomeScrollReveal(pageRef);

  useEffect(() => {
    const id = hash.replace('#', '');
    if (!id || id === 'top') {
      if (id === 'top') {
        scrollPublicTo({ top: 0, behavior: 'smooth' });
      }
      return undefined;
    }

    const el = document.getElementById(id);
    if (!el) return undefined;

    const timer = window.setTimeout(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);

    return () => window.clearTimeout(timer);
  }, [hash]);

  return (
    <div className="home-page" ref={pageRef}>
      <section className="home-hero" id="top">
        <div className="public-container home-hero__layout">
          <div className="home-hero__content" data-scroll-reveal>
            <p className="home-hero__brand">Barnabas Dental</p>
            <h1 className="home-hero__title">{HOME_COPY.heroTitle}</h1>
            <p className="home-hero__lead">{HOME_COPY.heroLead}</p>
            <div className="home-hero__actions">
              <Link to={bookPath} className="public-btn public-btn-primary">
                Book now
              </Link>
            </div>
          </div>
        </div>
      </section>

      <main className="home-main">
        <section className="home-section home-promise" id="about">
          <div className="public-container home-split home-split--start">
            <h2 className="home-section__title" data-scroll-reveal>About us</h2>
            <div className="home-split__copy">
              <p className="home-promise__text" data-scroll-reveal>{HOME_COPY.promiseLine}</p>
              <div className="home-about__notes">
                <article data-scroll-reveal>
                  <h3>Our mission</h3>
                  <p>{CLINIC_MISSION}</p>
                </article>
                <article data-scroll-reveal>
                  <h3>Our vision</h3>
                  <p>{CLINIC_VISION}</p>
                </article>
              </div>
              <div className="home-about__story">
                {CLINIC_STORY.map((paragraph) => (
                  <p key={paragraph} data-scroll-reveal>{paragraph}</p>
                ))}
              </div>
            </div>
            <div
              className="home-photo-pin"
              data-scroll-reveal
              data-reveal="photo-right"
              data-reveal-lock
            >
              <figure className="home-photo home-photo--about">
                <img src={HOME_PHOTOS.about} alt="Barnabas Dental Clinic entrance" />
              </figure>
            </div>
          </div>
        </section>

        <section className="home-section home-help" id="services">
          <div className="public-container home-split home-split--start home-split--reverse">
            <h2 className="home-section__title" data-scroll-reveal>{HOME_COPY.servicesTitle}</h2>
            <div className="home-split__copy">
              <div className="home-help__list">
                {SERVICE_GROUPS.map((group) => (
                  <article key={group.id} className="home-help__card" data-scroll-reveal>
                    <h3>{group.title}</h3>
                    <p>{group.description}</p>
                    <ul className="public-service-list">
                      {group.items.map((item) => (
                        <HomeServiceItem
                          key={item}
                          name={item}
                          description={SERVICE_DESCRIPTIONS[item]}
                        />
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            </div>
            <div
              className="home-photo-pin"
              data-scroll-reveal
              data-reveal="photo-left"
              data-reveal-lock
            >
              <figure className="home-photo home-photo--services">
                <img
                  src={HOME_PHOTOS.hero}
                  alt="Dentist and patient at Barnabas Dental Clinic"
                />
              </figure>
            </div>
          </div>
        </section>

        <section className="home-section home-visit" id="visit">
          <div className="public-container home-split home-split--start">
            <h2 className="home-section__title" data-scroll-reveal>{HOME_COPY.visitTitle}</h2>
            <div className="home-split__copy">
              <div className="home-visit__stack">
                <div className="home-visit__item" data-scroll-reveal>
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
                <div className="home-visit__item" data-scroll-reveal>
                  <FaClock aria-hidden />
                  <div>
                    <p className="home-visit__label">Hours</p>
                    <p>
                      {CLINIC_HOURS.days}
                      <br />
                      {CLINIC_HOURS.open} – {CLINIC_HOURS.close}
                      <br />
                      Lunch {CLINIC_HOURS.lunch}
                    </p>
                  </div>
                </div>
                <div className="home-visit__item" data-scroll-reveal>
                  <FaPhoneAlt aria-hidden />
                  <div>
                    <p className="home-visit__label">Phone</p>
                    <p>
                      <a href={`tel:${CLINIC_CONTACT.phone}`}>{CLINIC_CONTACT.phoneDisplay}</a>
                    </p>
                  </div>
                </div>
                <div className="home-visit__item" data-scroll-reveal>
                  <FaEnvelope aria-hidden />
                  <div>
                    <p className="home-visit__label">Email</p>
                    <p>
                      <a href={`mailto:${CLINIC_CONTACT.email}`}>{CLINIC_CONTACT.email}</a>
                    </p>
                  </div>
                </div>
              </div>
            </div>
            <div
              className="home-photo-pin"
              data-scroll-reveal
              data-reveal="photo-right"
              data-reveal-lock
            >
              <figure className="home-photo home-photo--visit">
                <img src={HOME_PHOTOS.visit} alt="Community gathering at Barnabas Dental Clinic" />
              </figure>
            </div>
          </div>
        </section>

        <FaqCarousel />
        <FeedbackSection />
      </main>

      <BackToTopButton />
    </div>
  );
}
