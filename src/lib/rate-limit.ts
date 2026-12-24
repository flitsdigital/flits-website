/**
 * At most `limit` hits per key in `windowMs`: true when this hit is allowed.
 * shortcut: the store lives in one function instance's memory, so the limit counts per instance and resets on a cold
 * start. Enough against one bot hammering the form; move to Vercel Firewall rate limiting if abuse gets real.
 */
export function allowHit(store: Map<string, number[]>, key: string, now: number, { limit = 5, windowMs = 10 * 60_000 } = {}) {
  const recent = (store.get(key) ?? []).filter((t) => now - t < windowMs);
  if (store.size > 5000) for (const [k, v] of store) if (v.every((t) => now - t >= windowMs)) store.delete(k); // keep memory bounded
  if (recent.length >= limit) {
    store.set(key, recent);
    return false;
  }
  store.set(key, [...recent, now]);
  return true;
}
