import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import QueryState from '../../components/common/QueryState';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import {
  useCloseClinicDay,
  useOpenClinicDay,
  useStaffSchedule,
} from '../../hooks/useStaffAppointments';
import AppointmentParticipants from '../../components/appointments/AppointmentParticipants';
import { formatDate, formatDuration, formatPrice, formatTime, parseApiError } from '../../utils/formatters';
import { getStatusBadgeClass, getStatusLabel } from '../../utils/appointmentStatus';
import { toApiDate } from '../../utils/clinicDates';

function shiftDate(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export default function SchedulePage() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState('');
  const dateStr = toApiDate(selectedDate);
  const { path, basePath } = useStaffPaths();
  const showManualBooking = basePath !== '/admin';
  const schedule = useStaffSchedule(dateStr);
  const closeDay = useCloseClinicDay();
  const openDay = useOpenClinicDay();
  const appointments = schedule.data?.appointments || [];
  const closure = schedule.data?.closure;
  const isSunday = Boolean(schedule.data?.is_sunday);
  const canManage = Boolean(schedule.data?.can_manage_closure);
  const busy = closeDay.isPending || openDay.isPending;

  const closeSelectedDate = async (event) => {
    event.preventDefault();
    setActionError('');
    try {
      await closeDay.mutateAsync({ date: dateStr, reason });
      setReason('');
    } catch (err) {
      setActionError(parseApiError(err));
    }
  };

  const openSelectedDate = async () => {
    setActionError('');
    try {
      await openDay.mutateAsync(dateStr);
    } catch (err) {
      setActionError(parseApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Schedule"
        subtitle="Today's clinic appointments at a glance"
        actions={
          showManualBooking && !closure && !isSunday ? (
            <Link to={path('/appointments/book')} className="btn-primary btn-sm">
              + Book appointment
            </Link>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn-outline btn-sm"
          onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
        >
          ← Previous
        </button>
        <input
          type="date"
          className="input w-auto"
          value={dateStr}
          onChange={(e) => {
            const [y, m, d] = e.target.value.split('-').map(Number);
            setSelectedDate(new Date(y, m - 1, d));
            setActionError('');
          }}
        />
        <button
          type="button"
          className="btn-outline btn-sm"
          onClick={() => setSelectedDate(new Date())}
        >
          Today
        </button>
        <button
          type="button"
          className="btn-outline btn-sm"
          onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
        >
          Next →
        </button>
        <span className="text-sm text-clinic-subtle">
          {appointments.length} appointment{appointments.length !== 1 ? 's' : ''}
        </span>
      </div>

      {isSunday ? (
        <div className="card border-amber-200 bg-amber-50 text-sm text-clinic-body">
          Sunday stays closed and cannot be opened from this page.
        </div>
      ) : null}

      {closure ? (
        <div className="card space-y-3 border-amber-200 bg-amber-50">
          <p className="font-semibold text-clinic-heading">Clinic closed</p>
          <p className="text-sm text-clinic-body">{closure.reason}</p>
          <p className="text-sm text-clinic-body">
            No new bookings can be made. Appointments already on this date stay listed —
            reschedule or cancel each one.
          </p>
          {canManage ? (
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={openSelectedDate}
              disabled={busy}
            >
              {openDay.isPending ? 'Opening…' : 'Open this date'}
            </button>
          ) : (
            <p className="text-sm text-clinic-subtle">
              Only an admin or dentist can open this date again.
            </p>
          )}
        </div>
      ) : null}

      {canManage && !isSunday && !closure ? (
        <form className="card space-y-3" onSubmit={closeSelectedDate}>
          <p className="font-semibold text-clinic-heading">Close this date</p>
          <p className="text-sm text-clinic-subtle">
            Closing the day blocks new bookings. Existing visits are not cancelled.
          </p>
          <label className="label">
            Reason
            <input
              className="input"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Holiday, outing, or birthday"
              maxLength={120}
              required
            />
          </label>
          <button type="submit" className="btn-outline btn-sm" disabled={busy || !reason.trim()}>
            {closeDay.isPending ? 'Closing…' : 'Close this date'}
          </button>
        </form>
      ) : null}

      {actionError ? <p className="text-sm text-red-700">{actionError}</p> : null}

      <QueryState
        isLoading={schedule.isLoading}
        isError={schedule.isError}
        error={schedule.error}
        isEmpty={appointments.length === 0}
        emptyTitle={closure || isSunday ? 'Clinic is closed this day' : 'No appointments scheduled'}
        emptyDescription={
          closure || isSunday
            ? `No new bookings on ${formatDate(dateStr)}. Existing visits would appear here.`
            : `No active appointments on ${formatDate(dateStr)}.`
        }
        onRetry={() => schedule.refetch()}
        emptyAction={
          showManualBooking && !closure && !isSunday ? (
            <Link to={path('/appointments/book')} className="btn-primary btn-sm">
              Book appointment
            </Link>
          ) : null
        }
      >
        <div className="space-y-3">
          {appointments.map((appt) => (
            <div key={appt.id} className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                <div className="min-w-[5rem] text-center">
                  <p className="text-lg font-bold text-clinic-700">{formatTime(appt.start_time)}</p>
                  <p className="text-xs text-clinic-subtle">{formatDuration(appt.total_duration_minutes)}</p>
                </div>
                <div className="flex-1 space-y-2">
                  <AppointmentParticipants patient={appt.patient} dentist={appt.dentist} />
                  <p className="text-sm text-clinic-subtle">
                    {(appt.procedures || []).map((p) => p.name).join(', ') || 'No procedures'}
                  </p>
                  <p className="text-sm text-clinic-subtle">{formatPrice(appt.total_amount)}</p>
                </div>
              </div>
              <span className={`badge self-start ${getStatusBadgeClass(appt.status)}`}>
                {getStatusLabel(appt.status)}
              </span>
            </div>
          ))}
        </div>
      </QueryState>
    </div>
  );
}
