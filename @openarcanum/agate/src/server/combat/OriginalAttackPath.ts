// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId, OriginalCombatLocation } from './OriginalCombatContext'
import type { OriginalRunPath } from '../authority/OriginalQueuedRun'

/** Pure native control only. These mutable numeric records grant no Source,
 * common-cell, Script, path-query, allocation or physical writer capability. */
export interface OriginalAttackPathData {
  readonly sourceId: Exclude<OriginalCombatObjectId, null> // native+00/+04
  from: OriginalCombatLocation // +08/+0C
  target: OriginalCombatLocation // +10/+14
  maximumSteps: number // +18, actual426320 result
  readonly directions: number[] // +1C, aliases the actual path+04 output buffer
  flags: number // +20, mutable native425BF0 result
  partialCount?: number // +24, not initialized until actual41F3C0 writes it
}
interface Base {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  targetId(): OriginalCombatObjectId
  path(): OriginalRunPath // same candidate common physical scratch, no independent writer
  legacyNetworkFlags(): number
  location(id: OriginalCombatObjectId): OriginalCombatLocation
}
export interface OriginalAttackPlanApproachHost extends Base {
  assertionFailed(address: '004280D0', line: number, expression: string): void
  clientPath(): unknown //44EBF0, client branch only
  stackDepth(): number
  targetFlags(target: OriginalCombatObjectId): number //406CA0 field13
  frameRange(): number // signed current frame+40, captured before helpers
  setFrameTarget(target: OriginalCombatLocation): unknown // current frame+30/+34 after actual426320
  slotFlags(): number // current slot+0C, reread for retry permission
  initializePath(
    path: OriginalRunPath,
    from: OriginalCombatLocation,
    target: OriginalCombatLocation,
    source: OriginalCombatObjectId,
  ): number //426320 mutates genuine maximum fields
  preparePath(request: OriginalAttackPathData, mode: 0): number //425BF0 writes request.flags; result ignored only as native nonzero truth
  findPath(request: OriginalAttackPathData): number //41F3C0 writes same directions and partialCount; native DWORD count returned
  isPc(source: OriginalCombatObjectId): number //40DA20
  stopAction(source: OriginalCombatObjectId): unknown //4B7C90, reached non-PC failure only
  replicatePath(target: OriginalCombatLocation): unknown //4ED510 exact current frame target reread after network bit2
  frameTarget(): OriginalCombatLocation | undefined
}
export interface OriginalAttackUpdateApproachTargetHost extends Base {
  frameTarget(): OriginalCombatLocation | undefined // absence refuses iff nonnull target needs the comparison
  continuation(source: OriginalCombatObjectId, target: OriginalCombatObjectId): number //4294F0, nonzero immediate0
  ray(
    source: OriginalCombatObjectId,
    target: OriginalCombatLocation,
  ): Readonly<{ difficulty: number; blockerId: OriginalCombatObjectId }> //4ADE00 exact ordered query, not a clear-path default
  selectWeapon(source: OriginalCombatObjectId): OriginalCombatObjectId //4B23B0
  weaponRange(weapon: OriginalCombatObjectId, source: OriginalCombatObjectId): number //465E30
  stackDepth(): number // fresh before each ancestor-range loop test
  setFrameRange(index: number, value: number): unknown // frame+40, ancestors0..<actual depth only
  cleanupMotion(): unknown //430FC0, mandatory real operation before remaining writes
  frameField90(): number // actual current native frame+90 AFTER cleanup
  setFrameField90(index: number, value: number): unknown // parent frame+90, no guessed semantic name
  slotFlags(): number
  setSlotFlags(value: number): unknown // only real slot flags, never path.flags
}

const descriptor = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  prototype = Object.getPrototypeOf,
  freeze = Object.freeze,
  apply = Reflect.apply,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original attack path: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_ATTACK_PATH' })
}
function scalar(value: unknown): void {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return
  if (!isProxy(value) && isPromise(value) && prototype(value) === promisePrototype) {
    const c = descriptor(value, 'constructor'),
      base = descriptor(promisePrototype, 'constructor'),
      s = descriptor(NativePromise, species)
    if (
      (!c || (own(c, 'value') && c.value === NativePromise)) &&
      base &&
      own(base, 'value') &&
      base.value === NativePromise &&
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
    fail('native retained object identity required')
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
  const d = descriptor(value, key)!
  if (d.writable !== true) fail('writable native candidate field required')
  ;(value as Record<string, unknown>)[key] = next
}
function location(value: unknown): OriginalCombatLocation {
  return freeze({ low: bits(data(value, 'low')), high: bits(data(value, 'high')) })
}
function same(a: OriginalCombatLocation, b: OriginalCombatLocation): boolean {
  return a.low === b.low && a.high === b.high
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
function pathFlags(p: OriginalRunPath): number {
  return bits(data(p, 'flags'))
}
function target(host: { frameTarget(): OriginalCombatLocation | undefined }): OriginalCombatLocation {
  const value = host.frameTarget()
  if (value === undefined) fail('current frame target LOCATION is unavailable')
  return location(value)
}
function assertion(host: OriginalAttackPlanApproachHost, line: number, expression: string): void {
  const value = host.assertionFailed('004280D0', line, expression)
  scalar(value)
  if (value !== undefined) fail('native assertion must return no result')
}
function requestClose(request: OriginalAttackPathData, source: string, buffer: number[], p: OriginalRunPath): void {
  if (
    data(request, 'sourceId') !== source ||
    data(request, 'directions') !== buffer ||
    data(p, 'directions') !== buffer
  )
    fail('native path request source/output-buffer identity changed')
}
function install(p: OriginalRunPath, request: OriginalAttackPathData, count: number): void {
  write(p, 'count', count)
  write(p, 'from', location(data(request, 'from')))
  write(p, 'target', location(data(request, 'target')))
}
/**4280D0. The actual425BF0(mode0) and41F3C0 ports own their complete
 * native results. Their mutable PathData flags are compared AFTER the first
 * attempt; this is not a guessed clear-route or ordinary mode1 retry. */
export function originalAttackPlanApproach(host: OriginalAttackPlanApproachHost): 0 | 1 {
  return host.guard<0 | 1>(() => {
    const source = object(host.sourceId()),
      destination = object(host.targetId())
    if (source === null) assertion(host, 0x16ee, 'sourceObj != OBJ_HANDLE_NULL')
    if (destination === null) assertion(host, 0x16ef, 'targetObj != OBJ_HANDLE_NULL')
    if (source === null || destination === null) return 0
    const network = bits(host.legacyNetworkFlags())
    if ((network & 1) !== 0 && (network & 2) === 0) {
      scalar(host.clientPath())
      return 1
    }
    const p = path(host.path())
    write(p, 'ownerDepth', depth(host.stackDepth()))
    if ((bits(host.targetFlags(destination)) & 3) !== 0) return 0
    const range = signed(host.frameRange()),
      from = location(host.location(source)),
      to = location(host.location(destination)),
      maximum = bits(host.initializePath(p, from, to, source))
    scalar(host.setFrameTarget(to))
    const initial: 0 | 1 = range === 0 ? 0 : 1,
      flags = (bits(host.slotFlags()) & 0x4000) !== 0 ? initial : 0,
      buffer = data(p, 'directions')
    if (!Array.isArray(buffer) || isProxy(buffer)) fail('actual native direction buffer required')
    const request: OriginalAttackPathData = {
      sourceId: source,
      from,
      target: to,
      maximumSteps: maximum,
      directions: buffer,
      flags,
    }
    const first = bits(host.preparePath(request, 0))
    requestClose(request, source, buffer, p)
    let count = first !== 0 ? bits(host.findPath(request)) | 0 : 0
    requestClose(request, source, buffer, p)
    install(p, request, count)
    const replicate = () => {
      if ((bits(host.legacyNetworkFlags()) & 2) !== 0) scalar(host.replicatePath(target(host)))
    }
    if (count !== 0) {
      write(p, 'index', 0)
      write(p, 'flags', (pathFlags(p) & 0xfffffffc) >>> 0)
      replicate()
      return 1
    }
    if (initial !== bits(data(request, 'flags')) && (bits(host.slotFlags()) & 0x4000) === 0) {
      request.flags = initial
      const prepared = bits(host.preparePath(request, 0))
      requestClose(request, source, buffer, p)
      if (prepared !== 0) {
        count = bits(host.findPath(request)) | 0
        requestClose(request, source, buffer, p)
        install(p, request, count)
        if (count !== 0) {
          write(p, 'flags', (pathFlags(p) & 0xfffffffc) >>> 0)
          write(p, 'index', 0)
          if (range > 0) {
            count = (count - range + 1) | 0
            write(p, 'count', count)
            if (count < 1) {
              if (bits(host.isPc(source)) === 0) scalar(host.stopAction(source))
              return 0
            }
          }
          replicate()
          return 1
        }
      }
    }
    if (bits(host.isPc(source)) === 0) scalar(host.stopAction(source))
    return 0
  })
}
/**425590. The native changed-target path bypasses continuation and ray. On
 * the unchanged path a successful4294F0 returns0 immediately; only its false
 * result can reach4ADE00 and the ancestor range writes. Slot+0C, not path+C00,
 * receives the native FFFFFFCF mask at425704. */
export function originalAttackUpdateApproachTarget(host: OriginalAttackUpdateApproachTargetHost): 0 | 1 {
  return host.guard<0 | 1>(() => {
    const destination = object(host.targetId()),
      source = object(host.sourceId())
    let to: OriginalCombatLocation | null = null,
      p: OriginalRunPath | undefined
    const current = () => p ?? (p = path(host.path()))
    if (destination !== null) {
      to = location(host.location(destination))
      if (!same(target(host), to)) {
        const actual = current()
        write(actual, 'flags', (pathFlags(actual) | 4) >>> 0)
      }
    }
    if ((pathFlags(current()) & 4) === 0 && to !== null && (to.low !== 0 || to.high !== 0)) {
      if (bits(host.continuation(source, destination)) !== 0) return 0
      const ray = host.ray(source, to),
        difficulty = signed(data(ray, 'difficulty'))
      if (difficulty < 26) {
        const blocker = object(data(ray, 'blockerId'))
        if (blocker === null || blocker === destination) {
          const weapon = object(host.selectWeapon(source))
          if (weapon !== null) {
            const range = bits(host.weaponRange(weapon, source)) | 0
            if (depth(host.stackDepth()) > 0) {
              let index = 0
              do {
                scalar(host.setFrameRange(index, range))
                index++
              } while (index < depth(host.stackDepth()))
            }
            const actual = current()
            write(actual, 'flags', (pathFlags(actual) | 4) >>> 0)
          }
        }
      }
    }
    if ((pathFlags(current()) & 0xc) === 0) return 0
    scalar(host.cleanupMotion())
    const actualDepth = depth(host.stackDepth())
    if (actualDepth > 0) {
      const value = bits(host.frameField90())
      scalar(host.setFrameField90(actualDepth - 1, value))
    }
    const actual = current()
    write(actual, 'flags', ((pathFlags(actual) & 0xfffffffb) | 1) >>> 0)
    const flags = bits(host.slotFlags()) & 0xffffffcf
    scalar(host.setSlotFlags(flags >>> 0))
    if ((pathFlags(actual) & 8) !== 0) {
      const network = bits(host.legacyNetworkFlags())
      if ((network & 1) === 0 || (network & 2) !== 0) scalar(host.setSlotFlags((flags | 2) >>> 0))
    }
    return 1
  })
}
