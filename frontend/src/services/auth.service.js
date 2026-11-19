import httpClient from './httpClient';

export const authService = {
  login: (email, password) =>
    httpClient.post('/users/token/', { email, password }, { timeout: 40000 }),

  googleLogin: (accessToken) =>
    httpClient.post('/users/google/', { access_token: accessToken }, { timeout: 40000 }),

  register: (data) => httpClient.post('/users/register/', data),

  confirmSignupCode: (data) => httpClient.post('/users/register/confirm-code/', data),

  resendSignupCode: (data) => httpClient.post('/users/register/resend-code/', data),

  logout: (refresh) => httpClient.post('/users/token/logout/', { refresh }),

  refresh: (refresh) => httpClient.post('/users/token/refresh/', { refresh }),

  getMe: () => httpClient.get('/users/me/'),

  updateMe: (data) => httpClient.patch('/users/me/', data),

  changePassword: (data) => httpClient.post('/users/me/change-password/', data),

  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return httpClient.post('/users/me/avatar/', formData);
  },

  deleteAvatar: () => httpClient.delete('/users/me/avatar/'),

  forgotPassword: (email) => httpClient.post('/users/password/forgot/', { email }),

  forgotAdminPassword: (email) =>
    httpClient.post('/users/password/forgot-admin/', { email }),

  resetPassword: (data) => httpClient.post('/users/password/reset/', data),

  verifyEmail: (data) => httpClient.post('/users/verify-email/', data),

  resendVerification: (data = {}) => httpClient.post('/users/resend-verification/', data),
};
