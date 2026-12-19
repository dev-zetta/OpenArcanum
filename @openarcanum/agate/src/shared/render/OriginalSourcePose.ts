// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalSourcePose, OriginalDirection } from '../ai/OriginalLocomotion'

function fail(): never {
  throw new Error('Invalid authoritative source pose')
}
function fields(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    fail()
  const result: Record<string, unknown> = {}
  for (const key of keys) {
    const field = Object.getOwnPropertyDescriptor(value, key)
    if (!field || !Object.hasOwn(field, 'value')) fail()
    result[key] = field.value
  }
  return result
}
const integer = (value: unknown, low: number, high: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= low && value <= high
/** Exact public frame/offset shared by controlled actors and source NPCs.
 * Timing fields describe the committed phase; clients never extrapolate it. */
export function readOriginalSourcePose(value: unknown): OriginalSourcePose | null {
  if (value === null) return null
  const hasKnockdown = value !== null && typeof value === 'object' && Object.hasOwn(value, 'knockdown')
  const hasAttack = value !== null && typeof value === 'object' && Object.hasOwn(value, 'attack')
  const hasStand = value !== null && typeof value === 'object' && Object.hasOwn(value, 'stand'),
    hasStun = value !== null && typeof value === 'object' && Object.hasOwn(value, 'stunned'),
    hasDeath = value !== null && typeof value === 'object' && Object.hasOwn(value, 'death')
  if (Number(hasStand) + Number(hasStun) + Number(hasDeath) + Number(hasAttack) + Number(hasKnockdown) > 1) fail()
  const row = fields(value, [
      'screenOffset',
      'direction',
      'animation',
      ...(hasStand
        ? ['stand']
        : hasStun
          ? ['stunned']
          : hasDeath
            ? ['death']
            : hasAttack
              ? ['attack']
              : hasKnockdown
                ? ['knockdown']
                : []),
    ]),
    offset = row.screenOffset
  if (
    !Array.isArray(offset) ||
    Object.getPrototypeOf(offset) !== Array.prototype ||
    offset.length !== 2 ||
    Reflect.ownKeys(offset).length !== 3
  )
    fail()
  const coordinates = [0, 1].map(index => {
    const field = Object.getOwnPropertyDescriptor(offset, String(index))
    if (!field || !Object.hasOwn(field, 'value') || !integer(field.value, -2147483648, 2147483647)) fail()
    return field.value as number
  })
  if (!integer(row.direction, 0, 7)) fail()
  let animation: OriginalSourcePose['animation'] = null
  if (row.animation !== null) {
    const step = fields(row.animation, ['mode', 'frame', 'frameDurationMs', 'elapsedFrameMs'])
    if (
      (step.mode !== 'walk' && step.mode !== 'run' && step.mode !== 'vault') ||
      !integer(step.frame, 0, 31) ||
      !integer(step.frameDurationMs, 30, 800) ||
      !integer(step.elapsedFrameMs, 0, step.frameDurationMs - 1)
    )
      fail()
    animation = Object.freeze({
      mode: step.mode,
      frame: step.frame,
      frameDurationMs: step.frameDurationMs,
      elapsedFrameMs: step.elapsedFrameMs,
    })
  }
  let knockdown: OriginalSourcePose['knockdown']
  if (hasKnockdown) {
    const k = fields(row.knockdown, ['frame', 'weapon', 'animation'])
    if (
      row.animation !== null ||
      k.weapon !== 0 ||
      !integer(k.frame, 0, 31) ||
      (k.animation !== 'FallDown' && k.animation !== 'GetUp')
    )
      fail()
    knockdown = Object.freeze({ frame: k.frame, weapon: 0, animation: k.animation })
  }
  let attack: OriginalSourcePose['attack']
  if (hasAttack) {
    const a = fields(row.attack, ['frame', 'weapon', 'animation'])
    if (
      row.animation !== null ||
      !integer(a.frame, 0, 31) ||
      (a.weapon !== 1 && a.weapon !== 2) ||
      (a.animation !== 'Attack' && (a.weapon !== 1 || (a.animation !== 'Stand' && a.animation !== 'AttackLow')))
    )
      fail()
    attack = Object.freeze({ frame: a.frame, weapon: a.weapon, animation: a.animation })
  }
  let stand: OriginalSourcePose['stand']
  if (hasStand) {
    const s = fields(row.stand, ['frame', 'weapon'])
    if (row.animation !== null || s.weapon !== 1 || !integer(s.frame, 0, 31)) fail()
    stand = Object.freeze({ frame: s.frame, weapon: 1 })
  }
  let stunned: OriginalSourcePose['stunned']
  if (hasStun) {
    const s = fields(row.stunned, ['frame', 'weapon'])
    if (row.animation !== null || s.weapon !== 1 || !integer(s.frame, 0, 31)) fail()
    stunned = Object.freeze({ frame: s.frame, weapon: 1 })
  }
  let death: OriginalSourcePose['death']
  if (hasDeath) {
    const corpse = !!row.death && typeof row.death === 'object' && Object.hasOwn(row.death, 'corpse'),
      destroyed = !!row.death && typeof row.death === 'object' && Object.hasOwn(row.death, 'destroyed'),
      d = fields(row.death, [
        'frame',
        'weapon',
        'animation',
        ...(corpse ? ['corpse'] : []),
        ...(destroyed ? ['destroyed'] : []),
      ])
    if (
      row.animation !== null ||
      d.weapon !== 0 ||
      !integer(d.frame, 0, 31) ||
      (corpse && d.corpse !== true) ||
      (destroyed && (!corpse || d.destroyed !== true)) ||
      !['FallDown', 'Decapitation', 'BlownOut', 'SeveredLeg'].includes(d.animation as string)
    )
      fail()
    death = Object.freeze({
      frame: d.frame,
      weapon: 0,
      animation: d.animation as NonNullable<OriginalSourcePose['death']>['animation'],
      ...(corpse ? { corpse: true as const } : {}),
      ...(destroyed ? { destroyed: true as const } : {}),
    })
  }
  return Object.freeze({
    ...(knockdown ? { knockdown } : {}),
    ...(attack ? { attack } : {}),
    ...(stand ? { stand } : {}),
    ...(stunned ? { stunned } : {}),
    ...(death ? { death } : {}),
    screenOffset: Object.freeze(coordinates) as readonly [number, number],
    direction: row.direction as OriginalDirection,
    animation,
  })
}
