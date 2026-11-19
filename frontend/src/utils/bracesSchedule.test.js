import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultOpenBracesYear, groupBracesBookedByYear } from './bracesSchedule.js';

test('booked visits group by year with soonest date first', () => {
  const groups = groupBracesBookedByYear([
    { date: '2027-03-04', start_time: '10:00' },
    { date: '2026-12-04', start_time: '10:00' },
    { date: '2026-11-04', start_time: '09:00' },
  ]);
  assert.deepEqual(
    groups.map((group) => ({ year: group.year, dates: group.rows.map((row) => row.date) })),
    [
      { year: 2026, dates: ['2026-11-04', '2026-12-04'] },
      { year: 2027, dates: ['2027-03-04'] },
    ],
  );
});

test('current year opens when it has visits', () => {
  assert.equal(defaultOpenBracesYear([2026, 2027, 2028], new Date(2026, 10, 19)), 2026);
  assert.equal(defaultOpenBracesYear([2027, 2028], new Date(2026, 10, 19)), 2027);
});
