// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatContext, OriginalCombatObjectId } from './OriginalCombatContext'
type Id = OriginalCombatObjectId
export interface OriginalMeleeAttackHost {
  guard<T>(body: () => T): T
  itemSound(weapon: Id, attacker: Id, target: Id, event: 4 | 5 | 6): number
  playSound(sound: number, volume: 1, actor: Id): number
  objectType(actor: Id): number
  runNpcAi(actor: Id): void //4A84F0, even on an ordinary miss
  /**441980's three original object operands, event and final scalar. */
  objectEvent(actor: Id, item: Id, target: Id, event: 7 | 8 | 0x1a | 0x22 | 0x23, argument: 0): void
  prepareCritical(context: OriginalCombatContext): void //4B6680
  applyDamage(context: OriginalCombatContext): void //4B4390
  actorSound(actor: Id, selector: 0): number //4F0ED0
  spellFlags(actor: Id): number
  initializeContext(attacker: Id, target: Id): OriginalCombatContext //4B2210
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original melee attack: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_MELEE_ATTACK' })
}
function call(h: OriginalMeleeAttackHost, key: keyof OriginalMeleeAttackHost, args: unknown[] = []): any {
  if (!h || types.isProxy(h)) fail('ordinary native ports required')
  const d = Object.getOwnPropertyDescriptor(h, key)
  if (
    !d ||
    !Object.hasOwn(d, 'value') ||
    typeof d.value !== 'function' ||
    types.isProxy(d.value) ||
    types.isAsyncFunction(d.value)
  )
    fail('synchronous own native port required: ' + key)
  const value = Reflect.apply(d.value, h, args)
  if (types.isPromise(value)) fail('synchronous native result required: ' + key)
  return value
}
function signed(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff) fail('signed32 required')
  return v
}
function word(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0xffffffff) fail('DWORD required')
  return v >>> 0
}
function write(h: OriginalMeleeAttackHost, key: keyof OriginalMeleeAttackHost, args: unknown[]): void {
  if (call(h, key, args) !== undefined) fail('void native effect required: ' + key)
}
function context(c: OriginalCombatContext): void {
  if (!c || typeof c !== 'object' || types.isProxy(c)) fail('ordinary combat context required')
  for (const k of ['flags', 'attackerId', 'weaponId', 'targetId']) {
    const d = Object.getOwnPropertyDescriptor(c, k)
    if (!d || !Object.hasOwn(d, 'value')) fail('own combat DATA required: ' + k)
  }
  for (const id of [c.attackerId, c.weaponId, c.targetId])
    if (id !== null && (typeof id !== 'string' || !id || id.length > 2048)) fail('stable object identity required')
}
/**004B3770, including miss sound/AI and the original fire-retaliation slot.
 * The kernel grants no actor, event, damage, context-constructor or AI role. */
export function processOriginalMeleeAttack(h: OriginalMeleeAttackHost, c: OriginalCombatContext): void {
  let entered = false,
    finished = false
  const result = call(h, 'guard', [
    () => {
      if (entered) fail('guard replay')
      entered = true
      context(c)
      const sound = (event: 4 | 5 | 6) => {
        const id = signed(call(h, 'itemSound', [c.weaponId, c.attackerId, c.targetId, event]))
        signed(call(h, 'playSound', [id, 1, c.attackerId]))
      }
      if ((word(c.flags) & 2) === 0) {
        sound(5)
        if (signed(call(h, 'objectType', [c.targetId])) === 16) write(h, 'runNpcAi', [c.targetId])
        if (c.weaponId !== null) {
          write(h, 'objectEvent', [c.attackerId, c.weaponId, c.targetId, 8, 0])
          if (word(c.flags) & 4) write(h, 'objectEvent', [c.attackerId, c.weaponId, c.targetId, 0x23, 0])
        }
      } else {
        if (c.weaponId !== null) {
          write(h, 'objectEvent', [c.attackerId, c.weaponId, c.targetId, 7, 0])
          if (word(c.flags) & 4) write(h, 'objectEvent', [c.attackerId, c.weaponId, c.targetId, 0x22, 0])
        }
        if (c.attackerId !== null && c.targetId !== null)
          write(h, 'objectEvent', [c.targetId, c.attackerId, null, 0x1a, 0])
        write(h, 'prepareCritical', [c])
        write(h, 'applyDamage', [c])
        if ((word(c.flags) & 4) === 0) sound(4)
        else {
          const id = signed(call(h, 'actorSound', [c.targetId, 0]))
          signed(call(h, 'playSound', [id, 1, c.targetId]))
          sound(6)
        }
        if (
          (word(call(h, 'spellFlags', [c.attackerId])) & 0x10) === 0 &&
          (word(call(h, 'spellFlags', [c.targetId])) & 0x10) !== 0
        ) {
          const retaliation = call(h, 'initializeContext', [c.targetId, c.attackerId]) as OriginalCombatContext
          context(retaliation)
          if (retaliation === c || !Array.isArray(retaliation.damage) || retaliation.damage.length !== 5)
            fail('fresh initialized retaliation context required')
          retaliation.damage[3] = 5 // Native50h: fire, not the normal damage cell.
          write(h, 'applyDamage', [retaliation])
        }
      }
      finished = true
    },
  ])
  if (!entered || !finished || result !== undefined) fail('actual synchronous native guard required')
}
