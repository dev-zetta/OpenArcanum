// SPDX-License-Identifier: GPL-3.0-or-later
import { ORIGINAL_ART_DIRECTIONS } from '../ai/OriginalLocomotion'

/** Committed native body frame. No client clock, goal, target or skill state
 * is exposed. Each profile retains its captured actor/artwork identity. */
interface OriginalNpcBodyFrame {
  readonly version: 1
  readonly contentIdentity: string
  readonly currentAid: number
  readonly screenOffset: readonly [number, number]
  readonly frameCount: number
  readonly actionFrame: number
}
export type OriginalNpcAttackBodyPose = OriginalNpcBodyFrame & {
  readonly profile: 'source-npc17208-attack-body-v1' | 'source-npc17092-attack-body-v1'
  readonly sourceFps: number
}
/** The server supplies a clip from this actual actor's byte-verified catalog.
 * Source selectors bind it to the client's existing prototype/visual; a death
 * packet cannot substitute another NPC or mutate that imported visual. */
export type OriginalNpcNativeBodyPose = OriginalNpcBodyFrame & {
  readonly profile: 'source-npc-body-v1'
  readonly sourceFps: number
  readonly sourceAid: number
  readonly prototypeId: number
  readonly resourcePath: string
}
export type OriginalNpcBodyPose =
  | (OriginalNpcBodyFrame & { readonly profile: 'source-npc17102-healing-body-v1' })
  | OriginalNpcAttackBodyPose
  | OriginalNpcNativeBodyPose
function fail(): never {
  throw new Error('Invalid authoritative NPC body pose')
}
function fields(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    fail()
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    if (!d || !Object.hasOwn(d, 'value')) fail()
    result[key] = d.value
  }
  return result
}
const integer = (value: unknown, low: number, high: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= low && value <= high
export function readOriginalNpcBodyPose(value: unknown): OriginalNpcBodyPose {
  const profile = value && typeof value === 'object' ? Object.getOwnPropertyDescriptor(value, 'profile') : undefined
  if (!profile || !Object.hasOwn(profile, 'value')) fail()
  const native = profile.value === 'source-npc-body-v1',
    human = profile.value === 'source-npc17092-attack-body-v1',
    attack = human || profile.value === 'source-npc17208-attack-body-v1',
    keys = ['version', 'profile', 'contentIdentity', 'currentAid', 'screenOffset', 'frameCount', 'actionFrame']
  if (attack) keys.push('sourceFps')
  if (native) keys.push('sourceFps', 'sourceAid', 'prototypeId', 'resourcePath')
  const row = fields(value, keys),
    offset = row.screenOffset
  if (
    row.version !== 1 ||
    (!native && !attack && row.profile !== 'source-npc17102-healing-body-v1') ||
    typeof row.contentIdentity !== 'string' ||
    !/^[a-f0-9]{64}$/.test(row.contentIdentity) ||
    !integer(row.currentAid, 0, 0xffffffff) ||
    !integer(row.frameCount, 1, 32) ||
    !integer(row.actionFrame, 0, row.frameCount - 1)
  )
    fail()
  const mutable = (31 << 6) | (7 << 11) | (31 << 14),
    action = (row.currentAid >>> 6) & 31,
    frame = (row.currentAid >>> 14) & 31
  if (frame >= row.frameCount) fail()
  if (native) {
    if (
      !integer(row.sourceAid, 0, 0xffffffff) ||
      !integer(row.prototypeId, 1, 0x7fffffff) ||
      !integer(row.sourceFps, 1, 1000) ||
      ![2, 13].includes(row.sourceAid >>> 28) ||
      (row.sourceAid & (15 | (31 << 6) | (31 << 14))) !== 0 ||
      (row.currentAid & ~(mutable | 15)) >>> 0 !== (row.sourceAid & ~(mutable | 15)) >>> 0 ||
      !(
        ([0, 7, 8, 14, 20, 21, 23].includes(action) && (row.currentAid & 15) <= 14) ||
        ((row.currentAid & 15) === 0 && [17, 18, 19].includes(action))
      ) ||
      typeof row.resourcePath !== 'string' ||
      !row.resourcePath ||
      row.resourcePath.length > 1024 ||
      /[\\:\x00-\x1f\x7f]/.test(row.resourcePath) ||
      row.resourcePath.split('/').some(part => !part || part === '.' || part === '..' || part !== part.trim()) ||
      row.resourcePath.split('/').length !== (row.sourceAid >>> 28 === 2 ? 7 : 5) ||
      !row.resourcePath.startsWith(row.sourceAid >>> 28 === 2 ? 'Critter/' : 'UniqueNpc/')
    )
      fail()
  } else if (attack) {
    const variable = mutable | 15 | (human ? 3 << 4 : 0),
      weapon = row.currentAid & 15
    if (
      (row.currentAid & ~variable) >>> 0 !== ((human ? 0x28501820 : 0x2a102020) & ~variable) >>> 0 ||
      !(
        (weapon === 0 && [0, 1, 6, 7, 17, 18, 19].includes(action)) ||
        (weapon === 1 && [0, 14, 20, 21].includes(action)) ||
        (!human && (weapon === 8 || weapon === 2) && [0, 1, 6, 14, 20, 21].includes(action))
      ) ||
      !integer(row.sourceFps, 1, 1000)
    )
      fail()
  } else if ((row.currentAid & ~mutable) >>> 0 !== (0xd0102010 & ~mutable) >>> 0 || (action !== 0 && action !== 12))
    fail()
  if (
    !Array.isArray(offset) ||
    Object.getPrototypeOf(offset) !== Array.prototype ||
    offset.length !== 2 ||
    Reflect.ownKeys(offset).length !== 3
  )
    fail()
  const point = [0, 1].map(i => {
    const d = Object.getOwnPropertyDescriptor(offset, String(i))
    if (!d || !Object.hasOwn(d, 'value') || !integer(d.value, -0x80000000, 0x7fffffff)) fail()
    return d.value as number
  })
  const common = {
    version: 1 as const,
    contentIdentity: row.contentIdentity,
    currentAid: row.currentAid,
    screenOffset: Object.freeze(point) as readonly [number, number],
    frameCount: row.frameCount,
    actionFrame: row.actionFrame,
  }
  if (native)
    return Object.freeze({
      ...common,
      profile: 'source-npc-body-v1' as const,
      sourceFps: row.sourceFps as number,
      sourceAid: row.sourceAid as number,
      prototypeId: row.prototypeId as number,
      resourcePath: row.resourcePath as string,
    })
  return attack
    ? Object.freeze({
        ...common,
        profile: human ? ('source-npc17092-attack-body-v1' as const) : ('source-npc17208-attack-body-v1' as const),
        sourceFps: row.sourceFps as number,
      })
    : Object.freeze({ ...common, profile: 'source-npc17102-healing-body-v1' as const })
}
export function originalNpcBodySelection(
  body: OriginalNpcBodyPose,
): Readonly<{ animation: string; stage: string; frame: number; weapon?: string }> {
  if (body.profile === 'source-npc-body-v1') {
    // Catalog paths contain the resolver's actual missing-art substitutions.
    // CurrentAid retains the original requested animation and palette.
    const parts = body.resourcePath.split('/')
    return Object.freeze({
      animation: parts.at(-1)!,
      weapon: parts.at(-2)!,
      stage: ORIGINAL_ART_DIRECTIONS[(body.currentAid >>> 11) & 7]!,
      frame: (body.currentAid >>> 14) & 31,
    })
  }
  const animation = (body.currentAid >>> 6) & 31,
    selection = {
      animation:
        animation === 12
          ? 'Pickpocket'
          : animation === 1
            ? 'Walk'
            : animation === 6
              ? 'Run'
              : animation === 7
                ? 'FallDown'
                : animation === 17
                  ? 'Decapitation'
                  : animation === 18
                    ? 'BlownOut'
                    : animation === 19
                      ? 'SeveredLeg'
                      : animation === 14
                        ? 'Throw'
                        : animation === 20
                          ? 'Attack'
                          : animation === 21
                            ? 'AttackLow'
                            : 'Stand',
      stage: ORIGINAL_ART_DIRECTIONS[(body.currentAid >>> 11) & 7]!,
      frame: (body.currentAid >>> 14) & 31,
    }
  if (body.profile === 'source-npc17102-healing-body-v1') return Object.freeze(selection)
  const weapon = body.currentAid & 15
  // Sealed retail supplier aliases do not change the native word or palette.
  return Object.freeze({
    ...selection,
    weapon:
      animation === 14 || ((weapon === 8 || weapon === 2) && animation === 6)
        ? 'Unarmed'
        : weapon === 1
          ? 'Default'
          : weapon === 8
            ? 'Bow'
            : weapon === 2
              ? 'Dagger'
              : 'Unarmed',
  })
}
