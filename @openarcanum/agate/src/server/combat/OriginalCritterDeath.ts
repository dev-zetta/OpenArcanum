// SPDX-License-Identifier: GPL-3.0-or-later
/** Ordered 45DA20/435080/45EBE0 ports. These drivers neither admit actors nor
 * own resources, animations, References or saved timers. A live adapter must
 * supply every reached operation from the same authoritative transaction. */
type ObjectId = string | null
interface Guard {
  guard<T>(body: () => T): T
}

export interface OriginalCritterDeathHost extends Guard {
  trimPendingEffects(victim: string): void // 4D5620, BEFORE Dying12
  /** Exact441980 operands: triggerer, attachee, extra, event, argument. */
  objectEvent(triggerer: ObjectId, attachee: string, extra: ObjectId, event: 12 | 20, argument: 0): number
  intField(actor: string, field: 0x13 | 0x14f | 0x11d | 0xdb): number
  setIntField(actor: string, field: 0xf4 | 0x11d, value: number): void
  leaveCombatMode(victim: string): void // full4B3F20
  /**45AAE0: unsigned native milliseconds /1000 modulo60, NOT elapsed days. */
  secondWithinMinute(): number
  stopSpells(victim: string): void // full459740, including caster/target/auxiliary participation
  refreshTurnBasedActor(victim: string): void // full4B80E0
  scheduleCombatFocusWipe(victim: string): void // full45ED70, type26
  setCombatFocus(victim: string, focus: ObjectId): void // NPC_COMBAT_FOCUS, field11B
  notifyNpcKilled(victim: string, killer: ObjectId): void // full4AA1B0
  pcLeader(actor: string): ObjectId // 45DDA0
  awardExperience(recipient: string, amount: number): void // 45F110
  recordKill(recipient: string, victim: string, killed: 1): void // 45DC90
  adjustKillReputation(recipient: string, victim: string): void // 4F5330
  /**4411C0 enumeration in native order, with4410E0 release on every exit. */
  withFollowers(recipient: string, visit: (follower: string) => void): void
  leader(victim: string): ObjectId // 45DE00
  removeFollower(victim: string, mode: 1): void // full45DFC0
  updateNpcLeader(victim: string, previousLeader: ObjectId): void // full45DE50
  refreshNpcAi(victim: string): void // full4BAB30
  pcDeath(victim: string): void // full467520; native network inventory branch
  currentAid(victim: string): number
  artWeapon(aid: number): number // 5040D0
  setArtWeapon(aid: number, weapon: 0): number // 504100
  setCurrentAid(victim: string, aid: number): void // full43EB30
  requestDeathAnimation(victim: string, animation: number): number // full435080
  scheduleCorpseDecay(victim: string): number // full45EBE0, type24
  setHitPointDamage(victim: string, amount: 32000): number // full43D530
  triggerVictimWornDeathEffects(killer: string, victim: string): void // full4CBC60
}
export interface OriginalDeathAnimationRequestHost extends Guard {
  initialize(victim: string, goal: 31): number // full44D4E0
  setAnimationOperand(animation: number): void // initialized DATA+78, word30
  register(animIdOutput: 0x5a1908): number // full44D520; output AnimID triple, NOT a delay
}
export interface OriginalCorpseDecayHost extends Guard {
  isPrototype(victim: string): number // 405BC0
  objectType(victim: string): number
  gameSeconds(): number // actual45A7F0 at this point
  /** Full45A950/45B800 using the same candidate clock. The event's param1
   * retains the signed game-seconds DWORD; delay is in native milliseconds. */
  schedule(
    event: Readonly<{ nativeType: 24; victim: string; scheduledAtSeconds: number }>,
    delayMs: 86400000 | 172800000,
  ): number
}
export interface OriginalCombatFocusWipeHost extends Guard {
  isPrototype(victim: string): number
  gameSeconds(): number
  schedule(event: Readonly<{ nativeType: 26; victim: string; scheduledAtSeconds: number }>, delayMs: 600000): number
}
export interface OriginalCombatFocusExpiryHost extends Guard {
  isDead(victim: string): number
  combatFocus(victim: string): ObjectId
  /**441AE0/4B96F0 lossless signed64 current LOCATION distance. */
  distance(victim: string, focus: string): bigint
  reschedule(victim: string): number
  setCombatFocus(victim: string, focus: null): void
}
export type OriginalCritterDeathResult = 'null-target' | 'vetoed' | 'destroyed' | 'completed'
export type OriginalCritterDyingHost = Pick<
  OriginalCritterDeathHost,
  'guard' | 'trimPendingEffects' | 'objectEvent' | 'intField'
>
export type OriginalCritterDyingResult = 'null-target' | 'vetoed' | 'destroyed' | 'run-default'

function fail(detail: string): never {
  throw Object.assign(new Error(`Original critter death: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_CRITTER_DEATH' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('host operations must complete synchronously')
  }
  return value
}
function signed(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    fail('signed32 result required')
  return value
}
function word(value: unknown): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    fail('DWORD result required')
  return value >>> 0
}
function object(value: ObjectId): ObjectId {
  if (value !== null && (typeof value !== 'string' || !value || value.length > 2048 || /[\x00-\x1f\x7f]/.test(value)))
    fail('bounded object identity required')
  return value
}
function guarded<T>(host: Guard, body: () => T): T {
  let entered = false,
    finished = false
  const result = sync(
    host.guard(() => {
      if (entered) fail('transaction guard replay')
      entered = true
      const result = body()
      finished = true
      return result
    }),
  )
  if (!entered || !finished) fail('actual synchronous transaction guard required')
  return result
}

/**435080 does NOT run a separate priority-interrupt preamble.44D4E0 and
 *44D520 retain their complete own behavior. Failed registration is returned. */
export function requestOriginalDeathAnimation(
  host: OriginalDeathAnimationRequestHost,
  victim: ObjectId,
  animation: number,
): 0 | 1 {
  return guarded(host, () => {
    if (object(victim) === null) return 0
    const selected = word(animation)
    if (signed(host.initialize(victim!, 31)) === 0) return 0
    sync(host.setAnimationOperand(selected))
    return signed(host.register(0x5a1908)) === 0 ? 0 : 1
  })
}

/**45EBE0: null/prototype guards, type, seconds, then insertion. Critters
 * decay after one native day; other objects after TWO days, not ten. */
export function scheduleOriginalCorpseDecay(host: OriginalCorpseDecayHost, victim: ObjectId): number {
  return guarded(host, () => {
    if (object(victim) === null || signed(host.isPrototype(victim!)) !== 0) return 0
    const type = signed(host.objectType(victim!)),
      seconds = signed(host.gameSeconds())
    const event = Object.freeze({ nativeType: 24 as const, victim: victim!, scheduledAtSeconds: seconds })
    return signed(host.schedule(event, type === 15 || type === 16 ? 86400000 : 172800000))
  })
}

/**45ED70: null/prototype returns do not read the clock or insert an event. */
export function scheduleOriginalCombatFocusWipe(host: OriginalCombatFocusWipeHost, victim: ObjectId): number {
  return guarded(host, () => {
    if (object(victim) === null || signed(host.isPrototype(victim!)) !== 0) return 0
    return signed(
      host.schedule(
        Object.freeze({ nativeType: 26 as const, victim: victim!, scheduledAtSeconds: signed(host.gameSeconds()) }),
        600000,
      ),
    )
  })
}
/**45ECE0. The timestamp payload is not read. Every native path returns1;
 * a failed reschedule is ignored and does not clear nearby combat focus. */
export function expireOriginalCombatFocus(host: OriginalCombatFocusExpiryHost, victim: ObjectId): 1 {
  return guarded(host, () => {
    if (object(victim) === null || signed(host.isDead(victim!)) === 0) return 1
    const focus = object(host.combatFocus(victim!))
    if (focus === null) return 1
    const distance = sync(host.distance(victim!, focus))
    if (typeof distance !== 'bigint' || distance < -0x8000000000000000n || distance > 0x7fffffffffffffffn)
      fail('signed64 focus distance required')
    if (distance < 30n) signed(host.reschedule(victim!))
    else sync(host.setCombatFocus(victim!, null))
    return 1
  })
}

function dyingPrefix(
  host: OriginalCritterDyingHost,
  victim: string,
  killer: ObjectId,
): Exclude<OriginalCritterDyingResult, 'null-target'> {
  sync(host.trimPendingEffects(victim))
  if (signed(host.objectEvent(killer, victim, null, 12, 0)) === 0) return 'vetoed'
  return word(host.intField(victim, 0x13)) & 1 ? 'destroyed' : 'run-default'
}

/** The shared45DA20 prefix. A veto is a complete native outcome, retaining
 * both the prior HP setter and the trim/hook effects. It does not restore HP.
 * RunDefault is a handoff to the remaining death operations, never permission
 * to publish an unfinished death. */
export function runOriginalCritterDying(
  host: OriginalCritterDyingHost,
  victim: ObjectId,
  killer: ObjectId,
): OriginalCritterDyingResult {
  return guarded(host, () => {
    if (object(victim) === null) return 'null-target'
    object(killer)
    return dyingPrefix(host, victim!, killer)
  })
}

/**45DA20. A Dying veto retains the earlier trim operation. A failed death
 * goal or timer insertion does NOT suppress the absolute HP tail. Hosts must
 * implement their full capabilities or fault the shared transaction; a return
 * value here never grants live death/animation/resource ownership. */
export function processOriginalCritterDeath(
  host: OriginalCritterDeathHost,
  victim: ObjectId,
  killer: ObjectId,
  animation: number,
): OriginalCritterDeathResult {
  return guarded(host, () => {
    if (object(victim) === null) return 'null-target'
    object(killer)
    const selectedAnimation = word(animation),
      target = victim!
    const dying = dyingPrefix(host, target, killer)
    if (dying !== 'run-default') return dying
    sync(host.leaveCombatMode(target))
    const second = signed(host.secondWithinMinute())
    if (second < 0 || second >= 60) fail('native second within minute required')
    sync(host.setIntField(target, 0xf4, second))
    sync(host.stopSpells(target))
    sync(host.refreshTurnBasedActor(target))
    if (signed(host.intField(target, 0x14f)) === 16) {
      sync(host.scheduleCombatFocusWipe(target))
      sync(host.setCombatFocus(target, killer))
      sync(host.notifyNpcKilled(target, killer))
      if (killer !== null) {
        const recipient = signed(host.intField(killer, 0x14f)) === 15 ? killer : object(host.pcLeader(killer))
        if (recipient !== null) {
          const experience = signed(host.intField(target, 0x11d))
          sync(host.awardExperience(recipient, Math.trunc(Math.imul(experience, 20) / 100) | 0))
          sync(host.setIntField(target, 0x11d, 0))
          sync(host.recordKill(recipient, target, 1))
          sync(host.adjustKillReputation(recipient, target))
          let followersOpen = true
          try {
            sync(
              host.withFollowers(recipient, follower => {
                if (!followersOpen || object(follower) === null) fail('synchronous follower identity required')
                signed(host.objectEvent(target, follower, recipient, 20, 0))
              }),
            )
          } finally {
            followersOpen = false
          }
        }
      }
      const previousLeader = object(host.leader(target))
      if (previousLeader !== null) sync(host.removeFollower(target, 1))
      sync(host.updateNpcLeader(target, previousLeader))
      sync(host.refreshNpcAi(target))
    } else sync(host.pcDeath(target))
    const aid = word(host.currentAid(target))
    if (signed(host.artWeapon(aid)) !== 0) sync(host.setCurrentAid(target, word(host.setArtWeapon(aid, 0))))
    signed(host.requestDeathAnimation(target, selectedAnimation))
    if ((word(host.intField(target, 0xdb)) & 0x40) === 0) signed(host.scheduleCorpseDecay(target))
    signed(host.setHitPointDamage(target, 32000))
    if (killer !== null) sync(host.triggerVictimWornDeathEffects(killer, target))
    return 'completed'
  })
}

/**4B4390's lethal branch uses the post-resistance/multiplier HP amount,
 * its captured effect word and hit-location40h, not the damage channel/type.
 * Exactly20 damage still uses FallDown; field40h=1/3 selects17/19. */
export function selectOriginalDamageDeathAnimation(
  effectFlags: number,
  totalDamage: number,
  hitLocation: number,
): 7 | 17 | 18 | 19 {
  const flags = word(effectFlags),
    amount = signed(totalDamage),
    location = word(hitLocation)
  return (flags & 4) !== 0 || amount <= 20 ? 7 : location === 1 ? 17 : location === 3 ? 19 : 18
}
