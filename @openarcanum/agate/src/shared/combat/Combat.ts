import { copyAttributes, validAttributes, type Attributes } from '../character/NeutralStats'
import type { EquipmentWeaponDefinition } from '../equipment/Equipment'

export type CombatLife = 'conscious' | 'unconscious' | 'dead'
export type CombatPose = 'Stand' | 'Attack' | 'Hit' | 'Unconscious' | 'Death'
export interface CombatAction {
  id: number
  targetId: string
  startedAtMs: number
  impactAtMs: number
  endsAtMs: number
  resolved: boolean
}
export interface CombatPublicActor {
  id: string
  life: CombatLife
  health: number
  maxHealth: number
  fatigue: number
  maxFatigue: number
  pose: CombatPose
  action: CombatAction | null
}
export interface CombatPublicView {
  epoch: number
  clockMs: number
  actors: CombatPublicActor[]
}
export interface CombatVitals {
  life: CombatLife
  health: number
  maxHealth: number
  fatigue: number
  maxFatigue: number
}
export interface NativeCombatPrivateView {
  supported: true
  backend: 'source-native'
  actorId: string
  busy: boolean
  canCancel: boolean
  phase: 'idle' | 'attacking' | 'busy'
  outcome: 'ongoing' | 'defeat'
  actor: CombatVitals & { id: string }
  targets: { id: string; label: string; attackable: boolean; reason?: string; vitals: CombatVitals }[]
}
export type CombatPrivateView =
  | { supported: false }
  | NativeCombatPrivateView
  | {
      backend?: never
      supported: true
      actorId: string
      busy: boolean
      canCancel: boolean
      outcome: 'ongoing' | 'victory' | 'defeat'
      actor: CombatPublicActor
      targets: { id: string; label: string; attackable: boolean; reason?: string }[]
    }
export interface CombatActorRule {
  readonly id: string
  readonly label: string
  readonly side: 'player' | 'hostile'
  /** Authored raw effective levels, capped by the original key-stat table at runtime. No training/effects. */
  readonly meleeSkill: number
  readonly dodgeSkill: number
  readonly normalResistance: number
  readonly staggerOnHit?: boolean
  readonly armorClass?: number
  readonly attributes?: Attributes
  readonly level?: number
  readonly weapon?: EquipmentWeaponDefinition
}
export interface CombatAnimationRule {
  readonly weapon: string
  readonly frameCount: number
  readonly actionFrame: number
}
export interface CombatCriticalEffects {
  /** Explicitly owned outcome mapping. The original critical chances remain enabled.
   * Retail scars, limb injuries, blindness and equipment destruction need their own ledgers. */
  readonly profile: 'owned-mundane'
  readonly damage: readonly { readonly chance: number; readonly percent: number }[]
  readonly stunChance: number
  readonly stunDurationMs: number
  readonly knockdownChance: number
  readonly knockdownDurationMs: number
  readonly knockoutChance: number
}
export interface CombatEncounterRule {
  readonly id: string
  readonly hostileIds: readonly string[]
  readonly experiencePoints: number
}
export interface CombatRules {
  readonly format: 'openarcanum-combat'
  readonly version: 1
  readonly actorId: '16086.json'
  readonly seed: number
  readonly actors: readonly CombatActorRule[]
  readonly animations: readonly CombatAnimationRule[]
  readonly criticalEffects: CombatCriticalEffects
  readonly encounters: readonly CombatEncounterRule[]
}
export interface CombatActorState {
  id: string
  stunUntilMs: number
  knockdownUntilMs: number
  hitUntilMs: number
  action: CombatAction | null
  /** Last damaging melee impact from an opposing actor. Server checkpoint data. */
  lastHostileHit?: Readonly<{ attackerId: string; atMs: number }>
}
export interface CombatState {
  version: 2
  clockMs: number
  rngState: number
  nextActionId: number
  actors: CombatActorState[]
  completedEncounterIds: string[]
}
export const COMBAT_GAME_TIME_SCALE = 8
export const FATIGUE_RECOVERY_INTERVAL_MS = 80000
export const COMBAT_HIT_REACTION_MS = 1600
export const COMBAT_WEAPONS = Object.freeze([
  'Unarmed',
  'Sword',
  'Axe',
  'Mace',
  'TwoHandedSword',
  'Longsword',
  'Dagger',
  'Staff',
] as const)
const MAX_SKILL = Object.freeze([3, 3, 3, 3, 3, 7, 7, 7, 11, 11, 11, 15, 15, 15, 19, 19, 19, 20, 20, 20])
const trunc = (value: number) => Math.trunc(value) || 0
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
/** Supplied original executable: 0x4C6333 is LEA ESI,[EAX+EAX]. CE's Dodge multiplier 5 disagrees with the executable. */
export function meleeEffectiveness(skill: number, dexterity: number, intelligence: number): number {
  return 5 * Math.min(skill, MAX_SKILL[clamp(dexterity, 1, 20) - 1]!) + 25 + (intelligence >= 20 ? 10 : 0)
}
export function dodgeEffectiveness(skill: number, dexterity: number, intelligence: number): number {
  return Math.min(95, 2 * Math.min(skill, MAX_SKILL[clamp(dexterity, 1, 20) - 1]!) + (intelligence >= 20 ? 10 : 0))
}
export const criticalHitChance = (effectiveness: number): number => trunc(effectiveness / 20)
export const criticalMissChance = (effectiveness: number): number => Math.max(2, trunc((100 - effectiveness) / 7))
export const armorClassDifficulty = (effectiveness: number, armorClass: number): number =>
  trunc((effectiveness * trunc(armorClass / 2)) / 100)
/** item_weapon_damage0x465F70 caps from the pre-Strength maximum; zero channels stay zero. */
export function meleeDamageRange(
  base: readonly [number, number],
  strengthBonus: number,
  unarmed: boolean,
): [number, number] {
  const cap = (unarmed ? 2 : 3) * base[1]
  const adjusted = (value: number) => clamp(value <= 0 || value + strengthBonus > 0 ? value + strengthBonus : 1, 0, cap)
  return [adjusted(base[0]), adjusted(base[1])]
}
export function resistedDamage(damage: number, normalResistance: number, fatigue = false): number {
  const resistance = fatigue ? trunc((normalResistance * 3) / 4) : normalResistance
  return damage - trunc((resistance * damage) / 100)
}
/** Original animation speed interpolation0x437990 and attack factor0x432700.
 * Timing is game milliseconds; client frame events never cause damage. */
export function meleeFrameDurationMs(subtype: string, speed: number, speedFactor: number): number {
  const parameters =
    subtype === 'Unarmed' || subtype === 'Sword'
      ? [15, 7, 23]
      : subtype === 'Dagger'
        ? [10, 6, 14]
        : subtype === 'Staff'
          ? [12, 8, 16]
          : [14, 8, 20]
  const [middle, low, high] = parameters as [number, number, number]
  const fps =
    speed < 8
      ? low + trunc((speed * (middle - low)) / 8)
      : speed === 8
        ? middle
        : speed < 30
          ? middle + trunc((speed * (high - middle)) / 30)
          : high
  const base = clamp(trunc(1000 / fps), 30, 800)
  return COMBAT_GAME_TIME_SCALE * clamp(base - 10 * (speedFactor - 10), 30, 800)
}

const record = (value: unknown): value is Record<string, unknown> =>
  !!value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))
const int = (value: unknown, low: number, high: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= low && value <= high
const keys = (value: Record<string, unknown>, required: readonly string[], optional: readonly string[] = []) =>
  required.every(key => Object.hasOwn(value, key)) &&
  Reflect.ownKeys(value).every(key => typeof key === 'string' && [...required, ...optional].includes(key))
const id = (value: unknown): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part !== '.' && part !== '..')
const label = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= 128 && !/[\x00-\x1f\x7f]/.test(value)
const subtype = (value: unknown): value is string =>
  typeof value === 'string' && (COMBAT_WEAPONS as readonly string[]).includes(value)
const range = (value: unknown): value is [number, number] =>
  Array.isArray(value) && value.length === 2 && int(value[0], 0, 10000) && int(value[1], value[0], 10000)
function invalid(): never {
  throw new Error('Invalid or unsupported authored combat rules')
}
function weapon(raw: unknown): EquipmentWeaponDefinition {
  if (
    !record(raw) ||
    !keys(raw, ['subtype', 'minStrength', 'twoHanded', 'fixedHandedness', 'damage', 'fatigue', 'speedFactor']) ||
    !subtype(raw.subtype) ||
    raw.subtype === 'Unarmed' ||
    !int(raw.minStrength, 0, 100) ||
    typeof raw.twoHanded !== 'boolean' ||
    typeof raw.fixedHandedness !== 'boolean' ||
    !range(raw.damage) ||
    !range(raw.fatigue) ||
    !int(raw.speedFactor, 1, 1000)
  )
    invalid()
  return Object.freeze({
    subtype: raw.subtype,
    minStrength: raw.minStrength,
    twoHanded: raw.twoHanded,
    fixedHandedness: raw.fixedHandedness,
    damage: Object.freeze([...raw.damage]) as readonly [number, number],
    fatigue: Object.freeze([...raw.fatigue]) as readonly [number, number],
    speedFactor: raw.speedFactor,
  })
}
export function parseCombatRules(raw: unknown): CombatRules | null {
  if (raw === null || raw === undefined) return null
  if (
    !record(raw) ||
    !keys(raw, ['format', 'version', 'actorId', 'seed', 'actors', 'animations', 'criticalEffects', 'encounters']) ||
    raw.format !== 'openarcanum-combat' ||
    raw.version !== 1 ||
    raw.actorId !== '16086.json' ||
    !int(raw.seed, 0, 0xffffffff) ||
    !Array.isArray(raw.actors) ||
    raw.actors.length < 2 ||
    raw.actors.length > 64 ||
    !Array.isArray(raw.animations) ||
    !raw.animations.length ||
    raw.animations.length > COMBAT_WEAPONS.length ||
    !Array.isArray(raw.encounters) ||
    raw.encounters.length > 64
  )
    invalid()
  const ids = new Set<string>(),
    actors: CombatActorRule[] = []
  for (const actor of raw.actors as unknown[]) {
    if (
      !record(actor) ||
      !keys(
        actor,
        ['id', 'label', 'side', 'meleeSkill', 'dodgeSkill', 'normalResistance'],
        ['armorClass', 'attributes', 'level', 'weapon', 'staggerOnHit'],
      ) ||
      !id(actor.id) ||
      ids.has(actor.id) ||
      !label(actor.label) ||
      !['player', 'hostile'].includes(actor.side as string) ||
      !int(actor.meleeSkill, 0, 20) ||
      !int(actor.dodgeSkill, 0, 20) ||
      !int(actor.normalResistance, 0, 95) ||
      (Object.hasOwn(actor, 'staggerOnHit') && typeof actor.staggerOnHit !== 'boolean')
    )
      invalid()
    const player = actor.side === 'player'
    if (
      player
        ? actor.id !== '0' || ['armorClass', 'attributes', 'level', 'weapon'].some(key => Object.hasOwn(actor, key))
        : actor.id === '0' ||
          !int(actor.armorClass, 0, 95) ||
          !validAttributes(actor.attributes) ||
          !int(actor.level, 1, 50)
    )
      invalid()
    const equipment = Object.hasOwn(actor, 'weapon') ? weapon(actor.weapon) : undefined
    ids.add(actor.id)
    actors.push(
      Object.freeze({
        id: actor.id,
        label: actor.label,
        side: actor.side as 'player' | 'hostile',
        meleeSkill: actor.meleeSkill,
        dodgeSkill: actor.dodgeSkill,
        normalResistance: actor.normalResistance,
        ...(typeof actor.staggerOnHit === 'boolean' ? { staggerOnHit: actor.staggerOnHit } : {}),
        ...(!player
          ? {
              armorClass: actor.armorClass as number,
              attributes: Object.freeze(copyAttributes(actor.attributes)),
              level: actor.level as number,
            }
          : {}),
        ...(equipment ? { weapon: equipment } : {}),
      }),
    )
  }
  if (actors.filter(actor => actor.side === 'player').length !== 1) invalid()
  const animationNames = new Set<string>(),
    animations: CombatAnimationRule[] = []
  for (const animation of raw.animations as unknown[]) {
    if (
      !record(animation) ||
      !keys(animation, ['weapon', 'frameCount', 'actionFrame']) ||
      !subtype(animation.weapon) ||
      animationNames.has(animation.weapon) ||
      !int(animation.frameCount, 2, 256) ||
      !int(animation.actionFrame, 0, animation.frameCount - 1)
    )
      invalid()
    animationNames.add(animation.weapon)
    animations.push(
      Object.freeze({ weapon: animation.weapon, frameCount: animation.frameCount, actionFrame: animation.actionFrame }),
    )
  }
  if (!animationNames.has('Unarmed') || actors.some(actor => actor.weapon && !animationNames.has(actor.weapon.subtype)))
    invalid()
  const critical = raw.criticalEffects
  if (
    !record(critical) ||
    !keys(critical, [
      'profile',
      'damage',
      'stunChance',
      'stunDurationMs',
      'knockdownChance',
      'knockdownDurationMs',
      'knockoutChance',
    ]) ||
    critical.profile !== 'owned-mundane' ||
    !Array.isArray(critical.damage) ||
    critical.damage.length > 8 ||
    !int(critical.stunChance, 0, 100) ||
    !int(critical.knockdownChance, 0, 100) ||
    !int(critical.knockoutChance, 0, 100) ||
    !int(critical.stunDurationMs, 1, 80000) ||
    !int(critical.knockdownDurationMs, 1, 80000)
  )
    invalid()
  const damage: { readonly chance: number; readonly percent: number }[] = []
  for (const row of critical.damage as unknown[]) {
    if (
      !record(row) ||
      !keys(row, ['chance', 'percent']) ||
      !int(row.chance, 0, 100) ||
      ![50, 100, 200].includes(row.percent as number)
    )
      invalid()
    damage.push(Object.freeze({ chance: row.chance, percent: row.percent as number }))
  }
  const criticalEffects: CombatCriticalEffects = Object.freeze({
    profile: 'owned-mundane',
    damage: Object.freeze(damage),
    stunChance: critical.stunChance,
    stunDurationMs: critical.stunDurationMs,
    knockdownChance: critical.knockdownChance,
    knockdownDurationMs: critical.knockdownDurationMs,
    knockoutChance: critical.knockoutChance,
  })
  const encounterIds = new Set<string>(),
    assigned = new Set<string>(),
    encounters: CombatEncounterRule[] = []
  for (const encounter of raw.encounters as unknown[]) {
    if (
      !record(encounter) ||
      !keys(encounter, ['id', 'hostileIds', 'experiencePoints']) ||
      !(
        typeof encounter.id === 'string' &&
        /^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/.test(encounter.id) &&
        encounter.id.length <= 128
      ) ||
      encounterIds.has(encounter.id) ||
      !Array.isArray(encounter.hostileIds) ||
      !encounter.hostileIds.length ||
      encounter.hostileIds.length > actors.length ||
      !int(encounter.experiencePoints, 0, 100000000)
    )
      invalid()
    const hostileIds: string[] = []
    for (const hostile of encounter.hostileIds as unknown[]) {
      if (
        !id(hostile) ||
        assigned.has(hostile) ||
        !actors.some(actor => actor.id === hostile && actor.side === 'hostile')
      )
        invalid()
      assigned.add(hostile)
      hostileIds.push(hostile)
    }
    encounterIds.add(encounter.id)
    encounters.push(
      Object.freeze({
        id: encounter.id,
        hostileIds: Object.freeze(hostileIds),
        experiencePoints: encounter.experiencePoints,
      }),
    )
  }
  return Object.freeze({
    format: 'openarcanum-combat',
    version: 1,
    actorId: '16086.json',
    seed: raw.seed as number,
    actors: Object.freeze(actors),
    animations: Object.freeze(animations),
    criticalEffects,
    encounters: Object.freeze(encounters),
  })
}
