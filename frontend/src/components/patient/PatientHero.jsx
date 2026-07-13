export default function PatientHero({ user, clinicInfo }) {
  const greeting = user?.first_name
    ? `Welcome back, ${user.first_name}`
    : 'Welcome to your portal';

  return (
    <div className="patient-hero">
      <h1 className="text-page-title text-xl sm:text-2xl">{greeting}</h1>
      {clinicInfo?.schedule && (
        <p className="mt-1 text-sm text-clinic-subtle">{clinicInfo.schedule}</p>
      )}
    </div>
  );
}
