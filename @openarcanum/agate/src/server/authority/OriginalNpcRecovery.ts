// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalNpcAgendaContext, OriginalNpcAgendaHandle } from './OriginalNpcAgenda'

type Handle = OriginalNpcAgendaHandle
/** Native4CCA90/4ABF10 recovery categories; not spell IDs. */
export type OriginalNpcRecoverySpellCategory = 4 | 5 | 6 | 7 | 8 | 9
export interface OriginalNpcRecoveryHost {
  guard<T>(body: () => T): T
  sleeping(actor: Handle): boolean
  controlled(actor: Handle): boolean
  /** DWORD14 of the actual seventeen-DWORD AI packet (4AAA60). */
  healingChance(actor: Handle): number
  random(minimum: number, maximum: number): number
  critterFlags(actor: Handle | null): number
  dead(actor: Handle | null): boolean
  currentHp(actor: Handle | null): number
  maximumHp(actor: Handle | null): number
  fatiguePercentage(actor: Handle): number
  poisonLevel(actor: Handle | null): number
  /** C91F0(actor,10), then AE570(actor,target,item,10), including NULL item. */
  healingItem(actor: Handle): Handle | null
  healingItemStatus(actor: Handle, target: Handle | null, item: Handle | null): number
  /** Owns4CCA90's category-specific candidates, ABF10's actual selection and
   * CCBF0's cleanup. On success it updates this same invocation context. */
  trySpell(
    context: OriginalNpcAgendaContext,
    target: Handle | null,
    category: OriginalNpcRecoverySpellCategory,
  ): boolean
  /**45DDA0's actual PC leader, not merely the direct NPC leader. */
  pcLeader(actor: Handle): Handle | null
  /**441260 list order; the list owner must retain/close its actual lifetime. */
  withFollowers<T>(actor: Handle | null, body: (followers: readonly Handle[]) => T): T
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original NPC recovery: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_NPC_RECOVERY' })
}
function i32(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 result required')
  return value
}
function word(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native DWORD required')
  return value >>> 0
}
function handle(value: unknown): Handle {
  if (!value || typeof value !== 'object' || types.isProxy(value)) fail('actual native handle required')
  const low = Object.getOwnPropertyDescriptor(value, 'low'),
    high = Object.getOwnPropertyDescriptor(value, 'high')
  if (!low || !high || !Object.hasOwn(low, 'value') || !Object.hasOwn(high, 'value')) fail('handle DATA required')
  const l = word(low.value),
    h = word(high.value)
  if (l === 0 && h === 0) fail('non-NULL handle required')
  return value as Handle
}
const same = (a: Handle, b: Handle) => a.low === b.low && a.high === b.high
const descriptor = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  apply = Reflect.apply,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  NativePromise = Promise,
  species = Symbol.species,
  speciesGetter = descriptor(Promise, species)!.get
function call(host: OriginalNpcRecoveryHost, name: keyof OriginalNpcRecoveryHost, args: unknown[]): unknown {
  if (!host || typeof host !== 'object' || types.isProxy(host)) fail('ordinary synchronous host required')
  const d = Object.getOwnPropertyDescriptor(host, name)
  if (
    !d ||
    !Object.hasOwn(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('synchronous port required: ' + name)
  const result = Reflect.apply(d.value, host, args)
  if (types.isPromise(result)) {
    if (!types.isProxy(result) && Object.getPrototypeOf(result) === promisePrototype) {
      const c = descriptor(result, 'constructor'),
        b = descriptor(promisePrototype, 'constructor'),
        s = descriptor(NativePromise, species)
      if (
        (!c || (has(c, 'value') && c.value === NativePromise)) &&
        b &&
        has(b, 'value') &&
        b.value === NativePromise &&
        s?.get === speciesGetter
      )
        apply(promiseThen, result, [undefined, () => {}])
    }
    fail('synchronous result required: ' + name)
  }
  return result
}
function truth(host: OriginalNpcRecoveryHost, name: keyof OriginalNpcRecoveryHost, args: unknown[]): boolean {
  const result = call(host, name, args)
  if (typeof result !== 'boolean') fail('native boolean required: ' + name)
  return result
}
function nullable(host: OriginalNpcRecoveryHost, name: keyof OriginalNpcRecoveryHost, args: unknown[]): Handle | null {
  const value = call(host, name, args)
  return value === null ? null : handle(value)
}
/**4AB400 uses signed IMUL followed by IDIV, not floating-point HP/maxHP. */
export function originalNpcHpPercentage(currentHp: number, maximumHp: number): number {
  const current = i32(currentHp),
    maximum = i32(maximumHp),
    numerator = Math.imul(current, 100)
  if (maximum === 0 || (numerator === -0x80000000 && maximum === -1)) fail('native HP percentage IDIV fault')
  return Math.trunc(numerator / maximum) | 0
}
function spell(
  host: OriginalNpcRecoveryHost,
  context: OriginalNpcAgendaContext,
  target: Handle | null,
  category: OriginalNpcRecoverySpellCategory,
): boolean {
  return truth(host, 'trySpell', [context, target, category])
}
/**4A8AA0. Preserves the native thresholds, target/actor distinction and
 * reached order. Selection ports must perform their real effects or fault. */
function recoverTarget(
  host: OriginalNpcRecoveryHost,
  context: OriginalNpcAgendaContext,
  target: Handle | null,
  permitted: boolean,
): boolean {
  if ((word(call(host, 'critterFlags', [target])) & 0x20000000) !== 0) return false
  if (truth(host, 'dead', [target])) return spell(host, context, target, 9)
  const hp = originalNpcHpPercentage(i32(call(host, 'currentHp', [target])), i32(call(host, 'maximumHp', [target])))
  if (hp > 30 && !permitted) return false
  if (context.state === 0) {
    if (hp < 90) {
      const item = nullable(host, 'healingItem', [context.actor])
      if (i32(call(host, 'healingItemStatus', [context.actor, target, item])) === 0) {
        context.target = target
        context.item = item
        context.action = 3
        context.category = 10
        return true
      }
    }
  } else if (i32(call(host, 'fatiguePercentage', [context.actor])) < 20 && spell(host, context, target, 8)) return true
  if (hp < 40 && spell(host, context, target, 6)) return true
  if (hp < 55 && spell(host, context, target, 5)) return true
  if (i32(call(host, 'poisonLevel', [target])) > 0 && spell(host, context, target, 7)) return true
  if (hp > 69 && (context.state !== 0 || hp > 89)) return false
  return spell(host, context, target, 4)
}
/**4A8940: actor first, then actual PC/direct leader and its followers. The
 * controlled actor makes one1..100 draw for the entire ordered search. */
export function tryOriginalNpcRecovery(host: OriginalNpcRecoveryHost, context: OriginalNpcAgendaContext): boolean {
  let entered = false,
    finished = false,
    accepted: boolean | undefined
  const result = call(host, 'guard', [
    () => {
      if (entered) fail('guard replay')
      entered = true
      const actor = handle(context.actor)
      const run = () => {
        if (truth(host, 'sleeping', [actor]) || context.state === 2) return false
        let permitted = true
        if (truth(host, 'controlled', [actor])) {
          const chance = i32(call(host, 'healingChance', [actor])),
            draw = i32(call(host, 'random', [1, 100]))
          if (draw < 1 || draw > 100) fail('native1..100 random result required')
          permitted = chance >= draw
        }
        if (recoverTarget(host, context, actor, permitted)) return true
        let root = nullable(host, 'pcLeader', [actor])
        //4A89F1 reloads EDI/EBX from context+28/+2C when45DDA0 is NULL.
        // Retain the direct leader, then use self only if both are NULL.
        if (root === null && context.leader !== null) root = handle(context.leader)
        if (root === null) root = actor
        else {
          if (recoverTarget(host, context, root, permitted)) return true
        }
        let visited = false,
          complete = false,
          value: boolean | undefined
        const returned = call(host, 'withFollowers', [
          root,
          (followers: readonly Handle[]) => {
            if (visited) fail('follower list replay')
            visited = true
            if (!Array.isArray(followers) || types.isProxy(followers) || followers.length > 65536)
              fail('bounded native follower list required')
            let found = false
            for (let i = 0; i < followers.length; i++) {
              const d = Object.getOwnPropertyDescriptor(followers, String(i))
              if (!d || !Object.hasOwn(d, 'value')) fail('dense follower handle DATA required')
              const follower = handle(d.value)
              if (!same(follower, actor) && recoverTarget(host, context, follower, permitted)) {
                found = true
                break
              }
            }
            value = found
            complete = true
            return found
          },
        ])
        if (!visited || !complete || returned !== value) fail('actual completed follower traversal required')
        return value!
      }
      accepted = run()
      finished = true
      return accepted
    },
  ])
  if (!entered || !finished || result !== accepted) fail('actual completed guard required')
  return accepted!
}
