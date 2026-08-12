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
        After you book, your slot stays on hold for {pencilHours} hours while you pay via GCash.
        Staff verify your receipt before the visit is confirmed. You may only have one upcoming
        appointment at a time — cancel or complete it before booking again. Late cancellations
        (within {cancelHours} hours) may include a ₱{noShowFee} fee.
      </p>
    </aside>
  );
}
