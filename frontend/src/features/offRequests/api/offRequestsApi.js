import apiClient from '../../../services/apiClient.js';

export async function getOffRequestsApi(params = {}) {
  const normalized = { ...params };
  if (!normalized.status || normalized.status === 'all') {
    delete normalized.status;
  }

  const cleanParams = Object.fromEntries(
    Object.entries(normalized).filter(
      ([, value]) => value !== undefined && value !== null && value !== ''
    )
  );

  const response = await apiClient.get('/off-requests', { params: cleanParams });
  return response.data;
}

export async function createOffRequestApi(payload) {
  const response = await apiClient.post('/off-requests', payload);
  return response.data?.data;
}

export async function approveOffRequestApi(id) {
  const response = await apiClient.post(`/off-requests/${encodeURIComponent(id)}/approve`);
  return response.data?.data;
}

export async function rejectOffRequestApi(id) {
  const response = await apiClient.post(`/off-requests/${encodeURIComponent(id)}/reject`);
  return response.data?.data;
}

export async function cancelOffRequestApi(id) {
  const response = await apiClient.post(`/off-requests/${encodeURIComponent(id)}/cancel`);
  return response.data?.data;
}

export async function getHolidaysApi() {
  const response = await apiClient.get('/off-requests/holidays');
  return response.data?.data?.items || [];
}

export async function createHolidayApi(payload) {
  const response = await apiClient.post('/off-requests/holidays', payload);
  return response.data?.data;
}

export async function deleteHolidayApi(id) {
  const response = await apiClient.delete(`/off-requests/holidays/${encodeURIComponent(id)}`);
  return response.data?.data;
}
