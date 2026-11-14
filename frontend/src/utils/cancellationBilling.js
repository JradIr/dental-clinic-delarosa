/**
 * Whether a late-cancellation penalty may apply for this appointment.
 * Mirrors backend is_uncommitted_booking + 24h window (fee notice only).
 */
export function isUncommittedBooking(appointment, billingRecord) {
  if (!appointment || appointment.status !== 'pencil_booked') return false;
  if (!billingRecord) return true;
  return Number(billingRecord.amount_paid || 0) <= 0;
}

export function getCancellationFeeNotice({
  appointment,
  billingRecord,
  cancelHours,
  noShowFee,
  forStaff = false,
}) {
  if (!appointment) return '';

  if (isUncommittedBooking(appointment, billingRecord)) {
    return 'You have not paid yet — cancelling this reservation is free and no penalty will apply.';
  }

  if (!forStaff) {
    return 'Cancelling this visit does not add a late-cancellation fee.';
  }

  if (appointment.status === 'confirmed') {
    return `If you cancel within ${cancelHours} hours of your visit, a late-cancellation penalty of ₱${noShowFee} applies (not the full procedure fee). Cancelling earlier has no penalty.`;
  }

  return `If you cancel within ${cancelHours} hours of your confirmed visit, a late-cancellation penalty of ₱${noShowFee} may apply.`;
}

export function buildCancelSuccessMessage(cancellationFee, appointment, billingRecord) {
  let message =
    'Your appointment has been cancelled successfully. The clinic staff have been notified.';

  if (isUncommittedBooking(appointment, billingRecord)) {
    message += ' Your reservation was released with no charge.';
    return message;
  }

  const fee = Number(cancellationFee || 0);
  if (fee > 0) {
    message += ` A late-cancellation penalty of ₱${fee} has been applied per clinic policy (procedure charge waived).`;
  } else {
    message += ' No cancellation penalty was applied.';
  }
  return message;
}
