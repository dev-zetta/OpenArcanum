// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type Entity from '../../shared/entity/Entity'
import type { AuthorityEntity } from './AuthorityTypes'

export type ConvertedSelectedFlagField = 0x13 | 0x2e | 0x38 | 0x45
export interface ConvertedSelectedDetailsHost {
  /** The caller owns the genuine allocation/component/prototype review. These
   * readers mint no source lineage or original execution capability. */
  assertCurrent(entity: AuthorityEntity): void
  /** Native0045AAA0, supplied from the existing saved world calendar. It is
   * required only if00441D40 reaches its clock read. */
  hour?(): number
}
export class ConvertedSelectedDetailsError extends Error {
  readonly code = 'UNSUPPORTED_ORIGINAL_SELECTED_DETAILS'
  constructor(detail: string) {
    super(`Converted selected details: ${detail}`)
    this.name = 'ConvertedSelectedDetailsError'
  }
}
const fail = (detail: string): never => {
  throw new ConvertedSelectedDetailsError(detail)
}
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) fail(detail)
}
const BASE =
  'Destroyed Off Flat Text SeeThrough ShootThrough Translucent Shrunk DontDraw Invisible NoBlock ClickThrough Inventory Dynamic ProvidesCover HasOverlays HasUnderlays Wading WaterWalking Stoned DontLight TextFloater Invulnerable Extinct TrapPc TrapSpotted DisallowWading MultiplayerLock Frozen AnimatedDead Teleported'.split(
    ' ',
  )
const PORTAL = 'Locked Jammed MagicallyHeld NeverLocked AlwaysLocked LockedDay LockedNight Busted Sticky'.split(' ')
const CONTAINER = [...PORTAL, 'InvenSpawnOnce', 'InvenSpawnIndependent']
const SCENERY =
  'NoAutoAnimate Busted Nocturnal MarksTownmap IsFire Respawnable SoundSmall SoundMedium SoundExtraLarge UnderAll Respawning'.split(
    ' ',
  )
type Family = 'Portal' | 'Container' | 'Scenery'
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'an explicit signed32 field is required',
  )
  return value
}
function synchronous(value: unknown, operation: string): unknown {
  if (value && (typeof value === 'object' || typeof value === 'function')) {
    if (types.isPromise(value)) {
      if (Object.getPrototypeOf(value) === Promise.prototype && !Object.hasOwn(value, 'constructor'))
        void Promise.prototype.then.call(value, undefined, () => {})
      return fail(`${operation} must finish synchronously`)
    }
    check(!types.isProxy(value), `${operation} returned a proxy`)
    for (let current: object | null = value; current; current = Object.getPrototypeOf(current))
      check(!Object.getOwnPropertyDescriptor(current, 'then'), `${operation} must finish synchronously`)
  }
  return value
}
function method(host: ConvertedSelectedDetailsHost, name: 'assertCurrent' | 'hour'): (...args: unknown[]) => unknown {
  check(host && typeof host === 'object' && !types.isProxy(host), 'an explicit readonly host is required')
  const descriptor = Object.getOwnPropertyDescriptor(host, name),
    fn = descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined
  check(
    typeof fn === 'function' && !types.isProxy(fn) && !types.isAsyncFunction(fn) && !types.isGeneratorFunction(fn),
    `synchronous ${name} capability is required`,
  )
  return (...args) => synchronous(Reflect.apply(fn, host, args), name)
}
function review(entity: AuthorityEntity, host: ConvertedSelectedDetailsHost): void {
  check(method(host, 'assertCurrent')(entity) === undefined, 'allocation review must return no value')
}
function family(entity: AuthorityEntity): Family {
  const type = entity.base?.type
  check(
    type === 'Portal' || type === 'Container' || type === 'Scenery',
    'only current Portal, Container and Scenery fields are admitted',
  )
  return type
}
function flagWord(flags: unknown, names: readonly string[]): number {
  check(
    flags && typeof flags === 'object' && typeof Reflect.get(flags, Symbol.iterator) === 'function',
    'an explicit converted flag set is required',
  )
  let result = 0,
    count = 0
  const seen = new Set<string>()
  for (const value of flags as Iterable<unknown>) {
    check(typeof value === 'string' && !seen.has(value) && ++count <= names.length, 'invalid converted flags')
    const bit = names.indexOf(value)
    check(bit >= 0, 'unknown converted flag name')
    seen.add(value)
    result = (result | (2 ** bit)) >>> 0
  }
  return result
}
function flags(entity: AuthorityEntity, field: ConvertedSelectedFlagField): number {
  const type = family(entity)
  if (field === 0x13) return flagWord(entity.base.flags, BASE)
  if (field === 0x2e && type === 'Portal') return flagWord(entity.portal?.flags, PORTAL)
  if (field === 0x38 && type === 'Container') return flagWord(entity.container?.flags, CONTAINER)
  if (field === 0x45 && type === 'Scenery') return flagWord(entity.scenery?.flags, SCENERY)
  return fail('field does not belong to this current object type')
}
export function readConvertedSelectedFlags(
  entity: AuthorityEntity,
  field: ConvertedSelectedFlagField,
  host: ConvertedSelectedDetailsHost,
): number {
  review(entity, host)
  return flags(entity, field)
}
function maximumHp(entity: AuthorityEntity): number {
  family(entity)
  //0043D690's noncritter branch is HP_PTS, then0043D4C0 reads HP_ADJ.
  // The native ADD/SUB are signed32 word arithmetic, with no health clamp.
  const points = signed(entity.base.health?.points),
    adjustment = signed(entity.base.health?.adjustment)
  return (points + adjustment) | 0
}
export function readConvertedSelectedMaximumHp(entity: AuthorityEntity, host: ConvertedSelectedDetailsHost): number {
  review(entity, host)
  return maximumHp(entity)
}
export function readConvertedSelectedCurrentHp(entity: AuthorityEntity, host: ConvertedSelectedDetailsHost): number {
  review(entity, host)
  const maximum = maximumHp(entity),
    damage = signed(entity.base.health?.damage)
  return (maximum - damage) | 0
}
function basicPrototype(entity: AuthorityEntity): number {
  const object = entity as unknown as Entity,
    prototypeId = entity.base.prototype,
    manager = object.manager,
    prototype = manager?.prototypes.get(String(prototypeId))
  check(
    typeof prototypeId === 'number' &&
      Number.isInteger(prototypeId) &&
      prototypeId > 0 &&
      prototypeId <= 0xffffffff &&
      manager &&
      prototype &&
      Reflect.get(object.base, '_prototype') === prototype.base &&
      prototype.manager === manager &&
      prototype.base.prototype === prototypeId &&
      prototype.base.type === entity.base.type,
    'current canonical prototype identity is unavailable',
  )
  // OriginalObject retains the raw tag1 payload as record.prototype;
  // Projection writes that same payload to Base.prototype.0049B290 subtracts20
  // once from the current prototype ObjectID payload to obtain the basic ID.
  return (prototypeId - 20) | 0
}
export function readConvertedSelectedIcon(entity: AuthorityEntity, host: ConvertedSelectedDetailsHost): number {
  review(entity, host)
  const type = family(entity)
  if (type === 'Scenery') return 0x1b5
  if (type === 'Container') {
    switch (basicPrototype(entity)) {
      case 0xbcf:
        return 0x340
      case 0xbd9:
      case 0xbda:
        return 0x342
      case 0xbef:
        return 0x343
      case 0xbf0:
        return 0x341
      case 0xbf1:
        return 0x345
      case 0xbf2:
        return 0x346
      case 0xbf3:
        return 0x347
      case 0xbf4:
        return 0x344
      default:
        return 0x1b3
    }
  }
  const aid = entity.visual?.getCurrent().rawId
  check(
    typeof aid === 'number' && Number.isInteger(aid) && aid >= 0 && aid <= 0xffffffff,
    'current raw ART identity is unavailable',
  )
  return aid >>> 28 === 3 && (aid & 0x400) !== 0 ? 0x1b4 : 0x312
}
/** Exact00441CF0 then00441D40: the current prototype's basic3023 is never
 * lockable, Busted/NeverLocked short-circuit, and every other Portal/Container
 * call reads the clock even when neither day/night flag is set. AlwaysLocked
 * and MagicallyHeld do not manufacture the low Locked bit in this getter. */
export function readConvertedSelectedLocked(entity: AuthorityEntity, host: ConvertedSelectedDetailsHost): boolean {
  review(entity, host)
  const basic = basicPrototype(entity),
    type = family(entity)
  if (basic === 0xbcf || type === 'Scenery') return false
  const word = flags(entity, type === 'Portal' ? 0x2e : 0x38)
  if (word & 0x80 || word & 8) return false
  const hour = method(host, 'hour')()
  review(entity, host)
  check(
    typeof hour === 'number' && Number.isInteger(hour) && hour >= 0 && hour <= 23,
    'a current native calendar hour is required',
  )
  if (word & 0x20 && (hour < 7 || hour > 21)) return false
  if (word & 0x40 && hour >= 7 && hour <= 21) return false
  return (word & 1) !== 0
}
