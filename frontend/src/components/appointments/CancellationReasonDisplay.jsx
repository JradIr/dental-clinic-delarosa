import { formatDate, formatTime } from '../../utils/formatters';
import { formatCancellationSummary } from '../../utils/cancellationReasons';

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
