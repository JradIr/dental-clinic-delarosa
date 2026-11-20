import { formatDate, formatPrice, formatTime } from '../../utils/formatters';
import { getStatusBadgeClass, getStatusLabel, getBookingSourceLabel, getBookingSourceBadgeClass } from '../../utils/appointmentStatus';
import AppointmentParticipants from '../appointments/AppointmentParticipants';
import StaffReschedulePanel from './StaffReschedulePanel';
import VisitOutcomeButtons from './VisitOutcomeButtons';
import {
  STAFF_STATUS_OPTIONS,
  canActOnAppointment,
  canRescheduleAppointment,
  canShowVisitOutcomes,
} from '../../utils/staffAppointments';
import CancellationReasonDisplay, {
  RescheduleReasonDisplay,
} from '../appointments/CancellationReasonDisplay';
import StaffChangeRequestPanel from '../appointments/StaffChangeRequestPanel';

export default function StaffAppointmentCard({
  appointment,
  onStatusChange,
  onComplete,
  onNoShow,
  noShowFee,
  onCancel,
  onConfirmCash,
  onReschedule,
  onRescheduleSuccess,
  onRescheduleCancel,
  rescheduling,
  updating,
  cancelling,
  completing,
  allowComplete = false,
  onConfirmChangeRequest,
  onDeclineChangeRequest,
  changeRequestBusy = false,
}) {
  const canAct = canActOnAppointment(appointment);
  const showReschedule = canRescheduleAppointment(appointment);

  return (
    <article
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      data-appointment-id={appointment.id}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <AppointmentParticipants
            patient={appointment.patient}
            dentist={appointment.dentist}
          />
          <p className="mt-3 text-sm text-clinic-body">
            {formatDate(appointment.appointment_date)} · {formatTime(appointment.start_time)} –{' '}
            {formatTime(appointment.end_time)}
          </p>
        </div>
        <span className={`badge shrink-0 ${getStatusBadgeClass(appointment.status)}`}>
          {getStatusLabel(appointment.status)}
        </span>
      </div>

      {appointment.booking_source && appointment.booking_source !== 'online' && (
        <span className={`badge mt-2 ${getBookingSourceBadgeClass(appointment.booking_source)}`}>
          {getBookingSourceLabel(appointment.booking_source)}
        </span>
      )}

      <p className="mt-2 text-sm text-clinic-body">
        {(appointment.procedures || []).map((p) => p.name).join(', ') || '—'}
      </p>
      <p className="mt-1 text-sm font-medium text-clinic-heading">{formatPrice(appointment.total_amount)}</p>

      <RescheduleReasonDisplay appointment={appointment} className="mt-3" />
      <CancellationReasonDisplay appointment={appointment} className="mt-3" />

      {appointment.pending_change_request ? (
        <div className="mt-3">
          <StaffChangeRequestPanel
            request={appointment.pending_change_request}
            busy={changeRequestBusy}
            onConfirm={() => onConfirmChangeRequest?.(appointment.id)}
            onDecline={() => onDeclineChangeRequest?.(appointment.id)}
          />
        </div>
      ) : null}

      {canAct && (
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          {appointment.cash_awaiting_confirmation && onConfirmCash && (
            <button
              type="button"
              className="btn-primary btn-sm"
              disabled={updating}
              onClick={() => onConfirmCash(appointment.id)}
            >
              Confirm cash
            </button>
          )}
          {allowComplete && canShowVisitOutcomes(appointment) ? (
            <VisitOutcomeButtons
              onComplete={() => onComplete(appointment.id)}
              onNoShow={() => onNoShow(appointment.id)}
              noShowFee={noShowFee}
              disabled={completing || updating || !appointment.can_complete}
              showComplete
              showNoShow
              lockedHint={
                appointment.can_complete
                  ? ''
                  : `Available from ${formatDate(appointment.appointment_date)} at ${formatTime(appointment.start_time)}`
              }
            />
          ) : appointment.can_mark_no_show ? (
            <VisitOutcomeButtons
              onComplete={() => onComplete(appointment.id)}
              onNoShow={() => onNoShow(appointment.id)}
              noShowFee={noShowFee}
              disabled={completing || updating}
              showComplete={false}
              showNoShow
            />
          ) : (
            <label className="label">
              Update status
              <select
                className="input"
                value={appointment.status}
                disabled={updating}
                onChange={(e) => onStatusChange(appointment.id, e.target.value)}
              >
                {STAFF_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {getStatusLabel(s)}
                  </option>
                ))}
              </select>
            </label>
          )}

          {showReschedule && !rescheduling && (
            <button
              type="button"
              className="btn-outline w-full"
              onClick={() => onReschedule(appointment.id)}
            >
              Reschedule
            </button>
          )}

          <button
            type="button"
            className="btn-cancel w-full"
            onClick={() => onCancel(appointment.id)}
            disabled={cancelling}
          >
            Cancel appointment
          </button>
        </div>
      )}

      {rescheduling && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <StaffReschedulePanel
            appointment={appointment}
            onSuccess={onRescheduleSuccess}
            onCancel={onRescheduleCancel}
          />
        </div>
      )}
    </article>
  );
}
