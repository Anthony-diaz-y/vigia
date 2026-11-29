import axios from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'

import { resolveApiBaseUrl } from './base-url'
import { clearSession, getSession } from './session'

// Parámetros de consulta aceptados por la API
export type QueryParams = Record<string, string | number | undefined>

// Error de la API con el código HTTP y el detalle devuelto por el servidor
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, detail: string) {
    super(detail || `El servidor respondió con un error (${status}).`)
    this.name = 'ApiError'
    this.status = status
  }
}

// Next solo inyecta NEXT_PUBLIC_API_URL si se lee con este nombre literal
const client = axios.create({ baseURL: resolveApiBaseUrl(process.env.NEXT_PUBLIC_API_URL) })

const LOGIN_URL = '/api/auth/login'

// Esperas entre reintentos mientras la API gratuita despierta (Render tarda cerca de un minuto)
const RETRY_DELAYS_MS = [3_000, 8_000, 15_000, 30_000]
const WAKING_STATUSES = new Set([502, 503, 504])

type RetryConfig = InternalAxiosRequestConfig & { retryCount?: number }

// Indica si el error parece la API dormida o arrancando y se puede reintentar
function isWakingError(error: AxiosError): boolean {
  const status = error.response?.status
  return status === undefined ? error.code !== 'ERR_CANCELED' : WAKING_STATUSES.has(status)
}

// Adjunta la sesión del usuario a cada petición
client.interceptors.request.use((config) => {
  const session = getSession()
  if (session) {
    config.headers.set('Authorization', `Bearer ${session.token}`)
  }
  return config
})

// Convierte las respuestas de error en ApiError con el detalle del backend
client.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryConfig | undefined
    const attempt = config?.retryCount ?? 0
    if (config && isWakingError(error) && attempt < RETRY_DELAYS_MS.length) {
      config.retryCount = attempt + 1
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]))
      return client.request(config)
    }
    const status = error.response?.status
    if (!status) {
      return Promise.reject(error)
    }
    if (status === 401 && error.config?.url !== LOGIN_URL) {
      clearSession()
    }
    return Promise.reject(new ApiError(status, detailFrom(error.response?.data) ?? error.message))
  },
)

// Extrae el mensaje de error del cuerpo devuelto por la API
function detailFrom(data: unknown): string | null {
  if (typeof data === 'string') {
    return data
  }
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail
    if (typeof detail === 'string') {
      return detail
    }
    if (detail) {
      return JSON.stringify(detail)
    }
  }
  return null
}

// Parámetros para filtrar por archivo (o todos si no hay uno) y por el indicador elegido
export function uploadScope(uploadId: number | null, indicator: string | null = null): QueryParams {
  return { upload_id: uploadId ?? undefined, indicator: indicator ?? undefined }
}

// Petición GET tipada
export async function apiGet<T>(url: string, params?: QueryParams): Promise<T> {
  const { data } = await client.get<T>(url, { params })
  return data
}

// Petición POST tipada; acepta un formulario o un objeto que se envía como JSON
export async function apiPost<T>(url: string, body: FormData | object): Promise<T> {
  const { data } = await client.post<T>(url, body)
  return data
}

// Petición DELETE tipada
export async function apiDelete<T>(url: string): Promise<T> {
  const { data } = await client.delete<T>(url)
  return data
}
