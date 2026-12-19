import { evaluateUtility, selectUtility, AiValidationError, type UtilityEvaluation } from './Utility'
import { compileBehaviorTree, createTreeMemory, tickBehaviorTree } from './BehaviorTree'
import type { combatRetreatPosture } from './CombatRetreat'

/** Module-authored hostility. Original faction/KOS discovery is a separate
 * policy; declaring a native actor alone never makes it an enemy. */
export interface NativeCombatDecisionFacts {
  readonly clockMs: number
  readonly actorAvailable: boolean
  readonly targetAvailable: boolean
  readonly targetVisible: boolean
  readonly nativeActive: boolean
  readonly nativePending: boolean
  /** Fresh owner observation: idle or admitted local movement can yield to an
   * attack. This policy fact grants no interruption or execution authority. */
  readonly nativeCanYieldToAttack: boolean
}
export type NativeCombatIntent = 'continue-native' | 'attack' | 'wait'
export interface NativeCombatDecisionHost {
  /** Runs WillKos22 in the same transaction as the proposed native request. */
  checkPermission(): boolean
  /** Reobserve after the script; it may change Off, life, pose or attachments. */
  stillEligible(): boolean
  requestAttack(): boolean
}
function time(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new AiValidationError('Native AI requires a nonnegative integer game clock')
}
/** Policy only: the Native request still owns priority, cleanup and allocation.
 * Fidget2 is idle; retaining it here would suppress every subsequent attack. */
export function nativeCombatGoalCanYield(active: boolean, pending: boolean, rootGoal: number | null): boolean {
  if (
    typeof active !== 'boolean' ||
    typeof pending !== 'boolean' ||
    (rootGoal !== null && (!Number.isSafeInteger(rootGoal) || rootGoal < 0))
  )
    throw new AiValidationError('Native goal policy requires explicit booleans and a goal identity')
  return active && !pending && (rootGoal === 2 || rootGoal === 7)
}
export function nativeCombatDecisionDue(beforeMs: number, afterMs: number, thinkGameMs: number): boolean {
  time(beforeMs)
  time(afterMs)
  if (afterMs < beforeMs || !Number.isSafeInteger(thinkGameMs) || thinkGameMs < 100 || thinkGameMs > 5000) {
    throw new AiValidationError('Native AI requires monotonic clocks and a bounded decision interval')
  }
  // Coalesce missed intervals into one observation, without a process timer or
  // another saved deadline. Restoring the shared clock restores this cadence.
  return Math.floor(afterMs / thinkGameMs) > Math.floor(beforeMs / thinkGameMs)
}
export function evaluateNativeCombatDecision(facts: NativeCombatDecisionFacts): readonly UtilityEvaluation<null>[] {
  time(facts.clockMs)
  for (const name of [
    'actorAvailable',
    'targetAvailable',
    'targetVisible',
    'nativeActive',
    'nativePending',
    'nativeCanYieldToAttack',
  ] as const) {
    if (typeof facts[name] !== 'boolean') throw new AiValidationError('Native AI facts require explicit booleans')
  }
  if (facts.nativeCanYieldToAttack && (!facts.nativeActive || facts.nativePending))
    throw new AiValidationError('Only an active nonpending native action may yield')
  return evaluateUtility<NativeCombatDecisionFacts, null>(
    [
      {
        intentId: 'continue-native',
        targetKey: 'current-goal',
        target: null,
        gates: [
          {
            id: 'retained-goal',
            reason: 'The native goal owns its continuation',
            allows: f => f.nativeActive || f.nativePending,
          },
        ],
        considerations: [{ id: 'commitment', weight: 1, score: f => (f.nativeCanYieldToAttack ? 0.5 : 1) }],
      },
      {
        intentId: 'attack',
        targetKey: 'controlled-player',
        target: null,
        gates: [
          { id: 'actor-available', reason: 'A conscious enabled actor is required', allows: f => f.actorAvailable },
          {
            id: 'target-available',
            reason: 'A conscious enabled same-map target is required',
            allows: f => f.targetAvailable,
          },
          {
            id: 'visible-target',
            reason: 'The target must be visible within the module sight range',
            allows: f => f.targetVisible,
          },
          {
            id: 'native-interruptible',
            reason: 'Combat retains commitment; idle or admitted local movement may yield to hostility',
            allows: f => !f.nativePending && (!f.nativeActive || f.nativeCanYieldToAttack),
          },
        ],
        considerations: [{ id: 'module-hostility', weight: 1, score: () => 0.9 }],
      },
      {
        intentId: 'wait',
        targetKey: 'self',
        target: null,
        considerations: [{ id: 'idle', weight: 1, score: () => 0.05 }],
      },
    ],
    facts,
  )
}
const attackTree = compileBehaviorTree<NativeCombatDecisionFacts, NativeCombatDecisionHost>({
  kind: 'sequence',
  id: 'native.attack',
  children: [
    { kind: 'condition', id: 'native.will-kos', test: ({ host }) => host.checkPermission() },
    { kind: 'condition', id: 'native.recheck', test: ({ host }) => host.stillEligible() },
    {
      kind: 'action',
      id: 'native.request',
      tick: ({ host }) => ({ status: host.requestAttack() ? 'success' : 'failure' }),
    },
  ],
})
export function chooseNativeCombatIntent(facts: NativeCombatDecisionFacts): NativeCombatIntent {
  const decision = selectUtility(evaluateNativeCombatDecision(facts), null, facts.clockMs, {
    switchMargin: 0,
    minCommitmentMs: 0,
  })
  if (!decision.selected) throw new AiValidationError('Native AI must retain its idle candidate')
  return decision.selected.intentId as NativeCombatIntent
}
/** The native graph retains running execution. This reactive tree never keeps
 * a second action, target, pose, deadline or serialized function in AI memory. */
export function executeNativeCombatDecision(facts: NativeCombatDecisionFacts, host: NativeCombatDecisionHost): boolean {
  if (chooseNativeCombatIntent(facts) !== 'attack') return false
  return (
    tickBehaviorTree(attackTree, createTreeMemory(), { nowMs: facts.clockMs, facts, host }, { nodeBudget: 8 })
      .status === 'success'
  )
}

/** A recorded original fight focus is a provoked response, independent of
 * module KOS discovery and its authored sight range. These facts grant no
 * permission to construct, interrupt or execute a Native goal. */
export interface NativeRetaliationFacts
  extends Omit<NativeCombatDecisionFacts, 'targetVisible' | 'nativeCanYieldToAttack'> {
  readonly sourceFightFocus: boolean
  /** Original idle2 and admitted local movement7 may yield to a Source fight.
   * A retreat run4 owns its continuation until it returns to idle. */
  readonly nativeCanYieldToRetaliation: boolean
}
export interface NativeRetaliationHost {
  stillEligible(): boolean
  requestFightingAction(): boolean
}
export function chooseNativeRetaliationIntent(facts: NativeRetaliationFacts): 'continue-native' | 'retaliate' | 'wait' {
  time(facts.clockMs)
  for (const name of [
    'actorAvailable',
    'targetAvailable',
    'sourceFightFocus',
    'nativeActive',
    'nativePending',
    'nativeCanYieldToRetaliation',
  ] as const) {
    if (typeof facts[name] !== 'boolean')
      throw new AiValidationError('Native retaliation facts require explicit booleans')
  }
  if (facts.nativeCanYieldToRetaliation && (!facts.nativeActive || facts.nativePending))
    throw new AiValidationError('Only an active nonpending native action may yield')
  const evaluations = evaluateUtility<NativeRetaliationFacts, null>(
    [
      {
        intentId: 'continue-native',
        targetKey: 'current-goal',
        target: null,
        gates: [
          {
            id: 'retained-goal',
            reason: 'The native goal owns its continuation',
            allows: f => f.nativeActive || f.nativePending,
          },
        ],
        considerations: [{ id: 'commitment', weight: 1, score: f => (f.nativeCanYieldToRetaliation ? 0.5 : 1) }],
      },
      {
        intentId: 'retaliate',
        targetKey: 'original-fight-focus',
        target: null,
        gates: [
          {
            id: 'available-pair',
            reason: 'Both actual actors must be available',
            allows: f => f.actorAvailable && f.targetAvailable,
          },
          {
            id: 'source-focus',
            reason: 'The original fight mode must name this target',
            allows: f => f.sourceFightFocus,
          },
          {
            id: 'native-interruptible',
            reason: 'Original idle or admitted local movement may yield',
            allows: f => !f.nativePending && (!f.nativeActive || f.nativeCanYieldToRetaliation),
          },
        ],
        considerations: [{ id: 'provoked-response', weight: 1, score: () => 0.95 }],
      },
      {
        intentId: 'wait',
        targetKey: 'self',
        target: null,
        considerations: [{ id: 'idle', weight: 1, score: () => 0.05 }],
      },
    ],
    facts,
  )
  const selected = selectUtility(evaluations, null, facts.clockMs, { switchMargin: 0, minCommitmentMs: 0 }).selected
  if (!selected) throw new AiValidationError('Native retaliation must retain its idle candidate')
  return selected.intentId as 'continue-native' | 'retaliate' | 'wait'
}
const retaliationTree = compileBehaviorTree<NativeRetaliationFacts, NativeRetaliationHost>({
  kind: 'sequence',
  id: 'native.retaliation',
  children: [
    { kind: 'condition', id: 'native.retaliation.recheck', test: ({ host }) => host.stillEligible() },
    {
      kind: 'action',
      id: 'native.retaliation.fighting',
      tick: ({ host }) => ({ status: host.requestFightingAction() ? 'success' : 'failure' }),
    },
  ],
})
/**4AC6E0 reaches434B00 without the WillKos discovery hook. The real fighting
 * operation still owns tactical flags, equipment and Native request checks. */
export function executeNativeRetaliation(facts: NativeRetaliationFacts, host: NativeRetaliationHost): boolean {
  if (chooseNativeRetaliationIntent(facts) !== 'retaliate') return false
  return (
    tickBehaviorTree(retaliationTree, createTreeMemory(), { nowMs: facts.clockMs, facts, host }, { nodeBudget: 6 })
      .status === 'success'
  )
}
/** Source focus retains ownership between its decision boundaries. An authored
 * KOS pulse must not rediscover that target or invoke WillKos while waiting. */
export interface NativeCombatRegroupFacts {
  readonly posture: ReturnType<typeof combatRetreatPosture>
  readonly postReachable: boolean
  readonly ownsIdleGoal: boolean
}
export function chooseNativeCombatAction(
  facts: NativeCombatDecisionFacts & NativeRetaliationFacts,
  sourceDue: boolean,
  moduleDue: boolean,
  regroup?: NativeCombatRegroupFacts,
): NativeCombatIntent | 'retaliate' | 'return-to-post' {
  if (typeof sourceDue !== 'boolean' || typeof moduleDue !== 'boolean')
    throw new AiValidationError('Native decision cadences require explicit booleans')
  const response = chooseNativeRetaliationIntent(facts)
  if (regroup?.posture === 'return-to-post' || regroup?.posture === 'hold-post') {
    if (facts.nativePending || (facts.nativeActive && !regroup.ownsIdleGoal)) return 'continue-native'
    if (moduleDue && facts.actorAvailable && regroup.posture === 'return-to-post' && regroup.postReachable)
      return 'return-to-post'
    return 'wait'
  }
  if (facts.sourceFightFocus) {
    if (response !== 'retaliate' || sourceDue) return response
    return facts.nativeActive || facts.nativePending ? 'continue-native' : 'wait'
  }
  return moduleDue ? chooseNativeCombatIntent(facts) : response
}
