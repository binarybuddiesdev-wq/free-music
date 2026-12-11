/**
 * Request facts the API guards depend on. Kept free of framework imports so they can be unit-tested.
 */

/**
 * The client address from an `X-Forwarded-For` value. Every proxy appends the peer it saw, so the right-most entry is
 * the one our own proxy vouches for; the left-most entries are whatever the client chose to claim.
 */
export function clientIp(forwardedFor: string | null): string {
  const hops = (forwardedFor ?? '').split(',').map((h) => h.trim()).filter(Boolean)
  return hops.length ? hops[hops.length - 1].slice(0, 64) : 'local'
}

/** Browsers label every request with where it came from; refuse the ones other sites make on a visitor's behalf. */
export function isCrossSite(secFetchSite: string | null): boolean {
  return secFetchSite === 'cross-site' || secFetchSite === 'same-site'
}
