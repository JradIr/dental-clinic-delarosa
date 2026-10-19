import assert from 'node:assert/strict';
import test from 'node:test';
import { accountsMatch, migrateSharedAuthKeys } from './tabAuth.js';

function store(initial = {}) {
  const data = { ...initial };
  return {
    get: (key) => (key in data ? data[key] : null),
    set: (key, value) => {
      data[key] = value;
    },
    delete: (key) => {
      delete data[key];
    },
    data,
  };
}

const REFRESH = 'barnabas_refresh_token';
const USER = 'barnabas_user';

test('dentist tab keeps its refresh after another tab signs in as patient', () => {
  const shared = store({
    [REFRESH]: 'dentist-refresh',
    [USER]: JSON.stringify({ id: 1, email: 'dentist@clinic.test', role_slugs: ['dentist'] }),
  });
  const dentistTab = store();
  const patientTab = store();

  migrateSharedAuthKeys(dentistTab, shared, [REFRESH, USER]);
  assert.equal(dentistTab.get(REFRESH), 'dentist-refresh');
  assert.equal(shared.get(REFRESH), null);

  patientTab.set(REFRESH, 'patient-refresh');
  patientTab.set(USER, JSON.stringify({ id: 2, email: 'patient@clinic.test', role_slugs: ['user'] }));

  assert.equal(dentistTab.get(REFRESH), 'dentist-refresh');
  assert.notEqual(dentistTab.get(REFRESH), patientTab.get(REFRESH));
  assert.equal(
    accountsMatch(
      JSON.parse(dentistTab.get(USER)),
      JSON.parse(patientTab.get(USER)),
    ),
    false,
  );
});

test('matching account refresh is the same person', () => {
  assert.equal(accountsMatch({ id: 4, email: 'a@x' }, { id: '4', email: 'a@x' }), true);
  assert.equal(accountsMatch({ id: 4 }, { id: 9 }), false);
});
