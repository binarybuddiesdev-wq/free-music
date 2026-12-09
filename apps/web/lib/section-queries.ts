/**
 * Search phrases behind the curated home sections, one per section and language.
 * A section has a default `template` (`{lang}` = language name) plus per-language `overrides` for the
 * phrases that read better differently. Adding a language or a section is a data change here only.
 *
 * Pure module: no imports (unit-tested with node --test).
 */
export const SECTION_LANGUAGES = [
  'telugu', 'hindi', 'tamil', 'kannada', 'malayalam', 'punjabi', 'marathi',
  'bengali', 'gujarati', 'odia', 'assamese', 'urdu', 'bhojpuri', 'english',
] as const

interface SectionSpec {
  template?: string
  overrides: Record<string, string>
}

const SECTIONS: Record<string, SectionSpec> = {
  'listen-again': { template: '{lang} popular', overrides: {} },
  'quick-picks': { template: '{lang} hits {year}', overrides: { assamese: 'assamese hits', urdu: 'urdu hits', bhojpuri: 'bhojpuri hits' } },
  'new-releases': { template: 'new {lang} {year}', overrides: { assamese: 'new assamese', urdu: 'new urdu', bhojpuri: 'new bhojpuri' } },
  'trending': { template: '{lang} trending', overrides: {} },
  'top-charts': { template: '{lang} chart', overrides: { english: 'global chart' } },
  'classics': { overrides: { telugu: 'ghantasala spb telugu classic', hindi: 'mukesh lata classic hindi', tamil: 'ilaiyaraaja classic', kannada: 'rajkumar classic kannada', malayalam: 'yesudas classic', punjabi: 'punjabi classic', marathi: 'lata classic marathi', bengali: 'hemanta classic', gujarati: 'classic gujarati', odia: 'classic odia', assamese: 'bhupen hazarika', urdu: 'nusrat classic', bhojpuri: 'classic bhojpuri', english: 'classic rock' } },
  'mass-hits': { template: '{lang} mass', overrides: { hindi: 'hindi party', malayalam: 'malayalam hit', punjabi: 'punjabi bhangra', bengali: 'bengali dance', gujarati: 'gujarati garba', assamese: 'assamese dance', urdu: 'urdu qawwali', english: 'english party hits' } },
  'romance': { template: '{lang} romantic', overrides: { telugu: 'telugu love melody', tamil: 'tamil melody love', kannada: 'kannada love', malayalam: 'malayalam melody', punjabi: 'punjabi love', urdu: 'urdu romantic ghazal', english: 'english love songs' } },
  'throwback': { template: '{lang} old hits', overrides: { telugu: 'telugu 90s classic', hindi: 'bollywood 90s retro', tamil: 'tamil 90s classic', assamese: 'assamese old songs', urdu: 'urdu old songs', english: '90s hits' } },
  'fresh-hits': { template: 'latest {lang} song', overrides: { odia: 'latest odia', assamese: 'latest assamese', urdu: 'latest urdu', bhojpuri: 'latest bhojpuri' } },
  'devotional': { template: '{lang} devotional', overrides: { telugu: 'telugu devotional songs', hindi: 'hindi bhajan', marathi: 'marathi bhajan', gujarati: 'gujarati bhajan', assamese: 'assamese borgeet', urdu: 'urdu naat qawwali', bhojpuri: 'bhojpuri bhajan', english: 'gospel songs' } },
  'sad-songs': { template: '{lang} sad songs', overrides: { tamil: 'tamil sad melody', gujarati: 'gujarati sad', odia: 'odia sad', assamese: 'assamese sad', urdu: 'urdu sad ghazal', bhojpuri: 'bhojpuri sad' } },
  'workout': { overrides: { telugu: 'telugu gym workout high energy mass', hindi: 'hindi gym workout motivation', tamil: 'tamil energetic workout', kannada: 'kannada energetic mass', malayalam: 'malayalam fast beats', punjabi: 'punjabi workout bhangra', marathi: 'marathi energetic', bengali: 'bengali dance', gujarati: 'gujarati garba fast', odia: 'odia energetic', assamese: 'assamese dance', urdu: 'urdu fast beats', bhojpuri: 'bhojpuri high energy', english: 'workout gym cardio beats' } },
  'chill': { template: '{lang} acoustic', overrides: { telugu: 'telugu chill acoustic calm', hindi: 'hindi lofi acoustic calm', tamil: 'tamil acoustic melody', kannada: 'kannada acoustic melody', malayalam: 'malayalam chill acoustic', punjabi: 'punjabi acoustic slow', urdu: 'urdu slow ghazal', bhojpuri: 'bhojpuri soft melody', english: 'chill lofi acoustic relax' } },
  'party': { template: '{lang} party dance', overrides: { telugu: 'telugu party dance dj', hindi: 'bollywood party dance club', tamil: 'tamil party kuthu dance', malayalam: 'malayalam party songs', punjabi: 'punjabi party dance club', marathi: 'marathi party dj', gujarati: 'gujarati garba party', urdu: 'urdu party qawwali', bhojpuri: 'bhojpuri dj party', english: 'dance club party hits' } },
}

const FALLBACK_LANGUAGE = 'hindi'

function resolve(spec: SectionSpec, language: string): string | undefined {
  const override = spec.overrides[language]
  if (override !== undefined) return override
  if (spec.template && (SECTION_LANGUAGES as readonly string[]).includes(language)) {
    return spec.template.split('{lang}').join(language)
  }
  return undefined
}

export function isKnownSection(sectionId: string): boolean {
  return Object.prototype.hasOwnProperty.call(SECTIONS, sectionId)
}

/** The search phrase of a section for a language; `year` null drops the year from templates that use one. */
export function getSectionQuery(sectionId: string, language: string, year: number | null): string {
  if (!isKnownSection(sectionId)) return language
  const spec = SECTIONS[sectionId]
  // Languages without a phrase of their own reuse the Hindi one, as the catalog is broadest there
  const template = resolve(spec, language) ?? resolve(spec, FALLBACK_LANGUAGE) ?? language
  return template.replace(' {year}', year === null ? '' : ` ${year}`).trim()
}
