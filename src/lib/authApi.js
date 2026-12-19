export async function request(path, { method = 'POST', body, query } = {}) {
  const url = query ? `${path}?${new URLSearchParams(query)}` : path;
  const response = await fetch(url, {
    method,
    credentials: 'include',
    headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  let data = {};
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) {
    const error = new Error(data.message || 'Request failed.');
    error.status = response.status;
    error.fields = data.fields || {};
    throw error;
  }
  return data;
}

export const authApi = {
  login: (email, password, portal) => request('/api/auth/login', { body: { email, password, portal } }),
  me: () => request('/api/auth/me', { method: 'GET' }),
  logout: () => request('/api/auth/logout'),
  forgotPassword: (email) => request('/api/auth/forgot-password', { body: { email } }),
  validateReset: (token) => request('/api/auth/reset-password', { method: 'GET', query: { token } }),
  resetPassword: (token, password, confirm) => request('/api/auth/reset-password', { body: { token, password, confirmPassword: confirm } }),
  changePassword: (current, next, confirm) => request('/api/auth/change-password', { body: { current, next, confirm } }),
  createTeacher: (body) => request('/api/admin/teachers', { body }),
  createStudent: (body) => request('/api/admin/students', { body })
};
