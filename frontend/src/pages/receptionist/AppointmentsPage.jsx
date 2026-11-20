import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useScrollToAppointment } from '../../hooks/useScrollToAppointment';
import DataTable from '../../components/common/DataTable';
import StaffAppointmentCard from '../../components/staff/StaffAppointmentCard';
import StaffReschedulePanel from '../../components/staff/StaffReschedulePanel';
import ErrorMessage from '../../components/common/ErrorMessage';
import PageHeader from '../../components/common/PageHeader';
import AlertBanner from '../../components/common/AlertBanner';
import QueryState from '../../components/common/QueryState';
import Pagination from '../../components/common/Pagination';
import {
  useStaffAppointments,
  useCancelStaffAppointment,
  useConfirmAppointmentChangeRequest,
  useConfirmCashAppointment,
  useDeclineAppointmentChangeRequest,
  useUpdateStaffAppointment,
} from '../../hooks/useStaffAppointments';
import { useClinicInfo } from '../../hooks/useAppointments';
import { useListPage, useResetPageOnChange, usePaginatedData } from '../../hooks/usePaginatedList';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import { usePermission } from '../../hooks/usePermission';
import { APPOINTMENT_STATUS_FILTERS, ROLES } from '../../utils/constants';
import AppointmentParticipants from '../../components/appointments/AppointmentParticipants';
import { formatDate, formatPrice, formatTime, parseApiError } from '../../utils/formatters';
import { findListRow } from '../../utils/queryRefresh';
import { getStatusBadgeClass, getStatusLabel, getBookingSourceLabel, getBookingSourceBadgeClass } from '../../utils/appointmentStatus';
import {
  STAFF_STATUS_OPTIONS,
  canActOnAppointment,
  canRescheduleAppointment,
  canShowVisitOutcomes,
} from '../../utils/staffAppointments';
import VisitOutcomeButtons from '../../components/staff/VisitOutcomeButtons';
import CancelAppointmentModal from '../../components/patient/CancelAppointmentModal';
import StaffChangeRequestPanel from '../../components/appointments/StaffChangeRequestPanel';

const APPOINTMENT_SORTS = [
  { value: 'pending_first', label: 'Pending first' },
  { value: 'closest_date', label: 'Closest date' },
  { value: 'farthest_date', label: 'Farthest date' },
];

export default function AppointmentsPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [date, setDate] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [sort, setSort] = useState('pending_first');
  const [search, setSearch] = useState('');
  const [rescheduleId, setRescheduleId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelError, setCancelError] = useState('');
  const [message, setMessage] = useState(location.state?.message || '');
  const [error, setError] = useState('');
  const { path, basePath } = useStaffPaths();
  const showManualBooking = basePath !== '/admin';
  const { hasAnyRole } = usePermission();
  const mayCompleteVisit = hasAnyRole([ROLES.ADMIN, ROLES.DENTIST]);

  const { page, setPage } = useListPage();
  useResetPageOnChange(page, setPage, date, status, search, sort);

  const params = {
    page,
    sort,
    ...(date ? { date } : {}),
    ...(status ? { status } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  };

  const appointments = useStaffAppointments(params);
  const clinic = useClinicInfo();
  const noShowFee = clinic.data?.no_show_fee || '300';
  const cancelHours = clinic.data?.cancellation_window_hours || 24;
  const { results: rows, totalPages } = usePaginatedData(appointments.data);
  const cancelMutation = useCancelStaffAppointment();
  const confirmCashMutation = useConfirmCashAppointment();
  const updateMutation = useUpdateStaffAppointment();
  const confirmChangeRequest = useConfirmAppointmentChangeRequest();
  const declineChangeRequest = useDeclineAppointmentChangeRequest();
  const changeRequestBusy = confirmChangeRequest.isPending || declineChangeRequest.isPending;
  const rescheduleAppt = rows.find((row) => row.id === rescheduleId);

  useScrollToAppointment({
    ready: !appointments.isLoading,
  });

  const handleCancelRequest = (id) => {
    const appt = rows.find((row) => row.id === id);
    if (!appt) return;
    setCancelError('');
    setCancelTarget(appt);
  };

  const confirmSavedStatus = async (id, expectedStatus) => {
    const { data } = await appointments.refetch();
    const row = findListRow(data, id);
    if (row && row.status !== expectedStatus) {
      return row.status;
    }
    return expectedStatus;
  };

  const handleCancelConfirm = async (cancelData) => {
    if (!cancelTarget) return;
    setCancelError('');
    const id = cancelTarget.id;
    try {
      const result = await cancelMutation.mutateAsync({ id, data: cancelData });
      const savedStatus = result?.data?.status;
      if (savedStatus && savedStatus !== 'cancelled') {
        setCancelError(`This visit stayed ${getStatusLabel(savedStatus)}.`);
        await appointments.refetch();
        return;
      }
      const shown = await confirmSavedStatus(id, 'cancelled');
      if (shown !== 'cancelled') {
        setCancelError(`This visit stayed ${getStatusLabel(shown)}.`);
        return;
      }
      if (rescheduleId === id) setRescheduleId(null);
      setCancelTarget(null);
      setMessage('Appointment cancelled successfully.');
    } catch (err) {
      setCancelError(parseApiError(err));
    }
  };

  const handleConfirmChangeRequest = async (id) => {
    setError('');
    try {
      await confirmChangeRequest.mutateAsync(id);
      setMessage('The visit request was confirmed.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleDeclineChangeRequest = async (id) => {
    setError('');
    try {
      await declineChangeRequest.mutateAsync(id);
      setMessage('The visit request was declined. The original visit is unchanged.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleConfirmCash = async (id) => {
    setError('');
    try {
      await confirmCashMutation.mutateAsync(id);
      setMessage('Cash confirmed. The visit is no longer a pencil hold.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    setError('');
    try {
      const { data } = await updateMutation.mutateAsync({ id, data: { status: newStatus } });
      if (!data?.status || data.status !== newStatus) {
        setError(
          `This visit stayed ${getStatusLabel(data?.status)}. The server did not change it to ${getStatusLabel(newStatus)}.`,
        );
        await appointments.refetch();
        return;
      }
      const shown = await confirmSavedStatus(id, newStatus);
      if (shown !== newStatus) {
        setError(`This visit stayed ${getStatusLabel(shown)}.`);
        return;
      }
      setMessage('Appointment updated.');
    } catch (err) {
      setError(parseApiError(err));
      await appointments.refetch();
    }
  };

  const handleComplete = async (id) => {
    if (!window.confirm('Mark this appointment as complete?')) return;
    setError('');
    try {
      const { data } = await updateMutation.mutateAsync({ id, data: { status: 'completed' } });
      if (data?.status !== 'completed') {
        setError(`This visit stayed ${getStatusLabel(data?.status)}.`);
        await appointments.refetch();
        return;
      }
      const shown = await confirmSavedStatus(id, 'completed');
      if (shown !== 'completed') {
        setError(`This visit stayed ${getStatusLabel(shown)}.`);
        return;
      }
      setMessage('Appointment marked complete.');
    } catch (err) {
      setError(parseApiError(err));
      await appointments.refetch();
    }
  };

  const handleNoShow = async (id) => {
    setError('');
    try {
      const { data } = await updateMutation.mutateAsync({ id, data: { status: 'no_show' } });
      if (data?.status !== 'no_show') {
        setError(`This visit stayed ${getStatusLabel(data?.status)}.`);
        await appointments.refetch();
        return;
      }
      const shown = await confirmSavedStatus(id, 'no_show');
      if (shown !== 'no_show') {
        setError(`This visit stayed ${getStatusLabel(shown)}.`);
        return;
      }
      setMessage('Appointment marked as no-show.');
    } catch (err) {
      setError(parseApiError(err));
      await appointments.refetch();
    }
  };

  const handleRescheduleSuccess = () => {
    setRescheduleId(null);
    setMessage('Appointment rescheduled successfully.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const columns = [
    {
      key: 'date',
      label: 'Date',
      render: (row) => formatDate(row.appointment_date),
    },
    {
      key: 'time',
      label: 'Time',
      render: (row) => `${formatTime(row.start_time)} – ${formatTime(row.end_time)}`,
    },
    {
      key: 'people',
      label: 'People',
      render: (row) => (
        <AppointmentParticipants patient={row.patient} dentist={row.dentist} compact />
      ),
    },
    {
      key: 'procedures',
      label: 'Procedures',
      render: (row) => (row.procedures || []).map((p) => p.name).join(', ') || '—',
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (row) => formatPrice(row.total_amount),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <span className={`badge ${getStatusBadgeClass(row.status)}`}>
          {getStatusLabel(row.status)}
        </span>
      ),
    },
    {
      key: 'source',
      label: 'Source',
      render: (row) =>
        row.booking_source && row.booking_source !== 'online' ? (
          <span className={`badge ${getBookingSourceBadgeClass(row.booking_source)}`}>
            {getBookingSourceLabel(row.booking_source)}
          </span>
        ) : (
          '—'
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => {
        const requestPanel = row.pending_change_request ? (
          <StaffChangeRequestPanel
            compact
            request={row.pending_change_request}
            busy={changeRequestBusy}
            onConfirm={() => handleConfirmChangeRequest(row.id)}
            onDecline={() => handleDeclineChangeRequest(row.id)}
          />
        ) : null;
        if (!canActOnAppointment(row)) return requestPanel || '—';

        const showClinicalOutcomes = mayCompleteVisit && canShowVisitOutcomes(row);
        const showReceptionistNoShow = !mayCompleteVisit && Boolean(row.can_mark_no_show);
        const lockedUntilStart = showClinicalOutcomes && !row.can_complete;

        return (
          <div className="flex flex-col items-stretch gap-2">
            {requestPanel}
          <div className="flex flex-wrap items-end gap-2">
            {showClinicalOutcomes || showReceptionistNoShow ? (
              <div className="min-w-[12rem]">
                <VisitOutcomeButtons
                  compact
                  noShowFee={noShowFee}
                  disabled={updateMutation.isPending || lockedUntilStart}
                  onComplete={() => handleComplete(row.id)}
                  onNoShow={() => handleNoShow(row.id)}
                  showComplete={showClinicalOutcomes}
                  showNoShow={showClinicalOutcomes || showReceptionistNoShow}
                  lockedHint={
                    lockedUntilStart
                      ? `Available from ${formatDate(row.appointment_date)} at ${formatTime(row.start_time)}`
                      : ''
                  }
                />
              </div>
            ) : (
              <select
                className="input w-auto py-1 text-xs"
                value={row.status}
                onChange={(e) => handleStatusChange(row.id, e.target.value)}
                disabled={updateMutation.isPending}
              >
                {STAFF_STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {getStatusLabel(s)}
                  </option>
                ))}
              </select>
            )}
            {row.cash_awaiting_confirmation && (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => handleConfirmCash(row.id)}
                disabled={confirmCashMutation.isPending}
              >
                Confirm cash
              </button>
            )}
            {canRescheduleAppointment(row) && (
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => {
                  setRescheduleId(row.id);
                  setError('');
                }}
              >
                Reschedule
              </button>
            )}
            <button
              type="button"
              className="btn-cancel btn-sm"
              onClick={() => handleCancelRequest(row.id)}
              disabled={cancelMutation.isPending}
            >
              Cancel
            </button>
          </div>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Appointments"
        subtitle="Manage all clinic appointments"
        actions={
          showManualBooking ? (
            <Link to={path('/appointments/book')} className="btn-primary btn-sm">
              + Book appointment
            </Link>
          ) : null
        }
      />

      {message && <AlertBanner message={message} onDismiss={() => setMessage('')} />}
      <ErrorMessage message={error} />

      <div className="card grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="label">
          Date
          <input
            type="date"
            className="input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="label">
          Status
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {APPOINTMENT_STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Sort
          <select className="input" value={sort} onChange={(e) => setSort(e.target.value)}>
            {APPOINTMENT_SORTS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label className="label sm:col-span-2 lg:col-span-1">
          Search patient
          <input
            type="search"
            className="input"
            placeholder="Name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      {rescheduleAppt && (
        <StaffReschedulePanel
          appointment={rescheduleAppt}
          onSuccess={handleRescheduleSuccess}
          onCancel={() => setRescheduleId(null)}
        />
      )}

      <QueryState
        isLoading={appointments.isLoading}
        isFetching={appointments.isFetching}
        isError={appointments.isError}
        error={appointments.error}
        onRetry={() => appointments.refetch()}
      >
        <DataTable
          columns={columns}
          rows={rows}
          dataIdAttribute="appointment-id"
          emptyMessage="No appointments match your filters."
          renderMobileCard={(row) => (
            <StaffAppointmentCard
              appointment={row}
              onStatusChange={handleStatusChange}
              onComplete={handleComplete}
              onNoShow={handleNoShow}
              noShowFee={noShowFee}
              onCancel={handleCancelRequest}
              onConfirmCash={handleConfirmCash}
              onReschedule={(id) => {
                setRescheduleId(id);
                setError('');
              }}
              onRescheduleSuccess={handleRescheduleSuccess}
              onRescheduleCancel={() => setRescheduleId(null)}
              rescheduling={rescheduleId === row.id}
              updating={updateMutation.isPending}
              cancelling={cancelMutation.isPending}
              completing={updateMutation.isPending}
              allowComplete={mayCompleteVisit}
              onConfirmChangeRequest={handleConfirmChangeRequest}
              onDeclineChangeRequest={handleDeclineChangeRequest}
              changeRequestBusy={changeRequestBusy}
            />
          )}
        />
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </QueryState>

      <CancelAppointmentModal
        open={Boolean(cancelTarget)}
        appointment={cancelTarget}
        cancelHours={cancelHours}
        noShowFee={noShowFee}
        variant="staff"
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
