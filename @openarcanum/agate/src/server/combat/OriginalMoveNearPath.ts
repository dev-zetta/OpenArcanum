// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId, OriginalCombatLocation } from './OriginalCombatContext'
import type { OriginalAttackPathData } from './OriginalAttackPath'
import type { OriginalRunPath } from '../authority/OriginalQueuedRun'

/** Numeric control only. The host must own the actual Source/Reference,
 * candidate path bank, temporary object flags and complete path services. */
export interface OriginalMoveNearPathHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  targetId(): OriginalCombatObjectId
  assertionFailed(address: '00427990', line: number, expression: string): void
  legacyNetworkFlags(): number
  clientPath(): unknown //44EBF0
  path(): OriginalRunPath
  stackDepth(): number
  targetFlags(target: OriginalCombatObjectId): number //406CA0 field13
  frameRange(): number //signed32 frame40, sign extended by the original
  targetType(target: OriginalCombatObjectId): number //406CA0 field14F
  setTargetOff(target: OriginalCombatObjectId): unknown //43D0E0(target,2)
  clearTargetOff(target: OriginalCombatObjectId): unknown //43D280(target,2)
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  initializePath(
    path: OriginalRunPath,
    from: OriginalCombatLocation,
    to: OriginalCombatLocation,
    source: OriginalCombatObjectId,
  ): number //426320
  setFrameTarget(to: OriginalCombatLocation): unknown
  frameTarget(): OriginalCombatLocation | undefined
  slotFlags(): number
  preparePath(request: OriginalAttackPathData, mode: 1): number //425BF0, ALL attempts use1
  findPath(request: OriginalAttackPathData): number //41F3C0
  isPc(source: OriginalCombatObjectId): number
  stopAction(source: OriginalCombatObjectId): unknown //4B7C90
  replicatePath(to: OriginalCombatLocation): unknown //4ED510
}
export interface OriginalMoveTargetHost {
  guard<T>(body: () => T): T
  targetId(): OriginalCombatObjectId
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  frameTarget(): OriginalCombatLocation | undefined
  path(): OriginalRunPath
  cleanupMotion(): unknown //430FC0, return value deliberately ignored
  stackDepth(): number
  frameField90(): number //fresh AFTER430FC0
  setFrameField90(index: number, value: number): unknown
  slotFlags(): number
  setSlotFlags(value: number): unknown
  legacyNetworkFlags(): number
}
const descriptor = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  prototype = Object.getPrototypeOf,
  apply = Reflect.apply,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = descriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original MoveNear path: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_MOVE_NEAR_PATH' })
}
function scalar(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  if (!isProxy(value) && isPromise(value) && prototype(value) === promisePrototype) {
    const c = descriptor(value, 'constructor'),
      base = descriptor(promisePrototype, 'constructor'),
      s = descriptor(Promise, species)
    if (
      (!c || (own(c, 'value') && c.value === Promise)) &&
      base &&
      own(base, 'value') &&
      base.value === Promise &&
      s &&
      own(s, 'get') &&
      s.get === speciesGetter
    )
      apply(promiseThen, value, [undefined, () => {}])
  }
  fail('native port must complete synchronously with a scalar result')
}
function bits(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native DWORD required')
  return value >>> 0
}
function signed(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 native operand required')
  return value
}
function object(value: unknown): OriginalCombatObjectId {
  scalar(value)
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('retained native object identity required')
  return value as OriginalCombatObjectId
}
function data(value: unknown, key: string): unknown {
  if (!value || typeof value !== 'object' || isProxy(value)) fail('native own-DATA record required')
  if (isPromise(value)) scalar(value)
  const d = descriptor(value, key)
  if (!d || !own(d, 'value')) fail('native field must be own DATA')
  return d.value
}
function write(value: object, key: string, next: unknown): void {
  data(value, key)
  if (descriptor(value, key)!.writable !== true) fail('writable native candidate field required')
  ;(value as Record<string, unknown>)[key] = next
}
function location(value: unknown): OriginalCombatLocation {
  return Object.freeze({ low: bits(data(value, 'low')), high: bits(data(value, 'high')) })
}
function depth(value: unknown): number {
  const d = signed(value)
  if (d < -1 || d > 7) fail('native eight-frame stack depth required')
  return d
}
function path(value: unknown): OriginalRunPath {
  if (!value || typeof value !== 'object' || isProxy(value) || isPromise(value))
    fail('actual numeric path candidate required')
  return value as OriginalRunPath
}
function flags(p: OriginalRunPath): number {
  return bits(data(p, 'flags'))
}
function frameTarget(h: { frameTarget(): OriginalCombatLocation | undefined }): OriginalCombatLocation {
  const value = h.frameTarget()
  if (value === undefined) fail('current frame target LOCATION is unavailable')
  return location(value)
}
function assertion(h: OriginalMoveNearPathHost, line: number, expression: string): void {
  const value = h.assertionFailed('00427990', line, expression)
  scalar(value)
  if (value !== undefined) fail('native assertion must return no result')
}

/**427990 from the supplied executable. This is NOT4280D0: mode1, a
 * temporary-Off type gate, signed count thresholds and four possible searches
 * are observable. First attempts retain the original endpoints; only retries
 * install provider-rewritten endpoints. No guessed range trim is added.
 *
 * The early refused retry at427CB1 returns before the temporary-Off clear.
 * Keep that original ordering; host.guard owns rollback on actual faults. */
export function originalMoveNearObjectPath(h: OriginalMoveNearPathHost): 0 | 1 {
  return h.guard<0 | 1>(() => {
    const source = object(h.sourceId()),
      target = object(h.targetId())
    if (source === null) assertion(h, 0x15b4, 'sourceObj != OBJ_HANDLE_NULL')
    if (target === null) assertion(h, 0x15b5, 'targetObj != OBJ_HANDLE_NULL')
    if (source === null || target === null) return 0
    const network = bits(h.legacyNetworkFlags())
    if ((network & 1) !== 0 && (network & 2) === 0) {
      scalar(h.clientPath())
      return 1
    }
    const p = path(h.path())
    write(p, 'ownerDepth', depth(h.stackDepth()))
    if ((bits(h.targetFlags(target)) & 3) !== 0) return 0
    const originalRange = signed(h.frameRange()),
      type = bits(h.targetType(target)),
      temporaryOff = type === 2 || type === 15 || type === 16 || type === 3
    let range = originalRange,
      threshold = 0
    if (temporaryOff) {
      scalar(h.setTargetOff(target))
      range = 0
      threshold = 1
    }
    const from = location(h.location(source)),
      to = location(h.location(target)),
      maximum = bits(h.initializePath(p, from, to, source))
    scalar(h.setFrameTarget(to))
    const initial = range === 0 ? 0 : 1,
      buffer = data(p, 'directions')
    if (!Array.isArray(buffer) || isProxy(buffer)) fail('actual native direction buffer required')
    const request: OriginalAttackPathData = {
      sourceId: source,
      from,
      target: to,
      maximumSteps: maximum,
      directions: buffer,
      flags: (bits(h.slotFlags()) & 0x4000) !== 0 ? initial : 0,
    }
    const close = () => {
      if (
        data(request, 'sourceId') !== source ||
        data(request, 'directions') !== buffer ||
        data(p, 'directions') !== buffer
      )
        fail('native path request source/output-buffer identity changed')
    }
    const prepare = () => {
      const value = bits(h.preparePath(request, 1))
      close()
      return value
    }
    const find = () => {
      const count = bits(h.findPath(request)) | 0
      close()
      return count
    }
    const install = (count: number, rewritten: boolean) => {
      write(p, 'count', count)
      write(p, 'from', rewritten ? location(data(request, 'from')) : from)
      write(p, 'target', rewritten ? location(data(request, 'target')) : to)
    }
    const reset = () => {
      write(p, 'index', 0)
      write(p, 'flags', (flags(p) & 0xfffffffc) >>> 0)
    }
    const clear = () => scalar(h.clearTargetOff(target))
    const decrement = () => write(p, 'count', ((bits(data(p, 'count')) | 0) - 1) | 0)
    const success = (): 1 => {
      if ((bits(h.legacyNetworkFlags()) & 2) !== 0) scalar(h.replicatePath(frameTarget(h)))
      return 1
    }
    const stop = (): 0 => {
      if (bits(h.isPc(source)) === 0) scalar(h.stopAction(source))
      return 0
    }
    let count = prepare() !== 0 ? find() : 0
    install(count, false)
    if (count > threshold) {
      reset()
      if (temporaryOff) {
        clear()
        decrement()
      }
      return success()
    }
    if (initial !== bits(data(request, 'flags')) && (bits(h.slotFlags()) & 0x4000) === 0) {
      request.flags = initial
      if (prepare() === 0) return stop()
      count = find()
      install(count, true)
      if (count > threshold) {
        reset()
        if (range > 0) {
          count = (count - range + 1) | 0
          write(p, 'count', count)
          if (count < 1) return stop()
        }
        if (temporaryOff) {
          clear()
          decrement()
        }
        return success()
      }
    }
    if (temporaryOff) clear()
    if (range === 0 && originalRange !== 0) {
      // Reinitialize the SAME stack PathData fields;41F3C0's partialCount and
      // the output buffer are not cleared by this native fallback.
      request.from = from
      request.target = to
      request.maximumSteps = maximum
      request.flags = (bits(h.slotFlags()) & 0x4000) !== 0 ? 1 : 0
      count = prepare() !== 0 ? find() : 0
      install(count, false)
      if (count > 0) {
        reset()
        return success()
      }
      if (bits(data(request, 'flags')) !== 1 && (bits(h.slotFlags()) & 0x4000) === 0) {
        request.flags = 1
        if (prepare() === 0) return stop()
        count = find()
        install(count, true)
        if (count > 0) {
          reset()
          if (originalRange > 0) {
            count = (count - originalRange + 1) | 0
            write(p, 'count', count)
            if (count < 1) return 0
          }
          return success()
        }
      }
    }
    return stop()
  })
}

/**4254C0. Moving-target maintenance for61. Unlike425590 it has no
 * continuation/ray/weapon test. Even a false430FC0 result proceeds to the
 * parent counter copy, path reset and slot flags, in that order. */
export function originalMoveTarget(h: OriginalMoveTargetHost): 0 | 1 {
  return h.guard<0 | 1>(() => {
    const target = object(h.targetId())
    let p: OriginalRunPath | undefined
    const current = () => p ?? (p = path(h.path()))
    if (target !== null) {
      const to = location(h.location(target)),
        old = frameTarget(h)
      if (to.low !== old.low || to.high !== old.high) {
        const actual = current()
        write(actual, 'flags', (flags(actual) | 4) >>> 0)
      }
    }
    if ((flags(current()) & 12) === 0) return 0
    scalar(h.cleanupMotion())
    const actualDepth = depth(h.stackDepth())
    if (actualDepth > 0) scalar(h.setFrameField90(actualDepth - 1, bits(h.frameField90())))
    const actual = current()
    write(actual, 'flags', ((flags(actual) & 0xfffffffb) | 1) >>> 0)
    const slot = (bits(h.slotFlags()) & 0xffffffcf) >>> 0
    scalar(h.setSlotFlags(slot))
    if ((flags(actual) & 8) !== 0) {
      const network = bits(h.legacyNetworkFlags())
      if ((network & 1) === 0 || (network & 2) !== 0) scalar(h.setSlotFlags((slot | 2) >>> 0))
    }
    return 1
  })
}
