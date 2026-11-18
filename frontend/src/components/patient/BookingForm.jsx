import { lastOrdinaryBookableDate } from '../../utils/clinicDates';
import AppointmentCalendar from './AppointmentCalendar';
import ProcedureSelector from './ProcedureSelector';
import PackageSelector from './PackageSelector';
import TimeSlotPicker from './TimeSlotPicker';

export default function BookingForm({
  procedures,
  packages = [],
  selectedProcedures,
  onToggleProcedure,
  selectedPackageId,
  onSelectPackage,
  selectedDate,
  onSelectDate,
  slots,
  slotsMessage,
  dailyFull,
  slotsLoading,
  pencilHours,
  totalAmount,
  totalDuration,
  autoMatchLabel,
  notes,
  onNotesChange,
  booking,
  onBook,
  onRefreshSlots,
  showPaidOption = false,
  limitToBookingWindow = false,
  dentistName = '',
}) {
  const selectedProcedureList = procedures.filter((p) =>
    selectedProcedures.includes(Number(p.id))
  );
  const selectedPackage = packages.find(
    (p) => Number(p.id) === Number(selectedPackageId)
  );

  return (
    <div className="patient-page-stack">
      <section className="card">
        <p className="patient-dashboard__kicker">Step 1</p>
        <h2 className="mb-1 text-lg font-semibold text-clinic-heading">
          Select a service
        </h2>
        <p className="mb-4 text-sm text-clinic-subtle">
          Choose one package deal or individual procedures — not both at once.
        </p>
        {packages.length > 0 && (
          <div className="mb-6">
            <h3 className="mb-2 text-sm font-medium text-clinic-body">Package deals</h3>
            <PackageSelector
              packages={packages}
              selectedPackageId={selectedPackageId}
              onSelectPackage={onSelectPackage}
            />
          </div>
        )}
        <div className={selectedPackageId ? 'pointer-events-none opacity-50' : ''}>
          <h3 className="mb-2 text-sm font-medium text-clinic-body">Individual procedures</h3>
          <ProcedureSelector
            procedures={procedures}
            selected={selectedProcedures}
            onToggle={onToggleProcedure}
          />
        </div>
      </section>

      <section className="card">
        <p className="patient-dashboard__kicker">Step 2</p>
        <h2 className="mb-1 text-lg font-semibold text-clinic-heading">
          Choose a time
        </h2>
        {totalDuration > 0 && (
          <p className="dash-countdown mb-4">
            Your appointment needs {autoMatchLabel || `${totalDuration} min`}
            {selectedDate && ` · Showing slots for ${selectedDate.toLocaleDateString()}`}
          </p>
        )}
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-medium text-clinic-body">Change date (optional)</p>
            <AppointmentCalendar
              selectedDate={selectedDate}
              onSelectDate={onSelectDate}
              maxDate={limitToBookingWindow ? lastOrdinaryBookableDate() : null}
            />
          </div>
          <div className="space-y-4">
            <label className="label">
              Notes / symptoms (optional)
              <textarea
                className="input"
                placeholder="Describe your symptoms or concerns..."
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                rows={2}
              />
            </label>
            <TimeSlotPicker
              totalDurationMinutes={totalDuration}
              selectedDate={selectedDate}
              selectedProcedures={
                selectedPackage
                  ? selectedPackage.procedures || []
                  : selectedProcedureList
              }
              slots={slots}
              slotsMessage={slotsMessage}
              dailyFull={dailyFull}
              loading={slotsLoading}
              pencilHours={pencilHours}
              totalAmount={totalAmount}
              booking={booking}
              onBook={onBook}
              onRefresh={onRefreshSlots}
              autoMatchLabel={autoMatchLabel}
              showPaidOption={showPaidOption}
              dentistName={dentistName}
              notes={notes}
              serviceName={
                selectedPackage?.name || selectedProcedureList.map((p) => p.name).join(', ')
              }
            />
          </div>
        </div>
      </section>
    </div>
  );
}
