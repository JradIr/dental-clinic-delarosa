export default function ClinicPolicyBanner({ clinicInfo }) {
  if (!clinicInfo) return null;

  const pencilHours = clinicInfo.pencil_booking_hours || 4;
  const cancelHours = clinicInfo.cancellation_window_hours || 24;
  const noShowFee = clinicInfo.no_show_fee || '300';

  return (
    <aside className="dashboard-policy" aria-label="Clinic policy">
      <p className="text-xs font-semibold uppercase tracking-wider text-clinic-subtle">
        Clinic policy
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-clinic-body">
        Reserve your slot for {pencilHours} hours, then pay via GCash on Appointments or Billing to
        confirm. Cancelling within {cancelHours}hrs may incur a ₱{noShowFee} fee.
      </p>
    </aside>
  );
}
