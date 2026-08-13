import { Link } from 'react-router-dom';
import {
  FaCalendarCheck,
  FaClock,
  FaEnvelope,
  FaMapPin,
  FaPhoneAlt,
} from 'react-icons/fa';
import { CLINIC_CONTACT, CLINIC_HOURS } from '../../config/publicContent';
import { useAuth } from '../../hooks/useAuth';

export default function VisitPage() {
  const { isAuthenticated } = useAuth();
  const bookPath = isAuthenticated ? '/patient/book' : '/login';

  return (
    <main className="public-container public-inner-page">
      <header className="public-page-header">
        <h1>
          Visit <span>us</span>
        </h1>
        <p>Find our clinic in Cainta and check when we are open.</p>
      </header>

      <div className="public-visit-page">
        <section className="public-card">
          <div className="public-card-title">
            <FaMapPin aria-hidden />
            Location
          </div>
          <div className="public-prose">
            <p>
              {CLINIC_CONTACT.addressLine1}
              <br />
              {CLINIC_CONTACT.addressLine2}
            </p>
          </div>
        </section>

        <section className="public-card">
          <div className="public-card-title">
            <FaPhoneAlt aria-hidden />
            Contact
          </div>
          <ul className="public-visit-page__list">
            <li>
              <span>Phone</span>
              <a href={`tel:${CLINIC_CONTACT.phone}`}>{CLINIC_CONTACT.phoneDisplay}</a>
            </li>
            <li>
              <span>Email</span>
              <a href={`mailto:${CLINIC_CONTACT.email}`}>{CLINIC_CONTACT.email}</a>
            </li>
          </ul>
        </section>

        <section className="public-card" id="hours">
          <div className="public-card-title">
            <FaClock aria-hidden />
            Clinic hours
          </div>
          <dl className="public-visit-page__hours">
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
        </section>
      </div>

      <div className="public-page-cta">
        <p>Prefer to reserve online?</p>
        <Link to={bookPath} className="public-btn public-btn-primary">
          <FaCalendarCheck aria-hidden />
          Book appointment
        </Link>
      </div>
    </main>
  );
}
