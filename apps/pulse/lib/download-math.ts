/** Total size from a `Content-Range: bytes 0-1048575/3456789` header, or null when unknown. */
export function totalFromContentRange(header: string | null): number | null {
  const m = header ? /^bytes \d+-\d+\/(\d+)$/.exec(header.trim()) : null
  if (!m) return null
  const total = Number(m[1])
  return Number.isSafeInteger(total) && total > 0 ? total : null
}

/** Inclusive byte ranges of at most `chunk` bytes covering `total`. */
export function chunkRanges(total: number, chunk: number): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (let start = 0; start < total; start += chunk) out.push([start, Math.min(total, start + chunk) - 1])
  return out
}

/** "3.4 MB", "820 KB". */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${Math.max(0, Math.round(bytes / 1024))} KB`
}
