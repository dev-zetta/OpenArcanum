// SPDX-License-Identifier: GPL-3.0-or-later
import ScriptEngine from '../../shared/scripting/ScriptEngine'
import AuthorityScripts, { readAuthorityScriptsBindingMap } from './AuthorityScripts'
import type { ScriptInvocation, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import { transferOriginalDialogueItem } from '../trade/OriginalDialogueItemTransfer'
import AuthorityNamedItemTransfers from './AuthorityNamedItemTransfers'
import AuthorityWholeItemTransfer from './AuthorityWholeItemTransfer'
import AuthorityItemLifecycle from './AuthorityItemLifecycle'
import AuthorityGoldGroundTransfers from './AuthorityGoldGroundTransfers'
import InventoryOwnership, { type ForcedRemovalToken, type NativeDropTarget } from './InventoryOwnership'
import { sameAuthorityWorld } from './AuthorityWorldScope'

/** These reads come from the SAME pending social/party draft as the DLG effect.
 * Direct followers preserve the complete native order, including inactive
 * statuses; no active-party projection or recursive traversal is substituted. */
export interface OriginalDialogueItemGiftParty {
  directFollowers(pcId: string): readonly string[]
  leaderId(npcId: string): string | null
  pcLeaderId(npcId: string): string | null
  substituteInventory(npcId: string): string | null
}
export interface OriginalDialogueItemGiftEffect {
  readonly nameId: number
  readonly direction: 'pc-and-followers-to-npc' | 'npc-and-substitute-to-pc'
}
export interface AuthorityDialogueItemGiftsOptions {
  readonly ownership: InventoryOwnership
  readonly namedTransfers: AuthorityNamedItemTransfers
  readonly nativeTransfers: AuthorityWholeItemTransfer
  readonly lifecycle: AuthorityItemLifecycle
  readonly scripts: AuthorityScripts
  /** Required only when the actual native delivery failure reaches466E50.
   * Absence is an explicit shared-draft fault, never a ground-only fallback. */
  readonly ground?: AuthorityGoldGroundTransfers
}
const findNamed = AuthorityNamedItemTransfers.prototype.findNamed
const transfer = AuthorityWholeItemTransfer.prototype.transfer
const destroy = AuthorityItemLifecycle.prototype.destroy
const forceRemove = AuthorityItemLifecycle.prototype.forceRemove
const itemView = InventoryOwnership.prototype.itemView
const ownerRecord = InventoryOwnership.prototype.inventoryOwnerRecord
const validate = InventoryOwnership.prototype.validateCurrent
const assertDraft = ScriptEngine.prototype.assertDraft
const groundWorld = AuthorityGoldGroundTransfers.prototype.assertWorld
const redrop = AuthorityGoldGroundTransfers.prototype.redropRemovedItem
const redropDestroyed = AuthorityGoldGroundTransfers.prototype.redropDestroyedOrdinaryItem
function unsupported(detail: string): never {
  throw Object.assign(new Error(`Original dialogue item gift: ${detail}`), { code: 'UNSUPPORTED_OPERATION' })
}

/** Live00415BA0 case9 adapter. The pure driver keeps the selected NAME match
 * across native transfer veto/hooks and supplies the exact failure order.
 * Every inventory, hook and DLG effect remains in the caller's single draft;
 * this adapter neither starts a transaction nor manufactures item admission. */
export default class AuthorityDialogueItemGifts {
  readonly #options: Readonly<AuthorityDialogueItemGiftsOptions>
  readonly #engine: ScriptEngine
  constructor(options: AuthorityDialogueItemGiftsOptions) {
    if (
      !options ||
      !(options.ownership instanceof InventoryOwnership) ||
      !(options.namedTransfers instanceof AuthorityNamedItemTransfers) ||
      !(options.nativeTransfers instanceof AuthorityWholeItemTransfer) ||
      !(options.lifecycle instanceof AuthorityItemLifecycle) ||
      !(options.scripts instanceof AuthorityScripts) ||
      options.namedTransfers.ownership !== options.ownership ||
      options.nativeTransfers.ownership !== options.ownership ||
      options.lifecycle.ownership !== options.ownership ||
      (options.ground !== undefined && !(options.ground instanceof AuthorityGoldGroundTransfers))
    ) {
      unsupported('genuine same-world ownership, named/whole transfer, lifecycle and script engine required')
    }
    const engine = Object.getOwnPropertyDescriptor(options.scripts, 'engine')
    if (!engine || !('value' in engine) || !(engine.value instanceof ScriptEngine))
      unsupported('original script engine data binding required')
    this.#engine = engine.value
    if (readAuthorityScriptsBindingMap(options.scripts, options.ownership.actor) !== options.ownership.bindingMap)
      unsupported('script service belongs to another inventory world')
    this.#options = Object.freeze({ ...options })
    if (options.ground) groundWorld.call(options.ground, options.ownership)
  }
  transfer(
    npcId: string,
    effect: OriginalDialogueItemGiftEffect,
    draft: ScriptTransactionDraft,
    party: OriginalDialogueItemGiftParty,
    invocation: Readonly<ScriptInvocation>,
  ): void {
    draft.guard(() => {
      const { ownership, scripts, namedTransfers, nativeTransfers, lifecycle, ground } = this.#options
      if (
        readAuthorityScriptsBindingMap(scripts, ownership.actor) !== ownership.bindingMap ||
        scripts.engine !== this.#engine
      )
        unsupported('script world or engine was superseded')
      assertDraft.call(this.#engine, draft)
      validate.call(ownership)
      if (
        namedTransfers.ownership !== ownership ||
        nativeTransfers.ownership !== ownership ||
        lifecycle.ownership !== ownership
      )
        unsupported('inventory service tuple was superseded')
      const player = ownership.actor,
        pcId = player.id
      if (
        pcId !== '0' ||
        player.sourcePath !== '16086.json' ||
        ownership.bindingMap.entityManager.entities.get(pcId) !== player ||
        !sameAuthorityWorld(ownership.bindingMap, player.map)
      )
        unsupported('current canonical source PC required')
      if (
        !effect ||
        !Number.isInteger(effect.nameId) ||
        effect.nameId < 0 ||
        effect.nameId > 0x7fffffff ||
        !['pc-and-followers-to-npc', 'npc-and-substitute-to-pc'].includes(effect.direction) ||
        (effect.direction === 'npc-and-substitute-to-pc' && effect.nameId === 0)
      )
        unsupported('invalid absolute NAME/direction')
      if (
        !party ||
        ['directFollowers', 'leaderId', 'pcLeaderId', 'substituteInventory'].some(
          key => typeof Reflect.get(party, key) !== 'function',
        )
      )
        unsupported('same-draft ordered party reads required')
      const signedName = effect.direction === 'npc-and-substitute-to-pc' ? -effect.nameId : effect.nameId
      let removal: ForcedRemovalToken | undefined, target: NativeDropTarget | undefined
      const parent = (id: string): string | null => {
        const view = itemView.call(ownership, id, draft)
        if (!view) unsupported('retained item no longer has an admitted allocation')
        // Inventory stores the PC source path; the native DLG driver compares
        // object identities represented throughout social scripts by id0.
        const holder = view.projectedInventory ? view.parent : null
        return holder === player.sourcePath ? pcId : holder
      }
      transferOriginalDialogueItem(
        {
          guard: action => draft.guard(action),
          findByName: (ownerId, name) => findNamed.call(namedTransfers, name, ownerId, draft),
          directFollowers: id => party.directFollowers(id),
          objectType: id => {
            const owner = ownerRecord.call(ownership, id, draft),
              entity = owner?.entity
            if (
              !entity ||
              entity.base.type !== 'Npc' ||
              entity.map.entityManager !== ownership.bindingMap.entityManager ||
              ownership.bindingMap.entityManager.entities.get(entity.id) !== entity ||
              !sameAuthorityWorld(ownership.bindingMap, entity.map)
            )
              unsupported('native substitute requires an admitted current NPC inventory')
            return 16
          },
          leaderId: id => party.leaderId(id),
          pcLeaderId: id => party.pcLeaderId(id),
          substituteInventory: id => party.substituteInventory(id),
          distance: (firstId, secondId) => {
            const first = draft.stationaryObjectPose(firstId),
              second = draft.stationaryObjectPose(secondId)
            if (first.mapId !== second.mapId) unsupported('cross-map substitute inventory is unsupported')
            return Math.max(
              Math.abs(first.location[0] - second.location[0]),
              Math.abs(first.location[1] - second.location[1]),
            )
          },
          transfer: (id, recipient) => {
            transfer.call(nativeTransfers, id, recipient, draft, invocation)
          },
          parent,
          destroy: id => {
            destroy.call(lifecycle, id, draft, invocation)
          },
          forceRemove: id => {
            const holder = parent(id)
            if (holder !== null) removal = forceRemove.call(lifecycle, id, holder, draft, invocation)
          },
          location: id => {
            const pose = draft.stationaryObjectPose(id)
            target = { mapId: pose.mapId, location: [pose.location[0], pose.location[1]] }
            return [pose.location[0], pose.location[1]]
          },
          completeNativeDrop: (id, point) => {
            if (!ground || !target) unsupported('reached native466E50 requires the genuine ground service')
            groundWorld.call(ground, ownership)
            const at = { mapId: target.mapId, location: [point[0], point[1]] as [number, number] }
            if (removal) {
              redrop.call(ground, id, removal, at, draft, invocation)
              return
            }
            const view = itemView.call(ownership, id, draft)
            if (view?.destroyed && ['Food', 'Generic', 'Written'].includes(view.entity.base.type)) {
              redropDestroyed.call(ground, id, at, draft, invocation)
              return
            }
            // A hook may leave an already-ground live object or destroy a Key.
            // Neither branch has an admitted tokenless full native continuation.
            unsupported('reached tokenless/destroyed-Key native redrop is not admitted')
          },
        },
        { pcId, npcId, nameId: signedName },
      )
    })
  }
}
