// Máximo de filas que se analizan en la vista previa; el resto solo se cuenta
export const MAX_ANALYSIS_ROWS = 5000
// Primeras filas que siempre entran en la muestra, tal como vienen en el archivo
const HEAD_ROWS = 200

// Toma una muestra determinista y repartida de las filas; si caben todas, devuelve las mismas
export function sampleRows<T>(rows: T[], max: number = MAX_ANALYSIS_ROWS): T[] {
  if (rows.length <= max) {
    return rows
  }
  const head = Math.min(HEAD_ROWS, max)
  const tailSize = max - head
  const tailRows = rows.length - head
  const sample = rows.slice(0, head)
  for (let index = 0; index < tailSize; index += 1) {
    sample.push(rows[head + Math.floor((index * tailRows) / tailSize)] as T)
  }
  return sample
}
