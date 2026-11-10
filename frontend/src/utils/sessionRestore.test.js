import assert from 'node:assert/strict';
import test from 'node:test';
import {
  loginPathForUnauthenticated,
  refreshFailureClearsSession,
  shouldRestoreSession,
  shouldSkipLogoutForHide,
  staffDashboardForTab,
} from './sessionRestore.js';

test('reload with expired access and a valid refresh stays staff', () => {
  assert.equal(shouldRestoreSession('staff-refresh'), true);
  assert.equal(shouldRestoreSession(''), false);
  assert.equal(refreshFailureClearsSession({ response: { status: 500 } }), false);
  assert.equal(refreshFailureClearsSession(new Error('network')), false);
});

test('patient login with a staff refresh bounces to that staff dashboard', () => {
  assert.equal(
    staffDashboardForTab('dentist', { role_slugs: ['dentist'] }),
    '/dentist/dashboard',
  );
  assert.equal(
    staffDashboardForTab('admin', { is_superuser: true, role_slugs: [] }),
    '/admin/dashboard',
  );
  assert.equal(
    staffDashboardForTab('receptionist', null),
    '/receptionist/dashboard',
  );
  assert.equal(staffDashboardForTab('user', { role_slugs: ['user'] }), null);
});

test('staff reload does not open the patient login', () => {
  assert.equal(loginPathForUnauthenticated('/admin/settings', ''), '/admin');
  assert.equal(loginPathForUnauthenticated('/dentist/dashboard', ''), '/dentist');
  assert.equal(loginPathForUnauthenticated('/receptionist/appointments', ''), '/receptionist');
  assert.equal(loginPathForUnauthenticated('/patient/billing', 'admin'), '/login');
  assert.equal(loginPathForUnauthenticated('/about', ''), '/login');
});

test('chrome reload skips logout and a real close does not', () => {
  assert.equal(shouldSkipLogoutForHide({ navigationType: 'reload' }), true);
  assert.equal(shouldSkipLogoutForHide({ reloadFlag: true }), true);
  assert.equal(shouldSkipLogoutForHide({ persisted: true }), true);
  assert.equal(shouldSkipLogoutForHide({ memoryFlag: true }), true);
  assert.equal(shouldSkipLogoutForHide({}), false);
  assert.equal(shouldSkipLogoutForHide({ navigationType: 'push' }), false);
});

test('invalid refresh really signs out', () => {
  assert.equal(refreshFailureClearsSession({ response: { status: 401 } }), true);
  assert.equal(refreshFailureClearsSession({ response: { status: 400 } }), true);
});
