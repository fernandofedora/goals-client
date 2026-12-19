/**
 * Idempotency keys for creates. On a slow connection a request can fail on
 * the client after the server already saved it; resending the same key makes
 * the server return what the first attempt saved instead of saving it twice.
 * Keep one key per form until the save succeeds.
 */
export function newRequestKey() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // randomUUID only exists in secure contexts (not on a plain-http LAN IP).
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Long enough for a cold start, short enough not to leave "Saving…" hanging. */
export const SAVE_TIMEOUT_MS = 20000;

/**
 * True when the request may still have been saved: no response at all
 * (timeout, dropped connection) or a gateway error from the proxy.
 */
export const outcomeUnknown = (err) =>
  !err?.response || [502, 503, 504].includes(err.response.status);
