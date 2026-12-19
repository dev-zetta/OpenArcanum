// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import {
  parseOriginalItemSpell150,
  type OriginalItemSpell150,
} from '@openarcanum/original-formats/mes/OriginalItemSpell150'
import {
  parseOriginalItemSpell189,
  type OriginalItemSpell189,
} from '@openarcanum/original-formats/mes/OriginalItemSpell189'
import {
  parseOriginalSpellList,
  type OriginalSpellListDefinition,
} from '@openarcanum/original-formats/mes/OriginalSpellList'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'

export interface OriginalItemSpellSource {
  readonly path: string
  readonly sourceEntry: string
  readonly sha256: string
}
interface OriginalItemSpellDocumentBase {
  readonly format: 'openarcanum-original-item-spells'
  readonly sources: Readonly<{ spellList: OriginalItemSpellSource; componentNames: OriginalItemSpellSource }>
}
export type OriginalItemSpellDocument = OriginalItemSpellDocumentBase &
  (
    | { readonly version: 1; readonly profile: 'original-item-spell-150-v1' }
    | { readonly version: 2; readonly profile: 'original-item-spell-150-189-v2' }
  )
export type OriginalItemSpellDefinition = OriginalItemSpell150 | OriginalItemSpell189
export interface OriginalItemSpellContent {
  readonly identity: string
  readonly sources: readonly OriginalItemSpellSource[]
  definition(id: 150): OriginalItemSpell150 | null
  definition(id: 189): OriginalItemSpell189 | null
  definition(id: number): OriginalItemSpellDefinition | null
  dispose(): void
}
const bindings = new WeakMap<object, ReadonlyMap<number, OriginalItemSpellDefinition>>()
const absentAi = new WeakMap<object, ReadonlySet<number>>()
const impactRows = new WeakMap<
  OriginalItemSpellContent,
  Readonly<{ rows: readonly OriginalSpellListDefinition[]; hasDamageComponent: boolean }>
>()
const armorHitTriggers = 'Parent_Hit | Target_Attacker | Target_Attacker_Weapon_Melee'

/** The installed Electrical Shield uses the attacker as its single target.
 * Read its components from the same complete, pinned original spell table. */
export function readOriginalArmorHitSpell(
  content: OriginalItemSpellContent,
  id: number,
): Readonly<{ spellId: 87; minimum: number; maximum: number; eyeCandyComponent: 3 }> | null {
  assertOriginalItemSpellContent(content)
  if (!Number.isInteger(id) || id < 0 || id >= 223) fail('invalid armor impact spell identity')
  const { rows, hasDamageComponent } = impactRows.get(content)!
  const row = rows[id]
  if (!row || row.missingRequiredRows.length) fail(`missing item spell ${id} during armor impact`)
  const options = row.header[3]?.text ?? ''
  const triggers = /(?:^|,)\s*ItemTriggers:\s*([^,]+)/i
    .exec(options)?.[1]
    ?.split('|')
    .map(token => token.trim().toLowerCase())
  if (!triggers?.includes('parent_hit')) return null
  const damage =
    /^\[Begin\], AoE: Tgt_Obj_No_Self, ItemTriggers: (.+), Type: Damage, DmgType: Dmg_Electrical, Dmg: (\d+)-(\d+)$/.exec(
      row.components[0]?.text ?? '',
    )
  if (
    id !== 87 ||
    !hasDamageComponent ||
    row.header[0]?.text !== 'AoE: Tgt_Parent_Obj, [Begin]AoE: Tgt_Obj_T_Critter' ||
    row.header[1]?.text !== 'Cost: 0, Info: aggressive' ||
    row.header[2] ||
    row.header[4] ||
    options !== `No_Stack: 1, ItemTriggers: ${armorHitTriggers}` ||
    row.components.length !== 2 ||
    damage?.[1] !== armorHitTriggers ||
    row.components[1]?.text !==
      `[Begin], AoE: Tgt_Obj_No_Self, ItemTriggers: ${armorHitTriggers}, Type: EyeCandy, 3, Add`
  )
    fail(`unsupported armor impact spell ${id} at row ${row.baseRow}`)
  const minimum = Number(damage[2]),
    maximum = Number(damage[3])
  if (minimum !== 3 || maximum !== 5) fail(`unsupported Electrical Shield damage at row ${row.components[0]!.id}`)
  return Object.freeze({ spellId: 87, minimum, maximum, eyeCandyComponent: 3 })
}
const typedArray = Object.getPrototypeOf(Uint8Array.prototype)
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const backingBuffer = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
const copyInto = Uint8Array.prototype.set
const hash = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex')
function fail(detail: string): never {
  throw Object.assign(new Error(`Original item spell content: ${detail}`), {
    code: 'INVALID_ORIGINAL_ITEM_SPELL_CONTENT',
  })
}
function data(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    types.isProxy(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    fail('ordinary own-data record required')
  if (Reflect.ownKeys(value).length !== keys.length) fail('exact source fields required')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(value, key)
    if (!field || !Object.hasOwn(field, 'value')) fail('source fields must be own data')
    result[key] = field.value
  }
  return result
}
function safePath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    !/[\\:\x00-\x1f\x7f]/.test(value) &&
    value.split('/').every(part => !!part && part !== '.' && part !== '..' && part.trim() === part)
  )
}
function source(value: unknown, entry: string): OriginalItemSpellSource {
  const row = data(value, ['path', 'sourceEntry', 'sha256'])
  if (
    !safePath(row.path) ||
    !safePath(row.sourceEntry) ||
    row.sourceEntry.toLowerCase() !== entry ||
    typeof row.sha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(row.sha256)
  )
    fail('wrong source identity or logical supplier')
  return Object.freeze({ path: row.path, sourceEntry: row.sourceEntry, sha256: row.sha256 })
}
export function assertOriginalItemSpellContent(value: unknown): asserts value is OriginalItemSpellContent {
  if (!value || typeof value !== 'object' || !bindings.has(value)) fail('foreign, copied or disposed content')
}
/** 450090 initializes all ten AI categories to -1 before its optional fifth
 * header record. Absence proves exclusion from every category; present text
 * remains opaque. This data-only read grants no item use or spell execution. */
export function originalItemSpellHasNoAiCategories(content: OriginalItemSpellContent, id: number): boolean {
  assertOriginalItemSpellContent(content)
  if (!Number.isInteger(id) || id < 0 || id >= 223) fail('invalid spell identity')
  return absentAi.get(content)!.has(id)
}
/** Byte-backed definitions, separate from object, item-use and execution
 * authority. The live facade must join these definitions to genuine current
 * item fields, attachments, actors, references and a world transaction. */
export async function loadOriginalItemSpellContent(
  value: unknown,
  reader: {
    readBytes(path: string): Promise<Uint8Array | undefined>
  },
): Promise<OriginalItemSpellContent> {
  const document = data(value, ['format', 'version', 'profile', 'sources'])
  const timed = document.version === 2 && document.profile === 'original-item-spell-150-189-v2'
  if (
    document.format !== 'openarcanum-original-item-spells' ||
    (!timed && (document.version !== 1 || document.profile !== 'original-item-spell-150-v1'))
  )
    fail('unsupported source profile')
  const rows = data(document.sources, ['spellList', 'componentNames'])
  // Capture every declaration before the first asynchronous read.
  const spellList = source(rows.spellList, 'rules/spelllist.mes'),
    componentNames = source(rows.componentNames, 'rules/magictech.mes')
  if (spellList.path === componentNames.path) fail('distinct complete suppliers required')
  const readBytes = reader.readBytes.bind(reader)
  const read = async (ref: OriginalItemSpellSource): Promise<Uint8Array> => {
    const input = await readBytes(ref.path)
    if (!types.isUint8Array(input) || types.isProxy(input)) fail('byte supplier required')
    const length = Reflect.apply(byteLength, input, []) as number
    if (length <= 0 || length > 4 * 1024 * 1024 || types.isSharedArrayBuffer(Reflect.apply(backingBuffer, input, [])))
      fail('bounded unshared supplier required')
    const bytes = new Uint8Array(length)
    Reflect.apply(copyInto, bytes, [input])
    if (hash(bytes) !== ref.sha256) fail('complete supplier hash changed')
    return bytes
  }
  const spellBytes = await read(spellList),
    nameBytes = await read(componentNames)
  const salve = parseOriginalItemSpell150(spellBytes, nameBytes),
    invigorator = timed ? parseOriginalItemSpell189(spellBytes, nameBytes) : null,
    definitions = new Map<number, OriginalItemSpellDefinition>([
      [150, salve],
      ...(invigorator ? [[189, invigorator] as const] : []),
    ])
  const spellListRows = parseOriginalSpellList(spellBytes).definitions
  const noAi = new Set(spellListRows.filter(row => row.header[4] === null).map(row => row.id))
  const sources = Object.freeze([spellList, componentNames])
  // Preserve v1 identities exactly. V2 explicitly binds both complete parsed
  // definitions; merely having189 text in a v1 supplier does not enable it.
  const identity = hash(
    JSON.stringify(
      timed
        ? { profile: document.profile, sources, definitions: [salve, invigorator] }
        : { profile: document.profile, sources, definition: salve },
    ),
  )
  function definition(id: 150): OriginalItemSpell150 | null
  function definition(id: 189): OriginalItemSpell189 | null
  function definition(id: number): OriginalItemSpellDefinition | null
  function definition(id: number): OriginalItemSpellDefinition | null {
    const current = bindings.get(content)
    if (!current) fail('disposed content')
    if (!Number.isInteger(id) || id < 0 || id >= 223) fail('invalid spell identity')
    return current.get(id) ?? null
  }
  const content: OriginalItemSpellContent = Object.freeze({
    identity,
    sources,
    definition,
    dispose() {
      bindings.delete(content)
      absentAi.delete(content)
      impactRows.delete(content)
    },
  })
  bindings.set(content, definitions)
  absentAi.set(content, noAi)
  impactRows.set(
    content,
    Object.freeze({ rows: spellListRows, hasDamageComponent: parseOriginalMes(nameBytes).get(16) === 'Damage' }),
  )
  return content
}
