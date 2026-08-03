export default function ClinicPolicyBanner({ clinicInfo }) {
  if (!clinicInfo) return null;

  const pencilHours = clinicInfo.pencil_booking_hours || 4;
  const cancelHours = clinicInfo.cancellation_window_hours || 24;
  const noShowFee = clinicInfo.no_show_fee || '300';

  return (
    <aside className="dashboard-policy" aria-label="Clinic policy">
      <p className="text-xs font-semibold uppercase tracking-wider text-clinic-subtle">
        Booking note
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-clinic-body">
        A pencil (temporary) hold keeps your slot for {pencilHours} hours until GCash
        payment is verified. Late cancellations (within {cancelHours} hours) may include
        a ₱{noShowFee} fee.
      </p>
    </aside>
  );
}
