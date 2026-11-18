import { formatPrice } from './formatters';
import { needsProfileCompletion } from './patientDemographics';

const UNPAID_HOLD_STATUSES = new Set(['pending', 'pencil_booked', 'pencil']);
const SUNDAY_BRACES_SKIP_REASON = 'Clinic is closed on Sundays.';

function calendarWeekday(dateValue) {
  const match = String(dateValue || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getDay();
  }
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.getDay();
}

export function isSundayBracesSkip(row) {
  if (!row) return false;
  if (String(row.reason || '').trim() === SUNDAY_BRACES_SKIP_REASON) return true;
  return calendarWeekday(row.date) === 0;
}

export function visibleBracesSkippedRows(skipped = []) {
  return skipped.filter((row) => !isSundayBracesSkip(row));
}

function unpaidHoldsBlockingBooking(activeAppointments = []) {
  return activeAppointments.filter(
    (appt) =>
      appt.series_role !== 'braces_monthly' && UNPAID_HOLD_STATUSES.has(appt.status)
  );
}

export function formatBracesBookingMessage(schedule) {
  if (!schedule) return '';
  const booked = (schedule.booked || []).map((row) => row.date).join(', ');
  const skippedRows = visibleBracesSkippedRows(schedule.skipped || []);
  const skipped = skippedRows.length
    ? skippedRows.map((row) => `${row.date || 'That month'} — ${row.reason}`).join('; ')
    : 'none';
  return (
    `Braces months booked: ${booked}. Skipped: ${skipped}. ` +
    `Initial payment ${formatPrice(schedule.initial_payment)} ` +
    `(orthodontics price ${formatPrice(schedule.orthodontics_price)}).`
  );
}

export function getUpcomingBookingBlock(activeAppointments = [], _pencilHours = 4) {
  if (!unpaidHoldsBlockingBooking(activeAppointments).length) return null;

  return {
    type: 'pencil',
    title: 'Slot on hold',
    message:
      'You can book again once this appointment is confirmed, or cancel it to book a different appointment.',
    action: { to: '/patient/appointments', label: 'View appointment' },
  };
}

export function getPatientPrimaryAction({ user, activeAppointments = [], pencilHours = 4 }) {
  if (needsProfileCompletion(user)) {
    return { to: '/patient/profile', label: 'Complete profile' };
  }
  if (getUpcomingBookingBlock(activeAppointments, pencilHours)) {
    return { to: '/patient/appointments', label: 'My appointments' };
  }
  return { to: '/patient/book', label: 'Book appointment' };
}

export function shouldShowWelcomeTip(user, activeAppointments = []) {
  return !needsProfileCompletion(user) && activeAppointments.length === 0;
}

export function formatBookingSuccessMessage(pencilHours = 4) {
  return `Slot reserved. Confirm within ${pencilHours} clinic hours (nights and Sundays do not count).`;
}
