export default function ClinicPolicyBanner({ clinicInfo }) {
  if (!clinicInfo) return null;

  const pencilHours = clinicInfo.pencil_booking_hours || 4;

  const notes = [
    `You can book more than one future visit. Each unpaid online booking (cash or GCash) is a ${pencilHours}-hour hold counted only while the clinic is open — nights and Sundays do not count — and only one unpaid hold is allowed at a time.`,
    'Staff verify your receipt before the visit is confirmed',
    'You can cancel a visit at any time. Cancelling does not add a late-cancellation fee.',
  ];

  return (
    <aside className="dashboard-policy" aria-label="Clinic policy">
      <p className="text-xs font-semibold uppercase tracking-wider text-clinic-subtle">
        Good to know
      </p>
      <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-clinic-body">
        {notes.map((note) => (
          <li key={note} className="flex gap-2">
            <span className="text-clinic-400" aria-hidden>
              ·
            </span>
            <span>{note}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
