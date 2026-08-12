const PENCIL_STATUSES = new Set(['pencil_booked', 'pencil']);

export function getUpcomingBookingBlock(activeAppointments = [], pencilHours = 4) {
  if (!activeAppointments?.length) return null;

  const hasPencil = activeAppointments.some((a) => PENCIL_STATUSES.has(a.status));
  if (hasPencil) {
    return {
      type: 'pencil',
      message: `You already have a slot on hold. Pay via GCash within ${pencilHours} hours, cancel it, or wait for it to expire before booking another appointment.`,
    };
  }

  return {
    type: 'upcoming',
    message:
      'You already have an upcoming appointment. Cancel it or wait until after your visit before booking another slot.',
  };
}
