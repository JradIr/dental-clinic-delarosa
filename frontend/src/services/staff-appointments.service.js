import httpClient from './httpClient';

export const staffAppointmentsService = {
  list: (params) => httpClient.get('/appointments/staff/', { params }),

  listBracesPlans: (patientId) =>
    httpClient.get('/appointments/staff/braces-plans/', { params: { patient_id: patientId } }),

  cancelBracesPlan: (planId, data) =>
    httpClient.post(`/appointments/staff/braces-plans/${planId}/cancel/`, data),

  get: (id) => httpClient.get(`/appointments/staff/${id}/`),

  create: (data) => httpClient.post('/appointments/staff/', data),

  update: (id, data) => httpClient.patch(`/appointments/staff/${id}/`, data),

  cancel: (id, data) => httpClient.post(`/appointments/staff/${id}/cancel/`, data),

  confirmCash: (id) => httpClient.post(`/appointments/staff/${id}/confirm-cash/`),

  reschedule: (id, data) => httpClient.post(`/appointments/staff/${id}/reschedule/`, data),

  confirmChangeRequest: (id) =>
    httpClient.post(`/appointments/staff/${id}/change-request/confirm/`),

  declineChangeRequest: (id) =>
    httpClient.post(`/appointments/staff/${id}/change-request/decline/`),

  getSchedule: (date) =>
    httpClient.get('/appointments/staff/schedule/', { params: { date } }),

  closeClinicDay: (data) => httpClient.post('/appointments/staff/closures/', data),

  openClinicDay: (date) => httpClient.delete(`/appointments/staff/closures/${date}/`),

  getSlots: (date, durationMinutes) =>
    httpClient.get('/appointments/staff/slots/', {
      params: { date, duration_minutes: durationMinutes },
    }),

  getWaitingList: (params) =>
    httpClient.get('/appointments/waiting-list/staff/', { params }),

  deactivateWaitingList: (id) =>
    httpClient.post(`/appointments/waiting-list/staff/${id}/deactivate/`),

  bookWaitingList: (id, data) =>
    httpClient.post(`/appointments/waiting-list/staff/${id}/book/`, data),

  getNextAvailableSlot: (params) =>
    httpClient.get('/appointments/staff/next-available-slot/', { params }),
};
