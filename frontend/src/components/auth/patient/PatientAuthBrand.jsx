import BarnabasLogo from '../../public/BarnabasLogo';

export default function PatientAuthBrand({ heading, copy }) {
  return (
    <div className="patient-auth-intro">
      <div className="portal-brand-icon patient-auth-intro-mark" aria-hidden>
        <BarnabasLogo className="public-logo-mark" decorative />
      </div>
      <h1 className="patient-auth-intro-heading">{heading}</h1>
      {copy ? <p className="patient-auth-intro-copy">{copy}</p> : null}
    </div>
  );
}
