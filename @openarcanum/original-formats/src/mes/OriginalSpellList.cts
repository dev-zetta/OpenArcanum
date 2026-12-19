// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMes, ORIGINAL_MES_LIMITS } from './OriginalMes.cjs'

/** Installed executable 0044FE30/0044FFA0, 00450090 and 004501D0.
 * Technology definitions have an additional 2000-row displacement. A spell
 * has five header records and at most44 contiguous component records; record49
 * is not a component. This is an address index, not an effect interpreter. */
export const ORIGINAL_SPELL_LIST_LAYOUT = Object.freeze({
  count: 223,
  collegeCount: 80,
  technologyStart: 140,
  firstRow: 1000,
  stride: 50,
  technologyDisplacement: 2000,
  headerCount: 5,
  componentCount: 44,
})

export interface OriginalSpellListRow {
  readonly id: number
  readonly text: string
}
export interface OriginalSpellListDefinition {
  readonly id: number
  readonly kind: 'college' | 'extended' | 'technology'
  readonly baseRow: number
  /** The loader clears cost for slots80..222 and sets the technology flag for
   * slots140..222 after parsing. These describe loader behavior, not a claim
   * that an arbitrary definition is supported, affordable or enabled. */
  readonly clearsCost: boolean
  readonly technology: boolean
  /** Fixed five slots, including null for an absent optional record. */
  readonly header: readonly (OriginalSpellListRow | null)[]
  readonly missingRequiredRows: readonly number[]
  /** Fixed44 slots retain even records after a gap for diagnostics/editing. */
  readonly componentSlots: readonly (OriginalSpellListRow | null)[]
  /** Only the contiguous prefix is visited by the original component loader. */
  readonly components: readonly OriginalSpellListRow[]
  readonly ignoredAfterGap: readonly OriginalSpellListRow[]
  /** Null means all44 component slots were visited. An empty text is present
   * and does not stop loading; absence of the address does. */
  readonly componentStopRow: number | null
  readonly reservedRow: OriginalSpellListRow | null
}
export interface OriginalSpellList {
  readonly profile: 'original-spell-list-index-v1'
  /** Hash of the complete detached MES bytes, including outside-field bytes.
   * The caller still has to establish which original VFS supplier won. */
  readonly sha256: string
  readonly byteLength: number
  readonly definitions: readonly OriginalSpellListDefinition[]
  readonly unaddressedRows: readonly OriginalSpellListRow[]
}

function fail(detail: string): never {
  throw Object.assign(new Error(`Original SpellList: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_SPELL_LIST' })
}

export function originalSpellListAddress(spellId: number): number {
  if (!Number.isSafeInteger(spellId) || spellId < 0 || spellId >= ORIGINAL_SPELL_LIST_LAYOUT.count)
    fail('spell ID outside0..222')
  return (
    ORIGINAL_SPELL_LIST_LAYOUT.firstRow +
    spellId * ORIGINAL_SPELL_LIST_LAYOUT.stride +
    (spellId >= ORIGINAL_SPELL_LIST_LAYOUT.technologyStart ? ORIGINAL_SPELL_LIST_LAYOUT.technologyDisplacement : 0)
  )
}

const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const set = Uint8Array.prototype.set

/** Bounded raw catalog for conversion and diagnostics. No names, token
 * defaults, numeric flags, targeting predicates or execution capabilities are
 * inferred from strings. A missing required row is reported instead of copying
 * the native message subsystem's error recovery into executable content.
 *
 * All returned records and arrays are detached and frozen. Source identity is
 * the whole supplied MES, not merely the selected rows or normalized text. */
export function parseOriginalSpellList(input: Uint8Array): OriginalSpellList {
  if (!types.isUint8Array(input)) fail('byte source required')
  const length = Reflect.apply(byteLength, input, []) as number
  if (length > ORIGINAL_MES_LIMITS.sourceBytes) fail('source exceeds4MiB')
  const bytes = new Uint8Array(length)
  Reflect.apply(set, bytes, [input])
  const messages = parseOriginalMes(bytes),
    addressed = new Set<number>()
  const row = (id: number): OriginalSpellListRow | null => {
    addressed.add(id)
    const text = messages.get(id)
    return text === undefined ? null : Object.freeze({ id, text })
  }
  const definitions: OriginalSpellListDefinition[] = []
  for (let id = 0; id < ORIGINAL_SPELL_LIST_LAYOUT.count; id++) {
    const baseRow = originalSpellListAddress(id)
    const header = Array.from({ length: ORIGINAL_SPELL_LIST_LAYOUT.headerCount }, (_, offset) => row(baseRow + offset))
    const componentSlots = Array.from({ length: ORIGINAL_SPELL_LIST_LAYOUT.componentCount }, (_, offset) =>
      row(baseRow + 5 + offset),
    )
    const firstGap = componentSlots.findIndex(value => value === null)
    const stop = firstGap < 0 ? componentSlots.length : firstGap
    const components = componentSlots.slice(0, stop) as OriginalSpellListRow[]
    const ignoredAfterGap = componentSlots.slice(stop).filter((value): value is OriginalSpellListRow => value !== null)
    const technology = id >= ORIGINAL_SPELL_LIST_LAYOUT.technologyStart
    definitions.push(
      Object.freeze({
        id,
        kind: technology ? 'technology' : id < ORIGINAL_SPELL_LIST_LAYOUT.collegeCount ? 'college' : 'extended',
        baseRow,
        clearsCost: id >= ORIGINAL_SPELL_LIST_LAYOUT.collegeCount,
        technology,
        header: Object.freeze(header),
        missingRequiredRows: Object.freeze(
          header.slice(0, 2).flatMap((value, index) => (value === null ? [baseRow + index] : [])),
        ),
        componentSlots: Object.freeze(componentSlots),
        components: Object.freeze(components),
        ignoredAfterGap: Object.freeze(ignoredAfterGap),
        componentStopRow: firstGap < 0 ? null : baseRow + 5 + firstGap,
        reservedRow: row(baseRow + 49),
      }),
    )
  }
  const unaddressedRows = [...messages]
    .filter(([id]) => !addressed.has(id))
    .sort(([left], [right]) => left - right)
    .map(([id, text]) => Object.freeze({ id, text }))
  return Object.freeze({
    profile: 'original-spell-list-index-v1',
    sha256: createHash('sha256').update(bytes).digest('hex'),
    byteLength: length,
    definitions: Object.freeze(definitions),
    unaddressedRows: Object.freeze(unaddressedRows),
  })
}
