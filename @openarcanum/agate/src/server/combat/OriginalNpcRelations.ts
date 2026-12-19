// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatObjectId as Id } from './OriginalCombatContext'
/** Native45D110/45D320/4AE3A0. Party, reputation and current words belong to
 * the caller's actual invocation. Numeric return values retain native meaning. */
export interface OriginalNpcRelationsHost {
  guard<T>(body: () => T): T
  intField(actor: Id, field: number): number
  leader(actor: Id): Id
  pcLeader(actor: Id): Id
  reputationFaction(pc: Id, faction: number): number
}
const own = Object.getOwnPropertyDescriptor,
  apply = Reflect.apply,
  prototype = Object.getPrototypeOf,
  nativePromise = Promise,
  promisePrototype = Promise.prototype,
  then = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = own(Promise, Symbol.species)!.get
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC relation: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_NPC_RELATION' })
}
function call(h: OriginalNpcRelationsHost, key: keyof OriginalNpcRelationsHost, args: unknown[] = []): unknown {
  if (!h || typeof h !== 'object' || types.isProxy(h)) fail('own synchronous ports required')
  const d = own(h, key)
  if (
    !d ||
    !Object.hasOwn(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('own synchronous port required: ' + key)
  const value = apply(d.value, h, args)
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
    if (!types.isProxy(value) && types.isPromise(value) && prototype(value) === promisePrototype) {
      const c = own(value, 'constructor'),
        b = own(promisePrototype, 'constructor'),
        s = own(nativePromise, species)
      if (
        (!c || (Object.hasOwn(c, 'value') && c.value === nativePromise)) &&
        b &&
        Object.hasOwn(b, 'value') &&
        b.value === nativePromise &&
        s?.get === speciesGetter
      )
        void apply(then, value, [undefined, () => {}])
    }
    fail('native scalar required: ' + key)
  }
  return value
}
function integer(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native word required')
  return value
}
function identity(value: unknown): Id {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('native identity required')
  return value as Id
}
const field = (h: OriginalNpcRelationsHost, a: Id, key: number) => integer(call(h, 'intField', [a, key])),
  leader = (h: OriginalNpcRelationsHost, a: Id) => identity(call(h, 'leader', [a])),
  pcLeader = (h: OriginalNpcRelationsHost, a: Id) => identity(call(h, 'pcLeader', [a]))
function guarded(h: OriginalNpcRelationsHost, a: Id, b: Id, body: () => number): number {
  identity(a)
  identity(b)
  let invoked = false,
    complete = false,
    expected: number | undefined
  const result = call(h, 'guard', [
    () => {
      if (invoked) fail('native guard replay')
      invoked = true
      expected = body()
      complete = true
      return expected
    },
  ])
  if (!invoked || !complete || result !== expected) fail('actual synchronous native guard result required')
  return integer(result)
}
const faction = (h: OriginalNpcRelationsHost, a: Id) => (field(h, a, 0x14f) === 16 ? field(h, a, 0x124) : 0),
  origin = (h: OriginalNpcRelationsHost, a: Id) => (field(h, a, 0x14f) === 16 ? field(h, a, 0x123) : 0)
function sameOrigin(h: OriginalNpcRelationsHost, a: Id, b: Id): 0 | 1 {
  const first = origin(h, a)
  return first !== 0 && first === origin(h, b) ? 1 : 0
}
function allies(h: OriginalNpcRelationsHost, a: Id, b: Id): 0 | 1 {
  const firstType = field(h, a, 0x14f),
    secondType = field(h, b, 0x14f)
  let pc: Id, group: number
  if (firstType === 15) {
    if (secondType === 15) return 0
    if (pcLeader(h, b) === a) return 1
    group = faction(h, b)
    pc = a
  } else {
    if (secondType !== 15) {
      const firstPcLeader = pcLeader(h, a)
      if (firstPcLeader !== null && pcLeader(h, b) === firstPcLeader) return 1
      const firstLeader = leader(h, a)
      if (firstLeader === b) return 1
      const secondLeader = leader(h, b)
      if (secondLeader === a) return 1
      if (firstLeader !== null && secondLeader === firstLeader) return 1
      const firstFaction = faction(h, a)
      if (firstFaction === 0) return 0
      return firstFaction === faction(h, b) ? 1 : 0
    }
    if (pcLeader(h, a) === b) return 1
    group = faction(h, a)
    pc = b
  }
  return group !== 0 && integer(call(h, 'reputationFaction', [pc, group])) !== 0 ? 1 : 0
}
export function originalNpcAllies(h: OriginalNpcRelationsHost, a: Id, b: Id): 0 | 1 {
  return guarded(h, a, b, () => allies(h, a, b)) as 0 | 1
}
export function originalNpcSameOrigin(h: OriginalNpcRelationsHost, a: Id, b: Id): 0 | 1 {
  return guarded(h, a, b, () => sameOrigin(h, a, b)) as 0 | 1
}
export function originalNpcProtection(h: OriginalNpcRelationsHost, a: Id, b: Id): 0 | 1 | 2 | 3 | 4 {
  return guarded(h, a, b, () => {
    if (a === b) return 4
    const direct = leader(h, a)
    if (direct !== null && direct === b) return 3
    if ((field(h, a, 0x14) & 0x08000000) !== 0) return 0
    if (allies(h, a, b) !== 0) return 1
    return field(h, a, 0x128) === 5 && sameOrigin(h, a, b) !== 0 ? 2 : 0
  }) as 0 | 1 | 2 | 3 | 4
}
