import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { URL } from 'node:url'

const port = Number(process.env.API_PORT || 3001)
const defaultDate = '2025-03-18'
const slotDefinitions = [
  ['06:00', '06:00', '07:00'], ['07:00', '07:00', '08:00'], ['08:00', '08:00', '09:00'],
  ['09:00', '09:00', '10:00'], ['10:00', '10:00', '11:00'], ['11:00', '11:00', '12:00'],
  ['12:00', '12:00', '13:00'], ['13:00', '13:00', '14:00'], ['14:00', '14:00', '15:00'],
  ['15:00', '15:00', '16:00'], ['16:00', '16:00', '17:00'], ['17:00', '17:00', '18:00'],
]
const facilities = [
  { facility_id: 'badminton', name: 'Badminton Court 1', sport_type: 'Badminton', capacity: 4, is_active: true },
  { facility_id: 'tennis', name: 'Tennis Court A', sport_type: 'Tennis', capacity: 4, is_active: true },
  { facility_id: 'pool', name: 'Aquatic Centre', sport_type: 'Swimming', capacity: 24, is_active: true },
  { facility_id: 'gym', name: 'Performance Gym', sport_type: 'Fitness', capacity: 30, is_active: true },
]
const bookings = new Map()
const idempotency = new Map()
const waitlists = new Map()
const locks = new Map()
const accounts = new Map([['pawan@example.com', { user_id: 'pawan-sharma', name: 'Pawan Sharma', email: 'pawan@example.com', password: 'demo-password', preferences: { sport: 'Badminton', notifications: true } }]])
bookings.set(resourceKey('badminton', '11:00', defaultDate), { booking_id: 'seed-booking-11', facility_id: 'badminton', slot_id: '11:00', booking_date: defaultDate, user_id: 'campus-user', status: 'CONFIRMED', idempotency_key: 'seed-booking-11' })

function resourceKey(facilityId, slotId, date) { return `${facilityId}:${slotId}:${date}` }
function facility(id) { return facilities.find((item) => item.facility_id === id) }
function json(response, status, payload) { response.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, x-user-id', 'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS' }); response.end(JSON.stringify(payload)) }
function error(response, status, message, code = 'BAD_REQUEST') { json(response, status, { error: { code, message } }) }
async function body(request) { let raw = ''; for await (const chunk of request) raw += chunk; try { return JSON.parse(raw || '{}') } catch { return null } }
async function withLock(key, operation) { const previous = locks.get(key) || Promise.resolve(); let release; const current = new Promise((resolve) => { release = resolve }); const chain = previous.then(() => current); locks.set(key, chain); await previous; try { return await operation() } finally { release(); if (locks.get(key) === chain) locks.delete(key) } }
function activeBooking(key) { return bookings.get(key)?.status === 'CONFIRMED' ? bookings.get(key) : null }
function slotPayload(facilityId, date) { return slotDefinitions.map(([slotId, start, end]) => { const key = resourceKey(facilityId, slotId, date); const booking = activeBooking(key); const queue = [...waitlists.values()].filter((item) => item.key === key && item.status === 'WAITING').length; return { slot_id: slotId, start_time: start, end_time: end, status: booking ? 'booked' : queue ? 'waitlist' : 'available', occupancy: booking ? 1 : 0, waitlist_size: queue } }) }
function recommendations(facilityId, slotId) { const current = facility(facilityId); return facilities.filter((item) => item.facility_id !== facilityId).map((item, index) => { const sameSport = item.sport_type === current?.sport_type; const suitableCapacity = item.capacity >= (current?.capacity || 1); return { facility_id: item.facility_id, facility: item.name, slot_id: slotId, score: Number((0.9 - index * 0.1 + (sameSport ? 0.08 : 0) + (suitableCapacity ? 0.02 : 0)).toFixed(2)), reasons: [sameSport ? 'same sport' : `${item.sport_type} alternative`, suitableCapacity ? 'capacity match' : 'lower capacity', 'lower demand'] } }) }

async function route(request, response) {
  if (request.method === 'OPTIONS') return json(response, 204, {})
  const url = new URL(request.url, `http://${request.headers.host}`); const parts = url.pathname.split('/').filter(Boolean); const apiIndex = parts.indexOf('api')
  if (apiIndex === -1 || parts[apiIndex + 1] !== 'v1') return error(response, 404, 'Route not found', 'NOT_FOUND')
  const routeParts = parts.slice(apiIndex + 2)
  if (request.method === 'GET' && routeParts.length === 1 && routeParts[0] === 'health') return json(response, 200, { status: 'ok', service: 'reservesync-api', storage: 'in-memory', checked_at: new Date().toISOString() })
  if (request.method === 'GET' && routeParts.length === 1 && routeParts[0] === 'facilities') return json(response, 200, facilities)
  if (request.method === 'POST' && routeParts[0] === 'auth' && routeParts[1] === 'register') { const payload = await body(request); if (!payload?.name || !payload?.email || !payload?.password) return error(response, 400, 'name, email, and password are required'); const email = payload.email.toLowerCase(); if (accounts.has(email)) return error(response, 409, 'An account with this email already exists', 'ACCOUNT_EXISTS'); const account = { user_id: randomUUID(), name: payload.name, email, password: payload.password, preferences: { sport: 'Badminton', notifications: true } }; accounts.set(email, account); return json(response, 201, { user_id: account.user_id, name: account.name, email: account.email, preferences: account.preferences, token: `local-${account.user_id}` }) }
  if (request.method === 'POST' && routeParts[0] === 'auth' && routeParts[1] === 'login') { const payload = await body(request); const account = payload?.email && accounts.get(payload.email.toLowerCase()); if (!account || account.password !== payload.password) return error(response, 401, 'Invalid email or password', 'INVALID_CREDENTIALS'); return json(response, 200, { user_id: account.user_id, name: account.name, email: account.email, preferences: account.preferences, token: `local-${account.user_id}` }) }
  if (request.method === 'GET' && routeParts[0] === 'profile') { const account = accounts.get('pawan@example.com'); return json(response, 200, { user_id: account.user_id, name: account.name, email: account.email, preferences: account.preferences }) }
  if (request.method === 'PATCH' && routeParts[0] === 'profile') { const payload = await body(request); const account = accounts.get('pawan@example.com'); if (payload?.name) account.name = payload.name; if (payload?.preferences) account.preferences = { ...account.preferences, ...payload.preferences }; return json(response, 200, { user_id: account.user_id, name: account.name, email: account.email, preferences: account.preferences }) }
  if (request.method === 'GET' && routeParts[0] === 'facilities' && routeParts[2] === 'availability') { const item = facility(routeParts[1]); if (!item) return error(response, 404, 'Facility not found', 'FACILITY_NOT_FOUND'); return json(response, 200, { facility: item, date: url.searchParams.get('date') || defaultDate, slots: slotPayload(item.facility_id, url.searchParams.get('date') || defaultDate) }) }
  if (request.method === 'GET' && routeParts[0] === 'operations' && routeParts[1] === 'summary') return json(response, 200, { status: 'healthy', active_facilities: facilities.filter((item) => item.is_active).length, confirmed_bookings: [...bookings.values()].filter((item) => item.status === 'CONFIRMED').length, waiting_entries: [...waitlists.values()].filter((item) => item.status === 'WAITING').length, availability_feed: 'synced', checked_at: new Date().toISOString() })
  if (request.method === 'GET' && routeParts[0] === 'recommendations' && routeParts[1] === 'smart-allocation') return json(response, 200, { weights: { time_proximity: 0.5, demand_pressure: 0.3, facility_suitability: 0.2 }, suggestions: recommendations(url.searchParams.get('facility_id'), url.searchParams.get('slot_id')) })
  if (request.method === 'POST' && routeParts[0] === 'bookings') { const payload = await body(request); if (!payload || !payload.facility_id || !payload.slot_id || !payload.booking_date || !payload.user_id || !payload.idempotency_key) return error(response, 400, 'facility_id, slot_id, booking_date, user_id, and idempotency_key are required'); const item = facility(payload.facility_id); if (!item) return error(response, 404, 'Facility not found', 'FACILITY_NOT_FOUND'); if (!slotDefinitions.some((slot) => slot[0] === payload.slot_id)) return error(response, 404, 'Time slot not found', 'SLOT_NOT_FOUND'); if (idempotency.has(payload.idempotency_key)) return json(response, 200, idempotency.get(payload.idempotency_key)); const key = resourceKey(payload.facility_id, payload.slot_id, payload.booking_date); return withLock(key, async () => { if (idempotency.has(payload.idempotency_key)) return json(response, 200, idempotency.get(payload.idempotency_key)); if (activeBooking(key)) return json(response, 409, { error: { code: 'SLOT_UNAVAILABLE', message: 'That slot is already confirmed', alternatives: recommendations(payload.facility_id, payload.slot_id) } }); const booking = { booking_id: randomUUID(), ...payload, status: 'CONFIRMED', created_at: new Date().toISOString() }; bookings.set(key, booking); idempotency.set(payload.idempotency_key, booking); return json(response, 201, booking) }) }
  if (request.method === 'DELETE' && routeParts[0] === 'bookings' && routeParts[1]) { const booking = [...bookings.values()].find((item) => item.booking_id === routeParts[1] && item.status === 'CONFIRMED'); if (!booking) return error(response, 404, 'Active booking not found', 'BOOKING_NOT_FOUND'); booking.status = 'CANCELLED'; return json(response, 200, { booking, next_waitlist: [...waitlists.values()].find((item) => item.key === resourceKey(booking.facility_id, booking.slot_id, booking.booking_date) && item.status === 'WAITING') || null }) }
  if (request.method === 'POST' && routeParts[0] === 'waitlists') { const payload = await body(request); if (!payload?.facility_id || !payload?.slot_id || !payload?.booking_date || !payload?.user_id) return error(response, 400, 'facility_id, slot_id, booking_date, and user_id are required'); const key = resourceKey(payload.facility_id, payload.slot_id, payload.booking_date); if (activeBooking(key) === null) return error(response, 409, 'This slot is available; create a booking instead', 'SLOT_AVAILABLE'); const duplicate = [...waitlists.values()].find((item) => item.key === key && item.user_id === payload.user_id && item.status === 'WAITING'); if (duplicate) return json(response, 200, duplicate); const entry = { waitlist_id: randomUUID(), ...payload, key, queue_position: [...waitlists.values()].filter((item) => item.key === key && item.status === 'WAITING').length + 1, status: 'WAITING', created_at: new Date().toISOString() }; waitlists.set(entry.waitlist_id, entry); return json(response, 201, entry) }
  return error(response, 404, 'Route not found', 'NOT_FOUND')
}

createServer((request, response) => route(request, response).catch(() => error(response, 500, 'Unexpected server error', 'INTERNAL_ERROR'))).listen(port, () => console.log(`ReserveSync API listening on http://127.0.0.1:${port}`))
