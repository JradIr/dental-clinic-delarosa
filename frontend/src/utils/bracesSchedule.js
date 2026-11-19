export function groupBracesBookedByYear(booked = []) {
  const groups = new Map();
  const sorted = [...booked].filter((row) => row?.date).sort((a, b) => a.date.localeCompare(b.date));
  for (const row of sorted) {
    const year = Number(String(row.date).slice(0, 4));
    if (!Number.isFinite(year)) continue;
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(row);
  }
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, rows]) => ({ year, rows }));
}

export function defaultOpenBracesYear(years, now = new Date()) {
  const current = now.getFullYear();
  if (years.includes(current)) return current;
  return years[0] ?? null;
}

export function bracesRescheduleMaxDate() {
  const max = new Date();
  max.setFullYear(max.getFullYear() + 3);
  return max;
}
