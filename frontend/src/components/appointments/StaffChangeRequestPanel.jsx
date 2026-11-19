import { formatDate, formatTime } from '../../utils/formatters';

export default function StaffChangeRequestPanel({
  request,
  onConfirm,
  onDecline,
  busy = false,
  compact = false,
}) {
  if (!request) return null;

  const kind = request.request_type === 'reschedule' ? 'Reschedule' : 'Cancel';
  const requestedWhen =
    request.request_type === 'reschedule' && request.requested_date
      ? `${formatDate(request.requested_date)}${
          request.requested_start_time ? ` · ${formatTime(request.requested_start_time)}` : ''
        }`
      : null;

  return (
    <div
      className={`rounded-lg border border-amber-200 bg-amber-50 ${compact ? 'p-2' : 'p-3'}`}
    >
      <p className="text-sm font-semibold text-amber-950">{kind} request waiting</p>
      <p className="mt-1 text-sm text-clinic-body">Reason: {request.reason}</p>
      {requestedWhen ? (
        <p className="mt-1 text-sm text-clinic-body">Requested slot: {requestedWhen}</p>
      ) : null}
      <p className="mt-1 text-xs text-clinic-subtle">
        The original visit stays booked until you confirm or decline.
      </p>
      <div className={`flex flex-wrap gap-2 ${compact ? 'mt-2' : 'mt-3'}`}>
        <button type="button" className="btn-primary btn-sm" disabled={busy} onClick={onConfirm}>
          Confirm request
        </button>
        <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={onDecline}>
          Decline
        </button>
      </div>
    </div>
  );
}
