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
  visitCount = 0,
}) {
  const firstName = user?.first_name?.trim();
  const greeting = firstName ? `Hello, ${firstName}` : 'Welcome';
  const Icon = ICONS[actionKind] || FiCalendar;
  const statusLine =
    visitCount > 0
      ? `You have ${visitCount} upcoming visit${visitCount === 1 ? '' : 's'}.`
      : 'Your care space is ready when you are.';

  return (
    <header className="dash-hero">
      <div className="dash-hero__bg" aria-hidden>
        <span className="dash-hero__glow dash-hero__glow--a" />
        <span className="dash-hero__glow dash-hero__glow--b" />
      </div>
      <div className="dash-hero__body">
        <div className="dash-hero__copy">
          <p className="dash-hero__eyebrow">Patient portal</p>
          <h1 className="dash-hero__title">{greeting}</h1>
          <p className="dash-hero__meta">{statusLine}</p>
        </div>
        <Link to={actionTo} className="btn-primary dash-hero__cta">
          <Icon aria-hidden className="h-4 w-4 shrink-0" />
          <span>{actionLabel}</span>
        </Link>
      </div>
    </header>
  );
}
