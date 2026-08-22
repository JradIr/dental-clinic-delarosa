import BarnabasLogo from '../../public/BarnabasLogo';

export default function ReceptionistAuthBrand() {
  return (
    <div className="receptionist-auth-intro">
      <div className="portal-brand-icon" aria-hidden>
        <BarnabasLogo className="public-logo-mark" decorative />
      </div>
      <h1 className="receptionist-auth-intro-heading">The first smile they meet.</h1>
      <p className="receptionist-auth-intro-copy">
        You set the tone for every visit. Sign in to keep bookings moving, greet arrivals, and keep
        the day calm at the front desk.
      </p>
    </div>
  );
}
