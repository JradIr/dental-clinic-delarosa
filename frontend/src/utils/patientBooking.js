import { needsProfileCompletion } from './patientDemographics';

const PENCIL_STATUSES = new Set(['pencil_booked', 'pencil']);

export function getUpcomingBookingBlock(activeAppointments = [], pencilHours = 4) {
  if (!activeAppointments?.length) return null;

  const hasPencil = activeAppointments.some((a) => PENCIL_STATUSES.has(a.status));
  if (hasPencil) {
    return {
      type: 'pencil',
      title: 'Slot on hold',
      message: `Pay via GCash within ${pencilHours} hours, or cancel this appointment to book a different time.`,
      action: { to: '/patient/appointments', label: 'View appointment' },
    };
  }

  return {
    type: 'upcoming',
    title: 'Upcoming visit scheduled',
    message: 'You can only have one appointment at a time. Cancel or complete this visit before booking again.',
    action: { to: '/patient/appointments', label: 'View appointment' },
  };
}

export function getPatientPrimaryAction({ user, activeAppointments = [], pencilHours = 4 }) {
  if (needsProfileCompletion(user)) {
    return { to: '/patient/profile', label: 'Complete profile' };
  }
  if (activeAppointments.length > 0 || getUpcomingBookingBlock(activeAppointments, pencilHours)) {
    return { to: '/patient/appointments', label: 'My appointments' };
  }
  return { to: '/patient/book', label: 'Book appointment' };
}

export function shouldShowWelcomeTip(user, activeAppointments = []) {
  return !needsProfileCompletion(user) && activeAppointments.length === 0;
}

export function formatBookingSuccessMessage(pencilHours = 4) {
  return `Slot reserved. Pay via GCash within ${pencilHours} hours to confirm your visit.`;
}
