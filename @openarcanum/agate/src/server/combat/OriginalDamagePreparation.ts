// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatContext, OriginalCombatObjectId as Id } from './OriginalCombatContext'

/** Entry through damage-total selection in 4B4390. The caller still owns
 * status/item effects, HP/FT/Poison setters, credit, AI and the weapon tail.
 * A prepared result is not permission to publish any of those effects. */
export interface OriginalDamagePreparationHost {
  guard<T>(body: () => T): T
  processingAllowed(): boolean
  forwardDamage(context: OriginalCombatContext): boolean //4B5520
  multiplayerFlags(): number
  intField(actor: Id, field: 0x14f | 0xda | 0x14 | 0x13 | 0xdb | 0x57 | 0x70): number
  takingDamage(context: OriginalCombatContext): boolean //441980 event23; caller owns recursion guard
  criticalEffects(context: OriginalCombatContext): void //4B5F40
  resolveResistance(context: OriginalCombatContext): void //4B6860, complete ordered queries
  attackerIsPc(actor: Id): boolean //40DA20: numeric PC family, not local-player identity
  difficulty(): number //404590
  currentHp(actor: Id): number //43D600
}
export type OriginalDamagePreparation =
  | Readonly<{
      status: 'ignored'
      reason:
        | 'forwarded'
        | 'legacy-client'
        | 'null-target'
        | 'script-veto'
        | 'object-flags'
        | 'nigh-invulnerable'
        | 'type-zero'
    }>
  | Readonly<{
      status: 'prepared'
      targetType: number
      initialSpellFlags: number
      effectFlags: number
      totalDamage: number
    }>
function fail(detail: string): never {
  throw Object.assign(new Error('Original damage preparation: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_DAMAGE_PREPARATION',
  })
}
const own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  apply = Reflect.apply,
  promisePrototype = Promise.prototype,
  then = Promise.prototype.then,
  NativePromise = Promise,
  species = Symbol.species,
  speciesGetter = own(Promise, species)!.get
function call(
  h: OriginalDamagePreparationHost,
  name: keyof OriginalDamagePreparationHost,
  args: unknown[] = [],
): unknown {
  if (!h || typeof h !== 'object' || types.isProxy(h)) fail('ordinary native ports required')
  const d = own(h, name)
  if (
    !d ||
    !has(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('synchronous own port required: ' + name)
  const value = apply(d.value, h, args)
  if (types.isPromise(value)) {
    if (!types.isProxy(value) && Object.getPrototypeOf(value) === promisePrototype) {
      const c = own(value, 'constructor'),
        b = own(promisePrototype, 'constructor'),
        s = own(NativePromise, species)
      if (
        (!c || (has(c, 'value') && c.value === NativePromise)) &&
        b &&
        has(b, 'value') &&
        b.value === NativePromise &&
        s?.get === speciesGetter
      )
        apply(then, value, [undefined, () => {}])
    }
    fail('synchronous result required: ' + name)
  }
  return value
}
function i32(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff) fail('signed32 required')
  return v
}
function word(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0xffffffff) fail('DWORD required')
  return v >>> 0
}
function bool(v: unknown): boolean {
  if (typeof v !== 'boolean') fail('native Boolean required')
  return v
}
function id(v: unknown): Id {
  if (v !== null && (typeof v !== 'string' || !v || v.length > 4096 || /[\x00-\x1f\x7f]/.test(v)))
    fail('object identity required')
  return v as Id
}
function member(c: OriginalCombatContext, key: keyof OriginalCombatContext): unknown {
  if (!c || typeof c !== 'object' || types.isProxy(c)) fail('actual own-data context required')
  const d = own(c, key)
  if (!d || !has(d, 'value')) fail('own context DATA required: ' + key)
  return d.value
}
function channels(c: OriginalCombatContext): [number, number, number, number, number] {
  const a = member(c, 'damage')
  if (
    !Array.isArray(a) ||
    types.isProxy(a) ||
    Object.getPrototypeOf(a) !== Array.prototype ||
    a.length !== 5 ||
    Reflect.ownKeys(a).length !== 6
  )
    fail('five dense native channels required')
  for (let i = 0; i < 5; i++) {
    const d = own(a, String(i))
    if (!d || !has(d, 'value') || !d.writable) fail('mutable own channel DATA required')
    i32(d.value)
  }
  return a as [number, number, number, number, number]
}
export function prepareOriginalImpactDamage(
  h: OriginalDamagePreparationHost,
  c: OriginalCombatContext,
): OriginalDamagePreparation {
  let invoked = false,
    complete = false,
    result: OriginalDamagePreparation | undefined
  const returned = call(h, 'guard', [
    () => {
      if (invoked) fail('guard replay')
      invoked = true
      const ignored = (reason: Extract<OriginalDamagePreparation, { status: 'ignored' }>['reason']) =>
          Object.freeze({ status: 'ignored' as const, reason }),
        mutation = (name: 'criticalEffects' | 'resolveResistance') => {
          if (call(h, name, [c]) !== undefined) fail('void native mutation required: ' + name)
        },
        run = (): OriginalDamagePreparation => {
          if (!bool(call(h, 'processingAllowed'))) {
            if (bool(call(h, 'forwardDamage', [c]))) return ignored('forwarded')
            if ((word(call(h, 'multiplayerFlags')) & 2) === 0) return ignored('legacy-client')
          }
          const target = id(member(c, 'targetId'))
          if (target === null) return ignored('null-target')
          const field = (actor: Id, key: Parameters<OriginalDamagePreparationHost['intField']>[1]) =>
              word(call(h, 'intField', [actor, key])),
            targetType = field(target, 0x14f)
          let initialSpellFlags = 0
          if (targetType === 15 || targetType === 16) {
            const flags = field(target, 0xda)
            initialSpellFlags = field(target, 0x14)
            if (flags & 0x20000004) channels(c)[1] = 0
            else if (initialSpellFlags & 0x10000) channels(c).fill(0)
          }
          if (!bool(call(h, 'takingDamage', [c]))) return ignored('script-veto')
          if (field(target, 0x13) & 0x400001) return ignored('object-flags')
          if ((targetType === 15 || targetType === 16) && (field(target, 0xdb) & 0x200) !== 0) {
            const weapon = id(member(c, 'weaponId'))
            if (weapon === null || (field(weapon, 0x57) & 0x40000) === 0) {
              channels(c).fill(0)
              i32(member(c, 'totalDamage'))
              c.totalDamage = 0
              return ignored('nigh-invulnerable')
            }
          }
          if (targetType === 0) return ignored('type-zero')
          if (word(member(c, 'flags')) & 4) mutation('criticalEffects')
          mutation('resolveResistance')
          const damage = channels(c)
          let effectFlags = word(member(c, 'damageFlags')),
            total = effectFlags & 5 ? i32(call(h, 'currentHp', [target])) : (damage[0] + damage[2] + damage[3]) | 0
          if (damage[3] > 0) effectFlags |= 0x100000
          const weapon = id(member(c, 'weaponId'))
          if (weapon !== null && field(weapon, 0x14f) === 5 && (field(weapon, 0x70) & 0x100) !== 0)
            effectFlags |= 0x100000
          if (bool(call(h, 'attackerIsPc', [id(member(c, 'attackerId'))]))) {
            const network = word(call(h, 'multiplayerFlags'))
            if ((network & 1) === 0 || (network & 2) !== 0) c.difficulty = i32(call(h, 'difficulty'))
            const difficulty = i32(member(c, 'difficulty'))
            if (difficulty === 0) total = (total + Math.trunc(total / 2)) | 0
            else if (difficulty === 2) total = (total - Math.trunc(total / 4)) | 0
          }
          if (effectFlags & 0x20) total = Math.imul(total, 3)
          else if (effectFlags & 0x10) total = Math.imul(total, 2)
          else if (effectFlags & 8) total = (total + Math.trunc(total / 2)) | 0
          // Fire/DamageArmor only changes the original local effect word here.
          // Neither the final total nor that word is written to the packet yet.
          return Object.freeze({
            status: 'prepared',
            targetType,
            initialSpellFlags,
            effectFlags: effectFlags >>> 0,
            totalDamage: total,
          })
        }
      result = run()
      complete = true
      return result
    },
  ])
  if (!invoked || !complete || returned !== result) fail('actual synchronous guard result required')
  return result!
}
