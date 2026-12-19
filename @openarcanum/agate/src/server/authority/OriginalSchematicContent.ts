// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalSchematics, type OriginalSchematic } from '@openarcanum/original-formats/mes/OriginalSchematic'
import { parseOriginalMesTextMode } from '@openarcanum/original-formats/mes/OriginalMes'
import { parseOriginalPrototype } from '@openarcanum/original-formats/maps/OriginalObject'

interface Source {
  readonly sourceEntry: string
  readonly path: string
  readonly sha256: string
}
export interface OriginalSchematicContent {
  readonly identity: string
  readonly sources: Readonly<{ rules: Source; text: Source }>
  readonly recipes: readonly OriginalSchematic[]
  readonly products: readonly Readonly<{ basicPrototypeId: number; source: Source }>[]
  recipe(id: number): OriginalSchematic
  discipline(id: number): number
  text(line: number): string
}
const captured = new WeakSet<object>()
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Object.assign(new Error('Original schematics: ' + message), { code: 'SCHEMATICS_UNAVAILABLE' })
}
function data(v: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    v &&
      typeof v === 'object' &&
      !types.isProxy(v) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(v)) &&
      Reflect.ownKeys(v).length === keys.length,
    'exact own DATA required',
  )
  const out: Record<string, unknown> = {}
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(v, key)
    check(d && Object.hasOwn(d, 'value') && d.enumerable, 'own DATA ' + key + ' required')
    out[key] = d.value
  }
  return out
}
const hash = (v: Uint8Array | string) => createHash('sha256').update(v).digest('hex')
export function assertOriginalSchematicContent(value: OriginalSchematicContent): void {
  check(captured.has(value), 'captured byte-backed content required')
}
export async function loadOriginalSchematicContent(
  input: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalSchematicContent | null> {
  if (input === undefined || input === null) return null
  const d = data(input, ['format', 'version', 'profile', 'sources', 'products']),
    r = data(d.sources, ['rules', 'text'])
  check(
    d.format === 'openarcanum-original-schematics' &&
      d.version === 2 &&
      d.profile === 'original-source-pc16086-schematic-crafting-v1',
    'unsupported source profile',
  )
  const reference = (value: unknown, entry?: string): Source => {
    const source = data(value, ['sourceEntry', 'path', 'sha256'])
    check(
      typeof source.sourceEntry === 'string' &&
        (!entry || source.sourceEntry === entry) &&
        typeof source.sha256 === 'string' &&
        /^[a-f0-9]{64}$/.test(source.sha256) &&
        typeof source.path === 'string' &&
        source.path.length > 0 &&
        source.path.length <= 1024 &&
        source.path.trim() === source.path &&
        !/[\\:\x00-\x1f\x7f]/.test(source.path) &&
        source.path.split('/').every(p => p && p !== '.' && p !== '..'),
      'invalid source reference',
    )
    return Object.freeze({ ...source }) as unknown as Source
  }
  const sources = Object.fromEntries(
    (['rules', 'text'] as const).map(key => {
      return [key, reference(r[key], key === 'rules' ? 'rules/schematic.mes' : 'mes/schematic_text.mes')]
    }),
  ) as unknown as Readonly<{ rules: Source; text: Source }>
  check(
    Array.isArray(d.products) &&
      !types.isProxy(d.products) &&
      Object.getPrototypeOf(d.products) === Array.prototype &&
      d.products.length <= 512 &&
      Reflect.ownKeys(d.products).length === d.products.length + 1,
    'bounded dense product sources required',
  )
  // Capture every descriptor before invoking a reader. These metadata-only
  // prototypes never enroll an allocation or expand the item creation catalog.
  const products = Object.freeze(
    Array.from({ length: d.products.length }, (_, i) => {
      const cell = Object.getOwnPropertyDescriptor(d.products as unknown[], String(i))
      check(cell && Object.hasOwn(cell, 'value'), 'own product source required')
      const p = data(cell.value, ['basicPrototypeId', 'source']),
        id = p.basicPrototypeId,
        source = reference(p.source)
      check(
        typeof id === 'number' &&
          Number.isInteger(id) &&
          id > 0 &&
          id < 32748 &&
          source.sourceEntry.toLowerCase().startsWith('proto/' + String(id + 20).padStart(6, '0') + ' - ') &&
          source.sourceEntry.toLowerCase().endsWith('.pro'),
        'original basic product identity required',
      )
      return Object.freeze({ basicPrototypeId: id, source })
    }),
  )
  check(new Set(products.map(p => p.basicPrototypeId)).size === products.length, 'duplicate product source')
  const bytes: Uint8Array[] = []
  for (const key of ['rules', 'text'] as const) {
    const source = sources[key],
      value = await reader.readBytes(source.path)
    check(
      value instanceof Uint8Array && value.byteLength > 0 && value.byteLength <= 4 * 1024 * 1024,
      'bounded original MES bytes required',
    )
    const copy = Buffer.from(value)
    check(hash(copy) === source.sha256, 'changed source ' + source.sourceEntry)
    bytes.push(copy)
  }
  const recipes = parseOriginalSchematics(bytes[0]!),
    text = parseOriginalMesTextMode(bytes[1]!),
    byId = new Map(recipes.map(r => [r.id, r]))
  check(recipes.length > 0, 'empty schematic catalog')
  for (const r of recipes)
    check(text.has(r.nameLine) && text.has(r.descriptionLine), 'missing schematic name/description ' + r.id)
  const expected = new Set(recipes.filter(r => r.kind === 'found').map(r => r.products[0])),
    disciplines = new Map<number, number>()
  check(
    expected.size === products.length && products.every(p => expected.has(p.basicPrototypeId)),
    'complete found-product category sources required',
  )
  for (const p of products) {
    const raw = await reader.readBytes(p.source.path)
    check(
      raw instanceof Uint8Array && raw.byteLength > 0 && raw.byteLength <= 1024 * 1024,
      'bounded product PRO bytes required',
    )
    const copy = Buffer.from(raw)
    check(hash(copy) === p.source.sha256, 'changed product source')
    const native = parseOriginalPrototype(copy, p.source.sourceEntry),
      discipline = native.fields.ITEM_DISCIPLINE
    check(
      native.prototype === p.basicPrototypeId + 20 &&
        typeof discipline === 'number' &&
        Number.isInteger(discipline) &&
        discipline >= 0 &&
        discipline < 8,
      'original item discipline required',
    )
    disciplines.set(p.basicPrototypeId, discipline)
  }
  const result: OriginalSchematicContent = Object.freeze({
    identity: hash(
      JSON.stringify([
        d.format,
        d.version,
        d.profile,
        sources,
        products,
        'native-seven-rows-three-padded-basic-variants-product-category-v2',
      ]),
    ),
    sources: Object.freeze(sources),
    products,
    recipes,
    recipe(id: number) {
      const r = byId.get(id)
      check(r, 'unknown schematic ' + id)
      return r
    },
    discipline(id: number) {
      const r = byId.get(id)
      check(r, 'unknown schematic ' + id)
      const value = r.discipline ?? disciplines.get(r.products[0])
      check(value !== undefined, 'missing original product category')
      return value
    },
    text(line: number) {
      const value = text.get(line)
      check(value !== undefined, 'missing schematic text ' + line)
      return value
    },
  })
  captured.add(result)
  return result
}
