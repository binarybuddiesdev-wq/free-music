import test from 'node:test'
import assert from 'node:assert/strict'
import { onEnterSpace } from './utils.ts'

const keyEvent = (key, target, currentTarget) => {
  let prevented = false
  return { key, target, currentTarget, preventDefault: () => { prevented = true }, get prevented() { return prevented } }
}

test('Enter and Space on the row itself activate it', () => {
  const row = {}
  for (const key of ['Enter', ' ']) {
    let calls = 0
    const e = keyEvent(key, row, row)
    onEnterSpace(e, () => calls++)
    assert.equal(calls, 1)
    assert.ok(e.prevented)
  }
})

test('keys bubbling from a nested control do not trigger the row action', () => {
  const row = {}
  const button = {}
  let calls = 0
  const e = keyEvent('Enter', button, row)
  onEnterSpace(e, () => calls++)
  assert.equal(calls, 0)
  assert.equal(e.prevented, false)
})

test('other keys are ignored', () => {
  const row = {}
  let calls = 0
  onEnterSpace(keyEvent('a', row, row), () => calls++)
  assert.equal(calls, 0)
})
