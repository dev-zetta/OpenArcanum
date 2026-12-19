// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import type { OriginalItemSpellSource } from './OriginalItemSpellContent'

export interface OriginalSpellGoalRow {
  readonly callback: number
  readonly params: readonly [number, number]
  readonly argument: number
  readonly falseState: number
  readonly falseDelay: number
  readonly trueState: number
  readonly trueDelay: number
}
export interface OriginalSpellGoalDefinition {
  readonly id: 0x49 | 0x1b
  readonly header: readonly number[]
  /** All fifteen source rows, including unused rows and the cleanup row14. */
  readonly rows: readonly OriginalSpellGoalRow[]
}
export interface OriginalSpellGoalDocument {
  readonly format: 'openarcanum-original-spell-goals'
  readonly version: 1
  readonly profile: 'original-item-spell-goals-v1'
  readonly sources: Readonly<{ friendly: OriginalItemSpellSource; ordinary: OriginalItemSpellSource }>
}
export interface OriginalSpellGoalContent {
  readonly identity: string
  readonly sources: readonly OriginalItemSpellSource[]
  goal(id: number): OriginalSpellGoalDefinition | null
  dispose(): void
}
const bindings = new WeakMap<object, readonly OriginalSpellGoalDefinition[]>()
const hash = (input: string | Uint8Array) => createHash('sha256').update(input).digest('hex')
const typedArray = Object.getPrototypeOf(Uint8Array.prototype)
const lengthOf = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const bufferOf = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
const copyInto = Uint8Array.prototype.set
function fail(detail: string): never {
  throw Object.assign(new Error(`Original spell goal content: ${detail}`), {
    code: 'INVALID_ORIGINAL_SPELL_GOAL_CONTENT',
  })
}
function data(input: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input)) ||
    Reflect.ownKeys(input).length !== keys.length
  )
    fail('exact ordinary own-data record required')
  const row: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(input, key)
    if (!field || !Object.hasOwn(field, 'value')) fail('own data fields required')
    row[key] = field.value
  }
  return row
}
function source(input: unknown, entry: string): OriginalItemSpellSource {
  const row = data(input, ['path', 'sourceEntry', 'sha256'])
  if (
    typeof row.path !== 'string' ||
    row.path.length === 0 ||
    row.path.length > 1024 ||
    /[\\:\x00-\x1f\x7f]/.test(row.path) ||
    !row.path.split('/').every(part => !!part && part !== '.' && part !== '..' && part.trim() === part) ||
    typeof row.sourceEntry !== 'string' ||
    row.sourceEntry.toLowerCase() !== entry.toLowerCase() ||
    typeof row.sha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(row.sha256)
  )
    fail('invalid table supplier')
  return Object.freeze({ path: row.path, sourceEntry: row.sourceEntry, sha256: row.sha256 })
}
function table(id: 0x49 | 0x1b, bytes: Buffer): OriginalSpellGoalDefinition {
  const header = Object.freeze(Array.from({ length: 8 }, (_, index) => bytes.readInt32LE(index * 4)))
  if (header[0]! < 0 || header[0]! > 14) fail('active rows overlap the cleanup row')
  const rows = Object.freeze(
    Array.from({ length: 15 }, (_, index): OriginalSpellGoalRow => {
      const offset = 32 + index * 32,
        callback = bytes.readUInt32LE(offset)
      if (callback !== 0 && (callback < 0x400000 || callback >= 0x590000))
        fail('callback outside the original code-address data domain')
      return Object.freeze({
        callback,
        params: Object.freeze([bytes.readInt32LE(offset + 4), bytes.readInt32LE(offset + 8)] as const),
        argument: bytes.readInt32LE(offset + 12),
        falseState: bytes.readUInt32LE(offset + 16),
        falseDelay: bytes.readInt32LE(offset + 20),
        trueState: bytes.readUInt32LE(offset + 24),
        trueDelay: bytes.readInt32LE(offset + 28),
      })
    }),
  )
  return Object.freeze({ id, header, rows })
}
export function assertOriginalSpellGoalContent(value: unknown): asserts value is OriginalSpellGoalContent {
  if (!value || typeof value !== 'object' || !bindings.has(value)) fail('foreign, copied or disposed content')
}
/** Captured whole512-byte data tables. This loader preserves code addresses
 * as numeric data; it executes none of them. The engine must implement each
 * reached named callback and validate its supported table semantics. The
 * private source-capture audit establishes provenance from an executable;
 * this runtime descriptor alone attests neither a VFS winner nor gameplay. */
export async function loadOriginalSpellGoalContent(
  value: unknown,
  reader: {
    readBytes(path: string): Promise<Uint8Array | undefined>
  },
): Promise<OriginalSpellGoalContent> {
  const document = data(value, ['format', 'version', 'profile', 'sources'])
  if (
    document.format !== 'openarcanum-original-spell-goals' ||
    document.version !== 1 ||
    document.profile !== 'original-item-spell-goals-v1'
  )
    fail('unsupported source profile')
  const refs = data(document.sources, ['friendly', 'ordinary'])
  const friendly = source(refs.friendly, 'Arcanum.exe/005AE7D0-005AE9D0'),
    ordinary = source(refs.ordinary, 'Arcanum.exe/005A8BD0-005A8DD0')
  if (friendly.path === ordinary.path) fail('distinct complete tables required')
  const readBytes = reader.readBytes.bind(reader)
  const read = async (ref: OriginalItemSpellSource): Promise<Buffer> => {
    const input = await readBytes(ref.path)
    if (
      !types.isUint8Array(input) ||
      types.isProxy(input) ||
      Reflect.apply(lengthOf, input, []) !== 512 ||
      types.isSharedArrayBuffer(Reflect.apply(bufferOf, input, []))
    )
      fail('exact512 unshared table bytes required')
    const copied = Buffer.alloc(512)
    Reflect.apply(copyInto, copied, [input])
    if (hash(copied) !== ref.sha256) fail('complete goal table hash differs')
    return copied
  }
  const definitions = Object.freeze([table(0x49, await read(friendly)), table(0x1b, await read(ordinary))])
  const sources = Object.freeze([friendly, ordinary]),
    identity = hash(JSON.stringify({ profile: document.profile, sources, definitions }))
  const content: OriginalSpellGoalContent = Object.freeze({
    identity,
    sources,
    goal(id: number) {
      const current = bindings.get(content)
      if (!current) fail('disposed content')
      if (!Number.isInteger(id) || id < 0 || id > 0x7fffffff) fail('invalid goal identity')
      return current.find(row => row.id === id) ?? null
    },
    dispose() {
      bindings.delete(content)
    },
  })
  bindings.set(content, definitions)
  return content
}
