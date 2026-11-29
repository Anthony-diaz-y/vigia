import type { NextConfig } from 'next'

const apiUrl = process.env.VIGIA_API_URL ?? 'http://localhost:3001'

// Cabeceras de seguridad para todas las páginas: sin iframes ajenos ni detección de tipo
const SECURITY_HEADERS = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]

const nextConfig: NextConfig = {
  // Reenvía /api a la API cuando el navegador usa rutas relativas (desarrollo sin NEXT_PUBLIC_API_URL)
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }]
  },
  // Aplica las cabeceras de seguridad a todas las rutas de la web
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }]
  },
}

export default nextConfig
