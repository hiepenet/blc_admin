import apiClient from '../../../services/apiClient.js';

export async function getUsersApi(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );

  const response = await apiClient.get('/users', { params: cleanParams });
  return {
    items: response.data.data.items,
    meta: response.data.meta,
  };
}

export async function getNextUserIdApi() {
  const response = await apiClient.get('/users/next-id');
  return response.data.data.nextId;
}

export async function getUserByIdApi(id) {
  const response = await apiClient.get(`/users/${encodeURIComponent(id)}`);
  return response.data.data.user;
}

export async function createUserApi(payload) {
  const response = await apiClient.post('/users', payload);
  return response.data.data.user;
}

export async function updateUserApi(id, payload) {
  const response = await apiClient.put(`/users/${encodeURIComponent(id)}`, payload);
  return response.data.data.user;
}

export async function updateUserStatusApi(id, status) {
  const response = await apiClient.patch(`/users/${encodeURIComponent(id)}/status`, { status });
  return response.data.data.user;
}
