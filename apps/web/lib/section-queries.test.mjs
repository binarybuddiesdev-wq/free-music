import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getSectionQuery, isKnownSection, SECTION_LANGUAGES } from './section-queries.ts'

test('template sections fill in the language and year', () => {
  assert.equal(getSectionQuery('quick-picks', 'telugu', 2026), 'telugu hits 2026')
  assert.equal(getSectionQuery('new-releases', 'tamil', 2026), 'new tamil 2026')
  assert.equal(getSectionQuery('trending', 'kannada', 2026), 'kannada trending')
})

test('a null year drops the year from the phrase', () => {
  assert.equal(getSectionQuery('quick-picks', 'telugu', null), 'telugu hits')
  assert.equal(getSectionQuery('new-releases', 'hindi', null), 'new hindi')
})

test('per-language overrides win over the template', () => {
  assert.equal(getSectionQuery('top-charts', 'english', 2026), 'global chart')
  assert.equal(getSectionQuery('quick-picks', 'urdu', 2026), 'urdu hits')
  assert.equal(getSectionQuery('classics', 'tamil', 2026), 'ilaiyaraaja classic')
})

test('an unsupported language reuses the Hindi phrase; an unknown section searches the language', () => {
  assert.equal(getSectionQuery('trending', 'klingon', 2026), 'hindi trending')
  assert.equal(getSectionQuery('nope', 'telugu', 2026), 'telugu')
  assert.equal(isKnownSection('trending'), true)
  assert.equal(isKnownSection('__proto__'), false)
})

test('every section resolves to a non-empty phrase for every supported language', () => {
  for (const id of ['listen-again', 'quick-picks', 'new-releases', 'trending', 'top-charts', 'classics', 'mass-hits', 'romance', 'throwback', 'fresh-hits', 'devotional', 'sad-songs', 'workout', 'chill', 'party']) {
    for (const lang of SECTION_LANGUAGES) {
      const q = getSectionQuery(id, lang, 2026)
      assert.ok(q.length > 0 && !q.includes('{'), `${id}/${lang}: "${q}"`)
    }
  }
})
