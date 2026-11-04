import httpClient from './httpClient';

export const billingService = {
  list: () => httpClient.get('/billing/'),

  payAtClinic: (id) => httpClient.post(`/billing/${id}/pay-at-clinic/`),
};
