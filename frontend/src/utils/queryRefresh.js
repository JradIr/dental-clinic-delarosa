/** Drop cached clinic lists and refetch any that are on screen. */

const CLINIC_LIST_KEYS = [
  ['staff-appointments'],
  ['staff-schedule'],
  ['staff-billing'],
  ['appointments'],
  ['braces-plans'],
  ['billing'],
  ['staff-payment-submissions'],
  ['audit-logs'],
];

function sameId(left, right) {
  return left != null && right != null && String(left) === String(right);
}

export function listRows(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.results)) return data.results;
  if (Array.isArray(data.appointments)) return data.appointments;
  return [];
}

export function findListRow(data, id) {
  return listRows(data).find((row) => sameId(row.id, id));
}

export function patchListRecord(data, id, record) {
  if (!data || !record || id == null) return data;
  if (Array.isArray(data)) {
    return data.map((row) => (sameId(row.id, id) ? { ...row, ...record } : row));
  }
  if (Array.isArray(data.results)) {
    return {
      ...data,
      results: data.results.map((row) => (sameId(row.id, id) ? { ...row, ...record } : row)),
    };
  }
  if (Array.isArray(data.appointments)) {
    return {
      ...data,
      appointments: data.appointments.map((row) => (sameId(row.id, id) ? { ...row, ...record } : row)),
    };
  }
  if (sameId(data.id, id)) return { ...data, ...record };
  return data;
}

export async function refetchClinicRecords(queryClient) {
  await Promise.all(
    CLINIC_LIST_KEYS.map((queryKey) => queryClient.cancelQueries({ queryKey })),
  );
  return Promise.all(
    CLINIC_LIST_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}
