import { describe, expect, it } from 'vitest'

import { mapInChunks, YIELD_EVERY } from './cooperative'
import { ingestUpload } from './ingest'

// Cuenta cuántas veces el event loop atiende otras tareas mientras corre una promesa
async function ticksDuring(work: Promise<unknown>): Promise<number> {
  let ticks = 0
  let running = true
  const ticker = (async () => {
    while (running) {
      await new Promise((resolve) => setImmediate(resolve))
      ticks += 1
    }
  })()
  await work
  running = false
  await ticker
  return ticks
}

describe('cooperative processing', () => {
  it('maps in chunks keeping the order and the result', async () => {
    const items = Array.from({ length: YIELD_EVERY * 2 + 5 }, (_, index) => index)
    const doubled = await mapInChunks(items, (chunk) => chunk.map((item) => item * 2))
    expect(doubled).toEqual(items.map((item) => item * 2))
  })

  it('yields to the event loop while ingesting a large file', async () => {
    const header = 'departamento,ubigeo,ano,semana,casos\n'
    const body = Array.from(
      { length: YIELD_EVERY * 3 },
      (_, index) => `LORETO,160101,2024,${1 + (index % 52)},${index % 7}`,
    ).join('\n')
    const work = ingestUpload({
      data: Buffer.from(header + body + '\n'),
      filename: 'grande.csv',
      source: 'minsa_dengue',
    })
    expect(await ticksDuring(work)).toBeGreaterThanOrEqual(5)
    const result = await work
    expect(result.rowsIn).toBe(YIELD_EVERY * 3)
  })
})
