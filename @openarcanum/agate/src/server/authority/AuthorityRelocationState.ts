// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import type { PreparedScriptParticipant } from '../../shared/scripting/ScriptApi'
import type AuthorityPositionTerrain from './AuthorityPositionTerrain'
import type AuthorityTownmaps from './AuthorityTownmaps'
import { MAX_PARTY_PLACEMENT } from './AuthorityPartyPlacement'
import type { AuthorityEntity, AuthorityMap, Position } from './AuthorityTypes'

export interface AuthorityRelocationStateRow {
  readonly entity: AuthorityEntity
  readonly destination: AuthorityMap
  readonly position: Position
}
export interface AuthorityRelocationStateServices {
  readonly player: AuthorityEntity
  readonly terrain?: Pick<AuthorityPositionTerrain, 'prepareRefresh'> | null
  readonly townmaps?: Pick<AuthorityTownmaps, 'prepareRefresh'> | null
}
const fail = (detail: string): never => {
  throw Object.assign(new Error(`Authority relocation state: ${detail}`), { code: 'TRAVEL_UNAVAILABLE' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) fail(detail)
}
function point(value: unknown): readonly [number, number] {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      Array.isArray(value) &&
      Object.getPrototypeOf(value) === Array.prototype,
    'plain destination point required',
  )
  check(
    Reflect.ownKeys(value).length === 3 && Object.getOwnPropertyDescriptor(value, 'length')?.value === 2,
    'exact destination point required',
  )
  const x = Object.getOwnPropertyDescriptor(value, '0'),
    y = Object.getOwnPropertyDescriptor(value, '1')
  check(
    x &&
      Object.hasOwn(x, 'value') &&
      y &&
      Object.hasOwn(y, 'value') &&
      Number.isSafeInteger(x.value) &&
      x.value >= 0 &&
      Number.isSafeInteger(y.value) &&
      y.value >= 0,
    'destination coordinates required',
  )
  return Object.freeze([x.value, y.value]) as readonly [number, number]
}

/** State-only companion to physical party placement. Preparation happens at
 * the origin; application happens after placement/activation at the captured
 * destination. Checkpoint restoration deliberately does not call this helper.
 * The real terrain/townmap services own allocation, source and epoch guards.
 * This participant grants no movement, scripts, events or native queue work. */
export function prepareAuthorityRelocationState(
  input: readonly AuthorityRelocationStateRow[],
  services: AuthorityRelocationStateServices,
): PreparedScriptParticipant {
  check(
    input &&
      typeof input === 'object' &&
      !types.isProxy(input) &&
      Array.isArray(input) &&
      input.length > 0 &&
      input.length <= MAX_PARTY_PLACEMENT,
    'bounded relocation rows required',
  )
  const terrain = services.terrain ?? null,
    townmaps = services.townmaps ?? null,
    player = services.player
  const prepareTerrain = terrain?.prepareRefresh,
    prepareTownmap = townmaps?.prepareRefresh
  check(
    player &&
      player.base?.type === 'Pc' &&
      (!terrain || typeof prepareTerrain === 'function') &&
      (!townmaps || typeof prepareTownmap === 'function'),
    'controlled PC and synchronous services required',
  )
  const seen = new Set<AuthorityEntity>(),
    ids = new Set<string>()
  const rows = Array.from(input, row => {
    check(row && typeof row === 'object' && !types.isProxy(row), 'relocation row required')
    const entity = row.entity,
      destination = row.destination,
      target = point(row.position)
    check(
      entity && typeof entity === 'object' && destination && typeof destination === 'object',
      'relocation instances required',
    )
    const base = entity.base,
      pose = base?.location,
      origin = entity.map,
      id = entity.id,
      sourcePath = entity.sourcePath,
      type = base?.type
    check(
      base &&
        pose &&
        origin &&
        (type === 'Pc' || type === 'Npc') &&
        typeof id === 'string' &&
        id.length > 0 &&
        typeof sourcePath === 'string' &&
        sourcePath.length > 0 &&
        Number.isSafeInteger(pose.x) &&
        pose.x >= 0 &&
        Number.isSafeInteger(pose.y) &&
        pose.y >= 0,
      'PC/NPC origin identity required',
    )
    check(!seen.has(entity) && !ids.has(id), 'duplicate relocation entity')
    seen.add(entity)
    ids.add(id)
    const x = pose.x,
      y = pose.y,
      changed = origin !== destination || x !== target[0] || y !== target[1]
    return Object.freeze({ entity, destination, target, base, pose, origin, id, sourcePath, type, x, y, changed })
  })
  const guard = () => {
    check(
      (terrain?.prepareRefresh ?? undefined) === prepareTerrain &&
        (townmaps?.prepareRefresh ?? undefined) === prepareTownmap,
      'relocation service was superseded',
    )
    for (const row of rows)
      check(
        row.entity.id === row.id &&
          row.entity.sourcePath === row.sourcePath &&
          row.entity.base === row.base &&
          row.base.type === row.type &&
          row.base.location === row.pose &&
          row.entity.map === row.destination &&
          row.pose.x === row.target[0] &&
          row.pose.y === row.target[1],
        'relocation allocation or destination pose was superseded',
      )
  }
  interface Child {
    readonly participant: PreparedScriptParticipant
    applied: boolean
  }
  const children: Child[] = []
  let state: 'prepared' | 'applying' | 'applied' | 'finished' | 'failed' = 'prepared'
  // A failed cleanup can leave applied state or an undiscarded resource. Its
  // owner must not interpret a later no-op rollback as permission to rewind
  // physical placement. Keep even a falsy thrown value distinguishable.
  let cleanupFailure: Readonly<{ value: unknown }> | null = null
  const rememberCleanupFailure = (error: unknown) => {
    cleanupFailure = Object.freeze({ value: error })
    state = 'failed'
  }
  const guardCleanup = () => {
    if (cleanupFailure !== null) throw cleanupFailure.value
  }
  const preflight = () => {
    guard()
    // Every guard runs before the first undo. A failed preflight must not leave
    // the previously committed children partially rewound.
    const faults: unknown[] = []
    for (const child of children)
      if (child.applied)
        try {
          child.participant.preflightRollback?.()
        } catch (error) {
          faults.push(error)
        }
    if (faults.length === 1) throw faults[0]
    if (faults.length) throw new AggregateError(faults, 'Relocation rollback preflight failed')
  }
  const undo = (): unknown[] => {
    const faults: unknown[] = []
    for (const child of [...children].reverse())
      if (child.applied)
        try {
          child.participant.rollback()
          child.applied = false
        } catch (error) {
          faults.push(error)
        }
    return faults
  }
  const discardPrepared = (): unknown[] => {
    const faults: unknown[] = []
    for (const child of children)
      if (!child.applied)
        try {
          child.participant.discard?.()
        } catch (error) {
          faults.push(error)
        }
    return faults
  }
  const applyChild = (participant: PreparedScriptParticipant) => {
    check(
      participant &&
        typeof participant === 'object' &&
        typeof participant.apply === 'function' &&
        typeof participant.rollback === 'function',
      'prepared synchronous child required',
    )
    const child = { participant, applied: false }
    children.push(child)
    participant.apply()
    child.applied = true
  }
  return Object.freeze({
    apply: () => {
      guardCleanup()
      check(state === 'prepared', 'participant is not pending')
      state = 'applying'
      try {
        guard()
        for (const row of rows)
          if (row.changed && terrain) applyChild(prepareTerrain!.call(terrain, row.entity, row.target))
        const pc = rows.find(row => row.changed && row.entity === player)
        if (pc && townmaps) applyChild(prepareTownmap!.call(townmaps, player, pc.target))
        state = 'applied'
      } catch (error) {
        const faults: unknown[] = []
        if (children.some(child => child.applied))
          try {
            preflight()
            faults.push(...undo())
          } catch (failure) {
            faults.push(failure)
          }
        faults.push(...discardPrepared())
        state = 'failed'
        if (faults.length) {
          const failure = new AggregateError([error, ...faults], 'Relocation state failed and cleanup faulted', {
            cause: error,
          })
          rememberCleanupFailure(failure)
          throw failure
        }
        throw error
      }
    },
    preflightRollback: () => {
      guardCleanup()
      if (state === 'applied')
        try {
          preflight()
        } catch (error) {
          rememberCleanupFailure(error)
          throw error
        }
    },
    rollback: () => {
      guardCleanup()
      if (state === 'prepared') {
        state = 'finished'
        return
      }
      if (state !== 'applied') return
      try {
        preflight()
      } catch (error) {
        rememberCleanupFailure(error)
        throw error
      }
      const faults = undo()
      faults.push(...discardPrepared())
      if (faults.length) {
        const failure = new AggregateError(faults, 'Relocation state rollback failed')
        rememberCleanupFailure(failure)
        throw failure
      }
      state = 'finished'
    },
    discard: () => {
      guardCleanup()
      if (state !== 'prepared') return
      state = 'finished'
      const faults = discardPrepared()
      if (faults.length) {
        const failure = new AggregateError(faults, 'Relocation state discard failed')
        rememberCleanupFailure(failure)
        throw failure
      }
    },
  })
}
