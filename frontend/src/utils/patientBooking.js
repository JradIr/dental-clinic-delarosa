import { formatPrice } from './formatters';
import { needsProfileCompletion } from './patientDemographics';

const UNPAID_HOLD_STATUSES = new Set(['pending', 'pencil_booked', 'pencil']);

function unpaidHoldsBlockingBooking(activeAppointments = []) {
  return activeAppointments.filter(
    (appt) =>
      appt.series_role !== 'braces_monthly' && UNPAID_HOLD_STATUSES.has(appt.status)
  );
}

export function formatBracesBookingMessage(schedule) {
  if (!schedule) return '';
  const booked = (schedule.booked || []).map((row) => row.date).join(', ');
  const skipped = (schedule.skipped || []).length
    ? schedule.skipped
        .map((row) => `${row.date || 'That month'} — ${row.reason}`)
        .join('; ')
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
