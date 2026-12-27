// What this browser tab remembers about the customer's own orders. It is kept in memory
// too, because some browsers block storage. Forgotten when the tab closes.
const memory = {}
const read = (key) => {
  try { return JSON.parse(sessionStorage.getItem(key)) ?? memory[key] ?? null } catch { return memory[key] ?? null }
}
const write = (key, value) => {
  memory[key] = value
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value))
    else sessionStorage.removeItem(key)
  } catch { /* storage is blocked */ }
}

// The last order that was placed, so its page can be refreshed.
export const lastOrder = () => read('cosmicz-last-order')
export const rememberOrder = (reference, phone) => write('cosmicz-last-order', { reference, phone })

// An order that was sent, but whose answer has not arrived: { reference, phone, bag }.
export const unanswered = () => read('cosmicz-unanswered')
export const setUnanswered = (order) => write('cosmicz-unanswered', order)

// Only kept if the customer ticks the box, and only on their own device.
const DETAILS = 'cosmicz-details'
export function savedDetails() {
  try { return JSON.parse(localStorage.getItem(DETAILS)) } catch { return null }
}
export function saveDetails(details) {
  try {
    if (details) localStorage.setItem(DETAILS, JSON.stringify(details))
    else localStorage.removeItem(DETAILS)
  } catch { /* storage is blocked */ }
}

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const newReference = () =>
  'CZ-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => LETTERS[n % LETTERS.length]).join('')

// Answers the order, or null if there is none with this number and phone.
export async function findOrder(reference, phone) {
  const response = await fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ reference, phone }) })
  if (response.ok) return response.json()
  if (response.status === 404) return null
  throw new Error(`Order lookup answered ${response.status}`)
}
