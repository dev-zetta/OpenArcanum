// SPDX-License-Identifier: GPL-3.0-or-later
/** Detached45EDE0/45EFA0/45EE90/45EE30 machinery. The authoritative caller
 * owns actors, ordered recursive followers, ART reads, interruption and all
 * staged effects. Numeric results and copied IDs confer none of those roles. */
type Id = string | null
export interface OriginalConcealmentHost {
  guard<T>(body: () => T): T
  intField(actor: Id, field: 1 | 0xda | 0x14f): number
  legacyAuthority(): 0 | 1
  networkFlags(): number
  sendModeChange(actor: Id, mode: number, opcode: 0x21): void
  interrupt(actor: Id, priority: 5, secondary: 0, forced: 0): 0 | 1
  changeAnimation(aid: number, animation: 0 | 5): number
  changeFrame(aid: number, frame: number): number
  /**502220/5030B0 use native status0 for success. */
  artStatus(aid: number): number
  artInfo(aid: number): Readonly<{ status: number; frameCount?: number }>
  setCritterFlags(actor: Id, flags: number): void
  canAct(actor: Id): 0 | 1
  installArt(actor: Id, aid: number): void
  /**43F030: redraw event7 and render-flag clear, not an idle constructor. */
  refreshArt(actor: Id): void
  combatMode(actor: Id): 0 | 1
  /**435BD0 requests root2 after a mode0 change while in combat. */
  requestCombatIdle(actor: Id): 0 | 1
  recursiveFollowers(actor: Id): readonly Id[]
  releaseFollowers(list: readonly Id[]): void
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original concealment: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_CONCEALMENT' })
}
function sync<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value as object, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    fail('providers must finish synchronously')
  }
  return value
}
function signed(value: number): number {
  sync(value)
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail('signed32 required')
  return value
}
function word(value: number): number {
  sync(value)
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) fail('DWORD required')
  return value >>> 0
}
function bit(value: 0 | 1): 0 | 1 {
  sync(value)
  if (value !== 0 && value !== 1) fail('native result must be0 or1')
  return value
}
function actor(id: Id): Id {
  sync(id)
  if (id !== null && (typeof id !== 'string' || !id || id.length > 4096 || /[\x00-\x1f\x7f]/.test(id)))
    fail('stable object identity required')
  return id
}
function mutation(value: void): void {
  sync(value)
  if (value !== undefined) fail('void effect required')
}
function guarded<T>(host: Pick<OriginalConcealmentHost, 'guard'>, body: () => T): T {
  let entered = false,
    done = false,
    failed = false,
    fault: unknown,
    value: T | undefined
  const result = sync(
    host.guard(() => {
      try {
        if (failed) throw fault
        if (entered) fail('guard replay')
        entered = true
        value = body()
        done = true
        return value
      } catch (error) {
        if (!failed) {
          failed = true
          fault = error
        }
        throw fault
      }
    }),
  )
  if (failed) throw fault
  if (!entered || !done || result !== value) fail('completed synchronous guard required')
  return value as T
}
function data(value: object, key: string): unknown {
  sync(value)
  const d = value && typeof value === 'object' ? Object.getOwnPropertyDescriptor(value, key) : undefined
  if (!d || !Object.hasOwn(d, 'value')) fail('own ART result DATA required')
  return d.value
}
/**45EFA0. Animation5 selects concealment ART; its last frame is used only
 * after both native ART status checks succeed. Failure retains the input AID. */
function concealedAid(host: OriginalConcealmentHost, current: number): number {
  const next = word(host.changeAnimation(current, 5))
  if (signed(host.artStatus(next)) !== 0) return current
  const info = sync(host.artInfo(next))
  if (signed(data(info, 'status') as number) !== 0) return current
  return word(host.changeFrame(next, (signed(data(info, 'frameCount') as number) - 1) | 0))
}
export function originalConcealmentAid(host: OriginalConcealmentHost, current: number): number {
  return guarded(host, () => concealedAid(host, word(current)))
}
export function readOriginalConcealment(host: Pick<OriginalConcealmentHost, 'guard' | 'intField'>, id: Id): 0 | 1 {
  return guarded(host, () => {
    actor(id)
    if (id === null) return 0
    const type = word(host.intField(id, 0x14f))
    if (type !== 15 && type !== 16) return 0
    return (word(host.intField(id, 0xda)) & 1) as 0 | 1
  })
}
function change(host: OriginalConcealmentHost, id: Id, mode: number): void {
  actor(id)
  if (id === null) fail('mode change requires an actual actor')
  if (bit(host.legacyAuthority()) === 0) {
    if ((word(host.networkFlags()) & 2) === 0) return
    mutation(host.sendModeChange(id, mode, 0x21))
  }
  //45EE90 ignores interruption refusal; an unchanged enable-AID returns
  // only AFTER that call. Do not move the comparison ahead of interruption.
  bit(host.interrupt(id, 5, 0, 0))
  const current = word(host.intField(id, 1))
  let next: number
  if (mode === 1) {
    next = concealedAid(host, current)
    if (next === current) return
  } else next = word(host.changeFrame(word(host.changeAnimation(current, 0)), 0))
  const flags = word(host.intField(id, 0xda))
  mutation(host.setCritterFlags(id, mode === 0 ? (flags & ~3) >>> 0 : (flags | 3) >>> 0))
  if (bit(host.canAct(id))) {
    mutation(host.installArt(id, next))
    mutation(host.refreshArt(id))
  }
  if (mode === 0 && bit(host.combatMode(id))) bit(host.requestCombatIdle(id))
}
export function changeOriginalConcealment(host: OriginalConcealmentHost, id: Id, mode: number): void {
  guarded(host, () => change(host, id, signed(mode)))
}
/**45EE30 enumerates AFTER changing self, then changes every captured entry,
 * retaining duplicates and order. The surrounding transaction owns rollback. */
export function changeOriginalGroupConcealment(host: OriginalConcealmentHost, id: Id, mode: number): void {
  guarded(host, () => {
    signed(mode)
    change(host, id, mode)
    const list = sync(host.recursiveFollowers(id))
    try {
      if (!Array.isArray(list) || Object.getPrototypeOf(list) !== Array.prototype || list.length > 100000)
        fail('bounded follower list required')
      const followers: Id[] = []
      for (let i = 0; i < list.length; i++) {
        const d = Object.getOwnPropertyDescriptor(list, String(i))
        if (!d || !Object.hasOwn(d, 'value')) fail('dense follower DATA required')
        followers.push(actor(d.value))
      }
      for (const follower of followers) change(host, follower, mode)
    } finally {
      mutation(host.releaseFollowers(list))
    }
  })
}
