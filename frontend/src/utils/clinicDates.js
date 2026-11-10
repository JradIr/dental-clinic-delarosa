export function parseApiDate(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function monthDateRange(year, monthIndex) {
  return {
    from: toApiDate(new Date(year, monthIndex, 1)),
    to: toApiDate(new Date(year, monthIndex + 1, 0)),
  };
}

export function toApiDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addMonthsClamped(from, months) {
  const base = new Date(from);
  base.setHours(0, 0, 0, 0);
  const probe = new Date(base.getFullYear(), base.getMonth() + months, 1);
  const lastDay = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
  probe.setDate(Math.min(base.getDate(), lastDay));
  return probe;
}

export function lastOrdinaryBookableDate(from = new Date()) {
  const today = new Date(from);
  today.setHours(0, 0, 0, 0);
  return addMonthsClamped(today, 3);
}

function startOfDay(value) {
  const d = new Date(value);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function isAfterOrdinaryBookingWindow(year, month, day, maxDate) {
  if (!maxDate) return false;
  const candidate = startOfDay(new Date(year, month, day));
  return candidate > startOfDay(maxDate);
}

export function getNextClinicDay(from = new Date()) {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  for (let i = 0; i < 14; i += 1) {
    if (d.getDay() !== 0 && d >= new Date().setHours(0, 0, 0, 0)) {
      return d;
    }
    d.setDate(d.getDate() + 1);
  }
  return d;
}
