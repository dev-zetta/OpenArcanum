// SPDX-License-Identifier: GPL-3.0-or-later
/** Public canonical resource readings. This projection grants no combat,
 * healing, target selection or item-use capability. */
export interface ResourceActor {
  readonly id: string
  readonly hitPoints: number
  readonly maxHitPoints: number
  readonly fatiguePoints: number
  readonly maxFatigue: number
  readonly life: 'conscious' | 'unconscious' | 'dead'
  readonly profile:
    | 'owned-combat'
    | 'original-pc64'
    | 'original-npc82-68'
    | 'original-npc82-71'
    | 'original-npc84-64'
    | 'original-npc85-71'
    | 'original-npc79-330-66'
    | 'original-npc80-69'
    | 'original-npc77-64'
  readonly healthSequence: number
  readonly fatigueSequence: number
}
export interface ResourcesSnapshot {
  readonly epoch: number
  readonly clockMs: number
  readonly sequence: number
  readonly actors: readonly ResourceActor[]
}
const fail = (detail: string): never => {
  throw new Error(`Local server supplied invalid canonical resources: ${detail}`)
}
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const sint = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0x7fffffff
function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
    Reflect.ownKeys(value).length !== keys.length
  )
    return fail('exact data record required')
  const result: Record<string, unknown> = Object.create(null)
  for (const key of keys) {
    const d = Object.getOwnPropertyDescriptor(value, key)
    if (!d || !Object.hasOwn(d, 'value')) return fail('missing or accessor field')
    result[key] = d.value
  }
  return result
}
function rows(value: unknown): readonly unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype)
    return fail('dense actor array required')
  const length: unknown = Object.getOwnPropertyDescriptor(value, 'length')?.value
  if (!count(length) || length > 4096 || Reflect.ownKeys(value).length !== length + 1)
    return fail('bounded actor array required')
  const result: unknown[] = []
  for (let i = 0; i < length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i))
    if (!d || !Object.hasOwn(d, 'value')) return fail('actor entries must be own data')
    result.push(d.value)
  }
  return result
}
export function readResourcesSnapshot(value: unknown, publicIds?: ReadonlySet<string>): ResourcesSnapshot | undefined {
  if (value === undefined) return undefined
  const raw = record(value, ['epoch', 'clockMs', 'sequence', 'actors'])
  if (!count(raw.epoch) || raw.epoch < 1 || !count(raw.clockMs) || !count(raw.sequence))
    return fail('epoch/clock/sequence')
  const ids = new Set<string>(),
    actors: ResourceActor[] = []
  for (const input of rows(raw.actors)) {
    const row = record(input, [
      'id',
      'hitPoints',
      'maxHitPoints',
      'fatiguePoints',
      'maxFatigue',
      'life',
      'profile',
      'healthSequence',
      'fatigueSequence',
    ])
    if (
      typeof row.id !== 'string' ||
      !row.id ||
      row.id.length > 1024 ||
      /[\x00-\x1f\x7f]/.test(row.id) ||
      ids.has(row.id) ||
      (publicIds && !publicIds.has(row.id))
    )
      return fail('duplicate or nonpublic actor')
    if (
      !sint(row.hitPoints) ||
      !sint(row.maxHitPoints) ||
      !sint(row.fatiguePoints) ||
      !sint(row.maxFatigue) ||
      !count(row.healthSequence) ||
      row.healthSequence > raw.sequence ||
      !count(row.fatigueSequence) ||
      row.fatigueSequence > raw.sequence
    )
      return fail('native resource/sequence bounds')
    const life = row.hitPoints < 1 ? 'dead' : row.fatiguePoints < 1 ? 'unconscious' : 'conscious'
    if (
      row.life !== life ||
      typeof row.profile !== 'string' ||
      ![
        'owned-combat',
        'original-pc64',
        'original-npc82-68',
        'original-npc82-71',
        'original-npc84-64',
        'original-npc85-71',
        'original-npc79-330-66',
        'original-npc80-69',
        'original-npc77-64',
      ].includes(row.profile)
    )
      return fail('life or source profile')
    ids.add(row.id)
    actors.push(
      Object.freeze({
        id: row.id,
        hitPoints: row.hitPoints,
        maxHitPoints: row.maxHitPoints,
        fatiguePoints: row.fatiguePoints,
        maxFatigue: row.maxFatigue,
        life,
        profile: row.profile as ResourceActor['profile'],
        healthSequence: row.healthSequence,
        fatigueSequence: row.fatigueSequence,
      }),
    )
  }
  return Object.freeze({
    epoch: raw.epoch,
    clockMs: raw.clockMs,
    sequence: raw.sequence,
    actors: Object.freeze(actors),
  })
}
/** Resource epoch is independent of script/travel epochs. A higher resource
 * epoch permits checkpoint clock/sequence rewind; normal frames never do. */
export function validateResourcesTimeline(
  next: ResourcesSnapshot | undefined,
  previous: ResourcesSnapshot | undefined,
): void {
  if (!previous) return
  if (!next) return fail('admitted resource projection was omitted')
  if (
    next.epoch < previous.epoch ||
    (next.epoch === previous.epoch && (next.clockMs < previous.clockMs || next.sequence < previous.sequence))
  )
    return fail('resource timeline regressed')
  if (next.epoch !== previous.epoch) return
  const known = new Map(previous.actors.map(row => [row.id, row]))
  for (const row of next.actors) {
    const old = known.get(row.id)
    if (
      old &&
      (row.profile !== old.profile ||
        row.healthSequence < old.healthSequence ||
        row.fatigueSequence < old.fatigueSequence)
    )
      return fail('actor resource sequence/profile regressed')
  }
}
