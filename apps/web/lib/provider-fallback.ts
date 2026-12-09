/**
 * Combines several providers (anything with the same async methods) into one: each call goes to the
 * first provider and moves on to the next only when that one THROWS. A genuine empty result is an
 * answer, not a failure, and is returned as is. If every provider throws, the first error surfaces.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
type AsyncMethod = (...args: never[]) => Promise<unknown>

export function withFallback<T extends object>(providers: readonly T[]): T {
  if (providers.length === 0) throw new Error('withFallback needs at least one provider')
  const [primary] = providers

  return new Proxy(primary, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver)
      if (typeof value !== 'function') return value
      return async (...args: unknown[]) => {
        let firstError: unknown
        let failed = false
        for (const provider of providers) {
          const method = (provider as Record<PropertyKey, unknown>)[prop]
          if (typeof method !== 'function') continue
          try {
            return await (method as AsyncMethod).apply(provider, args as never[])
          } catch (err) {
            if (!failed) {
              failed = true
              firstError = err
            }
          }
        }
        throw firstError
      }
    },
  })
}
