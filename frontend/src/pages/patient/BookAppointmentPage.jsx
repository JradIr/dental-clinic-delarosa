import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import ErrorMessage from '../../components/common/ErrorMessage';
import QueryState from '../../components/common/QueryState';
import BookingForm from '../../components/patient/BookingForm';
import ClinicPolicyBanner from '../../components/patient/ClinicPolicyBanner';
import PatientNotice from '../../components/patient/PatientNotice';
import ProfileCompletionBanner from '../../components/patient/ProfileCompletionBanner';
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
import { useAuth } from '../../hooks/useAuth';
import { parseApiDate, toApiDate } from '../../utils/clinicDates';
import { parseApiError } from '../../utils/formatters';
import { procedureSelectionError } from '../../utils/procedureLimits';
import { isBookingBlocked, needsProfileCompletion } from '../../utils/patientDemographics';
import {
  formatBookingSuccessMessage,
  formatBracesBookingMessage,
  getUpcomingBookingBlock,
} from '../../utils/patientBooking';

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

  const activeList = activeAppointments.data || [];
  const pencilHours = clinic.data?.pencil_booking_hours || 4;
  const bookingBlock = getUpcomingBookingBlock(activeList, pencilHours);
  const bookingBlocked = isBookingBlocked(user) || Boolean(bookingBlock);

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

  const handleBook = async (_bookingType, startTime) => {
    setError('');
    if (!displayDate || !startTime || (!selectedPackageId && selectedProcedures.length === 0)) {
      setError('Please select a service, date, and time.');
      return;
    }
    const selectedProcRows = selectedPackage
      ? selectedPackage.procedures || []
      : procList.filter((p) => selectedProcedures.includes(Number(p.id)));
    const mixError = procedureSelectionError(selectedProcRows);
    if (mixError) {
      setError(mixError);
      return;
    }
    try {
      const payload = {
        appointment_date: toApiDate(displayDate),
        start_time: startTime,
        booking_type: 'pencil',
        dentist_id: preferredDentist?.user_id ?? null,
        notes,
      };
      if (selectedPackageId) {
        payload.package_id = Number(selectedPackageId);
      } else {
        payload.procedure_ids = selectedProcedures;
      }
      const response = await createMutation.mutateAsync(payload);
      const bracesNote = formatBracesBookingMessage(response.data?.braces_schedule);
      navigate('/patient/appointments', {
        replace: true,
        state: {
          message: bracesNote
            ? `${bracesNote} ${formatBookingSuccessMessage(pencilHours)}`
            : formatBookingSuccessMessage(pencilHours),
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

  return (
    <div className="patient-page">
      <PageHeader
        kicker="Booking"
        title="Book appointment"
        subtitle="Choose a service and time slot"
      />

      {(needsProfileCompletion(user) || bookingBlock) && (
        <div className="dash-alerts">
          {needsProfileCompletion(user) && <ProfileCompletionBanner user={user} />}
          {bookingBlock && (
            <PatientNotice
              variant="warning"
              title={bookingBlock.title}
              message={bookingBlock.message}
              action={bookingBlock.action}
            />
          )}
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
              limitToBookingWindow
              dentistName={preferredDentist?.display_name || ''}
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
