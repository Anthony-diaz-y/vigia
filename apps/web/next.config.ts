import type { NextConfig } from 'next'

const apiUrl = process.env.VIGIA_API_URL ?? 'http://localhost:3001'

const nextConfig: NextConfig = {
  // Solo para desarrollo: sin NEXT_PUBLIC_API_URL el navegador pide /api y Next lo reenvía a la API local
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }]
  },
}

export default nextConfig
