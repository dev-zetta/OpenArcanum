// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { OriginalCombatLocation, OriginalCombatObjectId } from './OriginalCombatContext'

/** Literal goal14 callbacks. These numeric ports do not authorize a Source
 * actor, path bank, current-art writer, collision bypass or physical move. */
export interface OriginalVaultHost {
  guard<T>(body: () => T): T
  sourceId(): OriginalCombatObjectId
  assertion(address: number, line: number, expression: string): void
  debugBreak(): void
  warning(kind: 'null-actor' | 'set-animation-art' | 'begin-jump-art', aid?: number): void
  intField(id: OriginalCombatObjectId, field: 1 | 3 | 4 | 0x14 | 0xda | 0x14f): number
  isBiped(id: OriginalCombatObjectId): number
  rotationTo(source: OriginalCombatObjectId, portal: OriginalCombatObjectId): number
  permission(source: OriginalCombatObjectId, portal: OriginalCombatObjectId, rotation: number): number
  animationArgument(): number
  setAnimation(aid: number, animation: number): number
  setFrame(aid: number, frame: 0): number
  setRotation(aid: number, rotation: number): number
  artExists(aid: number): number
  artInfo(aid: number): Readonly<{ status: number; fps?: number; actionFrame?: number; frameCount?: number }>
  artAnimation(aid: number): number
  artFrame(aid: number): number
  installAid(id: OriginalCombatObjectId, aid: number): void
  storeFrameAid(aid: number): void
  setFrameIntervalMs(ms: number): void
  slotFlags(): number
  setSlotFlags(value: number): void
  touch40D9F0(id: OriginalCombatObjectId): unknown
  advanceArtFrame(id: OriginalCombatObjectId): void
  finishArt(aid: number): void
  location(id: OriginalCombatObjectId): OriginalCombatLocation
  pathIndex(): number
  pathCount(): number
  setPathIndex(index: number): void
  /** Native signed char, or its original unsigned byte representation. */
  pathByte(index: number): number
  /** A failed native query may still write an out-location. Unwritten output
   * remains absent and must not become a synthetic zero LOCATION. */
  adjacent(
    from: OriginalCombatLocation,
    direction: number,
  ): Readonly<{ result: number; location?: OriginalCombatLocation }>
  storeExtraTarget(location: OriginalCombatLocation): void
  setPosition(id: OriginalCombatObjectId, to: OriginalCombatLocation, x: number, y: number): void
  /** Complete430490 ->43EAF0, including the defining global Y base. These
   * are replacement coordinates, not deltas added to the current offset. */
  setScreenOffset(id: OriginalCombatObjectId, x: number, y: number): void
}
type Host<K extends keyof OriginalVaultHost> = Pick<OriginalVaultHost, 'guard' | K>
type Assertions = 'assertion' | 'debugBreak'
const own = Object.getOwnPropertyDescriptor,
  apply = Reflect.apply,
  proxy = types.isProxy,
  promise = types.isPromise
function fail(detail: string): never {
  throw Object.assign(new Error('Original Vault: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_VAULT' })
}
function data(value: unknown, key: PropertyKey): unknown {
  if (!value || typeof value !== 'object' || proxy(value)) fail('ordinary native DATA record required')
  const row = own(value, key)
  if (!row || !Object.hasOwn(row, 'value')) fail('native out field unavailable: ' + String(key))
  return row.value
}
function rejectPromise(value: unknown): void {
  if (promise(value)) {
    // Consume an ordinary rejected Promise without inspecting unknown thenables.
    const constructor = own(value, 'constructor'),
      base = own(Promise.prototype, 'constructor'),
      species = own(Promise, Symbol.species)
    if (
      Object.getPrototypeOf(value) === Promise.prototype &&
      (!constructor || (Object.hasOwn(constructor, 'value') && constructor.value === Promise)) &&
      base &&
      Object.hasOwn(base, 'value') &&
      base.value === Promise &&
      species?.get === nativeSpecies
    )
      apply(nativeThen, value, [undefined, () => {}])
    fail('native ports must complete synchronously')
  }
}
const nativeThen = Promise.prototype.then,
  nativeSpecies = own(Promise, Symbol.species)!.get
function call(h: object, key: keyof OriginalVaultHost, args: unknown[] = []): unknown {
  const fn = data(h, key)
  if (typeof fn !== 'function' || proxy(fn) || types.isAsyncFunction(fn))
    fail('synchronous named port required: ' + key)
  const result = apply(fn, h, args)
  rejectPromise(result)
  return result
}
function effect(h: object, key: keyof OriginalVaultHost, args: unknown[] = []): void {
  const result = call(h, key, args)
  if (result !== null && (typeof result === 'object' || typeof result === 'function'))
    fail('native ignored result must be scalar: ' + key)
}
function guarded<T>(h: object, body: () => T): T {
  let entered = false,
    finished = false,
    value: T | undefined
  const result = call(h, 'guard', [
    () => {
      if (entered) fail('native guard replay')
      entered = true
      value = body()
      finished = true
      return value
    },
  ])
  if (!entered || !finished) fail('native guard did not complete')
  if (result !== value) fail('native guard replaced its callback result')
  return result as T
}
function signed(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('native signed32 value required')
  return value
}
function bits(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('native DWORD required')
  return value >>> 0
}
function id(value: unknown): OriginalCombatObjectId {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('native object identity required')
  return value as OriginalCombatObjectId
}
function point(value: unknown): OriginalCombatLocation {
  return Object.freeze({ low: bits(data(value, 'low')), high: bits(data(value, 'high')) })
}
function field(h: object, source: OriginalCombatObjectId, n: 1 | 3 | 4 | 0x14 | 0xda | 0x14f): number {
  const result = call(h, 'intField', [source, n])
  return n === 3 || n === 4 || n === 0x14f ? signed(result) : bits(result)
}
function flags(h: object): number {
  return bits(call(h, 'slotFlags'))
}
function writeFlags(h: object, value: number): void {
  effect(h, 'setSlotFlags', [value >>> 0])
}
function assertion(h: object, address: number, line: number, expression: string): void {
  effect(h, 'assertion', [address, line, expression])
  effect(h, 'debugBreak')
}
function byte(h: object): number {
  const value = signed(call(h, 'pathByte', [signed(call(h, 'pathIndex'))]))
  if (value < -128 || value > 255) fail('native path byte required')
  return (value << 24) >> 24
}
function timing(h: object, aid: number, kind: 'set-animation-art' | 'begin-jump-art'): void {
  const info = call(h, 'artInfo', [aid])
  if (signed(data(info, 'status')) === 0) {
    const fps = bits(data(info, 'fps'))
    if (fps === 0) fail('native ART division by zero')
    effect(h, 'setFrameIntervalMs', [Math.floor(1000 / fps) | 0])
  } else {
    effect(h, 'warning', [kind, aid])
    effect(h, 'setFrameIntervalMs', [100])
  }
}
function adjacent(
  h: object,
  from: OriginalCombatLocation,
  direction: number,
): Readonly<{ result: number; location?: OriginalCombatLocation }> {
  const out = call(h, 'adjacent', [from, direction]),
    result = signed(data(out, 'result')),
    location = own(out as object, 'location')
  if (location && !Object.hasOwn(location, 'value')) fail('native LOCATION out field must be DATA')
  const at = location ? point(location.value) : undefined
  if (result !== 0 && !at) fail('successful native adjacent query must write its LOCATION')
  return { result, ...(at ? { location: at } : {}) }
}

/**4288A0: biped ART, then optional Portal permission. No NPC-type shortcut. */
export function originalVaultInteractionAllowed(
  source: OriginalCombatObjectId,
  portal: OriginalCombatObjectId,
  h: Host<Assertions | 'isBiped' | 'rotationTo' | 'permission'>,
): 0 | 1 {
  return guarded(h, () => {
    id(source)
    id(portal)
    if (source === null) {
      assertion(h, 0x4288a0, 0x1873, 'sourceObj != OBJ_HANDLE_NULL')
      return 0
    }
    if (signed(call(h, 'isBiped', [source])) === 0) return 0
    if (portal === null) return 1
    const rotation = signed(call(h, 'rotationTo', [source, portal]))
    return signed(call(h, 'permission', [source, portal, rotation])) === 0 ? 1 : 0
  })
}

/**42BD40: Vault13 and post-vault Walk1 use the ordinary animation selector.
 * The original assertions do not suppress the subsequent non-NULL operation. */
export function selectOriginalVaultAnimation(
  animation: number,
  h: Host<
    | Assertions
    | 'sourceId'
    | 'intField'
    | 'setAnimation'
    | 'setFrame'
    | 'artExists'
    | 'installAid'
    | 'storeFrameAid'
    | 'artInfo'
    | 'warning'
    | 'setFrameIntervalMs'
  >,
): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'))
    signed(animation)
    if (source === null) assertion(h, 0x42bd40, 0x21e4, 'obj != OBJ_HANDLE_NULL')
    if (animation === -1) assertion(h, 0x42bd40, 0x21e5, 'pRunInfo->params[2].dataVal != -1')
    if (source === null) return 0
    const selected = bits(call(h, 'setAnimation', [field(h, source, 1), animation])),
      aid = bits(call(h, 'setFrame', [selected, 0]))
    if (signed(call(h, 'artExists', [aid])) !== 0) return 0
    effect(h, 'installAid', [source, aid])
    effect(h, 'storeFrameAid', [aid])
    timing(h, aid, 'set-animation-art')
    return 1
  })
}

/**42C780: face the accepted path byte, preserving the current animation/frame.
 * Missing rotated artwork skips both writers but still returns native true. */
export function faceOriginalVaultPath(
  h: Host<
    | Assertions
    | 'sourceId'
    | 'intField'
    | 'pathIndex'
    | 'pathByte'
    | 'setRotation'
    | 'artExists'
    | 'installAid'
    | 'storeFrameAid'
  >,
): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'))
    if (source === null) {
      assertion(h, 0x42c780, 0x238b, 'obj != OBJ_HANDLE_NULL')
      return 0
    }
    if (field(h, source, 0x14) & 0x10000) return 0
    const type = field(h, source, 0x14f)
    if ((type === 15 || type === 16) && (field(h, source, 0xda) & 0x60) !== 0) return 0
    const aid = bits(call(h, 'setRotation', [field(h, source, 1), byte(h)]))
    if (signed(call(h, 'artExists', [aid])) === 0) {
      effect(h, 'installAid', [source, aid])
      effect(h, 'storeFrameAid', [aid])
    }
    return 1
  })
}

/**42D7D0: begin jump. Sentinel frame0 selection precedes eligibility reads. */
export function beginOriginalVault(
  h: Host<
    | Assertions
    | 'sourceId'
    | 'warning'
    | 'animationArgument'
    | 'intField'
    | 'setFrame'
    | 'artAnimation'
    | 'installAid'
    | 'artInfo'
    | 'setFrameIntervalMs'
    | 'slotFlags'
    | 'setSlotFlags'
  >,
): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'))
    if (source === null) {
      assertion(h, 0x42d7d0, 0x26a1, 'obj != OBJ_HANDLE_NULL')
      effect(h, 'warning', ['null-actor'])
      return 0
    }
    let aid = bits(call(h, 'animationArgument'))
    if (aid === 0xffffffff) aid = bits(call(h, 'setFrame', [field(h, source, 1), 0]))
    if (field(h, source, 0x14) & 0x10000) return 0
    const type = field(h, source, 0x14f)
    if ((type === 15 || type === 16) && (field(h, source, 0xda) & 0x60) !== 0) {
      const animation = signed(call(h, 'artAnimation', [aid]))
      if (animation < 17 || animation > 19) return 0
    }
    effect(h, 'installAid', [source, aid])
    timing(h, aid, 'begin-jump-art')
    writeFlags(h, flags(h) | 0x10)
    return 1
  })
}

/**42D910: advance Vault frames, preserving the original trigger-frame edge. */
export function updateOriginalVault(
  h: Host<
    | Assertions
    | 'sourceId'
    | 'warning'
    | 'touch40D9F0'
    | 'intField'
    | 'artAnimation'
    | 'artInfo'
    | 'slotFlags'
    | 'setSlotFlags'
    | 'artFrame'
    | 'advanceArtFrame'
    | 'finishArt'
  >,
): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'))
    if (source === null) {
      assertion(h, 0x42d910, 0x26dd, 'obj != OBJ_HANDLE_NULL')
      effect(h, 'warning', ['null-actor'])
      return 0
    }
    effect(h, 'touch40D9F0', [source])
    if (field(h, source, 0x14) & 0x10000) return 0
    const type = field(h, source, 0x14f)
    if ((type === 15 || type === 16) && (field(h, source, 0xda) & 0x60) !== 0) {
      const animation = signed(call(h, 'artAnimation', [field(h, source, 1)]))
      if (animation < 17 || animation > 19) return 0
    }
    const aid = field(h, source, 1),
      info = call(h, 'artInfo', [aid])
    if (signed(data(info, 'status')) !== 0) {
      writeFlags(h, flags(h) & ~0x10)
      return 0
    }
    const frame = signed(call(h, 'artFrame', [aid]))
    if (frame === ((signed(data(info, 'frameCount')) - 1) | 0)) {
      effect(h, 'finishArt', [aid])
      writeFlags(h, flags(h) & ~0x10)
      return 0
    }
    if (frame === ((signed(data(info, 'actionFrame')) - 1) | 0)) writeFlags(h, flags(h) | 4)
    effect(h, 'advanceArtFrame', [source])
    return 1
  })
}

/**42F000: move the packed LOCATION one accepted direction while subtracting
 * its isometric screen delta. The defining Source owner must authorize43E770. */
export function crossOriginalVault(
  h: Host<Assertions | 'sourceId' | 'intField' | 'location' | 'pathIndex' | 'pathByte' | 'adjacent' | 'setPosition'>,
): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'))
    if (source === null) assertion(h, 0x42f000, 0x2bf0, 'obj != OBJ_HANDLE_NULL')
    field(h, source, 1) // Native reads current ART even though it discards the word.
    const from = point(call(h, 'location', [source])),
      x = field(h, source, 3),
      y = field(h, source, 4),
      direction = byte(h)
    const to = adjacent(h, from, direction)
    if (to.result === 0) return 0
    if (direction < 0 || direction >= 8) fail('vault geometry requires an accepted direction0..7')
    const dx = [0, 40, 80, 40, 0, -40, -80, -40][direction]!,
      dy = [-40, -20, 0, 20, 40, 20, 0, -20][direction]!
    effect(h, 'setPosition', [source, to.location!, (x - dx) | 0, (y - dy) | 0])
    return 1
  })
}

/**42F140: consume one path byte. Odd directions explicitly clear extraTarget;
 * failed even lookup keeps its actual out-writes and still runs the move tail. */
export function finishOriginalVault(
  h: Host<
    | Assertions
    | 'sourceId'
    | 'intField'
    | 'pathIndex'
    | 'pathCount'
    | 'setPathIndex'
    | 'pathByte'
    | 'location'
    | 'adjacent'
    | 'storeExtraTarget'
    | 'setAnimation'
    | 'setRotation'
    | 'setFrame'
    | 'setScreenOffset'
    | 'slotFlags'
    | 'setSlotFlags'
    | 'installAid'
  >,
): 0 | 1 {
  return guarded(h, () => {
    const source = id(call(h, 'sourceId'))
    if (source === null) {
      assertion(h, 0x42f140, 0x2c0f, 'obj != OBJ_HANDLE_NULL')
      return 0
    }
    const x = field(h, source, 3),
      y = field(h, source, 4),
      index = (signed(call(h, 'pathIndex')) + 1) | 0
    effect(h, 'setPathIndex', [index])
    if (index < signed(call(h, 'pathCount'))) {
      const from = point(call(h, 'location', [source])),
        direction = byte(h),
        rawDirection = direction >>> 0
      if ((rawDirection & 1) === 0) {
        const out = adjacent(h, from, rawDirection)
        if (out.location) effect(h, 'storeExtraTarget', [out.location])
        if (out.result === 0) effect(h, 'setPathIndex', [(signed(call(h, 'pathCount')) + 1) | 0])
      } else effect(h, 'storeExtraTarget', [Object.freeze({ low: 0, high: 0 })])
      let aid = bits(call(h, 'setAnimation', [field(h, source, 1), 13]))
      aid = bits(call(h, 'setRotation', [aid, rawDirection]))
      effect(h, 'setScreenOffset', [source, -x | 0, -y | 0])
      aid = bits(call(h, 'setAnimation', [aid, (flags(h) & 0x40) === 0 ? 1 : 6]))
      aid = bits(call(h, 'setFrame', [aid, 0]))
      effect(h, 'installAid', [source, aid])
      writeFlags(h, flags(h) | 0x10)
      return 1
    }
    let aid = bits(call(h, 'setAnimation', [field(h, source, 1), 0]))
    aid = bits(call(h, 'setFrame', [aid, 0]))
    effect(h, 'installAid', [source, aid])
    writeFlags(h, flags(h) & ~0x30)
    effect(h, 'setScreenOffset', [source, 0, 0])
    return 0
  })
}
