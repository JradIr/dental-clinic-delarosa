/** Drop cached clinic lists and refetch any that are on screen. */

const CLINIC_LIST_KEYS = [
  ['staff-appointments'],
  ['staff-schedule'],
  ['staff-billing'],
  ['appointments'],
  ['billing'],
  ['staff-payment-submissions'],
];

export function patchListRecord(data, id, record) {
  if (!data || !record || id == null) return data;
  if (Array.isArray(data)) {
    return data.map((row) => (row.id === id ? { ...row, ...record } : row));
  }
  if (Array.isArray(data.results)) {
    return {
      ...data,
      results: data.results.map((row) => (row.id === id ? { ...row, ...record } : row)),
    };
  }
  if (Array.isArray(data.appointments)) {
    return {
      ...data,
      appointments: data.appointments.map((row) => (row.id === id ? { ...row, ...record } : row)),
    };
  }
  if (data.id === id) return { ...data, ...record };
  return data;
}

export function refetchClinicRecords(queryClient) {
  return Promise.all(
    CLINIC_LIST_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}
