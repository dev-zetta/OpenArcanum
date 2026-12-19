// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalDialogueItemLocation } from './OriginalDialogueItemTransfer'

export interface OriginalDialogueItemDropHost {
  /** Actual shared ScriptTransactionDraft.guard; this driver starts/commits
   * no transaction. Every reached capability must have source authority. */
  guard<T>(action: () => T): T
  /** Raw DAT0062AC6C execution flags. Only masks0x1/0x2 are interpreted here;
   * no additional networking/session meaning is inferred from their names. */
  executionFlags(): number
  /** Complete native identity/payload deferral. No local placement or decay
   * is performed by this driver in the initial mask0x1&&!mask0x2 branch. */
  defer(request: Readonly<{ operation: 0x1b; itemId: string; location: OriginalDialogueItemLocation }>): void
  /** Native004407C0: complete current-LOCATION type-mask4 list, in native
   * order, materialized before callbacks. No visibility/range substitution. */
  queryContainers(location: OriginalDialogueItemLocation, filter: 4): readonly string[]
  /** Native0049B290 basic prototype, not serialized/runtime prototype. */
  basicPrototype(containerId: string): number
  /** Native004664C0. ONLY -1 is rejection; all other signed32 values are
   * carried to directInsert, whose authority host proves the actual domain. */
  freeSlot(itemId: string, containerId: string): number
  /** Complete00466640 direct insertion and its reached notification/stack
   * branches. Native004669D9–004669EB calls00466A00 only for recipient TYPE
   * !=Container2 and item TYPE Key11; the Container junk piles here skip it.
   * Do not add an unconditional Key finalizer or Get4/Transfer32 permission. */
  directInsert(itemId: string, containerId: string, inventoryLocation: number): void
  /** Complete current-LOCATION native item mask0x7FE0 (types5..14), ordered
   * before creation or transfer hooks; no extra exclusion of the incoming id. */
  groundItems(location: OriginalDialogueItemLocation, filter: 0x7fe0): readonly string[]
  /** Native004ED8B0 return AND out-handle. Failure need not imply nil output:
   *00466EF0 still rechecks a nonnil out-handle after its failure branch. */
  create(
    basicPrototypeId: 3023,
    location: OriginalDialogueItemLocation,
  ): Readonly<{ result: number; id: string | null }>
  /** Void004617F0 wrapper. Ordinary veto is discarded, not collection abort. */
  transfer(itemId: string, recipientId: string): void
  /** Complete004415C0 world placement, with Destroyed guard, native pose,
   * offsets, Inventory and applicable execution branches. */
  ground(itemId: string, location: OriginalDialogueItemLocation): void
  /** Complete00468090, including current eligibility/cancel/reschedule.
   * Unconditional invocation does not claim an eligible timer always exists. */
  scheduleDecay(itemId: string, delayMs: 172800000): void
}

export const ORIGINAL_DIALOGUE_JUNK_PILE_BASIC = 3023
export const ORIGINAL_DIALOGUE_DROP_DECAY_MS = 172800000
const MAX_LOCATION_OBJECTS = 4096
function invalid(detail: string): never {
  throw Object.assign(new Error(`Original dialogue item drop: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    invalid('capabilities must finish synchronously')
  }
  return value
}
function signed(value: unknown, detail: string): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    invalid(detail)
  return value
}
function flags(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    invalid('execution flags must be a DWORD')
  return value >>> 0
}
function id(value: unknown): asserts value is string {
  sync(value)
  if (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value))
    invalid('invalid retained object identity')
}
function mutation(value: unknown): void {
  sync(value)
  if (value !== undefined) invalid('mutation capabilities must finish without a result')
}
function location(value: OriginalDialogueItemLocation): OriginalDialogueItemLocation {
  if (!Array.isArray(value)) {
    sync(value)
    invalid('native LOCATION must be a plain two-DWORD array')
  }
  if (Object.getPrototypeOf(value) !== Array.prototype) invalid('native LOCATION must be a plain two-DWORD array')
  const length = Object.getOwnPropertyDescriptor(value, 'length')
  if (!length || !('value' in length) || length.value !== 2)
    invalid('native LOCATION must contain exactly two data entries')
  const descriptors = Object.getOwnPropertyDescriptors(value)
  if (Reflect.ownKeys(descriptors).length !== 3) invalid('native LOCATION must contain exactly two data entries')
  const result: number[] = []
  for (const key of ['0', '1']) {
    const entry = descriptors[key],
      coordinate = entry && 'value' in entry ? entry.value : undefined
    if (typeof coordinate !== 'number' || !Number.isInteger(coordinate) || coordinate < 0 || coordinate > 0xffffffff)
      invalid('native LOCATION coordinate must be an unsigned DWORD')
    result.push(coordinate)
  }
  return Object.freeze([result[0]!, result[1]!] as const)
}
function objectList(value: readonly string[]): readonly string[] {
  if (!Array.isArray(value)) {
    sync(value)
    invalid('native object list must be a plain bounded array')
  }
  if (Object.getPrototypeOf(value) !== Array.prototype) invalid('native object list must be a plain bounded array')
  const length = Object.getOwnPropertyDescriptor(value, 'length')
  if (
    !length ||
    !('value' in length) ||
    !Number.isInteger(length.value) ||
    length.value < 0 ||
    length.value > MAX_LOCATION_OBJECTS
  )
    invalid('native object list exceeds the admitted bounds')
  const count = length.value as number,
    descriptors = Object.getOwnPropertyDescriptors(value),
    result: string[] = [],
    seen = new Set<string>()
  if (Reflect.ownKeys(descriptors).length !== count + 1) invalid('native object list requires dense data entries')
  for (let index = 0; index < count; index++) {
    const entry = descriptors[String(index)]
    if (!entry || !('value' in entry)) invalid('native object list requires dense data entries')
    id(entry.value)
    if (seen.has(entry.value)) invalid('duplicate native object list identity')
    seen.add(entry.value)
    result.push(entry.value)
  }
  return result
}
function creation(value: Readonly<{ result: number; id: string | null }>): { result: number; id: string | null } {
  sync(value)
  if (!value || typeof value !== 'object') invalid('missing native creation result and out-handle')
  const resultField = Object.getOwnPropertyDescriptor(value, 'result'),
    idField = Object.getOwnPropertyDescriptor(value, 'id')
  if (!resultField || !('value' in resultField) || !idField || !('value' in idField))
    invalid('native creation result and out-handle must be plain data')
  const result = signed(resultField.value, 'native creation result must be signed32'),
    objectId: unknown = idField.value
  if (objectId !== null) id(objectId)
  if (result !== 0 && objectId === null)
    invalid('successful creation with nil out-handle has no admitted transfer target')
  return { result, id: objectId as string | null }
}
function deferred(executionFlags: number): boolean {
  return (executionFlags & 1) !== 0 && (executionFlags & 2) === 0
}

function tryJunkPile(
  host: OriginalDialogueItemDropHost,
  itemId: string,
  target: OriginalDialogueItemLocation,
): boolean {
  const containers = objectList(host.queryContainers(target, 4))
  for (const containerId of containers) {
    if (
      signed(host.basicPrototype(containerId), 'basic prototype must be signed32') !== ORIGINAL_DIALOGUE_JUNK_PILE_BASIC
    )
      continue
    const slot = signed(host.freeSlot(itemId, containerId), 'free slot must be signed32')
    if (slot === -1) continue
    mutation(host.directInsert(itemId, containerId, slot))
    return true
  }
  const items = objectList(host.groundItems(target, 0x7fe0))
  let pile: string | null = null,
    fallbackAccepted = false
  for (const groundId of items) {
    if (pile === null) {
      const created = creation(host.create(ORIGINAL_DIALOGUE_JUNK_PILE_BASIC, target))
      pile = created.id
      if (created.result === 0) {
        fallbackAccepted = deferred(flags(host.executionFlags()))
        break
      }
    }
    // A successful creation has a nonnil retained handle. Native ignores the
    // normal wrapper result and continues the materialized item-list snapshot.
    mutation(host.transfer(groundId, pile!))
  }
  if (pile !== null) {
    const slot = signed(host.freeSlot(itemId, pile), 'free slot must be signed32')
    if (slot !== -1) {
      mutation(host.directInsert(itemId, pile, slot))
      return true
    }
  }
  return fallbackAccepted
}

/** Full00466E50/00466EF0 orchestration. Primary C+ASM are privately retained at
 * local-data/research/original-key-gifts-2026-10-17/primary-attempt3/.
 * Map/source/registry/list ordering and all native leaves are host obligations;
 * this pure kernel does not itself admit a runtime junk-pile/drop capability.
 *4096-entry arrays and malformed return rejection are modern admission bounds. */
export function dropOriginalDialogueItem(
  host: OriginalDialogueItemDropHost,
  itemId: string,
  nativeLocation: OriginalDialogueItemLocation,
): void {
  if (!host || typeof host.guard !== 'function') invalid('a shared script draft guard is required')
  host.guard(() => {
    id(itemId)
    const target = location(nativeLocation)
    if (deferred(flags(host.executionFlags()))) {
      mutation(host.defer(Object.freeze({ operation: 0x1b as const, itemId, location: target })))
      return
    }
    if (!tryJunkPile(host, itemId, target)) mutation(host.ground(itemId, target))
    mutation(host.scheduleDecay(itemId, ORIGINAL_DIALOGUE_DROP_DECAY_MS))
  })
}
