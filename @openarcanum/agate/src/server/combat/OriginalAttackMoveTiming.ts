// SPDX-License-Identifier: GPL-3.0-or-later
/** Original 42EDC0, 437990 and 42EE90 movement timing. These kernels call
 * synchronous services supplied by the authoritative native owner. They grant
 * no word, equipment, resource, animation-content or scheduler authority. */
import { types } from 'node:util'

interface OriginalMoveTimingBase {
  guard<T>(body: () => T): T
}
export interface OriginalAttackMoveSelectionHost extends OriginalMoveTimingBase {
  concealed(): number //45EDE0, retained for both checks
  concealmentTier(skill: 6): number //4C60C0, freshly queried at each reached call
  stackDepth(): number //current slot+30h
  currentFatigue(): number //45D700
  setAnimation(aid: number, animation: 1 | 3 | 6): number //503E50, preserves unrelated AID fields
  clearRunRequest(): void //fresh slot+0Ch &= ~40h; only exhausted attempted Run
}
export interface OriginalAttackMoveTimingHost extends OriginalMoveTimingBase {
  /**5030B0: null means the original lookup failed. A successful zero FPS is
   * retained and will fault at native division; it is not a failed lookup. */
  clipFramesPerSecond(aid: number): number | null
  artType(aid: number): number //502700
  actorSpellFlags(): number //406CA0(actor,14), lazy for art2/12/13 only
  bodyType(aid: number): number //503EA0, lazy for art2 only
  animation(aid: number): number //503E20
  creatureType(aid: number): number //5040D0, reached even for ordinary Walk/Run
  effectiveSpeed(): number //actual current4B0490(actor,11), before currentAID
  currentAid(): number //actual current406CA0(actor,1)
}
const descriptor = Object.getOwnPropertyDescriptor,
  own = Object.hasOwn,
  apply = Reflect.apply,
  isProxy = types.isProxy,
  isPromise = types.isPromise,
  prototype = Object.getPrototypeOf,
  NativePromise = Promise,
  promisePrototype = Promise.prototype,
  promiseThen = Promise.prototype.then,
  species = Symbol.species,
  speciesGetter = Object.getOwnPropertyDescriptor(Promise, Symbol.species)!.get,
  imul = Math.imul,
  trunc = Math.trunc,
  freeze = Object.freeze
function fail(detail: string): never {
  throw Object.assign(new Error('Original attack move timing: ' + detail), {
    code: 'UNSUPPORTED_ORIGINAL_ATTACK_MOVE_TIMING',
  })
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
      void apply(promiseThen, value, [undefined, () => {}])
  }
  fail('native service must finish synchronously with a scalar result')
}
function signed(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 result required')
  return value
}
function bits(value: unknown): number {
  scalar(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native DWORD required')
  return value >>> 0
}
function port(host: OriginalMoveTimingBase, key: string, args: readonly unknown[] = []): unknown {
  if (!host || typeof host !== 'object' || isProxy(host)) fail('synchronous service record required')
  const row = descriptor(host, key)
  if (!row || !own(row, 'value') || typeof row.value !== 'function') fail('reached own DATA service required: ' + key)
  return apply(row.value, host, args)
}
/**42EDC0 as called by42E9B0 with effort initialized to2. Sneaking with
 * insufficient training takes precedence over Run. Failed fatigue clears
 * only the actual Run-request bit, after the Walk word has been selected. */
export function originalAttackSelectMoveAnimation(
  host: OriginalAttackMoveSelectionHost,
  aid: number,
  requestRun: boolean,
): Readonly<{ aid: number; effort: 1 | 2 }> {
  const input = bits(aid)
  if (typeof requestRun !== 'boolean') fail('actual Run request required')
  const result = port(host, 'guard', [
    () => {
      const concealed = signed(port(host, 'concealed'))
      if (concealed !== 0 && signed(port(host, 'concealmentTier', [6])) < 2)
        return freeze({ aid: bits(port(host, 'setAnimation', [input, 3])), effort: 2 as const })
      let selected = bits(port(host, 'setAnimation', [input, 1]))
      if (signed(port(host, 'stackDepth')) > 0 && requestRun) {
        if (concealed !== 0 && signed(port(host, 'concealmentTier', [6])) < 3)
          return freeze({ aid: selected, effort: 2 as const })
        if (signed(port(host, 'currentFatigue')) > 0) {
          selected = bits(port(host, 'setAnimation', [selected, 6]))
          return freeze({ aid: selected, effort: 1 as const })
        }
        const cleared = port(host, 'clearRunRequest')
        scalar(cleared)
        if (cleared !== undefined) fail('native Run-bit write must return no result')
      }
      return freeze({ aid: selected, effort: 2 as const })
    },
  ])
  // The guard returns the exact callback result; authority owners must provide
  // their defining draft guard, rather than a caller verdict or async wrapper.
  if (isPromise(result)) scalar(result)
  if (!result || typeof result !== 'object' || isProxy(result)) fail('synchronous selection result required')
  const word = descriptor(result, 'aid'),
    effort = descriptor(result, 'effort')
  if (!word || !own(word, 'value') || !effort || !own(effort, 'value') || (effort.value !== 1 && effort.value !== 2))
    fail('invalid native selection result')
  return freeze({ aid: bits(word.value), effort: effort.value as 1 | 2 })
}
function creatureRates(animation: number, kind: number): readonly [number, number, number] | null {
  // Tuple order is minimum / speed8 / speed30. Exact native20/21 tables.
  if (animation === 20) {
    switch (kind) {
      case 1:
      case 3:
        return [7, 15, 23]
      case 2:
      case 8:
        return [6, 10, 14]
      case 4:
      case 5:
      case 7:
        return [8, 14, 20]
      case 6:
        return [3, 8, 12]
      case 10:
        return [3, 6, 10]
      case 13:
        return [8, 12, 16]
      default:
        return null
    }
  }
  if (animation === 21) {
    switch (kind) {
      case 1:
        return [8, 13, 18]
      case 2:
      case 8:
      case 13:
        return [6, 10, 14]
      case 3:
        return [8, 14, 20]
      case 4:
      case 5:
        return [7, 11, 15]
      case 6:
      case 10:
        return [3, 6, 10]
      case 7:
        return [9, 13, 17]
      default:
        return null
    }
  }
  return null
}
function framesPerSecond(host: OriginalAttackMoveTimingHost, aid: number, speed: number): number {
  const raw = port(host, 'clipFramesPerSecond', [aid])
  scalar(raw)
  const base = raw === null ? 10 : signed(raw),
    type = signed(port(host, 'artType', [aid]))
  if (type !== 2 && type !== 12 && type !== 13) return base
  if ((bits(port(host, 'actorSpellFlags')) & 0x3c) !== 0) return base
  let extra = 0
  if (type === 2) {
    const body = signed(port(host, 'bodyType', [aid]))
    if (body === 1 || body === 2) extra = 4
  }
  const animation = signed(port(host, 'animation', [aid])),
    kind = signed(port(host, 'creatureType', [aid]))
  const rates =
    animation === 1
      ? [6 + extra, 17 + extra, 30 + extra]
      : animation === 3
        ? [4 + extra, 10 + extra, 16 + extra]
        : animation === 6
          ? [8 + extra, 20 + extra, 30 + extra]
          : creatureRates(animation, kind)
  if (rates === null) return base
  const [low, mid, high] = rates as readonly [number, number, number]
  if (speed === 8) return mid
  // Native IMUL wraps signed32. The <8 shift compensates negative division
  // before SAR; the >8 branch uses speed/30, not (speed-8)/22.
  if (speed < 8) {
    const product = imul(mid - low, speed)
    return ((((product + ((product >> 31) & 7)) | 0) >> 3) + low) | 0
  }
  if (speed < 30) return (trunc(imul(high - mid, speed) / 30) + mid) | 0
  return high
}
/**437990. Art lookup failure uses10 before the same type/spell/table path;
 * transformed/non-critter or unsupported animation/creature uses raw FPS. */
export function originalAttackMoveFramesPerSecond(
  host: OriginalAttackMoveTimingHost,
  aid: number,
  speed: number,
): number {
  const input = bits(aid),
    stat = signed(speed)
  return signed(port(host, 'guard', [() => framesPerSecond(host, input, stat)]))
}
/**42EE90 returns the millisecond value written to pPauseTime[1]. Its
 * pPauseTime[0] is preserved. With the42E9B0 pointer at slot+CF8, this is CFC:
 * it replaces the earlier raw-FPS pause. The caller doubles that same result
 * for slow spell, after this30..800 clamp. */
export function originalAttackMoveFrameInterval(host: OriginalAttackMoveTimingHost): number {
  return signed(
    port(host, 'guard', [
      () => {
        const speed = signed(port(host, 'effectiveSpeed')),
          aid = bits(port(host, 'currentAid')),
          fps = framesPerSecond(host, aid, speed)
        if (fps === 0) fail('native integer division by zero from actual animation FPS')
        return Math.min(800, Math.max(30, trunc(1000 / fps)))
      },
    ]),
  )
}
