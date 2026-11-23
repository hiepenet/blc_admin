import apiClient from '../../../services/apiClient.js';

export async function getTasksApi(params = {}) {
  const normalized = { ...params };
  if (normalized.mine === true || normalized.mine === 'true') {
    normalized.mine = 'true';
  } else {
    delete normalized.mine;
  }

  const cleanParams = Object.fromEntries(
    Object.entries(normalized).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );

  const response = await apiClient.get('/tasks', { params: cleanParams });
  return {
    items: response.data.data.items,
    meta: response.data.meta,
  };
}

export async function getTaskTypesApi() {
  const response = await apiClient.get('/tasks/options/types');
  return response.data.data.items;
}

export async function getTaskEmployeesApi() {
  const response = await apiClient.get('/tasks/options/employees');
  return response.data.data.items;
}

export async function getTaskByIdApi(id) {
  const response = await apiClient.get(`/tasks/${encodeURIComponent(id)}`);
  return response.data.data.task;
}

export async function createTaskApi(payload, { mine = false } = {}) {
  const config = mine ? { params: { mine: 'true' } } : undefined;
  const response = await apiClient.post('/tasks', payload, config);
  return {
    task: response.data?.data?.task ?? response.data?.data ?? null,
    counts: response.data?.meta?.counts || null,
  };
}

export async function updateTaskApi(id, payload, { mine = false } = {}) {
  const config = mine ? { params: { mine: 'true' } } : undefined;
  const response = await apiClient.put(`/tasks/${encodeURIComponent(id)}`, payload, config);
  return {
    task: response.data?.data?.task ?? response.data?.data ?? null,
    counts: response.data?.meta?.counts || null,
  };
}

export async function deleteTaskApi(id, { mine = false } = {}) {
  const config = mine ? { params: { mine: 'true' } } : undefined;
  const response = await apiClient.delete(`/tasks/${encodeURIComponent(id)}`, config);
  return {
    ...(response.data?.data || {}),
    counts: response.data?.meta?.counts || null,
  };
}
