import assert from 'node:assert/strict';
import test from 'node:test';
import { notificationLocation } from './notificationNavigation.js';

test('patient appointment-family notices go to appointments with visit id', () => {
  for (const notification_type of [
    'appointment_confirmed',
    'appointment_reminder',
    'appointment_cancelled',
    'cash_booking',
    'gcash_booking',
    'cash_confirmed',
    'cancellation_rejected',
  ]) {
    assert.deepEqual(notificationLocation({ notification_type, appointment: 41 }), {
      pathname: '/patient/appointments',
      state: { appointmentId: 41 },
    });
  }
});

test('patient payment and waiting-list notices go to their pages', () => {
  assert.equal(
    notificationLocation({ notification_type: 'payment_approved', appointment: 9 }).pathname,
    '/patient/billing',
  );
  assert.equal(
    notificationLocation({ notification_type: 'payment_rejected' }).pathname,
    '/patient/billing',
  );
  assert.equal(
    notificationLocation({ notification_type: 'waiting_list_slot' }).pathname,
    '/patient/waiting-list',
  );
});

test('staff notices use the current portal prefix', () => {
  assert.equal(
    notificationLocation(
      { notification_type: 'gcash_booking', appointment: 3 },
      { portalPrefix: '/receptionist' },
    ).pathname,
    '/receptionist/appointments',
  );
  assert.equal(
    notificationLocation({ notification_type: 'payment_approved' }, { portalPrefix: '/admin' })
      .pathname,
    '/admin/billing',
  );
  assert.equal(
    notificationLocation({ notification_type: 'waiting_list_slot' }, { portalPrefix: '/admin' })
      .pathname,
    '/admin/waiting-list',
  );
});

test('dentist payment and waiting-list notices go to appointments', () => {
  assert.deepEqual(
    notificationLocation(
      { notification_type: 'payment_approved', appointment: 12 },
      { portalPrefix: '/dentist' },
    ),
    { pathname: '/dentist/appointments', state: { appointmentId: 12 } },
  );
  assert.equal(
    notificationLocation({ notification_type: 'waiting_list_slot' }, { portalPrefix: '/dentist' })
      .pathname,
    '/dentist/appointments',
  );
});
