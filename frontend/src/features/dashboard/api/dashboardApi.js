import apiClient from '../../../services/apiClient.js';

export async function getDashboardSummaryApi() {
  const response = await apiClient.get('/dashboard/summary');
  return response.data?.data;
}

export async function approveDashboardTaskApi(taskId) {
  const response = await apiClient.post(
    `/dashboard/tasks/${encodeURIComponent(taskId)}/approve`
  );
  return response.data?.data;
}

export async function getDashboardNotificationsApi() {
  const response = await apiClient.get('/dashboard/notifications');
  return response.data?.data;
}
