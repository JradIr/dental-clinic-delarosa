import { Link } from 'react-router-dom';
import { FaBookOpen, FaInfoCircle } from 'react-icons/fa';
import {
  CLINIC_MISSION,
  CLINIC_STORY,
  CLINIC_VISION,
} from '../../config/publicContent';

export default function AboutPage() {
  return (
    <main className="public-container public-inner-page">
      <header className="public-page-header">
        <h1>
          About <span>Barnabas Dental</span>
        </h1>
        <p>Our story, mission, and the encouragement behind our care.</p>
      </header>

      <div className="public-grid-2">
        <section className="public-card">
          <div className="public-card-title">
            <FaInfoCircle aria-hidden />
            Our mission
          </div>
          <div className="public-prose">
            <p>{CLINIC_MISSION}</p>
          </div>
        </section>

        <section className="public-card">
          <div className="public-card-title">
            <FaInfoCircle aria-hidden />
            Our vision
          </div>
          <div className="public-prose">
            <p>{CLINIC_VISION}</p>
          </div>
        </section>
      </div>

      <section className="public-card" style={{ marginBottom: '1.5rem' }}>
        <div className="public-card-title">
          <FaBookOpen aria-hidden />
          Our story
        </div>
        <div className="public-prose">
          {CLINIC_STORY.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      </section>

      <p className="public-prose" style={{ marginBottom: '2rem' }}>
        Looking for treatments?{' '}
        <Link to="/services" className="public-text-link">
          See our services →
        </Link>
      </p>
    </main>
  );
}
