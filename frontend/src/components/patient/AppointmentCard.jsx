import { formatDate, formatDuration, formatPrice, formatTime } from '../../utils/formatters';
import { getStatusBadgeClass, getPatientStatusLabel, getPatientNextStepHint } from '../../utils/appointmentStatus';
import AppointmentParticipants from '../appointments/AppointmentParticipants';
import CancellationReasonDisplay, {
  RescheduleReasonDisplay,
} from '../appointments/CancellationReasonDisplay';
import PencilCountdown from './PencilCountdown';

const ACTIVE_FOR_ACTIONS = new Set(['pending', 'pencil_booked', 'pencil', 'confirmed']);
const UNPAID_HOLD_STATUSES = new Set(['pending', 'pencil_booked', 'pencil']);
const PENCIL_STATUSES = new Set(['pencil_booked', 'pencil']);

export default function AppointmentCard({
  appointment,
  billingRecord,
  onCancel,
  onReschedule,
  onPay,
  onPayCash,
  cancelling,
  showActions = true,
  compactTime = false,
  showNextStep = true,
}) {
  const canManage = ACTIVE_FOR_ACTIONS.has(appointment.status);
  const canSelfReschedule = canManage && appointment.status !== 'confirmed';
  const billBalance = billingRecord ? Number(billingRecord.balance) : null;
  const paymentPending = Boolean(billingRecord?.has_pending_payment);
  const cashCommitted =
    billingRecord?.payment_method === 'cash' && billBalance != null && billBalance > 0;
  const showPay =
    UNPAID_HOLD_STATUSES.has(appointment.status) &&
    billBalance != null &&
    billBalance > 0;
  const nextStep = getPatientNextStepHint(appointment, {
    paymentPending,
    billBalance,
    paymentMethod: billingRecord?.payment_method,
  });
  const showHoldTimer = Boolean(
    appointment.pencil_expires_at && PENCIL_STATUSES.has(appointment.status)
  );
  const showNextStepHint = showNextStep && nextStep && !showHoldTimer;
  const startLabel = formatTime(appointment.start_time);
  const endLabel = appointment.end_time ? formatTime(appointment.end_time) : null;
  const timeLabel = endLabel ? `${startLabel} – ${endLabel}` : startLabel;

  const showActionRow = showActions && (canManage || showPay);

  return (
    <article
      className="card min-w-0 !p-3.5 sm:!p-5 md:!p-6"
      data-appointment-id={appointment.id}
    >
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="min-w-0">
          <span className={`badge ${getStatusBadgeClass(appointment.status)}`}>
            {getPatientStatusLabel(appointment.status)}
          </span>
          <h3 className="mt-2 text-sm font-semibold leading-snug text-clinic-heading sm:text-base md:text-lg">
            <span className="block sm:inline">{formatDate(appointment.appointment_date)}</span>
            <span className="hidden text-clinic-subtle sm:inline"> · </span>
            <span className="mt-0.5 block text-xs font-medium text-clinic-body sm:mt-0 sm:inline sm:text-base sm:font-semibold sm:text-clinic-heading">
              {timeLabel}
            </span>
          </h3>
        </div>
        {showActionRow ? (
          <div className="sticky bottom-[calc(4.125rem+env(safe-area-inset-bottom,0px))] z-20 -mx-3.5 flex w-[calc(100%+1.75rem)] flex-col gap-2 border-t border-slate-100 bg-[var(--color-surface,#fff)] px-3.5 py-3 lg:static lg:bottom-auto lg:row-span-2 lg:mx-0 lg:w-auto lg:border-0 lg:bg-transparent lg:px-0 lg:py-0">
            {showPay && !cashCommitted && onPay && (
              <button
                type="button"
                className={
                  paymentPending
                    ? 'btn-outline btn-sm min-h-10 w-full touch-manipulation border-amber-300 text-amber-900'
                    : 'btn-primary btn-sm min-h-10 w-full touch-manipulation'
                }
                onClick={onPay}
              >
                {paymentPending ? 'View payment status' : 'Pay with GCash'}
              </button>
            )}
            {showPay && !cashCommitted && !paymentPending && onPayCash && (
              <button
                type="button"
                className="btn-outline btn-sm min-h-10 w-full touch-manipulation"
                onClick={onPayCash}
              >
                Pay at the clinic (cash)
              </button>
            )}
            {canManage && appointment.status === 'confirmed' && (
              <p className="text-sm text-clinic-body lg:max-w-xs">
                This visit is confirmed. Contact the clinic to change the date or time. A receptionist or dentist will reschedule it.
              </p>
            )}
            {canSelfReschedule && (
              <button type="button" className="btn-outline btn-sm min-h-10 w-full touch-manipulation" onClick={onReschedule}>
                Reschedule
              </button>
            )}
            {canManage && (
              <button
                type="button"
                className="btn-cancel btn-sm min-h-10 w-full touch-manipulation"
                onClick={onCancel}
                disabled={cancelling}
              >
                {cancelling ? 'Cancelling…' : 'Cancel'}
              </button>
            )}
          </div>
        ) : null}
        <div className="min-w-0">
          <AppointmentParticipants dentist={appointment.dentist} showPatient={false} />
          <p className="text-body mt-2.5 break-words sm:mt-3">
            {appointment.procedures?.map((p) => p.name).join(', ')}
          </p>
          <p className="text-caption mt-1">
            {compactTime || endLabel
              ? formatPrice(appointment.total_amount)
              : `${formatPrice(appointment.total_amount)} · ${formatDuration(appointment.total_duration_minutes)}`}
          </p>
          {showHoldTimer && (
            <div className="mt-2">
              <PencilCountdown expiresAt={appointment.pencil_expires_at} />
            </div>
          )}
          {showNextStepHint && (
            <p className="mt-2 text-sm text-clinic-body">{nextStep}</p>
          )}
          <RescheduleReasonDisplay appointment={appointment} className="mt-2" />
        </div>
      </div>
    </article>
  );
}

export function AppointmentHistoryItem({ appointment }) {
  return (
    <li
      className="flex flex-col gap-2 py-1 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:gap-3"
      data-appointment-id={appointment.id}
    >
      <span className="font-medium text-clinic-heading">{formatDate(appointment.appointment_date)}</span>
      <span className={`badge w-fit ${getStatusBadgeClass(appointment.status)}`}>
        {getPatientStatusLabel(appointment.status)}
      </span>
      <AppointmentParticipants dentist={appointment.dentist} showPatient={false} compact />
      <span className="text-body min-w-0 flex-1">
        {appointment.procedures?.map((p) => p.name).join(', ')}
      </span>
      <RescheduleReasonDisplay appointment={appointment} className="w-full sm:basis-full" />
      <CancellationReasonDisplay appointment={appointment} className="w-full sm:basis-full" />
    </li>
  );
}
