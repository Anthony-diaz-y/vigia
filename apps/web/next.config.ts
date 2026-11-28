import { resolve } from 'node:path'

import type { NextConfig } from 'next'

const apiUrl = process.env.VIGIA_API_URL ?? 'http://localhost:3001'

const nextConfig: NextConfig = {
  // Salida autónoma para la imagen Docker; no afecta a dev, build ni start
  output: 'standalone',
  // Raíz del monorepo para que el trazado incluya los paquetes internos
  outputFileTracingRoot: resolve(process.cwd(), '../..'),
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }]
  },
}

export default nextConfig
