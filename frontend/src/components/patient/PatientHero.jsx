import { Link } from 'react-router-dom';

export default function PatientHero({ user, clinicInfo, showBookCta = false }) {
  const firstName = user?.first_name?.trim();
  const greeting = firstName ? `Welcome back, ${firstName}` : 'Welcome to your portal';

  return (
    <header className="patient-hero">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-clinic-subtle sm:text-xs">
            Patient dashboard
          </p>
          <h1 className="mt-1 break-words text-lg font-bold tracking-tight text-clinic-heading sm:text-xl md:text-2xl">
            {greeting}
          </h1>
          {clinicInfo?.schedule && (
            <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-clinic-body sm:mt-2 sm:text-sm">
              {clinicInfo.schedule}
            </p>
          )}
        </div>

        {showBookCta && (
          <Link
            to="/patient/book"
            className="btn-primary min-h-11 w-full shrink-0 touch-manipulation sm:w-auto"
          >
            Book a visit
          </Link>
        )}
      </div>
    </header>
  );
}
