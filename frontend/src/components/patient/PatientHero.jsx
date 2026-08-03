import { Link } from 'react-router-dom';
import { FiCalendar } from 'react-icons/fi';

export default function PatientHero({ user, clinicInfo, bookPath = '/patient/book' }) {
  const firstName = user?.first_name?.trim();
  const greeting = firstName ? `Hello, ${firstName}` : 'Welcome';

  return (
    <header className="patient-hero">
      <div className="patient-hero__copy">
        <p className="patient-hero__eyebrow">Barnabas Dental</p>
        <h1 className="patient-hero__title">{greeting}</h1>
        <p className="patient-hero__meta">
          {clinicInfo?.schedule
            ? clinicInfo.schedule
            : 'Care for your smile — book and manage visits in one place.'}
        </p>
      </div>
      <Link to={bookPath} className="btn-primary patient-hero__cta">
        <FiCalendar aria-hidden className="h-4 w-4 shrink-0" />
        <span>Book appointment</span>
      </Link>
    </header>
  );
}
