import {
  EQUIPMENT_SLOTS,
  EQUIPMENT_LOCATIONS,
  isEquipmentSlot,
  type EquipmentSlot,
  type ParsedEquipmentRules,
  type EquipmentItemDefinition,
  type EquipmentState,
  type EquipmentView,
  type EquipmentAppearance,
} from '../../shared/equipment/Equipment'
import { validAttributes, type Attributes } from '../../shared/character/NeutralStats'
import { validEffectiveAttributes } from '../../shared/character/CharacterCreation'
import { sameAuthorityWorld, activeAuthorityMap } from './AuthorityWorldScope'
import {
  exactKeys,
  record,
  type AuthorityMap,
  type AuthorityEntity,
  type ActorEntity,
  type Transaction,
} from './AuthorityTypes'
import InventoryOwnership, {
  prepareOwnWrites,
  prepareInventoryOriginalNpcEquipmentRestore,
  readInventoryOwnershipRestoreWeightSelection,
  type InventoryItem,
  type ItemRecord,
  type GoldOwnershipUniverse,
  type InventoryOriginalNpcEquipmentRestoreContext,
  type OwnershipTerrainFlags,
} from './InventoryOwnership'
import CharacterProgression, { type ProgressionState } from './CharacterProgression'
import type { ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'

const failure = (code = 'EQUIPMENT_UNAVAILABLE', message = 'Equipment state could not be safely verified') =>
  Object.assign(new Error(message), { code })
const empty = (): EquipmentState => ({
  combatMode: false,
  slots: EQUIPMENT_SLOTS.map(slot => ({ slot, location: EQUIPMENT_LOCATIONS[slot], itemId: null })),
})
const copy = (state: EquipmentState): EquipmentState => ({
  combatMode: state.combatMode,
  slots: state.slots.map(row => ({ ...row })),
})
const freeze = (state: EquipmentState): EquipmentState =>
  Object.freeze({
    combatMode: state.combatMode,
    slots: Object.freeze(state.slots.map(row => Object.freeze({ ...row }))),
  }) as unknown as EquipmentState
const subtypeKeys = [
  'flags',
  'magic',
  'paperDoll',
  'missile',
  'visualEffect',
  'bonusToHit',
  'speedFactor',
  'range',
  'minStrength',
  'ammoType',
  'ammoConsumption',
  'criticalHitChart',
  'criticalMissChart',
  'armorClassAdjustment',
  'magicArmorClassAdjustment',
  'silentMoveAdjustment',
  'magicSilentMoveAdjustment',
  'unarmedBonusDamage',
] as const
interface BoundItem {
  record: ItemRecord
  entity: AuthorityEntity
  item: AuthorityEntity['item']
  weapon: unknown
  armor: unknown
  identity: string
}
function componentIdentity(entity: AuthorityEntity): string {
  const typed = entity as AuthorityEntity & { weapon?: Record<string, unknown>; armor?: Record<string, unknown> }
  const project = (component: Record<string, unknown> | undefined) =>
    component === undefined
      ? null
      : Object.fromEntries(
          subtypeKeys.map(key => {
            const value = component[key]
            return [
              key,
              key === 'flags' && value && typeof value === 'object' && Symbol.iterator in value
                ? Array.from(value as Iterable<string>).sort()
                : value,
            ]
          }),
        )
  try {
    return JSON.stringify({ weapon: project(typed.weapon), armor: project(typed.armor) })
  } catch {
    throw failure('EQUIPMENT_UNAVAILABLE', 'Equipment component metadata is not a supported immutable declaration')
  }
}

/** World-owned equipment ledger. Equipping never rewrites Item.invLocation,
 * reciprocal inventory ownership, prototype fields or original raw artwork. */
export default class AuthorityEquipment {
  private state: EquipmentState | null = null
  private readonly definitions = new Map<string, EquipmentItemDefinition>()
  private readonly bound = new Map<string, BoundItem>()
  private readonly actor: ActorEntity
  private readonly actorPrototype: number
  private readonly critter: ActorEntity['critter']
  private readonly visual: ActorEntity['visual']
  private readonly baseline: EquipmentAppearance | undefined
  private disposed = false
  readonly supported: boolean
  private get map(): AuthorityMap {
    return activeAuthorityMap(this.bindingMap)
  }
  constructor(
    private readonly bindingMap: AuthorityMap,
    private readonly ownership: InventoryOwnership,
    private readonly progression: CharacterProgression,
    private readonly rules: ParsedEquipmentRules | null,
    private readonly sourceDagger = false,
  ) {
    this.actor = ownership.actor
    this.actorPrototype = this.actor.base.prototype
    this.critter = this.actor.critter
    this.visual = this.actor.visual
    const optedIn = this.sourceDagger || this.critter?.equipmentSupported === true
    this.supported = rules !== null && optedIn
    if (!rules && optedIn) throw failure('EQUIPMENT_UNAVAILABLE', 'Authored equipment requires its rules catalog')
    if (!rules || !optedIn) return
    if (
      this.actor.sourcePath !== rules.actorId ||
      !sameAuthorityWorld(this.bindingMap, this.actor.map) ||
      this.actor.base.type !== 'Pc' ||
      progression.actor !== this.actor
    ) {
      throw failure('EQUIPMENT_UNAVAILABLE', 'Equipment requires the explicitly authored neutral actor')
    }
    this.attributes()
    const inventory = ownership.validatedActorInventory()
    if (inventory.code !== undefined) throw failure()
    const current = this.visual?.getCurrent() as Record<string, unknown> | undefined | null
    if (
      !current ||
      typeof current.armor !== 'string' ||
      !current.armor ||
      current.weapon !== 'Unarmed' ||
      current.shield !== 'None' ||
      (current.variant !== undefined &&
        (typeof current.variant !== 'number' ||
          !Number.isInteger(current.variant) ||
          current.variant < 0 ||
          current.variant > 3))
    ) {
      throw failure('EQUIPMENT_UNAVAILABLE', 'Equipment requires an immutable unarmed actor artwork baseline')
    }
    this.baseline = Object.freeze({
      armor: current.armor,
      variant: current.variant === undefined ? 0 : (current.variant as number),
      weapon: 'Unarmed',
      shield: 'None',
    })
    for (const definition of rules.items) {
      const item = ownership.items.get(definition.id)
      if (
        !item ||
        !item.movable ||
        !ownership.equipmentSupported(item.entity) ||
        item.entity.map !== item.initialMap ||
        !sameAuthorityWorld(this.bindingMap, item.entity.map) ||
        (definition.weapon ? item.type !== 'Weapon' : item.type !== 'Armor')
      )
        throw failure(
          'EQUIPMENT_UNAVAILABLE',
          'Equipment catalog item is absent, immovable or has an incompatible original type',
        )
      const typed = item.entity as AuthorityEntity & { weapon?: unknown; armor?: unknown }
      this.definitions.set(definition.id, definition)
      // The original dagger uses the live MOB/PRO weapon validator when it is
      // equipped and used. Keep its allocation and component identity here.
      this.bound.set(definition.id, {
        record: item,
        entity: item.entity,
        item: item.entity.item,
        weapon: typed.weapon,
        armor: typed.armor,
        identity: this.sourceDagger ? '' : componentIdentity(item.entity),
      })
    }
    this.state = freeze(empty())
    this.validateCurrent()
  }

  private attributes(candidate?: ProgressionState | null): Attributes {
    const state = candidate === undefined ? this.progression.validateCurrent() : candidate
    if (!state || !(state.creation ? validEffectiveAttributes(state.attributes) : validAttributes(state.attributes)))
      throw failure('EQUIPMENT_UNAVAILABLE', 'Equipment requires a verified character build')
    return state.attributes
  }
  private validateBindings(): void {
    if (this.disposed) throw failure('EQUIPMENT_UNAVAILABLE', 'Equipment session has ended')
    if (!this.supported) {
      if (this.state !== null || this.critter?.equipmentSupported === true) throw failure()
      return
    }
    if (
      !this.rules ||
      this.actor.sourcePath !== this.rules.actorId ||
      this.actor.base.type !== 'Pc' ||
      this.actor.base.prototype !== this.actorPrototype ||
      this.actor.critter !== this.critter ||
      this.actor.visual !== this.visual ||
      !sameAuthorityWorld(this.bindingMap, this.actor.map) ||
      this.map.entityManager.entities.get(this.actor.id) !== this.actor ||
      (!this.sourceDagger && this.critter?.equipmentSupported !== true)
    )
      throw failure()
    const current = this.visual?.getCurrent() as Record<string, unknown> | undefined | null
    if (
      !current ||
      current.armor !== this.baseline!.armor ||
      (current.variant ?? 0) !== this.baseline!.variant ||
      current.weapon !== 'Unarmed' ||
      current.shield !== 'None'
    )
      throw failure()
    for (const [id, bound] of this.bound) {
      const typed = bound.entity as AuthorityEntity & { weapon?: unknown; armor?: unknown }
      if (
        this.ownership.items.get(id) !== bound.record ||
        bound.record.entity !== bound.entity ||
        bound.entity.item !== bound.item ||
        bound.entity.map !== bound.record.initialMap ||
        !sameAuthorityWorld(this.bindingMap, bound.entity.map) ||
        bound.entity.sourcePath !== id ||
        this.map.entityManager.entities.get(bound.entity.id) !== bound.entity ||
        !bound.record.movable ||
        !(
          this.ownership.equipmentSupported(bound.entity) ||
          (this.sourceDagger && this.ownership.hasNativeDaggerSource(id))
        ) ||
        typed.weapon !== bound.weapon ||
        typed.armor !== bound.armor ||
        (!this.sourceDagger && componentIdentity(bound.entity) !== bound.identity)
      )
        throw failure('EQUIPMENT_UNAVAILABLE', 'Equipment content changed after binding')
    }
  }
  private heldIds(): Set<string> {
    const inventory = this.ownership.validatedActorInventory()
    if (inventory.code !== undefined) throw failure()
    return new Set(inventory.items.map(row => row.id))
  }
  private checkedState(value: unknown, held: ReadonlySet<string>): EquipmentState {
    if (
      !exactKeys(value, ['combatMode', 'slots']) ||
      typeof value.combatMode !== 'boolean' ||
      !Array.isArray(value.slots) ||
      value.slots.length !== EQUIPMENT_SLOTS.length
    )
      throw failure()
    const slots = new Map<EquipmentSlot, string | null>(),
      ids = new Set<string>()
    for (const row of value.slots) {
      if (
        !exactKeys(row, ['slot', 'location', 'itemId']) ||
        !isEquipmentSlot(row.slot) ||
        row.location !== EQUIPMENT_LOCATIONS[row.slot] ||
        slots.has(row.slot) ||
        (row.itemId !== null && (typeof row.itemId !== 'string' || ids.has(row.itemId)))
      )
        throw failure()
      if (row.itemId !== null) {
        const definition = this.definitions.get(row.itemId)
        if (!definition || !definition.slots.includes(row.slot) || !held.has(row.itemId))
          throw failure('EQUIPMENT_UNAVAILABLE', 'Equipped item is not owned or valid for its declared slot')
        ids.add(row.itemId)
      }
      slots.set(row.slot, row.itemId)
    }
    const weapon = slots.get('weapon'),
      definition = weapon ? this.definitions.get(weapon)!.weapon : undefined
    if (definition?.twoHanded && definition.fixedHandedness && slots.get('shield') !== null)
      throw failure('HANDEDNESS_CONFLICT', 'A fixed two-handed weapon cannot be equipped with a shield')
    return {
      combatMode: value.combatMode,
      slots: EQUIPMENT_SLOTS.map(slot => ({ slot, location: EQUIPMENT_LOCATIONS[slot], itemId: slots.get(slot)! })),
    }
  }
  validateCurrent(): void {
    this.validateBindings()
    if (!this.supported) return
    this.attributes()
    this.checkedState(this.state, this.heldIds())
  }
  private transaction(candidate: EquipmentState, restore = false): Transaction {
    const before = this.state,
      write = prepareOwnWrites([[this, 'state', freeze(candidate)]])
    let applied = false
    return {
      apply: () => {
        if (applied || this.state !== before)
          throw failure('EQUIPMENT_UNAVAILABLE', 'Prepared equipment state became stale')
        // During checkpoint commit, ownership/build writes may already be applied.
        // Its candidate was checked together before the combined transaction.
        if (!restore) this.validateCurrent()
        else this.validateBindings()
        this.checkedState(candidate, this.heldIds())
        write.apply()
        applied = true
      },
      rollback: () => {
        if (applied) {
          write.rollback()
          applied = false
        }
      },
    }
  }
  private requireSupported(): void {
    this.validateCurrent()
    if (!this.supported) throw failure('EQUIPMENT_UNAVAILABLE', 'Equipment is not supported for this actor')
  }
  equip(itemId: string, slot: EquipmentSlot): Transaction {
    this.requireSupported()
    if (!isEquipmentSlot(slot)) throw failure('INVALID_SLOT', 'Unknown equipment slot')
    const definition = this.definitions.get(itemId)
    if (!definition || !this.heldIds().has(itemId))
      throw failure('UNKNOWN_ITEM', 'Only an owned declared equipment item can be equipped')
    if (!definition.slots.includes(slot))
      throw failure('INCOMPATIBLE_ITEM', 'This item is not compatible with that equipment slot')
    const candidate = copy(this.state!)
    for (const row of candidate.slots) {
      if (row.itemId === itemId) row.itemId = null
      if (row.slot === slot) row.itemId = itemId
    }
    return this.transaction(this.checkedState(candidate, this.heldIds()))
  }
  unequip(slot: EquipmentSlot): Transaction {
    this.requireSupported()
    if (!isEquipmentSlot(slot)) throw failure('INVALID_SLOT', 'Unknown equipment slot')
    const candidate = copy(this.state!)
    candidate.slots.find(row => row.slot === slot)!.itemId = null
    return this.transaction(candidate)
  }
  stageDaggerRemoval(id: string, draft: ScriptTransactionDraft): void {
    if (!this.containsEquipped(id)) return
    this.requireSupported()
    const candidate = copy(this.state!),
      weapon = candidate.slots.find(row => row.slot === 'weapon')!
    if (!this.sourceDagger || weapon.itemId !== id || !this.ownership.hasNativeDaggerSource(id, draft)) throw failure()
    weapon.itemId = null
    // The ownership participant can apply before or after this slot write.
    // Validate the remaining equipped items in either order.
    draft.enlist(this.transaction(candidate, true))
  }
  setCombatMode(combatMode: boolean): Transaction {
    this.requireSupported()
    if (typeof combatMode !== 'boolean') throw failure('EQUIPMENT_UNAVAILABLE', 'Combat mode must be a boolean')
    return this.transaction({ ...copy(this.state!), combatMode })
  }
  /** Internal ownership capability: reading the committed slot ledger must
   * not recursively invoke ownership validation while it checks tombstones.
   * Public equipment actions still validate the full bound state first. */
  containsEquipped(id: string): boolean {
    return !!this.state?.slots.some(row => row.itemId === id)
  }
  isEquipped(id: string): boolean {
    this.validateCurrent()
    return this.containsEquipped(id)
  }
  annotate(rows: InventoryItem[]): (InventoryItem & { equipSlots?: EquipmentSlot[]; equippedSlot?: EquipmentSlot })[] {
    this.validateCurrent()
    return rows.map(row => {
      const definition = this.definitions.get(row.id),
        equipped = this.state?.slots.find(slot => slot.itemId === row.id)
      return {
        ...row,
        ...(definition ? { equipSlots: [...definition.slots] } : {}),
        ...(equipped ? { equippedSlot: equipped.slot } : {}),
      }
    })
  }
  view(): EquipmentView {
    this.validateCurrent()
    if (!this.supported) return { supported: false }
    const state = copy(this.state!),
      attributes = this.attributes(),
      shield = state.slots.find(row => row.slot === 'shield')!.itemId !== null
    let armorClass = this.rules!.baseArmorClass + attributes.dexterity - 10
    for (const row of state.slots)
      if (row.itemId) armorClass += this.definitions.get(row.itemId)!.armorClassAdjustment ?? 0
    const id = state.slots.find(row => row.slot === 'weapon')!.itemId,
      weapon = id ? this.definitions.get(id)!.weapon : undefined
    const effectiveMinStrength = weapon
      ? weapon.minStrength + (weapon.fixedHandedness ? 0 : weapon.twoHanded ? (shield ? 4 : 0) : shield ? 0 : -2)
      : 0
    return {
      supported: true,
      ...state,
      armorClass: Math.max(0, Math.min(95, armorClass)),
      ...(weapon && id
        ? {
            weapon: {
              ...weapon,
              damage: [...weapon.damage] as [number, number],
              fatigue: [...weapon.fatigue] as [number, number],
              itemId: id,
              effectiveMinStrength,
              effectiveStrength: attributes.strength,
              strengthPenalty: 5 * Math.max(0, effectiveMinStrength - attributes.strength),
            },
          }
        : {}),
    }
  }
  /** Public projection uses only the immutable bound declaration and committed
   * ledger. Live content validation belongs before authoritative mutations,
   * never after a commit while constructing its public snapshot. */
  appearance(): EquipmentAppearance | undefined {
    if (this.disposed || !this.supported) return undefined
    const torso = this.state!.slots.find(row => row.slot === 'torso')!.itemId,
      appearance = torso ? this.definitions.get(torso)!.appearance : undefined
    const weaponId = this.state!.slots.find(row => row.slot === 'weapon')!.itemId,
      weapon = weaponId ? this.definitions.get(weaponId)!.weapon : undefined
    const shield = this.state!.combatMode && this.state!.slots.find(row => row.slot === 'shield')!.itemId !== null
    return {
      armor: appearance?.armor ?? this.baseline!.armor,
      variant: appearance?.variant ?? this.baseline!.variant,
      weapon: this.state!.combatMode && weapon ? weapon.subtype : this.baseline!.weapon,
      shield: shield ? 'Shield' : 'None',
    }
  }
  clear(): void {
    this.disposed = true
    this.state = null
    this.definitions.clear()
    this.bound.clear()
  }
  checkpointState(): EquipmentState | null {
    this.validateCurrent()
    return this.state ? copy(this.state) : null
  }
  prepareRestore(
    state: unknown,
    ownershipDocument: unknown,
    characterCandidate: ProgressionState | null,
    goldUniverse?: GoldOwnershipUniverse,
    equipment?: InventoryOriginalNpcEquipmentRestoreContext,
    preparedOwnership?: OwnershipTerrainFlags,
  ): Transaction {
    this.validateBindings()
    if (!this.supported) {
      if (state !== null) throw failure()
      return { apply() {}, rollback() {} }
    }
    this.attributes(characterCandidate)
    if (preparedOwnership && goldUniverse) {
      // Use the same checked inventory selection as saved Ammo weight.
      // Replanning ownership here would omit the generated tile handoff.
      const held = readInventoryOwnershipRestoreWeightSelection(
        preparedOwnership,
        this.ownership,
        ownershipDocument,
        goldUniverse,
        equipment,
      )
      try {
        return this.transaction(this.checkedState(state, new Set(held.entries.map(row => row.id))), true)
      } finally {
        held.close()
      }
    }
    // Ownership's full validator establishes its complete item/owner universe,
    // reachability and reciprocal links without applying pending writes.
    if (equipment === undefined) this.ownership.validateCheckpoint(ownershipDocument, undefined, goldUniverse)
    else
      prepareInventoryOriginalNpcEquipmentRestore(
        this.ownership,
        equipment.owner,
        equipment.token,
        ownershipDocument,
        undefined,
        goldUniverse,
      )
    if (
      !record(ownershipDocument) ||
      !Array.isArray(ownershipDocument.owners) ||
      !Array.isArray(ownershipDocument.items)
    )
      throw failure()
    const actor = ownershipDocument.owners.find(row => record(row) && row.id === this.actor.sourcePath)
    if (!record(actor) || !Array.isArray(actor.items)) throw failure()
    const held = new Set<string>()
    for (const row of actor.items) {
      if (!record(row) || typeof row.id !== 'string') throw failure()
      const item = ownershipDocument.items.find(value => record(value) && value.id === row.id)
      if (!record(item) || item.parent !== this.actor.sourcePath) throw failure()
      held.add(row.id)
    }
    return this.transaction(this.checkedState(state, held), true)
  }
}
