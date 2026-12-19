// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { ORIGINAL_OBJECT_DESCRIPTION_LIMITS, parseOriginalDescriptionMessages } from './OriginalObjectDescription'

export interface OriginalSelectedDetailFile {
  readonly path: string
  readonly sourceEntry: string
  readonly sha256: string
}
export interface OriginalSelectedDetailDocument {
  readonly format: 'openarcanum-original-selected-details'
  readonly version: 1
  readonly profile: 'native-selected-detail-text-v1'
  readonly intgame: OriginalSelectedDetailFile
}
export interface OriginalSelectedDetailContent {
  readonly identity: string
  readonly source: OriginalSelectedDetailFile
  message(id: number): string | null
}
export const ORIGINAL_SELECTED_DETAIL_LIMITS = ORIGINAL_OBJECT_DESCRIPTION_LIMITS
export const ORIGINAL_SELECTED_DETAIL_STATUS_IDS = Object.freeze([9, 10, 26, 27] as const)
const contents = new WeakSet<object>()
const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
function check(value: unknown, detail: string): asserts value {
  if (!value)
    throw Object.assign(new Error(`Original selected details: ${detail}`), {
      code: 'UNSUPPORTED_ORIGINAL_SELECTED_DETAILS',
    })
}
function record(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain descriptor required',
  )
  check(
    Reflect.ownKeys(value).length === keys.length &&
      keys.every(key => {
        const field = Object.getOwnPropertyDescriptor(value, key)
        return field && Object.hasOwn(field, 'value')
      }),
    'exact own descriptor data required',
  )
}
function sourceFile(value: unknown): OriginalSelectedDetailFile {
  record(value, ['path', 'sourceEntry', 'sha256'])
  const safe = (name: unknown): name is string =>
    typeof name === 'string' &&
    name.length > 0 &&
    name.length <= 1024 &&
    !/[\\:%?#\x00-\x1f\x7f]/.test(name) &&
    name.split('/').every(part => part && part !== '.' && part !== '..')
  check(
    safe(value.path) &&
      safe(value.sourceEntry) &&
      /(?:^|\/)mes\/intgame\.mes$/i.test(value.sourceEntry) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256),
    'invalid intgame source identity',
  )
  return Object.freeze({ path: value.path, sourceEntry: value.sourceEntry, sha256: value.sha256 })
}
export function assertOriginalSelectedDetailContent(value: unknown): asserts value is OriginalSelectedDetailContent {
  check(value && typeof value === 'object' && contents.has(value), 'foreign selected-detail content')
}
/** The explicit whole intgame.mes supplier is content, not a VFS selection or
 * permission to inspect an object. Required status rows are reached by retained
 * 00555EC0/00556040; additional rows remain exact source text. Shared MES intake
 * retains the existing CP1252/annotation grammar and modern buffer bounds. */
export async function loadOriginalSelectedDetailContent(
  value: unknown,
  reader: {
    readBytes(path: string): Promise<Uint8Array | undefined>
  },
): Promise<OriginalSelectedDetailContent> {
  record(value, ['format', 'version', 'profile', 'intgame'])
  check(
    value.format === 'openarcanum-original-selected-details' &&
      value.version === 1 &&
      value.profile === 'native-selected-detail-text-v1',
    'unsupported content profile',
  )
  const source = sourceFile(value.intgame)
  const raw = await reader.readBytes(source.path)
  check(raw && !types.isProxy(raw) && types.isUint8Array(raw), 'missing Uint8Array MES source')
  const byteLength = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(Uint8Array.prototype),
    'byteLength',
  )!.get!.call(raw) as number
  check(byteLength <= ORIGINAL_SELECTED_DETAIL_LIMITS.fileBytes, 'oversized MES source')
  const bytes = new Uint8Array(byteLength)
  Uint8Array.prototype.set.call(bytes, raw)
  check(hash(bytes) === source.sha256, 'source MES hash differs')
  const rows = parseOriginalDescriptionMessages(bytes)
  check(
    ORIGINAL_SELECTED_DETAIL_STATUS_IDS.every(id => rows.has(id)),
    'required selected status rows 9, 10, 26, 27 are missing',
  )
  const identity = hash(JSON.stringify({ profile: 'native-selected-detail-text-v1', source }))
  // Escaping methods retain detached strings and hashes, never reader/world.
  const content: OriginalSelectedDetailContent = Object.freeze({
    identity,
    source,
    message(id: number): string | null {
      check(
        typeof id === 'number' && Number.isInteger(id) && id >= -0x80000000 && id <= 0x7fffffff,
        'signed message ID required',
      )
      return rows.get(id) ?? null
    },
  })
  contents.add(content)
  return content
}
