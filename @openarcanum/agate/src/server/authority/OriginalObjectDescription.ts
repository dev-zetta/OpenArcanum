// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'

export interface OriginalObjectDescriptionFile {
  readonly path: string
  readonly sourceEntry: string
  readonly sha256: string
}
export interface OriginalObjectDescriptionDocument {
  readonly format: 'openarcanum-original-object-descriptions'
  readonly version: 1
  readonly profile: 'native-object-examine-v1'
  readonly description: OriginalObjectDescriptionFile
  readonly gamedesc: OriginalObjectDescriptionFile | null
  readonly gamekey: OriginalObjectDescriptionFile | null
}
export interface OriginalObjectDescriptionContent {
  readonly identity: string
  readonly maximumDescriptionId: number
  readonly sources: readonly OriginalObjectDescriptionFile[]
  description(id: number): string | null
  key(id: number): string | null
}
/** These are original field IDs, not converted component names. The authority
 * must supply its current, source-reviewed field service; unknown converted
 * fields must not be replaced with guessed zeroes at this boundary. */
export type OriginalDescriptionIntegerField = 23 | 87 | 96 | 98 | 186 | 240 | 335
export interface OriginalObjectDescriptionHost<Object> {
  readonly editor: boolean
  readInt(object: Object, field: OriginalDescriptionIntegerField): number
  playerName(object: Object): string | null
  sameObject(a: Object, b: Object): boolean
  metBefore(npc: Object, pc: Object): boolean
}
export const ORIGINAL_OBJECT_DESCRIPTION_LIMITS = Object.freeze({
  fileBytes: 4 * 1024 * 1024,
  rows: 100000,
  textBytes: 1999,
})
const contents = new WeakSet<object>()
const fail = (detail: string): never => {
  throw Object.assign(new Error(`Original object description: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_DESCRIPTION' })
}
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) fail(detail)
}
const i32 = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
const sha = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex')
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
    'exact descriptor data required',
  )
}
function file(value: unknown, basename: string): OriginalObjectDescriptionFile {
  record(value, ['path', 'sourceEntry', 'sha256'])
  const safe = (path: unknown): path is string =>
    typeof path === 'string' &&
    path.length > 0 &&
    path.length <= 1024 &&
    !/[\\:%?#\x00-\x1f\x7f]/.test(path) &&
    path.split('/').every(part => part && part !== '.' && part !== '..')
  check(
    safe(value.path) &&
      safe(value.sourceEntry) &&
      value.sourceEntry.toLowerCase().endsWith(`mes/${basename}.mes`) &&
      (value.sourceEntry.toLowerCase() === `mes/${basename}.mes` ||
        value.sourceEntry.toLowerCase().endsWith(`/mes/${basename}.mes`)) &&
      typeof value.sha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(value.sha256),
    'invalid source file identity',
  )
  return Object.freeze({ path: value.path, sourceEntry: value.sourceEntry, sha256: value.sha256 })
}
/** Explicit modern intake: complete brace rows, unique nonnegative signed IDs,
 * no nested braces, CP1252 text and a safe 2000-byte native caller-buffer bound.
 * A completed row may have unbraced annotation through that line's end only.
 * This parser does not assert all permissive native MES error recovery. */
export function parseOriginalDescriptionMessages(bytes: Uint8Array): Map<number, string> {
  const text = new TextDecoder('windows-1252').decode(bytes),
    rows = new Map<number, string>()
  check(!text.includes('\0'), 'NUL in MES source')
  let offset = 0,
    annotationAllowed = false
  const lineEnd = (start: number): number => {
    while (start < text.length && text[start] !== '\r' && text[start] !== '\n') start++
    return start
  }
  while (offset < text.length) {
    if (/\s/.test(text[offset]!)) {
      if (text[offset] === '\r' || text[offset] === '\n') annotationAllowed = false
      offset++
      continue
    }
    if (text.startsWith('//', offset)) {
      offset = lineEnd(offset)
      annotationAllowed = false
      continue
    }
    if (text[offset] !== '{' && annotationAllowed) {
      const end = lineEnd(offset),
        annotation = text.slice(offset, end)
      check(!/[{}\0]/.test(annotation), 'braces or NUL in MES annotation')
      offset = end
      annotationAllowed = false
      continue
    }
    check(text[offset] === '{', 'invalid MES syntax')
    const endId = text.indexOf('}', offset + 1)
    check(endId >= 0, 'truncated MES ID')
    const token = text.slice(offset + 1, endId).trim()
    check(/^\d{1,10}$/.test(token) && i32(Number(token)), 'invalid MES ID')
    const id = Number(token)
    check(!rows.has(id), 'duplicate MES ID')
    offset = endId + 1
    while (offset < text.length && /\s/.test(text[offset]!)) offset++
    check(text[offset] === '{', 'missing MES text')
    const endText = text.indexOf('}', offset + 1)
    check(endText >= 0, 'truncated MES text')
    const value = text.slice(offset + 1, endText)
    check(
      !value.includes('{') && !value.includes('\0') && value.length <= ORIGINAL_OBJECT_DESCRIPTION_LIMITS.textBytes,
      'unsupported MES text/buffer length',
    )
    rows.set(id, value)
    check(rows.size <= ORIGINAL_OBJECT_DESCRIPTION_LIMITS.rows, 'MES row limit')
    offset = endText + 1
    annotationAllowed = true
  }
  return rows
}
export function assertOriginalObjectDescriptionContent(
  value: unknown,
): asserts value is OriginalObjectDescriptionContent {
  check(value && typeof value === 'object' && contents.has(value), 'foreign description content')
}
// Escaping catalog methods capture detached text and source identities only,
// never the world's reader/asset-loader closure used during asynchronous load.
function makeContent(
  system: Map<number, string>,
  module: Map<number, string> | null,
  keys: Map<number, string> | null,
  sources: readonly OriginalObjectDescriptionFile[],
): OriginalObjectDescriptionContent {
  let maximumDescriptionId = 0
  for (const id of module?.size ? module.keys() : system.keys())
    maximumDescriptionId = Math.max(maximumDescriptionId, id)
  const identity = sha(JSON.stringify({ profile: 'native-object-examine-v1', sources, maximumDescriptionId }))
  const content: OriginalObjectDescriptionContent = Object.freeze({
    identity,
    maximumDescriptionId,
    sources,
    description(id: number): string | null {
      check(i32(id), 'signed description ID required')
      return id < 0 || id > maximumDescriptionId ? null : ((id < 30000 ? system : module)?.get(id) ?? null)
    },
    key(id: number): string | null {
      check(i32(id), 'signed key ID required')
      return keys?.get(id) ?? null
    },
  })
  contents.add(content)
  return content
}
/** Source-backed independent text service. It grants neither selected-object
 * visibility nor script execution. Callers include these exact inputs in the
 * world's content identity; no native filesystem/VFS winner is inferred. */
export async function loadOriginalObjectDescriptionContent(
  value: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalObjectDescriptionContent> {
  record(value, ['format', 'version', 'profile', 'description', 'gamedesc', 'gamekey'])
  check(
    value.format === 'openarcanum-original-object-descriptions' &&
      value.version === 1 &&
      value.profile === 'native-object-examine-v1',
    'unsupported content profile',
  )
  const description = file(value.description, 'description'),
    gamedesc = value.gamedesc === null ? null : file(value.gamedesc, 'gamedesc'),
    gamekey = value.gamekey === null ? null : file(value.gamekey, 'gamekey')
  const sources = Object.freeze([description, ...(gamedesc ? [gamedesc] : []), ...(gamekey ? [gamekey] : [])])
  check(new Set(sources.map(row => row.path.toLowerCase())).size === sources.length, 'aliased source paths')
  const read = async (entry: OriginalObjectDescriptionFile | null): Promise<Map<number, string> | null> => {
    if (!entry) return null
    const bytes = await reader.readBytes(entry.path)
    check(
      bytes &&
        typeof bytes === 'object' &&
        !types.isProxy(bytes) &&
        bytes instanceof Uint8Array &&
        bytes.byteLength <= ORIGINAL_OBJECT_DESCRIPTION_LIMITS.fileBytes,
      'missing/oversized source MES',
    )
    const captured = Buffer.from(bytes)
    check(sha(captured) === entry.sha256, 'source MES hash differs')
    return parseOriginalDescriptionMessages(captured)
  }
  const system = (await read(description))!,
    module = await read(gamedesc),
    keys = await read(gamekey)
  check(system.size > 0, 'required system description table is empty')
  // 004D4920 passes its8-byte rows and signed004D4D10 comparator to the
  // verified0058A548/0058A69C/0058A6EA sort. 40D0/4160 then read the final
  // sorted entry as the bound. File order is irrelevant; source bytes and their
  // digest remain untouched. A nonempty optional module replaces that bound.
  return makeContent(system, module, keys, sources)
}
/** Exact selector order in retained00441B60,464370 and45F970. It intentionally
 * returns empty text when a selected message or PC name is absent. The native
 * detail-window dispatch and subsequent action checks are separate services. */
export function describeOriginalObject<Object>(
  content: OriginalObjectDescriptionContent,
  object: Object,
  observer: Object | null,
  host: OriginalObjectDescriptionHost<Object>,
): string {
  assertOriginalObjectDescriptionContent(content)
  check(typeof host.editor === 'boolean', 'explicit editor mode required')
  const read = (field: OriginalDescriptionIntegerField): number => {
    const value = host.readInt(object, field)
    check(i32(value), `unavailable signed field ${field}`)
    return value
  }
  const type = read(335)
  if (type === 11) return content.key(read(186)) ?? ''
  if (type >= 5 && type <= 14 && !host.editor && read(96) > 0 && (read(87) & 1) === 0)
    return content.description(read(98)) ?? ''
  if (type === 15) {
    const name = host.playerName(object)
    check(
      name === null ||
        (typeof name === 'string' &&
          !name.includes('\0') &&
          Buffer.byteLength(name, 'utf8') <= ORIGINAL_OBJECT_DESCRIPTION_LIMITS.textBytes),
      'unavailable/buffer-sized PC name',
    )
    return name ?? ''
  }
  if (type === 16) {
    let known = false
    if (observer !== null) {
      const same = host.sameObject(object, observer)
      check(typeof same === 'boolean', 'synchronous object identity required')
      if (same) known = true
      else {
        known = host.metBefore(object, observer)
        check(typeof known === 'boolean', 'synchronous meeting memory required')
      }
    }
    return content.description(read(known ? 23 : 240)) ?? ''
  }
  return content.description(read(23)) ?? ''
}
