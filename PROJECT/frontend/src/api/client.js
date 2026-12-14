const API_BASE = import.meta.env.VITE_API_URL || '/api'

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
    },
  })

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return data
}

export const api = {
  getSummary: ({ k = 1.0, m = 6, n = 10 } = {}) =>
    request(`/summary?k=${encodeURIComponent(k)}&m=${encodeURIComponent(m)}&n=${encodeURIComponent(n)}`),

  getReadings: ({ limit = 50, offset = 0, search = '', level = 'all', source = 'all', order = 'desc' } = {}) =>
    request(
      `/readings?limit=${encodeURIComponent(limit)}&offset=${encodeURIComponent(offset)}&search=${encodeURIComponent(search)}&level=${encodeURIComponent(level)}&source=${encodeURIComponent(source)}&order=${encodeURIComponent(order)}`
    ),

  addReading: (payload) =>
    request('/readings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  uploadCsv: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return request('/upload-csv', {
      method: 'POST',
      body: formData,
    })
  },

  resetDataset: () =>
    request('/reset', {
      method: 'POST',
    }),

  getHourly: (k = 1.0) => request(`/hourly?k=${encodeURIComponent(k)}`),
  getPmf: () => request('/pmf'),
  getMoments: () => request('/moments'),
  getMgf: () => request('/mgf'),
  getReliability: (k = 1.0) => request(`/reliability?k=${encodeURIComponent(k)}`),
  getChernoff: () => request('/chernoff'),
  getAlerts: (k = 1.0, limit = 25) =>
    request(`/alerts?k=${encodeURIComponent(k)}&limit=${encodeURIComponent(limit)}`),
  getHeatmap: () => request('/heatmap'),

  optimizeRedundancy: ({ m = 6, target = 0.99, p = '' } = {}) =>
    request(
      `/optimize/redundancy?m=${encodeURIComponent(m)}&target=${encodeURIComponent(target)}${p !== '' && p !== null ? `&p=${encodeURIComponent(p)}` : ''}`
    ),

  optimizePower: ({ m = 8, n = 10, target = 0.95, power = 0.65 } = {}) =>
    request(
      `/optimize/power?m=${encodeURIComponent(m)}&n=${encodeURIComponent(n)}&target=${encodeURIComponent(target)}&power=${encodeURIComponent(power)}`
    ),

  getReport: ({ k = 1.0, m = 6, target = 0.99 } = {}) =>
    request(`/report?k=${encodeURIComponent(k)}&m=${encodeURIComponent(m)}&target=${encodeURIComponent(target)}`),
}
