// SPDX-License-Identifier: GPL-3.0-or-later
import { originalObjectLockedFlags } from './OriginalObjectLocks'

/** Native004AEB70 permission results. These do not open or animate a portal. */
export type OriginalPortalPermissionCode = 0 | 1 | 2 | 3 | 4 | 5

/** Same-execution reads of a reviewed live Portal and its actor. The caller
 * owns allocation/source proof and the actual script transaction. Unlock must
 * preserve normal veto effects; this kernel supplies no party or keyring
 * authority. Every capability is synchronous and is read only when reached. */
export interface OriginalPortalPermissionHost {
  /** Native PORTAL_FLAGS, as a signed int32 or unsigned DWORD. */
  readFlags(): number
  /** Native obj_t_pc15 / obj_t_npc16; other native types return code5. */
  actorType(): number
  /** Map native Unlock3's zero/nonzero result to false/true. Missing slot is
   * the host's native default decision, not an omitted capability here. */
  unlock(): boolean
  /** Recursive ultimate PC leader, not merely a direct NPC leader. */
  hasPcLeader(): boolean
  /** Native004AECA0 direction/floor decision. OriginalFollowerNear's
   * originalNearPortalLockBypass supplies the reviewed geometry. */
  indoorToOutdoorBypass(): boolean
  hour(): number
  readKeyID(): number
  hasKey(lockID: number): boolean
}

export class OriginalPortalPermissionUnsupportedError extends Error {
  readonly code = 'ORIGINAL_PORTAL_PERMISSION_UNSUPPORTED'
  constructor(detail: string) {
    super(`Original portal permission: ${detail}`)
    this.name = 'OriginalPortalPermissionUnsupportedError'
  }
}

function unsupported(detail: string): never {
  throw new OriginalPortalPermissionUnsupportedError(detail)
}
function synchronous<T>(value: T): T {
  if (
    value &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof Reflect.get(value, 'then') === 'function'
  ) {
    void Promise.resolve(value).catch(() => {})
    unsupported('capabilities must finish synchronously')
  }
  return value
}
function flags(value: unknown): number {
  synchronous(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0xffffffff) {
    unsupported('portal flags must be a native DWORD')
  }
  return value >>> 0
}
function actorType(value: unknown): number {
  synchronous(value)
  // Obj.h: obj_type_none=-1, obj_t_wall=0 through obj_t_trap=17.
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -1 || value > 17) {
    unsupported('actor type must be a native object type')
  }
  return value
}
function boolean(value: unknown, detail: string): boolean {
  synchronous(value)
  if (typeof value !== 'boolean') unsupported(`${detail} must return a boolean`)
  return value
}
function hour(value: unknown): number {
  synchronous(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 23) {
    unsupported('hour must be an integer from 0 through 23')
  }
  return value
}
function keyID(value: unknown): number {
  synchronous(value)
  if (typeof value !== 'number' || !Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
    unsupported('portal key ID must be signed int32')
  }
  return value
}
function read<K extends Exclude<keyof OriginalPortalPermissionHost, 'hasKey'>>(
  host: OriginalPortalPermissionHost,
  key: K,
): ReturnType<OriginalPortalPermissionHost[K]> {
  const callback = host[key]
  if (typeof callback !== 'function') unsupported(`missing ${key} capability`)
  return (callback as () => ReturnType<OriginalPortalPermissionHost[K]>).call(host)
}

/** Primary evidence retained privately in
 * local-data/research/original-shop-entry-2026-10-17/door-primary-attempt2/
 * {004aeb70,00441d40}.{c,asm}, plus attempt5/0043f630 for Busted0x80.
 * Preserve three flag reads: Busted first, post-Unlock denial/bypass, then
 * the separate lock-state query. The native clock query follows Busted and
 * NeverLocked, even when neither timed-lock flag nor Locked is present. */
export function originalPortalPermission(host: OriginalPortalPermissionHost): OriginalPortalPermissionCode {
  if (!host || typeof host !== 'object') unsupported('missing source host')
  if ((flags(read(host, 'readFlags')) & 0x80) !== 0) return 0
  const firstType = actorType(read(host, 'actorType'))
  if (firstType !== 15 && firstType !== 16) return 5
  if (!boolean(read(host, 'unlock'), 'Unlock')) return 4

  const currentFlags = flags(read(host, 'readFlags'))
  if ((currentFlags & 2) !== 0) return 2
  if ((currentFlags & 4) !== 0) return 3
  if ((currentFlags & 0x10) === 0) {
    // Native permission rereads actor type after Unlock. Only NPC selects the
    // leader branch; all other valid native types take the directional branch.
    if (actorType(read(host, 'actorType')) === 16 && !boolean(read(host, 'hasPcLeader'), 'ultimate PC leader')) return 0
    if (boolean(read(host, 'indoorToOutdoorBypass'), 'indoor-to-outdoor bypass')) return 0
  }

  const lockFlags = flags(read(host, 'readFlags'))
  if (!originalObjectLockedFlags(lockFlags, () => hour(read(host, 'hour')))) return 0

  const lockID = keyID(read(host, 'readKeyID'))
  const hasKey = host.hasKey
  if (typeof hasKey !== 'function') unsupported('missing hasKey capability')
  return boolean(hasKey.call(host, lockID), 'key access') ? 0 : 1
}
