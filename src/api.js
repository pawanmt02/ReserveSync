const API_BASE = 'http://127.0.0.1:3001/api/v1'

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, { headers: { 'content-type': 'application/json', ...(options.headers || {}) }, ...options })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error?.message || 'API request failed')
  return data
}

export const api = {
  health: () => request('/health'),
  facilities: () => request('/facilities'),
  availability: (facilityId, date) => request(`/facilities/${facilityId}/availability?date=${encodeURIComponent(date)}`),
  recommendations: (facilityId, slotId, date) => request(`/recommendations/smart-allocation?facility_id=${encodeURIComponent(facilityId)}&slot_id=${encodeURIComponent(slotId)}&date=${encodeURIComponent(date)}`),
  operations: () => request('/operations/summary'),
  book: (payload) => request('/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  cancel: (bookingId) => request(`/bookings/${bookingId}`, { method: 'DELETE' }),
  waitlist: (payload) => request('/waitlists', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  profile: () => request('/profile'),
  updateProfile: (payload) => request('/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
}
