import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AppointmentCalendar from '../../components/patient/AppointmentCalendar';
import AppointmentCard, { AppointmentHistoryItem } from '../../components/patient/AppointmentCard';
import TimeSlotPicker from '../../components/patient/TimeSlotPicker';
import PageHeader from '../../components/common/PageHeader';
import AlertBanner from '../../components/common/AlertBanner';
import QueryState from '../../components/common/QueryState';
import ErrorMessage from '../../components/common/ErrorMessage';
import GcashPayModal from '../../components/payments/GcashPayModal';
import CancelAppointmentModal from '../../components/patient/CancelAppointmentModal';
import CashClinicConfirmModal from '../../components/patient/CashClinicConfirmModal';
import { CardListSkeleton } from '../../components/patient/PatientSkeletons';
import BracesSchedulePanel from '../../components/appointments/BracesSchedulePanel';
import {
  useAppointments,
  useClinicInfo,
  useCancelAppointment,
  useMyBracesPlans,
  useRescheduleAppointment,
  useSlots,
} from '../../hooks/useAppointments';
import { useBilling, usePayAtClinic } from '../../hooks/useBilling';
import { parseApiError, formatDuration } from '../../utils/formatters';
import { buildCancelSuccessMessage } from '../../utils/cancellationBilling';
import { lastOrdinaryBookableDate, toApiDate } from '../../utils/clinicDates';
import { validateRescheduleReason } from '../../utils/cancellationReasons';
import { RescheduleReasonFields } from '../../components/appointments/CancellationReasonDisplay';
import { useScrollToAppointment } from '../../hooks/useScrollToAppointment';

function buildCancelSuccessMessageFromResponse(data, cancelTarget, billingByAppointment) {
  return buildCancelSuccessMessage(
    data?.cancellation_fee,
    cancelTarget,
    cancelTarget ? billingByAppointment[cancelTarget.id] : null,
  );
}

export default function PatientAppointmentsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [tab, setTab] = useState('active');
  const [rescheduleId, setRescheduleId] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleDetails, setRescheduleDetails] = useState('');
  const [rescheduleError, setRescheduleError] = useState('');
  const [message, setMessage] = useState(location.state?.message || '');
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelError, setCancelError] = useState('');
  const [payRecord, setPayRecord] = useState(null);
  const [cashRecord, setCashRecord] = useState(null);
  const [cashError, setCashError] = useState('');

  const active = useAppointments('active');
  const history = useAppointments('history');
  const bracesPlans = useMyBracesPlans();
  const billing = useBilling();
  const clinic = useClinicInfo();

  const billingByAppointment = (billing.data || []).reduce((acc, record) => {
    if (record.appointment) acc[record.appointment] = record;
    return acc;
  }, {});

  const rescheduleAppt = (active.data || []).find((a) => a.id === rescheduleId);
  const duration = rescheduleAppt?.total_duration_minutes || 0;
  const dateStr = selectedDate ? toApiDate(selectedDate) : null;

  const slots = useSlots(dateStr, duration, Boolean(rescheduleId && selectedDate));
  const cancelMutation = useCancelAppointment();
  const rescheduleMutation = useRescheduleAppointment();
  const payAtClinic = usePayAtClinic();

  const cancelHours = clinic.data?.cancellation_window_hours || 24;
  const noShowFee = clinic.data?.no_show_fee || '300';
  const pencilHours = clinic.data?.pencil_booking_hours || 4;

  const handleCancelConfirm = async (cancelData) => {
    if (!cancelTarget) return;

    setError('');
    setCancelError('');
    setMessage('');
    setCancellingId(cancelTarget.id);

    if (location.state?.message) {
      navigate(location.pathname, { replace: true, state: {} });
    }

    try {
      const { data } = await cancelMutation.mutateAsync({
        id: cancelTarget.id,
        data: cancelData,
      });
      setCancelTarget(null);
      setRescheduleId(null);
      setSelectedDate(null);
      setMessage(buildCancelSuccessMessageFromResponse(data, cancelTarget, billingByAppointment));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setCancelError(parseApiError(err));
    } finally {
      setCancellingId(null);
    }
  };

  const handleReschedule = async (startTime) => {
    const reasonError = validateRescheduleReason(rescheduleReason, rescheduleDetails);
    if (reasonError) {
      setRescheduleError(reasonError);
      return;
    }
    if (!rescheduleAppt || !selectedDate || !startTime) {
      setRescheduleError('Select a new date and time slot.');
      return;
    }
    setRescheduleError('');
    setError('');
    setMessage('');
    try {
      await rescheduleMutation.mutateAsync({
        id: rescheduleAppt.id,
        data: {
          appointment_date: toApiDate(selectedDate),
          start_time: startTime,
          reschedule_reason: rescheduleReason,
          reschedule_details: rescheduleDetails.trim(),
        },
      });
      setMessage('Your appointment has been rescheduled successfully.');
      setRescheduleId(null);
      setSelectedDate(null);
      setRescheduleReason('');
      setRescheduleDetails('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setRescheduleError(parseApiError(err));
    }
  };

  const currentData = tab === 'active' ? active : history;
  const holdStatuses = new Set(['pending', 'pencil_booked', 'pencil']);
  const visibleActive = (active.data || [])
    .filter((appt) => appt.series_role !== 'braces_monthly')
    .slice()
    .sort((a, b) => Number(holdStatuses.has(b.status)) - Number(holdStatuses.has(a.status)));
  const visibleRows = tab === 'active' ? visibleActive : history.data || [];
  const isLoading = active.isLoading || history.isLoading;
  const isError = active.isError || history.isError;

  const locateFromNotice = useCallback(
    (appointmentId) => {
      const matchId = (appt) => String(appt.id) === String(appointmentId);
      const inHistory = (history.data || []).some(matchId);
      const inActive = (active.data || [])
        .filter((appt) => appt.series_role !== 'braces_monthly')
        .some(matchId);
      if (inHistory && !inActive) setTab('history');
      else if (inActive) setTab('active');
    },
    [active.data, history.data],
  );

  useScrollToAppointment({
    ready: !isLoading,
    onLocate: locateFromNotice,
  });

  return (
    <div className="patient-page">
      <PageHeader
        kicker="Visits"
        title="Appointments"
        subtitle="View, reschedule, or cancel visits"
        actions={
          <Link to="/patient/book" className="btn-primary">
            Book appointment
          </Link>
        }
      />

      {(message || error) && (
        <div className="dash-alerts">
          {message && (
            <AlertBanner message={message} variant="success" onDismiss={() => setMessage('')} />
          )}
          <ErrorMessage message={error} />
        </div>
      )}

      <section>
        <div className="patient-tabs" role="tablist" aria-label="Appointment lists">
          {['active', 'history'].map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              className={`patient-tabs__btn shrink-0 ${tab === t ? 'is-active' : ''}`}
              onClick={() => setTab(t)}
            >
              {t === 'active' ? 'Upcoming' : 'Past'}
            </button>
          ))}
        </div>

        <div className="mt-6">
          <QueryState
            isLoading={isLoading}
            isError={isError}
            error={currentData.error}
            isEmpty={!visibleRows.length}
            emptyTitle={tab === 'active' ? 'No active appointments' : 'No appointment history'}
            emptyDescription={
              tab === 'active'
                ? 'Book your next appointment from the Book page.'
                : 'Cancelled and completed visits will appear here.'
            }
            skeleton={<CardListSkeleton count={2} />}
            onRetry={() => currentData.refetch()}
            emptyAction={
              tab === 'active' ? (
                <Link to="/patient/book" className="btn-primary btn-sm">
                  Book appointment
                </Link>
              ) : null
            }
          >
        {tab === 'active' ? (
          <div className="patient-record-list">
            {visibleActive.map((appt) => (
              <div key={appt.id}>
                <AppointmentCard
                  appointment={appt}
                  billingRecord={billingByAppointment[appt.id]}
                  onCancel={() => {
                    setCancelError('');
                    setCancelTarget(appt);
                  }}
                  onPay={() => {
                    const record = billingByAppointment[appt.id];
                    if (record) setPayRecord(record);
                  }}
                  onPayCash={() => {
                    const record = billingByAppointment[appt.id];
                    if (record) {
                      setCashError('');
                      setCashRecord(record);
                    }
                  }}
                  onReschedule={() => {
                    if (appt.status === 'confirmed') return;
                    setRescheduleId(appt.id);
                    setSelectedDate(null);
                    setRescheduleReason('');
                    setRescheduleDetails('');
                    setRescheduleError('');
                    setError('');
                  }}
                  cancelling={cancellingId === appt.id}
                />
                {rescheduleId === appt.id && appt.status !== 'confirmed' && (
                  <div className="reschedule-panel space-y-4">
                    <h3 className="text-section-title">Reschedule appointment</h3>
                    <p className="text-body text-clinic-subtle">
                      Duration stays {formatDuration(appt.total_duration_minutes)}. Pick a new date
                      and time.
                    </p>
                    <RescheduleReasonFields
                      reason={rescheduleReason}
                      details={rescheduleDetails}
                      onReasonChange={setRescheduleReason}
                      onDetailsChange={setRescheduleDetails}
                      disabled={rescheduleMutation.isPending}
                    />
                    <ErrorMessage message={rescheduleError} />
                    <AppointmentCalendar
                      selectedDate={selectedDate}
                      onSelectDate={setSelectedDate}
                      maxDate={lastOrdinaryBookableDate()}
                    />
                    <TimeSlotPicker
                      totalDurationMinutes={appt.total_duration_minutes}
                      selectedDate={selectedDate}
                      selectedProcedures={appt.procedures || []}
                      slots={slots.data?.slots || []}
                      slotsMessage={slots.data?.message || ''}
                      dailyFull={Boolean(slots.data?.daily_full)}
                      loading={slots.isLoading}
                      pencilHours={pencilHours}
                      totalAmount={appt.total_amount}
                      booking={rescheduleMutation.isPending}
                      mode="reschedule"
                      onSelectSlot={handleReschedule}
                      onRefresh={() => slots.refetch()}
                    />
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        setRescheduleId(null);
                        setRescheduleReason('');
                        setRescheduleDetails('');
                        setRescheduleError('');
                      }}
                    >
                      Cancel reschedule
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <ul className="patient-record-list">
            {(history.data || []).map((a) => (
              <AppointmentHistoryItem key={a.id} appointment={a} />
            ))}
          </ul>
        )}
          </QueryState>
        </div>
      </section>

      {tab === 'active' ? (
        <BracesSchedulePanel plans={bracesPlans.data} interactive />
      ) : null}

      <GcashPayModal
        open={Boolean(payRecord)}
        onClose={() => setPayRecord(null)}
        billingRecord={payRecord}
      />

      <CashClinicConfirmModal
        open={Boolean(cashRecord)}
        onClose={() => {
          if (!payAtClinic.isPending) {
            setCashRecord(null);
            setCashError('');
          }
        }}
        onConfirm={async () => {
          if (!cashRecord) return;
          setCashError('');
          try {
            await payAtClinic.mutateAsync(cashRecord.id);
            setCashRecord(null);
            setMessage(
              'You will pay the receptionist at the clinic. Your balance stays unpaid until then.',
            );
          } catch (err) {
            setCashError(parseApiError(err));
          }
        }}
        submitting={payAtClinic.isPending}
        error={cashError}
      />

      <CancelAppointmentModal
        open={Boolean(cancelTarget)}
        appointment={cancelTarget}
        billingRecord={cancelTarget ? billingByAppointment[cancelTarget.id] : null}
        cancelHours={cancelHours}
        noShowFee={noShowFee}
        onClose={() => {
          if (!cancelMutation.isPending) {
            setCancelTarget(null);
            setCancelError('');
          }
        }}
        onConfirm={handleCancelConfirm}
        submitting={cancelMutation.isPending}
        error={cancelError}
      />
    </div>
  );
}
