import httpClient from './httpClient';

export const medicalService = {
  listMine: () => httpClient.get('/users/me/medical-attachments/'),

  upload: (formData) =>
    httpClient.post('/users/me/medical-attachments/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  remove: (id) => httpClient.delete(`/users/me/medical-attachments/${id}/`),

  listForPatient: (patientId) =>
    httpClient.get(`/patients/${patientId}/medical-attachments/`),
};
