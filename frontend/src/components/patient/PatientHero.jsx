export default function PatientHero({ user, clinicInfo }) {
  const firstName = user?.first_name?.trim();
  const greeting = firstName ? `Hello, ${firstName}` : 'Hello';

  return (
    <header className="patient-hero">
      <p className="patient-hero__eyebrow">Patient portal</p>
      <h1 className="patient-hero__title">{greeting}</h1>
      {clinicInfo?.schedule ? (
        <p className="patient-hero__meta">{clinicInfo.schedule}</p>
      ) : (
        <p className="patient-hero__meta">Manage visits, billing, and your care in one place.</p>
      )}
    </header>
  );
}
