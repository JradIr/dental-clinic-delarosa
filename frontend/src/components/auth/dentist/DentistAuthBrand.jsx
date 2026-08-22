import BarnabasLogo from '../../public/BarnabasLogo';

export default function DentistAuthBrand() {
  return (
    <div className="dentist-auth-intro">
      <div className="portal-brand-icon dentist-auth-intro-mark" aria-hidden>
        <BarnabasLogo className="public-logo-mark" decorative />
      </div>
      <h1 className="dentist-auth-intro-heading">Every visit can encourage.</h1>
      <p className="dentist-auth-intro-copy">
        Barnabas means “son of encouragement.” Sign in to review today’s schedule, patient notes,
        and the care waiting in your chair.
      </p>
    </div>
  );
}
