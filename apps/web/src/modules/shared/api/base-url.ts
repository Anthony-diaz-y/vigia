// Calcula la base de las peticiones: la URL directa de la API sin barra final, o vacío para usar /api relativo
export function resolveApiBaseUrl(raw: string | undefined): string {
  return (raw ?? '').trim().replace(/\/+$/, '')
}
