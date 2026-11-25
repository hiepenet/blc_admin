import apiClient from '../../../services/apiClient.js';

export async function getCustomersApi(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ''
    )
  );

  const response = await apiClient.get('/customers', { params: cleanParams });
  return {
    items: response.data.data.items,
    meta: response.data.meta,
  };
}

export async function getCustomerByBankAccountApi(bankAccount) {
  const response = await apiClient.get(`/customers/${encodeURIComponent(bankAccount)}`);
  return response.data.data.customer;
}

export async function createCustomerApi(payload) {
  const response = await apiClient.post('/customers', payload);
  return response.data.data;
}

export async function updateCustomerApi(bankAccount, payload) {
  const response = await apiClient.put(
    `/customers/${encodeURIComponent(bankAccount)}`,
    payload
  );
  return response.data.data;
}

export async function getCustomerSalesOptionsApi() {
  const response = await apiClient.get('/customers/options/sales');
  return response.data.data.items;
}

export async function getVietQRBanksApi() {
  const response = await apiClient.get('/customers/options/banks');
  return response.data.data.items;
}
