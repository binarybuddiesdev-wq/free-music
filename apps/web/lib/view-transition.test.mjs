import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withViewTransition } from './view-transition.ts'

test('uses the View Transition API and flushes synchronously inside it', () => {
  const order = []
  const doc = { startViewTransition: (cb) => { order.push('start'); cb() } }
  withViewTransition(() => order.push('update'), doc, (fn) => { order.push('flush'); fn() })
  assert.deepEqual(order, ['start', 'flush', 'update'])
})

test('falls back to a plain update without support or when motion is reduced', () => {
  let n = 0
  withViewTransition(() => n++, undefined)
  withViewTransition(() => n++, {})
  withViewTransition(() => n++, { startViewTransition: () => { throw new Error('should not run') } }, undefined, true)
  assert.equal(n, 3)
})
