// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
type Id = string | null
/**4AEE50. These ports do not grant Source identity, perception, script or
 * reaction permission. The actual caller supplies those owners in one draft. */
export interface OriginalTheftNotificationHost {
  guard<T>(body: () => T): T
  objectType(actor: Id): number
  pcLeader(actor: Id): Id
  notifyNpc(target: Id): number //Portal31 or Container3E
  withNearbyNpcs(center: Id, radius: 10, mask: 0x10000, visit: (ids: readonly string[]) => void): void
  name(actor: Id): number
  socialClass(actor: Id): number
  isDead(actor: Id): boolean
  spellFlags(actor: Id): number
  sightDistance(observer: Id, subject: Id): number
  hearingDistance(observer: Id, subject: Id, loudness: 0 | 1 | 2): number
  catchingThief(witness: Id, source: Id, target: Id): number
  isSleeping(actor: Id): boolean
  notifyAttack(source: Id, witness: Id, loudness: 0 | 1 | 2, flags: 0): void //4A9650
  adjustReaction(witness: Id, pc: Id, delta: -20): void //4C0DE0
  hostilityThreshold(witness: Id): number //4AAA60 output index10
  reaction(witness: Id, pc: Id): number //4C0CC0, flags0
  canAct(witness: Id): boolean //45D790, independently read twice
  warningCallbackEnabled(): boolean
  warn(witness: Id, source: Id): void //414130 + actual5F8488 callback
}
export interface OriginalTheftNotificationResult {
  readonly visited: number
  readonly noticed: number
  readonly allowed: number
  readonly attacks: number
  readonly warnings: number
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original theft notification: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_THEFT_NOTIFICATION',
  })
}
const own = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn,
  apply = Reflect.apply
function id(v: unknown): Id {
  if (v !== null && (typeof v !== 'string' || !v || v.length > 2048 || /[\x00-\x1f\x7f]/.test(v)))
    fail('bounded object identity required')
  return v as Id
}
function signed(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0x7fffffff) fail('signed DWORD required')
  return v
}
function word(v: unknown): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < -0x80000000 || v > 0xffffffff) fail('DWORD required')
  return v >>> 0
}
function bool(v: unknown): boolean {
  if (typeof v !== 'boolean') fail('synchronous Boolean required')
  return v
}
function ids(v: unknown): readonly string[] {
  if (!Array.isArray(v) || types.isProxy(v)) fail('dense copied native list required')
  const length = own(v, 'length')?.value
  if (!Number.isInteger(length) || length < 0 || length > 100000) fail('bounded native list required')
  const result: string[] = []
  for (let i = 0; i < length; i++) {
    const d = own(v, String(i))
    if (!d || !has(d, 'value')) fail('own list DATA required')
    const value = id(d.value)
    if (value === null) fail('nonnull NPC list member required')
    Object.defineProperty(result, i, { value, enumerable: true })
  }
  return Object.freeze(result)
}
/** Original list order and duplicate visits are observable. No radial filter:
 *4AE4E0 uses440B40's loaded-tile square. Cleanup belongs to withNearbyNpcs,
 * including when a script/owner fault aborts this transaction. */
export function notifyOriginalTheftWitnesses(
  h: OriginalTheftNotificationHost,
  source: Id,
  target: Id,
  failed: 0 | 1,
  loudness: 0 | 1 | 2,
): OriginalTheftNotificationResult {
  let entered = false,
    complete = false,
    open = false,
    poisoned = false,
    fault: unknown,
    result: OriginalTheftNotificationResult | undefined
  const counts = { visited: 0, noticed: 0, allowed: 0, attacks: 0, warnings: 0 },
    poison = (error: unknown): never => {
      if (!poisoned) {
        poisoned = true
        fault = error
      }
      throw fault
    },
    call = (key: keyof OriginalTheftNotificationHost, args: unknown[] = []): unknown => {
      if (poisoned) throw fault
      try {
        if (!open && key !== 'guard') fail('port escaped its invocation')
        if (!h || typeof h !== 'object' || types.isProxy(h)) fail('ordinary own native ports required')
        const d = own(h, key)
        if (
          !d ||
          !has(d, 'value') ||
          typeof d.value !== 'function' ||
          types.isProxy(d.value) ||
          types.isAsyncFunction(d.value)
        )
          fail('synchronous own port required: ' + key)
        const value = apply(d.value, h, args)
        if (types.isPromise(value)) fail('synchronous result required: ' + key)
        return value
      } catch (error) {
        return poison(error)
      }
    },
    write = (key: keyof OriginalTheftNotificationHost, args: unknown[] = []) => {
      if (call(key, args) !== undefined) fail('void mutation required: ' + key)
    }
  const returned = call('guard', [
    () => {
      if (poisoned) throw fault
      try {
        if (entered) fail('guard replay')
        entered = true
        open = true
        source = id(source)
        target = id(target)
        if ((failed !== 0 && failed !== 1) || (loudness !== 0 && loudness !== 1 && loudness !== 2))
          fail('original failed bit and loudness required')
        const body = () => {
          if (source === null) return
          const sourceType = signed(call('objectType', [source]))
          let pc: Id
          if (sourceType === 15) pc = source
          else if (sourceType === 16) {
            pc = id(call('pcLeader', [source]))
            if (pc === null) return
          } else return
          const targetType = signed(call('objectType', [target]))
          let selector: number
          if (targetType === 1 || targetType === 2) {
            selector = signed(call('notifyNpc', [target]))
            if (selector === 0) return
          } else if (targetType === 3) selector = -1
          else return
          let visited = false,
            finished = false
          write('withNearbyNpcs', [
            target,
            10,
            0x10000,
            (list: readonly string[]) => {
              if (poisoned) throw fault
              try {
                if (!open || visited) fail('nearby visitor replay or escape')
                visited = true
                const nearby = ids(list)
                for (let index = 0; index < nearby.length; index++) {
                  const witness = nearby[index]!
                  counts.visited++
                  if (signed(call('name', [witness])) !== selector && signed(call('socialClass', [witness])) !== 5)
                    continue
                  if (bool(call('isDead', [witness])) || (word(call('spellFlags', [witness])) & 0x08000000) !== 0)
                    continue
                  if (
                    signed(call('sightDistance', [witness, source])) !== 0 &&
                    signed(call('hearingDistance', [witness, source, loudness])) !== 0
                  )
                    continue
                  counts.noticed++
                  if (signed(call('catchingThief', [witness, source, target])) !== 1) continue
                  counts.allowed++
                  const attack = () => {
                    write('notifyAttack', [source, witness, loudness, 0])
                    counts.attacks++
                  }
                  if (failed === 0 || bool(call('isSleeping', [witness]))) {
                    attack()
                    continue
                  }
                  write('adjustReaction', [witness, pc, -20])
                  const threshold = signed(call('hostilityThreshold', [witness])),
                    reaction = signed(call('reaction', [witness, pc]))
                  if (reaction <= threshold) attack()
                  if (
                    bool(call('canAct', [witness])) &&
                    bool(call('warningCallbackEnabled')) &&
                    bool(call('canAct', [witness]))
                  ) {
                    write('warn', [witness, source])
                    counts.warnings++
                  }
                }
                finished = true
              } catch (error) {
                return poison(error)
              }
            },
          ])
          if (!visited || !finished) fail('completed synchronous nearby visitor required')
        }
        body()
        complete = true
        return (result = Object.freeze({ ...counts }))
      } catch (error) {
        return poison(error)
      } finally {
        open = false
      }
    },
  ])
  if (poisoned) throw fault
  if (!entered || !complete || !result || returned !== result) fail('completed synchronous guard required')
  return result
}
