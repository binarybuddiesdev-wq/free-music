/**
 * Runs a state change inside a View Transition when the browser supports it, so shared elements
 * (the artwork) morph between the two states. Falls back to a plain update.
 *
 * Pure module: the document and the synchronous flush are injected (unit-tested with node --test).
 */
interface TransitionDocument {
  startViewTransition?: (update: () => void) => unknown
}

export function withViewTransition(
  update: () => void,
  doc: TransitionDocument | undefined,
  flush: (fn: () => void) => void = (fn) => fn(),
  reducedMotion = false
): void {
  if (reducedMotion || !doc || typeof doc.startViewTransition !== 'function') {
    update()
    return
  }
  // The DOM must reflect the new state when the callback returns, hence the synchronous flush
  doc.startViewTransition(() => flush(update))
}
