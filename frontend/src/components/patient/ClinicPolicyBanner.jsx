export default function ClinicPolicyBanner({ clinicInfo }) {
  if (!clinicInfo) return null;

  const pencilHours = clinicInfo.pencil_booking_hours || 4;
  const cancelHours = clinicInfo.cancellation_window_hours || 24;
  const noShowFee = clinicInfo.no_show_fee || '300';

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-clinic-body shadow-sm">
      <strong className="text-clinic-heading">Clinic policy:</strong>{' '}
      Reserve your slot for {pencilHours} hours, then pay via GCash on Appointments or Billing to
      confirm. Cancelling within {cancelHours}hrs may incur ₱{noShowFee} fee.
    </div>
  );
}
