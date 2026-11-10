export const CANCELLATION_REASONS = [
  { value: 'schedule_conflict', label: 'Schedule conflict' },
  { value: 'no_longer_needed', label: 'No longer need treatment' },
  { value: 'financial', label: 'Financial reasons' },
  { value: 'other_clinic', label: 'Found another clinic' },
  { value: 'health_emergency', label: 'Health / emergency' },
  { value: 'other', label: 'Other' },
];

export const CANCELLATION_REASON_OTHER = 'other';

const SYSTEM_CANCELLATION_LABELS = {
  hold_expired: 'Expired — not paid in time',
  cash_not_confirmed: 'Cash was not confirmed before the visit',
};

export function getCancellationReasonLabel(value) {
  return (
    CANCELLATION_REASONS.find((r) => r.value === value)?.label ||
    SYSTEM_CANCELLATION_LABELS[value] ||
    value ||
    ''
  );
}

export function formatCancellationSummary(appointment) {
  if (!appointment?.cancellation_reason) return '';
  const label =
    appointment.cancellation_reason_label ||
    getCancellationReasonLabel(appointment.cancellation_reason);
  const details = (appointment.cancellation_details || '').trim();
  if (details) return `${label}: ${details}`;
  return label;
}
