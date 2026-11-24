import apiClient from '../../../services/apiClient.js';

export async function getIssuesApi(params = {}) {
  const normalized = { ...params };
  if (normalized.mine === true || normalized.mine === 'true') {
    normalized.mine = 'true';
  } else {
    delete normalized.mine;
  }

  if (!normalized.statusGroup || normalized.statusGroup === 'all') {
    delete normalized.statusGroup;
  }

  if (!normalized.systemGroup || normalized.systemGroup === 'all') {
    delete normalized.systemGroup;
  }

  const cleanParams = Object.fromEntries(
    Object.entries(normalized).filter(
      ([, value]) => value !== undefined && value !== null && value !== ''
    )
  );

  const response = await apiClient.get('/issues', { params: cleanParams });
  return {
    items: response.data?.data?.items || [],
    meta: response.data?.meta || {},
  };
}

export async function getIssueByIdApi(id) {
  const response = await apiClient.get(`/issues/${encodeURIComponent(id)}`);
  return response.data?.data?.issue ?? response.data?.data ?? null;
}

export async function createIssueApi(payload, { mine = false } = {}) {
  const config = mine ? { params: { mine: 'true' } } : undefined;
  const response = await apiClient.post('/issues', payload, config);
  return {
    issue: response.data?.data?.issue ?? response.data?.data ?? null,
    statusCounts: response.data?.meta?.statusCounts || null,
    monthlySystemCounts: response.data?.meta?.monthlySystemCounts || null,
  };
}

export async function updateIssueApi(id, payload, { mine = false } = {}) {
  const config = mine ? { params: { mine: 'true' } } : undefined;
  const response = await apiClient.put(`/issues/${encodeURIComponent(id)}`, payload, config);
  return {
    issue: response.data?.data?.issue ?? response.data?.data ?? null,
    statusCounts: response.data?.meta?.statusCounts || null,
    monthlySystemCounts: response.data?.meta?.monthlySystemCounts || null,
  };
}

export async function deleteIssueApi(id, { mine = false } = {}) {
  const config = mine ? { params: { mine: 'true' } } : undefined;
  const response = await apiClient.delete(`/issues/${encodeURIComponent(id)}`, config);
  return {
    ...(response.data?.data || {}),
    statusCounts: response.data?.meta?.statusCounts || null,
    monthlySystemCounts: response.data?.meta?.monthlySystemCounts || null,
  };
}

export async function uploadIssueImagesApi(files) {
  const formData = new FormData();
  const list = Array.isArray(files) ? files : Array.from(files || []);
  for (const file of list) {
    formData.append('images', file);
  }

  const response = await apiClient.post('/issues/uploads', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

  return response.data?.data?.urls || [];
}
