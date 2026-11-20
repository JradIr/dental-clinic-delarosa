import { formatDate, formatTime } from '../../utils/formatters';
import {
  CANCELLATION_REASONS,
  CANCELLATION_REASON_OTHER,
  formatCancellationSummary,
  formatRescheduleSummary,
} from '../../utils/cancellationReasons';

export default function CancellationReasonDisplay({ appointment, className = '' }) {
  const summary = formatCancellationSummary(appointment);
  if (!summary || appointment?.status !== 'cancelled') return null;

  return (
    <p className={`text-sm text-clinic-body ${className}`.trim()}>
      <span className="font-medium text-clinic-heading">Cancellation reason: </span>
      {summary}
    </p>
  );
}

export function RescheduleReasonDisplay({ appointment, className = '' }) {
  const summary = formatRescheduleSummary(appointment);
  if (!summary) return null;

  return (
    <p className={`text-sm text-clinic-body ${className}`.trim()}>
      <span className="font-medium text-clinic-heading">Reschedule reason: </span>
      {summary}
    </p>
  );
}

export function RescheduleReasonFields({ reason, details, onReasonChange, onDetailsChange, disabled }) {
  const detailsRequired = reason === CANCELLATION_REASON_OTHER;
  return (
    <>
      <label className="label">
        Reason for rescheduling *
        <select
          className="input"
          value={reason}
          onChange={(e) => onReasonChange(e.target.value)}
          required
          disabled={disabled}
        >
          <option value="">Select a reason…</option>
          {CANCELLATION_REASONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>

      <label className="label">
        Additional details {detailsRequired ? '*' : '(optional)'}
        <textarea
          className="input"
          rows={3}
          placeholder={
            detailsRequired
              ? 'Please describe your reason…'
              : 'Add more context if you would like…'
          }
          value={details}
          onChange={(e) => onDetailsChange(e.target.value)}
          required={detailsRequired}
          disabled={disabled}
        />
      </label>
    </>
  );
}

export function CancelAppointmentSummary({ appointment }) {
  if (!appointment) return null;
  return (
    <div className="rounded-lg border border-clinic-100 bg-clinic-50/80 px-3 py-2.5 text-sm">
      <p className="font-medium text-clinic-heading">
        {formatDate(appointment.appointment_date)} at {formatTime(appointment.start_time)}
      </p>
      <p className="mt-1 text-clinic-body">
        {(appointment.procedures || []).map((p) => p.name).join(', ') || 'Appointment'}
      </p>
    </div>
  );
}
