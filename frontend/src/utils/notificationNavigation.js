const PAYMENT_TYPES = new Set(['payment_approved', 'payment_rejected']);
const WAITING_LIST_TYPES = new Set(['waiting_list_slot']);

export function appointmentIdFromNotice(notice) {
  const id = notice?.appointment;
  return id == null || id === '' ? null : id;
}

function staffPrefix(portalPrefix) {
  if (!portalPrefix) return null;
  const value = String(portalPrefix).replace(/\/$/, '');
  if (value === '/admin' || value === '/dentist' || value === '/receptionist') return value;
  return null;
}

export function notificationNavigateState(notice) {
  const appointmentId = appointmentIdFromNotice(notice);
  return appointmentId == null ? {} : { appointmentId };
}

export function notificationLocation(notice, { portalPrefix } = {}) {
  const type = notice?.notification_type;
  const state = notificationNavigateState(notice);
  const prefix = staffPrefix(portalPrefix);

  if (!prefix) {
    let pathname = '/patient/appointments';
    if (PAYMENT_TYPES.has(type)) pathname = '/patient/billing';
    else if (WAITING_LIST_TYPES.has(type)) pathname = '/patient/waiting-list';
    return { pathname, state };
  }

  const isDentist = prefix === '/dentist';
  let pathname = `${prefix}/appointments`;
  if (PAYMENT_TYPES.has(type)) {
    pathname = isDentist ? `${prefix}/appointments` : `${prefix}/billing`;
  } else if (WAITING_LIST_TYPES.has(type)) {
    pathname = isDentist ? `${prefix}/appointments` : `${prefix}/waiting-list`;
  }
  return { pathname, state };
}

export function findAppointmentElement(appointmentId) {
  if (appointmentId == null) return null;
  const id = String(appointmentId);
  const nodes = document.querySelectorAll(`[data-appointment-id="${id}"]`);
  for (const el of nodes) {
    if (el.getClientRects().length > 0) return el;
  }
  return nodes[0] || null;
}
