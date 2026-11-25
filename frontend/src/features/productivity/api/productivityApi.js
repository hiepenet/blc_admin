import apiClient from '../../../services/apiClient.js';

export function formatOffDays(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '0';
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(1)));
}

export async function getProductivityLeaderboardApi(params = {}) {
  const cleanParams = {};
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      cleanParams[key] = String(value).trim();
    }
  }

  const response = await apiClient.get('/productivity', { params: cleanParams });
  return response.data?.data;
}
