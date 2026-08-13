import { FaTooth } from 'react-icons/fa';

export default function PatientAuthBrand() {
  return (
    <div className="patient-auth-brand">
      <div className="patient-auth-brand-icon" aria-hidden>
        <FaTooth />
      </div>
      <p className="patient-auth-brand-name">
        Barnabas <span>Dental</span>
      </p>
      <p className="patient-auth-brand-tag">Sign in to your patient account</p>
    </div>
  );
}
