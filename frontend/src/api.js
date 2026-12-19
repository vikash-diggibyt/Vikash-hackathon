const BASE = ''

async function request(path, options = {}, role) {
  const headers = { ...(options.headers || {}) }
  if (role) headers['X-Role'] = role
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
  }
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
  })
  const contentType = res.headers.get('content-type') || ''
  let data = null
  if (contentType.includes('application/json')) {
    data = await res.json()
  } else {
    data = await res.text()
  }
  if (!res.ok) {
    const message =
      (data && typeof data === 'object' && (data.detail || data.message)) ||
      `Request failed (${res.status})`
    const err = new Error(message)
    err.status = res.status
    throw err
  }
  return data
}

export const api = {
  getAuthMe: () => request('/api/auth/me'),
  getMeta: () => request('/api/meta'),
  previewExtract: (rawText) =>
    request('/api/extract/preview', {
      method: 'POST',
      body: JSON.stringify({ raw_text: rawText }),
    }),
  uploadDocument: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request('/api/extract/upload', {
      method: 'POST',
      body: form,
    })
  },
  submitCase: (role, rawText, storeId = null) =>
    request(
      '/api/cases',
      {
        method: 'POST',
        body: JSON.stringify({ raw_text: rawText, store_id: storeId }),
      },
      role
    ),
  listCases: (role) => request('/api/cases', {}, role),
  getCase: (role, requestId) => request(`/api/cases/${encodeURIComponent(requestId)}`, {}, role),
  decideCase: (role, requestId, decision, note) =>
    request(
      `/api/cases/${encodeURIComponent(requestId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, note }),
      },
      role
    ),
  getDashboard: (role) => request('/api/dashboard', {}, role),
  listOrders: () => request('/api/reference/orders'),
  listPolicies: () => request('/api/reference/policies'),
  listAudit: (role, requestId = null) => {
    const q = requestId ? `?request_id=${encodeURIComponent(requestId)}` : ''
    return request(`/api/audit${q}`, {}, role)
  },
  auditCsvUrl: (requestId) => `/api/cases/${encodeURIComponent(requestId)}/audit.csv`,
}
