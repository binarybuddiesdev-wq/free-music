/**
 * Module resolution hooks for `node --test`, so unit tests can import the REAL app modules
 * (stores, helpers) instead of re-implementing their logic:
 *   - the `@/` path alias from tsconfig.json
 *   - extensionless relative imports between TypeScript files (`./utils` -> `./utils.ts`)
 */
import { existsSync, statSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = new URL('../', import.meta.url)
const EXTENSIONS = ['.ts', '.tsx', '/index.ts', '/index.tsx']

function isFile(path) {
  return existsSync(path) && statSync(path).isFile()
}

function withExtension(basePath) {
  if (isFile(basePath)) return basePath
  for (const ext of EXTENSIONS) {
    if (isFile(basePath + ext)) return basePath + ext
  }
  return null
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const found = withExtension(fileURLToPath(new URL(specifier.slice(2), ROOT)))
    if (found) return nextResolve(pathToFileURL(found).href, context)
  } else if (
    (specifier.startsWith('./') || specifier.startsWith('../')) &&
    context.parentURL &&
    /\.tsx?$/.test(context.parentURL)
  ) {
    const found = withExtension(fileURLToPath(new URL(specifier, context.parentURL)))
    if (found) return nextResolve(pathToFileURL(found).href, context)
  }
  return nextResolve(specifier, context)
}
