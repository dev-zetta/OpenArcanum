/** Pure Utility selection. Candidate discovery and all world writes belong to the host. */
export interface UtilityGate<Facts> {
  readonly id: string
  readonly reason: string
  readonly allows: (facts: Facts) => boolean
}
export interface UtilityConsideration<Facts> {
  readonly id: string
  /** A positive relative weight. Scores use a normalized weighted arithmetic mean. */
  readonly weight: number
  readonly score: (facts: Facts) => number
}
export type UtilityCombiner = 'weighted-mean' | 'compensated-product'

export interface UtilityCandidate<Facts, Target = unknown> {
  readonly intentId: string
  /** A stable target identity. Changing target counts as changing intent. */
  readonly targetKey: string
  readonly target: Target
  readonly gates?: readonly UtilityGate<Facts>[]
  readonly considerations: readonly UtilityConsideration<Facts>[]
  /** Defaults to 'weighted-mean'. Use 'compensated-product' for Dave Mark veto-preserving multiplicative scoring. */
  readonly combiner?: UtilityCombiner
}

/** Clamp a finite value to [0, 1]. Non-finite values map to 0. */
export function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  if (value >= 1) return 1
  return value
}

/** Linear response curve mapping [from, to] to [0, 1] (supports inverted ranges where from > to). */
export function inverseLerp01(value: number, from: number, to: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(from) || !Number.isFinite(to) || from === to) return 0
  return clamp01((value - from) / (to - from))
}

/** Logistic sigmoid response curve centered at `midpoint` with slope `steepness`. */
export function sigmoid01(value: number, steepness: number, midpoint: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(steepness) || !Number.isFinite(midpoint)) return 0
  return clamp01(1 / (1 + Math.exp(-steepness * (value - midpoint))))
}

/** Power/polynomial response curve `clamp01(x)^exponent` for convex (>1) or concave (<1) shaping. */
export function polynomial01(value: number, exponent: number): number {
  if (!Number.isFinite(exponent) || exponent <= 0) return 0
  return clamp01(Math.pow(clamp01(value), exponent))
}

/** Dave Mark compensation factor: preserves exact 0 as a veto without collapsing multi-factor products. */
export function compensateUtility(product: number, considerationCount: number): number {
  if (!Number.isFinite(product) || product <= 0) return 0
  if (considerationCount <= 1) return clamp01(product)
  const modFactor = 1 - 1 / considerationCount
  const makeupValue = (1 - product) * modFactor
  return clamp01(product + makeupValue * product)
}
export interface UtilityEvaluation<Target = unknown> {
  readonly intentId: string
  readonly targetKey: string
  readonly target: Target
  readonly eligible: boolean
  readonly blockedBy: readonly { readonly id: string; readonly reason: string }[]
  readonly considerations: readonly { readonly id: string; readonly weight: number; readonly score: number }[]
  readonly score: number | null
}
/** Persist this, not the server-only score diagnostics or callbacks. */
export interface UtilitySelection {
  intentId: string
  targetKey: string
  selectedAtMs: number
}
export interface UtilityPolicy {
  /** The challenger must exceed the current score by more than this amount. */
  readonly switchMargin: number
  readonly minCommitmentMs: number
}
export interface UtilityDecision<Target = unknown> {
  readonly selection: UtilitySelection | null
  readonly selected: UtilityEvaluation<Target> | null
  readonly switched: boolean
  readonly previousInvalid: boolean
  readonly reason: 'initial' | 'retained' | 'commitment' | 'margin' | 'switched' | 'no-eligible'
}

export class AiValidationError extends Error {
  readonly code = 'AI_INVALID'
  constructor(message: string) {
    super(message)
    this.name = 'AiValidationError'
  }
}
export function validateAiId(value: unknown, label: string): asserts value is string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 256 ||
    /[\x00-\x1f]/.test(value) ||
    value === '__proto__' ||
    value === 'constructor' ||
    value === 'prototype'
  ) {
    throw new AiValidationError(`${label} must be a nonempty stable identifier`)
  }
}
export function validateAiTime(value: unknown, label: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > Number.MAX_SAFE_INTEGER) {
    throw new AiValidationError(`${label} must be a finite nonnegative simulation time`)
  }
}
function normalized(value: unknown, label: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new AiValidationError(`${label} must be finite and within [0, 1]`)
  }
}
function identity(value: { intentId: string; targetKey: string }): string {
  // Length-prefixed identities cannot collide when IDs themselves contain punctuation.
  return `${value.intentId.length}:${value.intentId}${value.targetKey}`
}

/** Input order is the explicit, stable tie order. No clock, randomness or world writes. */
export function evaluateUtility<Facts, Target>(
  candidates: readonly UtilityCandidate<Facts, Target>[],
  facts: Facts,
): UtilityEvaluation<Target>[] {
  const identities = new Set<string>()
  return candidates.map(candidate => {
    validateAiId(candidate.intentId, 'intentId')
    validateAiId(candidate.targetKey, 'targetKey')
    const key = identity(candidate)
    if (identities.has(key))
      throw new AiValidationError(`Duplicate utility candidate ${candidate.intentId}/${candidate.targetKey}`)
    identities.add(key)
    if (!candidate.considerations.length)
      throw new AiValidationError(`${candidate.intentId} needs at least one consideration`)
    const names = new Set<string>()
    let weightSum = 0
    for (const consideration of candidate.considerations) {
      validateAiId(consideration.id, 'consideration id')
      if (names.has(consideration.id)) throw new AiValidationError(`Duplicate consideration ${consideration.id}`)
      names.add(consideration.id)
      if (!Number.isFinite(consideration.weight) || consideration.weight <= 0)
        throw new AiValidationError(`${consideration.id} weight must be finite and positive`)
      weightSum += consideration.weight
    }
    if (!Number.isFinite(weightSum)) throw new AiValidationError(`${candidate.intentId} consideration weights overflow`)
    names.clear()
    const blockedBy: { id: string; reason: string }[] = []
    for (const gate of candidate.gates ?? []) {
      validateAiId(gate.id, 'gate id')
      if (names.has(gate.id)) throw new AiValidationError(`Duplicate gate ${gate.id}`)
      names.add(gate.id)
      if (typeof gate.reason !== 'string' || !gate.reason.length)
        throw new AiValidationError(`${gate.id} needs a rejection reason`)
      const allowed = gate.allows(facts)
      if (typeof allowed !== 'boolean') throw new AiValidationError(`${gate.id} must return a boolean`)
      if (!allowed) blockedBy.push({ id: gate.id, reason: gate.reason })
    }
    // Invalid targets must not be dereferenced by scoring callbacks.
    const considerations = blockedBy.length
      ? []
      : candidate.considerations.map(consideration => {
          const score = consideration.score(facts)
          normalized(score, `${candidate.intentId}.${consideration.id}`)
          return { id: consideration.id, weight: consideration.weight, score }
        })
    const combiner = candidate.combiner ?? 'weighted-mean'
    if (combiner !== 'weighted-mean' && combiner !== 'compensated-product') {
      throw new AiValidationError(`${candidate.intentId} combiner must be weighted-mean or compensated-product`)
    }
    const score = blockedBy.length
      ? null
      : combiner === 'compensated-product'
        ? compensateUtility(
            considerations.reduce((prod, item) => {
              if (prod === 0 || item.score === 0) return 0
              return prod * (item.weight === 1 ? item.score : Math.pow(item.score, item.weight))
            }, 1),
            considerations.length,
          )
        : Math.min(
            1,
            considerations.reduce((sum, item) => sum + item.score * (item.weight / weightSum), 0),
          )
    return {
      intentId: candidate.intentId,
      targetKey: candidate.targetKey,
      target: candidate.target,
      eligible: blockedBy.length === 0,
      blockedBy,
      considerations,
      score,
    }
  })
}

export function validateUtilitySelection(value: unknown, nowMs?: number): UtilitySelection | null {
  if (value === null) return null
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    throw new AiValidationError('Selection must be a plain object or null')
  const row = value as Record<string, unknown>
  for (const key of Reflect.ownKeys(row)) {
    if (
      typeof key !== 'string' ||
      !['intentId', 'targetKey', 'selectedAtMs'].includes(key) ||
      !Object.getOwnPropertyDescriptor(row, key)?.enumerable ||
      !('value' in Object.getOwnPropertyDescriptor(row, key)!)
    ) {
      throw new AiValidationError('Selection contains unknown fields or non-JSON properties')
    }
  }
  validateAiId(row.intentId, 'selection intentId')
  validateAiId(row.targetKey, 'selection targetKey')
  validateAiTime(row.selectedAtMs, 'selectedAtMs')
  if (nowMs !== undefined) {
    validateAiTime(nowMs, 'nowMs')
    if (row.selectedAtMs > nowMs) throw new AiValidationError('Selection starts after the current simulation time')
  }
  return { intentId: row.intentId, targetKey: row.targetKey, selectedAtMs: row.selectedAtMs }
}

/** Retention always uses the current score, never the score when the action began. */
export function selectUtility<Target>(
  evaluations: readonly UtilityEvaluation<Target>[],
  previous: UtilitySelection | null,
  nowMs: number,
  policy: UtilityPolicy,
): UtilityDecision<Target> {
  validateAiTime(nowMs, 'nowMs')
  normalized(policy.switchMargin, 'switchMargin')
  validateAiTime(policy.minCommitmentMs, 'minCommitmentMs')
  const old = validateUtilitySelection(previous, nowMs),
    identities = new Set<string>()
  let best: UtilityEvaluation<Target> | null = null,
    current: UtilityEvaluation<Target> | null = null
  for (const item of evaluations) {
    validateAiId(item.intentId, 'intentId')
    validateAiId(item.targetKey, 'targetKey')
    const key = identity(item)
    if (identities.has(key))
      throw new AiValidationError(`Duplicate evaluated candidate ${item.intentId}/${item.targetKey}`)
    identities.add(key)
    if (typeof item.eligible !== 'boolean' || (item.eligible ? item.score === null : item.score !== null))
      throw new AiValidationError('Eligibility and score disagree')
    if (!item.eligible) continue
    normalized(item.score, `${item.intentId} score`)
    if (best === null || item.score > best.score!) best = item
    if (old && item.intentId === old.intentId && item.targetKey === old.targetKey) current = item
  }
  const previousInvalid = old !== null && current === null
  let selected = best,
    reason: UtilityDecision<Target>['reason'] = old ? 'switched' : 'initial'
  if (best === null) reason = 'no-eligible'
  else if (current !== null) {
    if (identity(best) === identity(current)) {
      selected = current
      reason = 'retained'
    } else if (nowMs - old!.selectedAtMs < policy.minCommitmentMs) {
      selected = current
      reason = 'commitment'
    } else if (best.score! - current.score! <= policy.switchMargin + 4 * Number.EPSILON) {
      selected = current
      reason = 'margin'
    }
  }
  const same = !!(old && selected && identity(old) === identity(selected))
  return {
    selected,
    previousInvalid,
    reason,
    switched: old !== null ? !same : selected !== null,
    selection: selected
      ? { intentId: selected.intentId, targetKey: selected.targetKey, selectedAtMs: same ? old!.selectedAtMs : nowMs }
      : null,
  }
}
