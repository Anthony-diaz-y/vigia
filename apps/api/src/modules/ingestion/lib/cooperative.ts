// Filas entre cesiones del turno al event loop en los bucles pesados
export const YIELD_EVERY = 2000

// Cede el turno al event loop para que atienda el health check y otras peticiones
export function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve))
}

// Aplica una función a bloques consecutivos de filas, cediendo el turno entre bloques
export async function mapInChunks<T, R>(
  items: readonly T[],
  convert: (chunk: readonly T[]) => R[],
): Promise<R[]> {
  const result: R[] = []
  for (let start = 0; start < items.length; start += YIELD_EVERY) {
    if (start > 0) {
      await yieldToEventLoop()
    }
    for (const item of convert(items.slice(start, start + YIELD_EVERY))) {
      result.push(item)
    }
  }
  return result
}
