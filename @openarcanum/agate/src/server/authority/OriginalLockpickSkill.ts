// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatLocation } from '../combat/OriginalCombatContext'

/** The context initialized by7090 and populated by428E10. It grants no
 * Source actor, item ownership, common animation slot or lock mutation. */
export interface OriginalLockpickContext {
  readonly userId: string
  readonly targetId: string
  readonly itemId: string | null
  readonly adjustment: number
  readonly flags: 0 | 2 | 0x1000 | 0x1002
}
export interface OriginalLockpickPacket<Captured> {
  readonly type: 0x59
  readonly bytes: 0x40
  readonly flags: number
  readonly user: Captured
  readonly target: Captured
  readonly success: 0 | 1
}
export interface OriginalLockpickHost<Captured> {
  guard<T>(body: () => T): T
  processingMode(): number
  /**4C69F0(actor,tech2,target) and4C67F0(actor,tech2), independently
   * queried again by8430 before either RNG draw. */
  chance(): number
  training(): number
  targetLocation(): OriginalCombatLocation
  targetType(): number
  itemType(): number
  userCritterFlags(): number
  objectLight(target: string, location: OriginalCombatLocation): number
  invertedVision(): boolean
  genericFlags(): number
  genericUsageBonus(): number
  lockDifficulty(type: 1 | 2): number
  currentItemHitPoints(): number
  maximumItemHitPoints(): number
  foldSpecial(special: 3 | 5, value: number): number
  roll(minimum: 1, maximum: 100): number
  userType(): number
  useFate(choice: 10): number
  captureObject(id: string): Captured
  locked(): number
  setLocked(value: 0 | 1): void
  setJammed(value: 1): void
  alertWitnesses(failed: 0 | 1, mode: 0): void
  isLocalPc(): number
  isLocalPcOrFollower(): number
  hasResultCallback(): boolean
  resultCallback(success: 0 | 1): void
  sendResult(packet: Readonly<OriginalLockpickPacket<Captured>>): void
}
export interface OriginalLockpickResult {
  readonly nativeReturn: 0 | 1
  readonly flags: number
  readonly success: boolean | null
  readonly critical: boolean | null
  readonly packetFlags: number | null
}
const apply = Reflect.apply,
  freeze = Object.freeze,
  descriptor = Object.getOwnPropertyDescriptor,
  has = Object.hasOwn
function fail(detail: string): never {
  throw Object.assign(new Error('Original lockpick skill: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_LOCKPICK_SKILL' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function signed(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff,
    'signed DWORD required',
  )
  return value
}
function word(value: unknown): number {
  check(
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff,
    'unsigned DWORD required',
  )
  return value
}
function own(value: unknown, key: PropertyKey): unknown {
  check(value && typeof value === 'object' && !types.isProxy(value), 'own DATA required')
  const d = descriptor(value, key)
  check(d && has(d, 'value'), 'own DATA required: ' + String(key))
  return d.value
}
const add = (a: number, b: number) => (a + b) | 0
function divide(a: number, b: number): number {
  check(b !== 0 && !(a === -0x80000000 && b === -1), 'native IDIV fault')
  return Math.trunc(a / b) | 0
}
function tier(value: unknown): number {
  const n = signed(value)
  check(n >= 0 && n <= 3, 'training0..3 required')
  return n
}
function identity(value: unknown): asserts value is string {
  check(
    typeof value === 'string' && value.length > 0 && value.length <= 2048 && !/[\x00-\x1f\x7f]/.test(value),
    'bounded object ID required',
  )
}

/**4C6580/65E0/6B10/5F70, ordinary effect-free technical skill2. The
 * defining Source host must separately prove its actual rank/effect profile. */
export function originalLockpickLevel(points: number, dexterity: number): number {
  check(
    Number.isInteger(points) &&
      points >= 0 &&
      points <= 63 &&
      Number.isInteger(dexterity) &&
      dexterity >= 1 &&
      dexterity <= 20,
    'reviewed points0..63 and Dexterity1..20 required',
  )
  const maximums = [3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20] as const
  return Math.min(20, points * 4, maximums[dexterity - 1]!)
}
/**4C69F0: technical2 uses six times LEVEL, extraordinary INT adds10,
 * the actual legacy local-PC difficulty applies before the table's95 cap. */
export function originalLockpickChance(
  level: number,
  intelligenceBonus: boolean,
  localDifficulty: 0 | 1 | 2 | null,
): number {
  check(
    Number.isInteger(level) &&
      level >= 0 &&
      level <= 20 &&
      typeof intelligenceBonus === 'boolean' &&
      [null, 0, 1, 2].includes(localDifficulty),
    'reviewed skill level, Intelligence and local difficulty required',
  )
  let value = level * 6 + (intelligenceBonus ? 10 : 0)
  if (localDifficulty === 0) value += Math.trunc(value / 2)
  else if (localDifficulty === 2) value -= Math.trunc(value / 4)
  return Math.min(95, Math.max(0, value))
}

/** Skill14 subgraph of7160/8430/81A0/82E0, initialized item-use contexts.
 * The original two rolls, failed outcomes, callbacks and packet order are
 * observable. No Source or goal40 authority is minted by these numeric ports. */
export function performOriginalLockpickSkill<Captured>(
  input: OriginalLockpickContext,
  host: OriginalLockpickHost<Captured>,
): OriginalLockpickResult {
  const guard = own(host, 'guard')
  check(
    typeof guard === 'function' && !types.isProxy(guard) && !types.isAsyncFunction(guard),
    'synchronous guard required',
  )
  let entered = false,
    open = false,
    complete = false,
    failed = false,
    fault: unknown,
    result: OriginalLockpickResult | undefined
  type Port = Exclude<keyof OriginalLockpickHost<Captured>, 'guard'>
  const poison = (error: unknown): never => {
      if (!failed) {
        failed = true
        fault = error
      }
      throw fault
    },
    call = (name: Port, args: unknown[] = []): unknown => {
      if (failed) throw fault
      try {
        check(open, 'skill port escaped its invocation')
        const method = own(host, name)
        check(
          typeof method === 'function' && !types.isProxy(method) && !types.isAsyncFunction(method),
          'synchronous operation required: ' + name,
        )
        const value = apply(method, host, args)
        check(!types.isPromise(value), 'synchronous operation result required: ' + name)
        return value
      } catch (error) {
        return poison(error)
      }
    },
    effect = (name: Port, args: unknown[] = []) =>
      check(call(name, args) === undefined, 'void operation required: ' + name)
  const returned = apply(guard, host, [
    () => {
      if (failed) throw fault
      try {
        check(!entered, 'skill guard replay refused')
        entered = true
        open = true
        check(
          input && typeof input === 'object' && !types.isProxy(input) && Reflect.ownKeys(input).length === 5,
          'exact initialized skill context required',
        )
        const user = own(input, 'userId'),
          target = own(input, 'targetId'),
          item = own(input, 'itemId'),
          adjustment = signed(own(input, 'adjustment'))
        identity(user)
        identity(target)
        if (item !== null) identity(item)
        let flags = word(own(input, 'flags'))
        check(flags === 0 || flags === 2 || flags === 0x1000 || flags === 0x1002, 'initialized item-use flags required')
        const mode = word(call('processingMode'))
        if ((mode & 1) !== 0 && (mode & 2) === 0) {
          complete = true
          return (result = freeze({ nativeReturn: 0, flags, success: null, critical: null, packetFlags: null }))
        }
        const chance = signed(call('chance'))
        tier(call('training'))
        //8430 repeats both readers, then writes target LOCATION before its
        // item/target type, light, impairment and lock-DC branches.
        signed(call('chance'))
        const training = tier(call('training')),
          rawAt = call('targetLocation'),
          at = freeze({ low: word(own(rawAt, 'low')), high: word(own(rawAt, 'high')) })
        if (item !== null && signed(call('itemType')) === 5)
          fail('weapon-backed skill modifier requires its weapon/stat/aptitude owners')
        const targetType = signed(call('targetType')),
          critterFlags = word(call('userCritterFlags'))
        let modifier = adjustment
        //984's light bit is4; technical2 expert/master training bypasses it.
        if ((critterFlags & 4) === 0 && training < 2) {
          const light = word(call('objectLight', [target, at]))
          let penalty = divide((255 - (light & 255)) * 30, 255)
          if (critterFlags & 0x400000) penalty = divide(penalty, 4)
          else if (critterFlags & 0x200000) penalty = divide(penalty, 3)
          else if (critterFlags & 0x100000) penalty = divide(penalty, 2)
          else if (critterFlags & 0x80000) penalty = divide(penalty * 3, 4)
          const inverted = call('invertedVision')
          check(typeof inverted === 'boolean', 'boolean inverted vision required')
          if (inverted) penalty = 30 - penalty
          if (penalty > 0) {
            modifier = add(modifier, penalty)
            flags |= 0x400
          }
        }
        if (critterFlags & 0x80) {
          modifier = add(modifier, 30)
          flags |= 0x800
        }
        if (critterFlags & 0x200) {
          modifier = add(modifier, 50)
          flags |= 0x800
        } else if (critterFlags & 0x100) {
          modifier = add(modifier, 20)
          flags |= 0x800
        }
        if (targetType !== 1 && targetType !== 2) modifier = add(modifier, 1000000)
        else {
          if (item !== null && signed(call('itemType')) === 14 && (word(call('genericFlags')) & 2) !== 0)
            modifier = add(modifier, -signed(call('genericUsageBonus')))
          const dc = signed(call('lockDifficulty', [targetType]))
          modifier = add(modifier, training > 2 && dc > 0 ? divide(dc, 2) : dc)
        }
        //7160 adds the original context adjustment again to8430's return.
        const difficulty = add(adjustment, modifier),
          roll = () => {
            const n = signed(call('roll', [1, 100]))
            check(n >= 1 && n <= 100, 'RNG outside1..100')
            return n
          }
        let success = add(roll(), difficulty) <= chance || (flags & 0x1000) !== 0
        const secondaryRoll = roll()
        let threshold = success ? divide(chance, 2) : divide(add(100, -chance), 2)
        if (!success && item !== null) {
          const current = signed(call('currentItemHitPoints')),
            maximum = signed(call('maximumItemHitPoints'))
          if (current < maximum)
            threshold = add(threshold, divide(Math.imul(add(maximum, -current), 100), Math.imul(maximum, 2)))
          if (signed(call('itemType')) === 5) fail('weapon critical-miss modifier requires its aptitude owner')
        }
        threshold = signed(call('foldSpecial', [success ? 3 : 5, threshold]))
        if (!success) threshold = Math.max(2, threshold)
        let critical = secondaryRoll <= threshold
        if (signed(call('userType')) === 15 && signed(call('useFate', [10])) !== 0) {
          success = true
          critical = true
        }
        const capturedUser = call('captureObject', [user]) as Captured,
          capturedTarget = call('captureObject', [target]) as Captured
        let packetFlags = 0,
          notify = false,
          local = false
        if (signed(call('locked')) === 0) {
          if (success) {
            packetFlags |= 1
            effect('setLocked', [1])
            packetFlags |= 8
            notify = true
            local = signed(call('isLocalPc')) !== 0
          }
        } else {
          if (!success) {
            if (critical) {
              packetFlags |= 2
              effect('setJammed', [1])
            }
            effect('alertWitnesses', [1, 0])
          } else {
            packetFlags |= 4
            effect('setLocked', [0])
            effect('alertWitnesses', [0, 0])
          }
          packetFlags |= 8
          notify = true
          local = signed(call('isLocalPcOrFollower')) !== 0
        }
        if (notify && local) {
          const available = call('hasResultCallback')
          check(typeof available === 'boolean', 'boolean callback presence required')
          if (available) effect('resultCallback', [success ? 1 : 0])
        }
        if (mode & 1)
          effect('sendResult', [
            freeze({
              type: 0x59 as const,
              bytes: 0x40 as const,
              flags: packetFlags,
              user: capturedUser,
              target: capturedTarget,
              success: success ? (1 as const) : (0 as const),
            }),
          ])
        flags = success ? (flags | 1) >>> 0 : (flags & ~1) >>> 0
        flags = critical ? (flags | 0x10) >>> 0 : (flags & ~0x10) >>> 0
        complete = true
        return (result = freeze({ nativeReturn: 1, flags, success, critical, packetFlags }))
      } catch (error) {
        return poison(error)
      } finally {
        open = false
      }
    },
  ])
  if (failed) throw fault
  check(entered && complete && result && returned === result, 'completed synchronous skill guard required')
  return result
}
