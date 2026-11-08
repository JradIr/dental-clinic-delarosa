export function getStatusBadgeClass(status) {
  const map = {
    pending: 'bg-amber-100 text-amber-800',
    pencil_booked: 'bg-orange-100 text-orange-800',
    pencil: 'bg-orange-100 text-orange-800',
    confirmed: 'bg-emerald-100 text-emerald-800',
    cancelled: 'bg-slate-100 text-clinic-body',
    completed: 'bg-clinic-100 text-clinic-700',
    no_show: 'bg-red-100 text-red-800',
    unpaid: 'bg-red-100 text-red-800',
    partial: 'bg-amber-100 text-amber-800',
    paid: 'bg-emerald-100 text-emerald-800',
    void: 'bg-slate-100 text-slate-600',
  };
  return map[status] || 'bg-slate-100 text-clinic-body';
}

export const APPOINTMENT_STATUS_LABELS = {
  pending: 'Pending',
  pencil_booked: 'Pencil (temporary)',
  pencil: 'Pencil (temporary)',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  completed: 'Completed',
  no_show: 'No Show',
};

/** Plain-language labels shown in the patient portal only. */
export const PATIENT_APPOINTMENT_STATUS_LABELS = {
  pending: 'Pending review',
  pencil_booked: 'On hold — pay to confirm',
  pencil: 'On hold — pay to confirm',
  confirmed: 'Confirmed',
  cancelled: 'Cancelled',
  completed: 'Completed',
  no_show: 'Missed visit',
};

const PENCIL_STATUSES = new Set(['pencil_booked', 'pencil']);

export function getStatusLabel(status) {
  return APPOINTMENT_STATUS_LABELS[status] || status;
}

export function getPatientStatusLabel(status) {
  return PATIENT_APPOINTMENT_STATUS_LABELS[status] || getStatusLabel(status);
}

/** Short “what happens next?” copy for patient appointment cards. */
export function getPatientNextStepHint(
  appointment,
  { paymentPending = false, billBalance = null, paymentMethod = '' } = {},
) {
  if (!appointment) return null;

  const { status } = appointment;
  const cashAtClinic = paymentMethod === 'cash' && billBalance != null && billBalance > 0;

  if (PENCIL_STATUSES.has(status) || status === 'pending') {
    if (cashAtClinic) {
      return 'Cash is selected. This stays a pencil hold until a receptionist or dentist confirms it.';
    }
    if (paymentPending) {
      return 'The clinic is reviewing your GCash receipt. You will be notified when it is approved.';
    }
    if (status === 'pending' && !(billBalance != null && billBalance > 0)) {
      return 'Your booking is being processed. Check back soon for updates.';
    }
    if (PENCIL_STATUSES.has(status) && billBalance != null && billBalance > 0) {
      return null;
    }
    if (PENCIL_STATUSES.has(status)) {
      return 'Complete GCash payment to keep this slot.';
    }
  }

  if (status === 'confirmed') {
    return 'Your visit is confirmed. See you at the clinic!';
  }

  return null;
}

const CANCELLED_NO_CHARGE_MARKERS = [
  'cancelled — reservation released',
  'cancelled - reservation released',
  'cancelled — no cancellation fee',
  'cancelled - no cancellation fee',
];

export const PAYMENT_STATUS_LABELS = {
  unpaid: 'Unpaid',
  partial: 'Partial',
  paid: 'Paid',
  void: 'Cancelled',
};

export function isVoidedReservationBill(record) {
  if (!record) return false;
  if (record.payment_status === 'void') return true;
  if (Number(record.total_amount) !== 0 || Number(record.amount_paid) !== 0) return false;
  const text = (record.description || '').toLowerCase();
  return CANCELLED_NO_CHARGE_MARKERS.some((marker) => text.includes(marker));
}

export function getPaymentStatusLabel(status) {
  return PAYMENT_STATUS_LABELS[status] || status;
}

export function patientBillingStatus(record) {
  if (isVoidedReservationBill(record)) {
    return { label: 'Cancelled', badgeClass: 'bg-slate-100 text-slate-600' };
  }
  return {
    label: record?.payment_status || '',
    badgeClass: getStatusBadgeClass(record?.payment_status),
  };
}

export function staffBillingStatus(record) {
  if (isVoidedReservationBill(record)) {
    return { label: 'Cancelled', badgeClass: 'bg-slate-100 text-slate-600' };
  }
  return {
    label: getPaymentStatusLabel(record?.payment_status),
    badgeClass: getStatusBadgeClass(record?.payment_status),
  };
}

export const BOOKING_SOURCE_LABELS = {
  online: 'Online',
  walk_in: 'Walk-in',
  emergency: 'Emergency',
};

export function getBookingSourceLabel(source) {
  return BOOKING_SOURCE_LABELS[source] || source;
}

export function getBookingSourceBadgeClass(source) {
  const map = {
    online: 'bg-clinic-100 text-clinic-700',
    walk_in: 'bg-violet-100 text-violet-800',
    emergency: 'bg-red-100 text-red-800',
  };
  return map[source] || 'bg-slate-100 text-clinic-body';
}

export function getStatusClass(status) {
  const map = {
    pending: 'pending',
    pencil_booked: 'pencil',
    pencil: 'pencil',
    confirmed: 'confirmed',
    cancelled: 'cancelled',
    completed: 'completed',
    no_show: 'no_show',
  };
  return map[status] || 'default';
}
