// SPDX-License-Identifier: GPL-3.0-or-later
import type { PreparedScriptTransaction } from '../../shared/scripting/ScriptEngine'
import type { AuthorityEntity } from './AuthorityTypes'
import type AuthorityTileScripts from './AuthorityTileScripts'
import type AuthoritySectorScripts from './AuthoritySectorScripts'
import type AuthorityFollowerNewSector from './AuthorityFollowerNewSector'
import { authorityMapId } from './AuthorityWorldScope'

export type AuthorityPositionScriptMode = 1 | 2
export interface AuthorityPositionScriptOptions {
  readonly actor: AuthorityEntity
  readonly player: AuthorityEntity
  readonly mode: AuthorityPositionScriptMode
  readonly capturedLocation: readonly [number, number]
  readonly tile?: Pick<AuthorityTileScripts, 'prepareUse'> | null
  readonly sector?: Pick<AuthoritySectorScripts, 'prepareUse'> | null
  readonly followers?: Pick<AuthorityFollowerNewSector, 'dispatch'> | null
  /** Commit, mark the host mutation, then publish effects before returning. */
  readonly onPrepared: (transaction: PreparedScriptTransaction) => void
}

/** Script substages of native 00444270's nonzero modes. Mode1 runs tile Use;
 * mode2 additionally runs the controlled PC's sector Use and 004F2330 follower
 * fanout. Mode2 is NOT conditional on a changed location or sector crossing.
 * Each invocation commits separately; a later fault preserves earlier commits.
 *
 * LOCATION is captured before the native jump point, while each service uses
 * the actor's map when reached. Terrain/jump, PC display callbacks, selected-PC
 * notification, lighting and final render invalidation belong to the host's
 * surrounding refresh stages; this is not a complete native refresh grant. */
export function executeAuthorityPositionScripts(options: AuthorityPositionScriptOptions): number {
  const { actor, player, mode, tile, sector, followers, onPrepared, capturedLocation: location } = options
  if (mode !== 1 && mode !== 2) throw new Error('Authority position scripts: mode must be 1 or 2')
  if (
    !Array.isArray(location) ||
    location.length !== 2 ||
    !Number.isSafeInteger(location[0]) ||
    !Number.isSafeInteger(location[1])
  ) {
    throw new Error('Authority position scripts: captured LOCATION must contain two integers')
  }
  const captured = Object.freeze([location[0], location[1]]) as readonly [number, number]
  const mapId = () => {
    const id = authorityMapId(actor.map)
    if (!id) throw new Error('Authority position scripts: actor has no current map identity')
    return id
  }
  let committed = 0
  // 00444270 reaches tile execution only for native Pc15/Npc16. A queued
  // notification may name another type without granting it a tile callback.
  if (tile && (actor.base.type === 'Pc' || actor.base.type === 'Npc')) {
    const transaction = tile.prepareUse(actor, mapId(), captured)
    if (transaction) {
      onPrepared(transaction)
      committed++
    }
  }
  if (mode === 2 && actor === player && actor.base.type === 'Pc') {
    if (sector) {
      const transaction = sector.prepareUse(player, mapId(), captured)
      if (transaction) {
        onPrepared(transaction)
        committed++
      }
    }
    // Capture direct followers only after sector Use and its header writeback.
    committed += followers?.dispatch(onPrepared) ?? 0
  }
  return committed
}
