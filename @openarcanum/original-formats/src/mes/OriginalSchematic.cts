// SPDX-License-Identifier: GPL-3.0-or-later
import { parseOriginalMesTextMode } from './OriginalMes.cjs'

export type OriginalSchematicVariants = readonly [number, number, number]
export interface OriginalSchematic {
  readonly id: number
  readonly kind: 'learned' | 'found' | 'title' | 'custom'
  readonly nameLine: number
  readonly descriptionLine: number
  readonly artNumber: number
  /** Alternatives, not quantities. Native56DD20 repeats the last supplied ID. */
  readonly component1: OriginalSchematicVariants
  readonly component2: OriginalSchematicVariants
  readonly products: OriginalSchematicVariants
  readonly quantity: number
  readonly discipline: number | null
  readonly degree: number | null
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original schematic: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_SCHEMATIC' })
}
function number(text: string | undefined, row: number): number {
  if (text === undefined || !/^\s*\+?\d{1,10}\s*$/.test(text)) fail('nonnegative decimal at row' + row + ' required')
  const value = Number(text)
  if (!Number.isInteger(value) || value > 0x7fffffff) fail('signed32 value at row' + row + ' required')
  return value
}
function variants(text: string | undefined, row: number): OriginalSchematicVariants {
  if (text === undefined) fail('missing component/product row' + row)
  // Native strtok uses a literal ASCII space, not arbitrary whitespace. The
  // strict subset rejects extra tokens instead of reproducing its stack overwrite.
  const values = text.split(' ').filter(Boolean)
  if (values.length < 1 || values.length > 3 || values.some(v => !/^\+?\d{1,10}$/.test(v)))
    fail('one to three space-delimited IDs at row' + row + ' required')
  const out = values.map(v => number(v, row))
  while (out.length < 3) out.push(out[out.length - 1]!)
  return Object.freeze(out) as unknown as OriginalSchematicVariants
}
/**56DBD0 reads seven rows, and56DD20 pads one/two prototype alternatives.
 * These are original basic prototype IDs. They are not serialized PRO IDs,
 * inventory quantities, or permission to create/consume a runtime object.
 * Empty/overflow/ambiguous native error-recovery paths are not admitted. */
export function parseOriginalSchematics(input: Uint8Array): readonly OriginalSchematic[] {
  const rows = parseOriginalMesTextMode(input),
    roots = new Set<number>()
  for (const id of rows.keys()) {
    const offset = id % 10
    if (offset > 6) fail('unexpected field offset at row' + id)
    roots.add(id - offset)
  }
  if (roots.size > 1024) fail('catalog exceeds1024 entries')
  const result: OriginalSchematic[] = []
  for (const id of [...roots].sort((a, b) => a - b)) {
    if (id < 0 || id > 6070) fail('unknown native schematic range at row' + id)
    const nameLine = number(rows.get(id), id),
      descriptionLine = number(rows.get(id + 1), id + 1),
      artNumber = number(rows.get(id + 2), id + 2),
      component1 = variants(rows.get(id + 3), id + 3),
      component2 = variants(rows.get(id + 4), id + 4),
      products = variants(rows.get(id + 5), id + 5),
      quantity = number(rows.get(id + 6), id + 6)
    const kind = id < 2000 ? 'custom' : id < 4000 ? 'learned' : id < 6000 ? 'found' : 'title'
    const discipline =
        kind === 'learned' ? Math.trunc((id - 2000) / 200) : kind === 'title' ? Math.trunc((id - 6000) / 10) : null,
      degree = kind === 'learned' ? Math.trunc(((id - 2000) % 200) / 10) + 1 : null
    if ((kind === 'learned' && (discipline! > 7 || degree! > 7)) || (kind === 'title' && discipline! > 7))
      fail('entry outside original eight disciplines/seven degrees: ' + id)
    if (kind !== 'title' && [...component1, ...component2, ...products].some(v => v === 0))
      fail('nonnull basic prototypes required for recipe' + id)
    result.push(
      Object.freeze({
        id,
        kind,
        nameLine,
        descriptionLine,
        artNumber,
        component1,
        component2,
        products,
        quantity,
        discipline,
        degree,
      }),
    )
  }
  return Object.freeze(result)
}
/**4B0320. Stable recipe identity is derived from the native discipline/degree. */
export function originalLearnedSchematicId(discipline: number, degree: number): number {
  if (
    !Number.isInteger(discipline) ||
    discipline < 0 ||
    discipline > 7 ||
    !Number.isInteger(degree) ||
    degree < 1 ||
    degree > 7
  )
    fail('discipline0..7 and degree1..7 required')
  return 1990 + discipline * 200 + degree * 10
}
