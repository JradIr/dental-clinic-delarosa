import httpClient from './httpClient';

export const paymentService = {
  getPaymentInfo: () => httpClient.get('/billing/payment-info/'),

  listSubmissions: () => httpClient.get('/billing/payment-submissions/'),

  submitPayment: (formData) => httpClient.post('/billing/payment-submissions/', formData),

  ocrProof: (file) => {
    const formData = new FormData();
    formData.append('proof_image', file);
    return httpClient.post('/billing/payment-submissions/ocr/', formData, {
      timeout: 60000,
    });
  },

  getPaymentConfig: () => httpClient.get('/billing/staff/payment-config/'),

  updatePaymentConfig: (data) => httpClient.patch('/billing/staff/payment-config/', data),

  uploadPaymentQr: (file) => {
    const formData = new FormData();
    formData.append('gcash_qr', file);
    return httpClient.post('/billing/staff/payment-config/qr/', formData);
  },

  deletePaymentQr: () => httpClient.delete('/billing/staff/payment-config/qr/'),

  listStaffSubmissions: (params) =>
    httpClient.get('/billing/staff/payment-submissions/', { params }),

  approveSubmission: (id) =>
    httpClient.post(`/billing/staff/payment-submissions/${id}/approve/`),

  rejectSubmission: (id, rejection_reason) =>
    httpClient.post(`/billing/staff/payment-submissions/${id}/reject/`, {
      rejection_reason,
    }),
};
