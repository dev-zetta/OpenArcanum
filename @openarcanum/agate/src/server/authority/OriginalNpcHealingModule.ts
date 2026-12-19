// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'

export interface OriginalNpcHealingDescriptorReference {
  readonly path: string
  readonly sha256: string
}
/** Explicit module selection only. Neither its presence nor the artwork
 * descriptors authenticate an actor, grant HP/item writes or queue a goal. */
export interface OriginalNpcHealingModule {
  readonly format: 'openarcanum-original-npc-healing'
  readonly version: 1
  readonly profile: 'source-npc17102-heal10-v1'
  readonly actorId: string
  readonly inventoryArt: OriginalNpcHealingDescriptorReference
  readonly animation: OriginalNpcHealingDescriptorReference
}
const freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  hasOwn = Object.hasOwn,
  apply = Reflect.apply,
  byteLength = descriptor(Object.getPrototypeOf(Uint8Array.prototype), 'byteLength')!.get!,
  setBytes = Uint8Array.prototype.set,
  animationPath = 'rules/OriginalNpcHealingAnimation.json',
  MAX_DESCRIPTOR_BYTES = 65536
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC healing module: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_NPC_HEALING_MODULE',
  })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'ordinary own-DATA declaration required',
  )
  check(Reflect.ownKeys(value).length === keys.length, 'exact declaration fields required')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const field = descriptor(value, key)
    check(field && hasOwn(field, 'value'), 'declaration accessor refused')
    result[key] = field.value
  }
  return result
}
function path(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    !/[\\:\x00-\x1f\x7f]/.test(value) &&
    value.split('/').every(part => part && part === part.trim() && part !== '.' && part !== '..')
  )
}
function reference(value: unknown): OriginalNpcHealingDescriptorReference {
  const row = record(value, ['path', 'sha256'])
  check(
    path(row.path) && row.path.endsWith('.json') && typeof row.sha256 === 'string' && /^[a-f0-9]{64}$/.test(row.sha256),
    'bounded JSON descriptor/hash required',
  )
  return freeze({ path: row.path, sha256: row.sha256 })
}
export function readOriginalNpcHealingModule(value: unknown): OriginalNpcHealingModule | null {
  if (value === undefined || value === null) return null
  const row = record(value, ['format', 'version', 'profile', 'actorId', 'inventoryArt', 'animation'])
  check(
    row.format === 'openarcanum-original-npc-healing' &&
      row.version === 1 &&
      row.profile === 'source-npc17102-heal10-v1' &&
      path(row.actorId) &&
      row.actorId.endsWith('.json'),
    'reviewed module profile and Source actor path required',
  )
  const inventoryArt = reference(row.inventoryArt),
    animation = reference(row.animation)
  // The genuine animation reader currently consumes this fixed file. Never
  // hash one selection then silently load another filename.
  check(
    animation.path === animationPath && inventoryArt.path !== animation.path,
    'exact animation descriptor selection required',
  )
  return freeze({ format: row.format, version: 1, profile: row.profile, actorId: row.actorId, inventoryArt, animation })
}
/** Called after the authority's bounded loose supplier read. Its top-level
 * rule contains the hash, so both descriptor selections enter contentIdentity.
 * Actual Source/ART schema and raw suppliers remain their defining owners'. */
export function readOriginalNpcHealingDescriptor(
  reference: OriginalNpcHealingDescriptorReference,
  value: unknown,
): unknown {
  const selected = record(reference, ['path', 'sha256'])
  check(
    path(selected.path) && typeof selected.sha256 === 'string' && /^[a-f0-9]{64}$/.test(selected.sha256),
    'actual descriptor selection required',
  )
  check(types.isUint8Array(value) && !types.isProxy(value), 'genuine descriptor bytes required')
  const length = apply(byteLength, value, []) as number
  check(length > 0 && length <= MAX_DESCRIPTOR_BYTES, 'descriptor bytes exceed bound or are absent')
  const bytes = new Uint8Array(length)
  apply(setBytes, bytes, [value])
  check(createHash('sha256').update(bytes).digest('hex') === selected.sha256, 'descriptor bytes/hash differ')
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    fail('descriptor must be strict UTF-8 JSON')
  }
}
