import { Link } from 'react-router-dom';
import { FiCalendar, FiClipboard, FiUser } from 'react-icons/fi';

const ICONS = {
  book: FiCalendar,
  appointments: FiClipboard,
  profile: FiUser,
};

export default function PatientHero({
  user,
  actionTo = '/patient/book',
  actionLabel = 'Book appointment',
  actionKind = 'book',
}) {
  const firstName = user?.first_name?.trim();
  const greeting = firstName ? `Hello, ${firstName}` : 'Welcome';
  const Icon = ICONS[actionKind] || FiCalendar;

  return (
    <header className="patient-hero">
      <div className="patient-hero__copy">
        <p className="patient-hero__eyebrow">Barnabas Dental</p>
        <h1 className="patient-hero__title">{greeting}</h1>
        <p className="patient-hero__meta">
          Manage appointments, payments, and clinic updates in one place.
        </p>
      </div>
      <Link to={actionTo} className="btn-primary patient-hero__cta">
        <Icon aria-hidden className="h-4 w-4 shrink-0" />
        <span>{actionLabel}</span>
      </Link>
    </header>
  );
}
