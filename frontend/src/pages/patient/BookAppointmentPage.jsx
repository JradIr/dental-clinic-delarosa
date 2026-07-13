import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import ErrorMessage from '../../components/common/ErrorMessage';
import QueryState from '../../components/common/QueryState';
import AlertBanner from '../../components/common/AlertBanner';
import BookingForm from '../../components/patient/BookingForm';
import ClinicPolicyBanner from '../../components/patient/ClinicPolicyBanner';
import { FormSkeleton } from '../../components/patient/PatientSkeletons';
import {
  useAppointments,
  useClinicInfo,
  useProcedures,
  useProcedurePackages,
  useCompatibleSlots,
  useCreateAppointment,
} from '../../hooks/useAppointments';
import { useDentistDirectory } from '../../hooks/useDentists';
import DentistDirectoryPanel from '../../components/dentists/DentistDirectoryPanel';
import AppointmentParticipants from '../../components/appointments/AppointmentParticipants';
import ProfileCompletionBanner from '../../components/patient/ProfileCompletionBanner';
import { useAuth } from '../../hooks/useAuth';
import { parseApiDate, toApiDate } from '../../utils/clinicDates';
import { parseApiError } from '../../utils/formatters';
import {
  isBookingBlocked,
  needsProfileCompletion,
} from '../../utils/patientDemographics';

const PENCIL_STATUSES = new Set(['pencil_booked', 'pencil']);

export default function BookAppointmentPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialDate = searchParams.get('date');

  const [selectedProcedures, setSelectedProcedures] = useState([]);
  const [selectedPackageId, setSelectedPackageId] = useState(null);
  const [selectedDate, setSelectedDate] = useState(
    initialDate ? parseApiDate(initialDate) : null
  );
  const [notes, setNotes] = useState('');
  const [preferredDentist, setPreferredDentist] = useState(null);
  const [error, setError] = useState('');

  const clinic = useClinicInfo();
  const procedures = useProcedures();
  const packages = useProcedurePackages();
  const dentists = useDentistDirectory();
  const activeAppointments = useAppointments('active');
  const createMutation = useCreateAppointment();

  const procList = procedures.data || [];
  const packageList = packages.data || [];
  const selectedPackage = packageList.find(
    (p) => Number(p.id) === Number(selectedPackageId)
  );

  const totalDuration = selectedPackage
    ? selectedPackage.total_duration_minutes
    : procList
        .filter((p) => selectedProcedures.includes(Number(p.id)))
        .reduce((sum, p) => sum + p.duration_minutes, 0);
  const totalAmount = selectedPackage
    ? Number(selectedPackage.package_price)
    : procList
        .filter((p) => selectedProcedures.includes(Number(p.id)))
        .reduce((sum, p) => sum + Number(p.price), 0);

  const dateParam = selectedDate ? toApiDate(selectedDate) : null;
  const slots = useCompatibleSlots(selectedProcedures, dateParam, selectedPackageId);
  const displayDate = selectedDate || (slots.data?.date ? parseApiDate(slots.data.date) : null);

  const hasActivePencil = (activeAppointments.data || []).some((a) =>
    PENCIL_STATUSES.has(a.status)
  );

  const toggleProcedure = (id) => {
    const numId = Number(id);
    setSelectedPackageId(null);
    setSelectedProcedures((prev) =>
      prev.includes(numId) ? prev.filter((x) => x !== numId) : [...prev, numId]
    );
    setSelectedDate(null);
  };

  const handleSelectPackage = (packageId) => {
    setSelectedPackageId(packageId);
    if (packageId) setSelectedProcedures([]);
    setSelectedDate(null);
  };

  const handleBook = async (bookingType, startTime) => {
    setError('');
    if (hasActivePencil) {
      setError(
        'You already have a pending pencil booking. Pay via GCash, cancel it, or wait for it to expire before booking again.'
      );
      return;
    }
    if (!displayDate || !startTime || (!selectedPackageId && selectedProcedures.length === 0)) {
      setError('Please select a package or procedure, date, and time.');
      return;
    }
    try {
      const payload = {
        appointment_date: toApiDate(displayDate),
        start_time: startTime,
        booking_type: bookingType,
        dentist_id: preferredDentist?.user_id ?? null,
        notes,
      };
      if (selectedPackageId) {
        payload.package_id = Number(selectedPackageId);
      } else {
        payload.procedure_ids = selectedProcedures;
      }
      await createMutation.mutateAsync(payload);
      navigate('/patient/appointments', {
        replace: true,
        state: {
          message: `Booking saved! Pay via GCash within ${clinic.data?.pencil_booking_hours || 4} hours to confirm your slot.`,
        },
      });
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const dentistList = dentists.data?.results ?? [];

  useEffect(() => {
    if (dentistList.length > 0) {
      setPreferredDentist(dentistList[0]);
    } else {
      setPreferredDentist(null);
    }
  }, [dentistList[0]?.id, dentistList.length]);

  const pencilHours = clinic.data?.pencil_booking_hours || 4;
  const bookingBlocked = isBookingBlocked(user) || hasActivePencil;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Book Appointment"
        subtitle="Choose procedures — reserve a slot, then pay with GCash to confirm"
      />

      {needsProfileCompletion(user) && <ProfileCompletionBanner user={user} />}
      {hasActivePencil && (
        <div className="space-y-2">
          <AlertBanner
            variant="warning"
            message={`You already have a pending pencil booking. Pay via GCash within ${pencilHours} hours, cancel it, or wait for it to expire before booking another slot.`}
          />
          <Link
            to="/patient/appointments"
            className="text-sm text-clinic-500 hover:text-clinic-700"
          >
            View my appointments →
          </Link>
        </div>
      )}

      <QueryState
        isLoading={
          clinic.isLoading ||
          procedures.isLoading ||
          packages.isLoading ||
          activeAppointments.isLoading
        }
        isError={
          clinic.isError ||
          procedures.isError ||
          packages.isError ||
          activeAppointments.isError
        }
        error={
          clinic.error ||
          procedures.error ||
          packages.error ||
          activeAppointments.error
        }
        skeleton={<FormSkeleton />}
        onRetry={() => {
          clinic.refetch();
          procedures.refetch();
          packages.refetch();
          activeAppointments.refetch();
        }}
      >
        <ErrorMessage message={error} />

        {!bookingBlocked && (
          <>
        <DentistDirectoryPanel
          dentists={dentistList}
          loading={dentists.isLoading}
          error={dentists.error}
          onRetry={() => dentists.refetch()}
          selectable
          selectedDentistId={preferredDentist?.id}
        />

        {preferredDentist && (
          <div className="card flex items-center gap-4">
            <p className="text-sm font-medium text-clinic-body">Booking preview</p>
            <AppointmentParticipants
              patient={user}
              dentist={{
                ...preferredDentist,
                full_name: preferredDentist.display_name,
                role_slugs: ['dentist'],
              }}
            />
          </div>
        )}

        <BookingForm
          procedures={procList}
          packages={packageList}
          selectedProcedures={selectedProcedures}
          onToggleProcedure={toggleProcedure}
          selectedPackageId={selectedPackageId}
          onSelectPackage={handleSelectPackage}
          selectedDate={displayDate}
          onSelectDate={setSelectedDate}
          slots={slots.data?.slots || []}
          slotsMessage={slots.data?.message || ''}
          dailyFull={Boolean(slots.data?.daily_full)}
          slotsLoading={slots.isLoading}
          pencilHours={pencilHours}
          totalAmount={totalAmount}
          totalDuration={totalDuration}
          autoMatchLabel={slots.data?.duration_label || ''}
          notes={notes}
          onNotesChange={setNotes}
          booking={createMutation.isPending}
          onBook={handleBook}
          onRefreshSlots={() => slots.refetch()}
        />

        {slots.data?.daily_full && (
          <p className="text-sm text-amber-700">
            This day is full.{' '}
            <button
              type="button"
              className="font-medium text-clinic-500 underline"
              onClick={() => navigate('/patient/waiting-list')}
            >
              Join the waiting list
            </button>
          </p>
        )}

        <ClinicPolicyBanner clinicInfo={clinic.data} />
          </>
        )}
      </QueryState>
    </div>
  );
}
