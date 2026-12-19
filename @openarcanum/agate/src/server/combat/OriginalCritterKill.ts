// SPDX-License-Identifier: GPL-3.0-or-later
/** Pure ordered45D900 driver only. Every reached capability belongs to the
 * SAME genuine active ScriptDraft. The host proves the target/context and
 * implements fullB2210/B4390/43D530/ART/blood semantics; this module neither
 * admits Source actors nor substitutes an owned attack or direct life write. */
export interface OriginalCritterKillHost<Context extends object> {
  guard<T>(action: () => T): T
  /** Actual4A2BA0 result: offline OR positive native processing depth. */
  processingAllowed(): boolean
  executionFlags(): number
  /** Native0x68 request does NOT bypass the local body:45D900 falls through. */
  sendKill(request: Readonly<{ operation: 0x68; targetId: string }>): unknown
  enterProcessing(): unknown
  leaveProcessing(): unknown
  /** FullB2210(NULL attacker,target). Invocation player is not a killer. */
  initializeNullAttackerContext(targetId: string): Context
  /** OR bit4 into context word22/+0x58, not word0 or Critter flags. */
  addResultFlags(context: Context, mask: 4): unknown
  /** FullB4390, including TakingDamage23/Dying12 and both native veto paths.
   * Its synchronous return is ignored; the absoluteHP tail still follows. */
  applyDamage(context: Context): unknown
  /** Full43D530: absolute HP_DAMAGE0x1D, resting timer7 and vitals effects.
   * This is NOT a fatigue write or a maxHP-relative damage delta. */
  setHitPointDamage(targetId: string, amount: 32000): unknown
  /** Fresh005E863C at the exact reached point; no invented mode default. */
  gameMode(): number
  currentArt(targetId: string): number
  withAnimation(rawArt: number, animation: 7): number
  /** Null models5030B0 failure; otherwise native header frame count. */
  artInfo(rawArt: number): Readonly<{ frameCount: number }> | null
  withFrame(rawArt: number, frame: number): number
  changeArt(targetId: string, rawArt: number): unknown
  applyObjectFlags(targetId: string, mask: 0x404): unknown
  applyBloodEffect(targetId: string): unknown
}
export type OriginalCritterKillResult =
  | Readonly<{ status: 'null-target' | 'processing-blocked' }>
  | Readonly<{ status: 'completed'; sentNetworkRequest: boolean }>
function invalid(detail: string): never {
  throw Object.assign(new Error(`Original critter Kill: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    invalid('capabilities must complete synchronously')
  }
  return value
}
function signed(value: unknown, detail: string): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    invalid(detail)
  return value
}
function dword(value: unknown, detail: string): number {
  sync(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff)
    invalid(detail)
  return value >>> 0
}
/** Bounded identities, synchronous faults and balanced processing on a host
 * exception are modern admission rules. Neither a send result norB4390's
 * result is interpreted as permission to omit the rest of45D900. No native
 * network support is granted by this pure driver; a local adapter must refuse
 * sendKill explicitly if reached. Actual primary: lukan-encounter-2026-10-20/
 * native-leaves-primary-attempt2/0045D900.{c,asm}. */
export function killOriginalCritter<Context extends object>(
  host: OriginalCritterKillHost<Context>,
  targetId: string | null,
): OriginalCritterKillResult {
  if (!host || typeof host.guard !== 'function') invalid('shared script draft guard required')
  return host.guard<OriginalCritterKillResult>(() => {
    if (targetId === null) return { status: 'null-target' }
    if (typeof targetId !== 'string' || !targetId || targetId.length > 2048 || /[\x00-\x1f\x7f]/.test(targetId))
      invalid('invalid target identity')
    const allowed = sync(host.processingAllowed())
    if (typeof allowed !== 'boolean') invalid('processing admission must be boolean')
    let sentNetworkRequest = false
    if (!allowed) {
      const flags = dword(host.executionFlags(), 'execution flags must be DWORD')
      if ((flags & 1) === 0) return { status: 'processing-blocked' }
      sync(host.sendKill(Object.freeze({ operation: 0x68 as const, targetId })))
      sentNetworkRequest = true
    }
    // The native counter primitives are synchronous atomic host operations.
    // The host's ScriptDraft rolls back staged gameplay on any later failure.
    const entered = host.enterProcessing()
    try {
      sync(entered)
      const context = sync(host.initializeNullAttackerContext(targetId))
      if (!context || typeof context !== 'object') invalid('genuine null-attacker context required')
      sync(host.addResultFlags(context, 4))
      sync(host.applyDamage(context))
      sync(host.setHitPointDamage(targetId, 32000))
      if (signed(host.gameMode(), 'game mode must be signed32') === 1) {
        let art = dword(
          host.withAnimation(dword(host.currentArt(targetId), 'current ART must be DWORD'), 7),
          'death ART must be DWORD',
        )
        const info = sync(host.artInfo(art))
        if (info !== null) {
          const descriptor = info && Object.getOwnPropertyDescriptor(info, 'frameCount')
          if (!descriptor || !('value' in descriptor)) invalid('ART info requires its frame-count data cell')
          const frames = signed(descriptor.value, 'ART frame count must be signed32')
          if (frames < 1) invalid('admitted ART must have at least one frame')
          art = dword(host.withFrame(art, frames - 1), 'final death ART must be DWORD')
        }
        sync(host.changeArt(targetId, art))
        sync(host.applyObjectFlags(targetId, 0x404))
        sync(host.applyBloodEffect(targetId))
      }
      return { status: 'completed', sentNetworkRequest }
    } finally {
      sync(host.leaveProcessing())
    }
  })
}
