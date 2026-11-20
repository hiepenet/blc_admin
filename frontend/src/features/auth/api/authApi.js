import apiClient from '../../../services/apiClient.js';

export async function loginApi({ email, password }) {
  const response = await apiClient.post('/auth/login', { email, password });
  return response.data.data;
}

export async function getMeApi() {
  const response = await apiClient.get('/auth/me');
  return response.data.data.user;
}

export async function logoutApi() {
  const response = await apiClient.post('/auth/logout');
  return response.data.data;
}

export async function changePasswordApi({ currentPassword, newPassword, confirmPassword }) {
  const response = await apiClient.put('/auth/change-password', {
    currentPassword,
    newPassword,
    confirmPassword,
  });
  return response.data.data;
}
