import { describe, expect, it } from 'vitest'

import { previewUpload } from './ingest'
import { MAX_ANALYSIS_ROWS, sampleRows } from './sample'

const HEADER =
  'departamento,provincia,distrito,enfermedad,ano,semana,diagnostico,tipo_diagnostico,' +
  'ubigeo,edad,tipo_edad,sexo,casos,fecha_inicio_sintomas,id_caso\n'
const PLACES: readonly [string, string, string, string][] = [
  ['LORETO', 'LORETO', 'IQUITOS', '160101'],
  ['SAN MARTIN', 'MOYOBAMBA', 'MOYOBAMBA', '220101'],
  ['PIURA', 'SULLANA', 'BELLAVISTA', '200601'],
  ['UCAYALI', 'CORONEL PORTILLO', 'CALLERIA', '250101'],
]

// Arma un CSV sintético de dengue con la cantidad de filas indicada
function dengueCsv(rows: number): Buffer {
  const lines = Array.from({ length: rows }, (_, index) => {
    const [department, province, district, ubigeo] = PLACES[index % PLACES.length] ?? PLACES[0]!
    const day = new Date(Date.UTC(2022, 0, 1 + (index % 700))).toISOString().slice(0, 10)
    const diagnosis =
      index % 3 === 0 ? 'DENGUE CON SIGNOS DE ALARMA' : 'DENGUE SIN SIGNOS DE ALARMA'
    return [
      department,
      province,
      district,
      'DENGUE',
      2022 + (index % 3),
      1 + (index % 52),
      diagnosis,
      index % 2 === 0 ? 'CONFIRMADO' : 'PROBABLE',
      ubigeo,
      (index * 7) % 90,
      'ANOS',
      index % 2 === 0 ? 'F' : 'M',
      1 + (index % 25),
      day,
      `C${String(index).padStart(7, '0')}`,
    ].join(',')
  })
  return Buffer.from(HEADER + lines.join('\n') + '\n')
}

describe('sampleRows', () => {
  it('returns the same rows when they fit in the limit', () => {
    const rows = Array.from({ length: 100 }, (_, index) => index)
    expect(sampleRows(rows, 100)).toBe(rows)
    expect(sampleRows(rows, 500)).toBe(rows)
  })

  it('keeps exactly the limit, in file order and without repeats', () => {
    const rows = Array.from({ length: 47_000 }, (_, index) => index)
    const sample = sampleRows(rows, 5000)
    expect(sample).toHaveLength(5000)
    expect(new Set(sample).size).toBe(5000)
    expect([...sample].sort((a, b) => a - b)).toEqual(sample)
  })

  it('always includes the first rows as they come', () => {
    const rows = Array.from({ length: 47_000 }, (_, index) => index)
    expect(sampleRows(rows, 5000).slice(0, 200)).toEqual(rows.slice(0, 200))
  })

  it('spreads the rest evenly across the whole file', () => {
    const rows = Array.from({ length: 47_000 }, (_, index) => index)
    const sample = sampleRows(rows, 5000)
    const stride = (47_000 - 200) / 4800
    expect(sample[200]).toBe(200)
    expect(sample.at(-1)).toBeGreaterThan(47_000 - Math.ceil(stride) - 1)
    for (let index = 201; index < sample.length; index += 1) {
      const step = (sample[index] ?? 0) - (sample[index - 1] ?? 0)
      expect(step === Math.floor(stride) || step === Math.ceil(stride)).toBe(true)
    }
  })

  it('is deterministic', () => {
    const rows = Array.from({ length: 12_345 }, (_, index) => index)
    expect(sampleRows(rows, 1000)).toEqual(sampleRows(rows, 1000))
  })
})

describe('preview of large files', () => {
  const SOURCE = 'minsa_dengue'
  const request = {
    data: dengueCsv(MAX_ANALYSIS_ROWS + 3000),
    filename: 'dengue.csv',
    source: SOURCE,
  }

  it('reports the full row count while analysing a sample', async () => {
    const preview = await previewUpload(request)
    expect(preview.rows).toBe(MAX_ANALYSIS_ROWS + 3000)
  })

  it('suggests the same roles as analysing every row', async () => {
    const sampled = await previewUpload(request)
    const full = await previewUpload(request, undefined, Number.POSITIVE_INFINITY)
    const roles = (preview: typeof sampled) =>
      preview.columns.map(({ name, role, level, field, kind }) => ({
        name,
        role,
        level,
        field,
        kind,
      }))
    expect(roles(sampled)).toEqual(roles(full))
    expect(sampled.rows).toBe(full.rows)
    expect(sampled.columns.map((column) => column.role)).toContain('week')
    expect(sampled.pii_detected).toEqual(full.pii_detected)
  })

  it('leaves small files exactly as they were', async () => {
    const small = { ...request, data: dengueCsv(300) }
    const preview = await previewUpload(small)
    const unlimited = await previewUpload(small, undefined, Number.POSITIVE_INFINITY)
    expect(preview).toEqual(unlimited)
    expect(preview.rows).toBe(300)
  })
})
