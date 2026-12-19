import { isRecord, isInteger } from './SessionTypes'
import type {
  CombatAction,
  CombatPublicActor,
  CombatPublicView,
  CombatPrivateView,
  CombatVitals,
  NativeCombatPrivateView,
} from '../shared/combat/Combat'
export type { CombatLife, CombatPose, CombatAction } from '../shared/combat/Combat'

export type CombatActor = CombatPublicActor
export type CombatSnapshot = CombatPublicView
export type CombatTarget = Extract<CombatPrivateView, { supported: true }>['targets'][number]
export type CombatView = { kind: 'combat' } & CombatPrivateView
export type CombatState = CombatView & {
  status: 'ready' | 'pending' | 'stale' | 'rejected'
  revision?: number
  message: string
}

const actorKeys = ['id', 'life', 'health', 'maxHealth', 'fatigue', 'maxFatigue', 'pose', 'action'] as const
const exact = (
  value: unknown,
  required: readonly string[],
  optional: readonly string[] = [],
): value is Record<string, unknown> =>
  isRecord(value) &&
  required.every(key => Object.hasOwn(value, key)) &&
  Object.keys(value).every(key => required.includes(key) || optional.includes(key))
const text = (value: unknown, limit: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= limit && !/[\x00-\x1f\x7f]/.test(value)
const clock = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER
const failure = () => new Error('Local server supplied invalid combat state')

function actor(value: unknown): CombatActor {
  if (
    !exact(value, actorKeys) ||
    !text(value.id, 1024) ||
    typeof value.life !== 'string' ||
    !['conscious', 'unconscious', 'dead'].includes(value.life) ||
    !isInteger(value.health) ||
    !isInteger(value.maxHealth) ||
    value.maxHealth < 1 ||
    value.health > value.maxHealth ||
    !isInteger(value.fatigue) ||
    !isInteger(value.maxFatigue) ||
    value.maxFatigue < 1 ||
    value.fatigue > value.maxFatigue ||
    typeof value.pose !== 'string' ||
    !['Stand', 'Attack', 'Hit', 'Unconscious', 'Death'].includes(value.pose)
  )
    throw failure()
  let action: CombatAction | null = null
  if (value.action !== null) {
    const raw = value.action
    if (
      !exact(raw, ['id', 'targetId', 'startedAtMs', 'impactAtMs', 'endsAtMs', 'resolved']) ||
      !isInteger(raw.id) ||
      raw.id < 1 ||
      !text(raw.targetId, 1024) ||
      raw.targetId === value.id ||
      !clock(raw.startedAtMs) ||
      !clock(raw.impactAtMs) ||
      !clock(raw.endsAtMs) ||
      raw.startedAtMs > raw.impactAtMs ||
      raw.impactAtMs > raw.endsAtMs ||
      raw.startedAtMs >= raw.endsAtMs ||
      typeof raw.resolved !== 'boolean'
    )
      throw failure()
    action = {
      id: raw.id,
      targetId: raw.targetId,
      startedAtMs: raw.startedAtMs,
      impactAtMs: raw.impactAtMs,
      endsAtMs: raw.endsAtMs,
      resolved: raw.resolved,
    }
  }
  return {
    id: value.id,
    life: value.life as CombatActor['life'],
    health: value.health,
    maxHealth: value.maxHealth,
    fatigue: value.fatigue,
    maxFatigue: value.maxFatigue,
    pose: value.pose as CombatActor['pose'],
    action,
  }
}

/** Validate all actors before map, rendering or UI projections are applied. */
export function readCombatSnapshot(value: unknown): CombatSnapshot | undefined {
  if (value === undefined) return undefined
  if (
    !exact(value, ['epoch', 'clockMs', 'actors']) ||
    !isInteger(value.epoch) ||
    value.epoch < 1 ||
    !clock(value.clockMs) ||
    !Array.isArray(value.actors) ||
    !value.actors.length ||
    value.actors.length > 128
  )
    throw failure()
  const actors = value.actors.map(actor),
    ids = new Set(actors.map(row => row.id))
  if (ids.size !== actors.length || actors.some(row => row.action && !ids.has(row.action.targetId))) throw failure()
  return { epoch: value.epoch, clockMs: value.clockMs, actors }
}

/** Owner-only target capabilities are never accepted from a public snapshot. */
export function readCombatView(value: unknown, actorId: string, approaching = false): CombatView {
  if (exact(value, ['kind', 'supported']) && value.kind === 'combat' && value.supported === false)
    return { kind: 'combat', supported: false }
  if (isRecord(value) && value.backend === 'source-native') return readNativeCombatView(value, actorId)
  if (
    !exact(value, ['kind', 'supported', 'actorId', 'busy', 'canCancel', 'outcome', 'targets', 'actor']) ||
    value.kind !== 'combat' ||
    value.supported !== true ||
    value.actorId !== actorId ||
    typeof value.busy !== 'boolean' ||
    typeof value.canCancel !== 'boolean' ||
    typeof value.outcome !== 'string' ||
    !['ongoing', 'victory', 'defeat'].includes(value.outcome) ||
    !Array.isArray(value.targets) ||
    value.targets.length > 127
  )
    throw failure()
  const self = actor(value.actor),
    ids = new Set<string>()
  if (self.id !== actorId) throw failure()
  const targets = value.targets.map(row => {
    if (
      !exact(row, ['id', 'label', 'attackable'], ['reason']) ||
      !text(row.id, 1024) ||
      row.id === actorId ||
      ids.has(row.id) ||
      !text(row.label, 128) ||
      typeof row.attackable !== 'boolean' ||
      (row.reason !== undefined && !text(row.reason, 256))
    )
      throw failure()
    ids.add(row.id)
    return {
      id: row.id,
      label: row.label,
      attackable: row.attackable,
      ...(row.reason === undefined ? {} : { reason: row.reason }),
    }
  })
  if (
    value.canCancel &&
    (self.life !== 'conscious' || (self.action ? self.action.resolved : !approaching || !value.busy))
  )
    throw failure()
  return {
    kind: 'combat',
    supported: true,
    actor: self,
    actorId,
    busy: value.busy,
    canCancel: value.canCancel,
    outcome: value.outcome as 'ongoing' | 'victory' | 'defeat',
    targets,
  }
}

function readNativeCombatView(value: unknown, actorId: string): CombatView & NativeCombatPrivateView {
  if (
    !exact(value, [
      'kind',
      'supported',
      'backend',
      'actorId',
      'actor',
      'phase',
      'busy',
      'canCancel',
      'outcome',
      'targets',
    ]) ||
    value.kind !== 'combat' ||
    value.supported !== true ||
    value.backend !== 'source-native' ||
    value.actorId !== actorId ||
    typeof value.phase !== 'string' ||
    !['idle', 'attacking', 'busy'].includes(value.phase) ||
    typeof value.busy !== 'boolean' ||
    value.busy !== (value.phase !== 'idle') ||
    typeof value.canCancel !== 'boolean' ||
    typeof value.outcome !== 'string' ||
    !['ongoing', 'defeat'].includes(value.outcome) ||
    !Array.isArray(value.targets) ||
    value.targets.length > 127
  )
    throw failure()
  const vitals = (input: unknown, ownActor = false): CombatVitals => {
    if (
      !exact(input, ['life', 'health', 'maxHealth', 'fatigue', 'maxFatigue', ...(ownActor ? ['id'] : [])]) ||
      typeof input.life !== 'string' ||
      !['conscious', 'unconscious', 'dead'].includes(input.life) ||
      !isInteger(input.health) ||
      !isInteger(input.maxHealth) ||
      input.maxHealth < 1 ||
      input.health > input.maxHealth ||
      !isInteger(input.fatigue) ||
      !isInteger(input.maxFatigue) ||
      input.maxFatigue < 1 ||
      input.fatigue > input.maxFatigue
    )
      throw failure()
    return {
      life: input.life as CombatVitals['life'],
      health: input.health,
      maxHealth: input.maxHealth,
      fatigue: input.fatigue,
      maxFatigue: input.maxFatigue,
    }
  }
  const self = vitals(value.actor, true)
  if (
    !isRecord(value.actor) ||
    value.actor.id !== actorId ||
    value.outcome !== (self.life === 'conscious' ? 'ongoing' : 'defeat') ||
    (value.canCancel && (value.phase !== 'attacking' || self.life !== 'conscious'))
  )
    throw failure()
  const ids = new Set<string>(),
    targets = value.targets.map(row => {
      if (
        !exact(row, ['id', 'label', 'attackable', 'vitals'], ['reason']) ||
        !text(row.id, 1024) ||
        row.id === actorId ||
        ids.has(row.id) ||
        !text(row.label, 128) ||
        typeof row.attackable !== 'boolean' ||
        (row.reason !== undefined && !text(row.reason, 256))
      )
        throw failure()
      ids.add(row.id)
      const resources = vitals(row.vitals)
      if (row.attackable && (value.busy || self.life !== 'conscious' || resources.life !== 'conscious')) throw failure()
      return {
        id: row.id,
        label: row.label,
        attackable: row.attackable,
        ...(row.reason === undefined ? {} : { reason: row.reason }),
        vitals: resources,
      }
    })
  return {
    kind: 'combat',
    supported: true,
    backend: 'source-native',
    actorId,
    actor: { id: actorId, ...self },
    phase: value.phase as NativeCombatPrivateView['phase'],
    busy: value.busy,
    canCancel: value.canCancel,
    outcome: value.outcome as NativeCombatPrivateView['outcome'],
    targets,
  }
}

/** Seek presentation from the authoritative game clock. The original action
 * frame is reached at impact; this calculation never applies a game effect. */
export function combatAnimationFrame(
  action: CombatAction,
  clockMs: number,
  totalFrames: number,
  triggerFrame: number | null,
): number {
  if (!isInteger(totalFrames) || totalFrames < 1) throw new Error('Invalid combat presentation frame count')
  const trigger = triggerFrame === null ? Math.floor((totalFrames - 1) / 2) : triggerFrame
  if (!isInteger(trigger) || trigger < 0 || trigger >= totalFrames)
    throw new Error('Invalid combat presentation action frame')
  const elapsed = Math.max(action.startedAtMs, Math.min(action.endsAtMs, clockMs))
  if (elapsed <= action.impactAtMs) {
    const duration = action.impactAtMs - action.startedAtMs
    return duration === 0
      ? trigger
      : Math.min(trigger, Math.floor(((elapsed - action.startedAtMs) * trigger) / duration))
  }
  const duration = action.endsAtMs - action.impactAtMs
  return duration === 0
    ? totalFrames - 1
    : Math.min(
        totalFrames - 1,
        trigger + Math.floor(((elapsed - action.impactAtMs) * (totalFrames - trigger)) / duration),
      )
}
