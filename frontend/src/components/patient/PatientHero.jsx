import { Link } from 'react-router-dom';
import { FiCalendar } from 'react-icons/fi';

export default function PatientHero({ user, clinicInfo, bookPath = '/patient/book' }) {
  const firstName = user?.first_name?.trim();
  const greeting = firstName ? `Hello, ${firstName}` : 'Hello';

  return (
    <header className="patient-hero">
      <div className="patient-hero__copy">
        <p className="patient-hero__eyebrow">Patient portal</p>
        <h1 className="patient-hero__title">{greeting}</h1>
        {clinicInfo?.schedule ? (
          <p className="patient-hero__meta">{clinicInfo.schedule}</p>
        ) : (
          <p className="patient-hero__meta">Your visits and billing in one place.</p>
        )}
      </div>
      <Link to={bookPath} className="btn-primary patient-hero__cta">
        <FiCalendar aria-hidden className="h-4 w-4" />
        Book appointment
      </Link>
    </header>
  );
}
