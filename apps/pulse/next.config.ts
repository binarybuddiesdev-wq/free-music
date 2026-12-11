// Some server dependencies expect a browser-style `self`
if (typeof (globalThis as unknown as { self?: unknown }).self === 'undefined') {
  ;(globalThis as unknown as { self: unknown }).self = globalThis
}

import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // youtubei.js is loaded by Node at runtime; bundling it breaks its dynamic requires
  serverExternalPackages: ['youtubei.js'],
  images: { unoptimized: true },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ]
  },
}

export default nextConfig
