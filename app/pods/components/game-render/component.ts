import { ATTRIBUTE_IDS, ATTRIBUTES, type AttributeId } from '../../../../@openarcanum/agate/src/shared/character/NeutralStats'
import type { CreationBuild, CreationState } from '../../../types/runtime'
import type { ScriptMessageState } from '../../../../@openarcanum/agate/src/client/ClientScriptTypes'
import Component, { setComponentTemplate } from '@ember/component'
import { service } from '@ember/service'
import { action, computed } from '@ember/object'
import { scheduleOnce } from '@ember/runloop'
import { getAGate, getDataStatus, loadGuiStylesheet } from 'open-arcanum/lib/runtime'
import template from './layout.hbs'
import type Owner from '@ember/owner'
import type { DataStatus, GameClient, GameEngine, ClientEvents, DoorTarget, ContainerTarget, ItemRow,
  DisplayTarget, InteractionState, CheckpointState, PauseState, InventoryState, GroundState,
  ConversationState, JournalState, CharacterState, CompanionState, CompanionOrder, EquipmentSlot, CombatState, TravelState } from '../../../types/runtime'

const errorMessage = (error: unknown): string => error instanceof Error ? error.message : String(error)
const EQUIPMENT_LABELS: Record<EquipmentSlot, string> = { helmet: 'Helmet', ring1: 'Ring 1', ring2: 'Ring 2', medallion: 'Medallion',
  weapon: 'Weapon', shield: 'Shield', torso: 'Body armor', gauntlets: 'Gauntlets', boots: 'Boots' }
const transferableItem = (item: ItemRow) => ['Generic', 'Key'].includes(item.type) || ['Weapon', 'Armor'].includes(item.type) && !!item.equipSlots?.length
// The authored GUI Store is a legacy Ember Data boundary. The renderer only
// displays the queried records; it does not mutate or infer their attributes.
interface GuiStore { query(type: 'gui-widget', query: { filter: { type: 'window' } }): PromiseLike<Iterable<unknown>> }


class GameRender extends Component {
  @service declare store: GuiStore

  classNames = ['game-render']
  classNameBindings = ['dataStatus.ownedModule:owned-workshop']
  attributeBindings = ['runtimeState:data-runtime-state']

  @computed('dataStatus.moduleId')
  get perceptionWorkshop() { return this.dataStatus.moduleId === 'perception-workshop' }

  @computed('dataStatus.moduleId')
  get combatWorkshop() { return this.dataStatus.moduleId === 'combat-workshop' }

  @computed('dataStatus.moduleId')
  get travelWorkshop() { return this.dataStatus.moduleId === 'travel-workshop' }

  @computed('dataStatus.moduleId')
  get creationWorkshop() { return this.dataStatus.moduleId === 'creation-workshop' }

  @computed('perceptionWorkshop', 'combatWorkshop', 'travelWorkshop', 'creationWorkshop')
  get ownedWorkshopName() { return this.perceptionWorkshop ? 'Perception workshop' : this.combatWorkshop ? 'Combat workshop' : this.travelWorkshop ? 'Travel workshop' : this.creationWorkshop ? 'Character creation workshop' : 'Inventory workshop' }

  @computed('perceptionWorkshop', 'combatWorkshop', 'travelWorkshop', 'creationWorkshop')
  get ownedWorkshopLabel() { return this.perceptionWorkshop ? 'perception workshop' : this.combatWorkshop ? 'combat workshop' : this.travelWorkshop ? 'travel workshop' : this.creationWorkshop ? 'character creation workshop' : 'inventory workshop' }

  @computed('running', 'starting', 'error')
  get runtimeState() {
    return this.starting ? 'starting' : this.error ? 'error' : this.running ? 'running' : 'ready'
  }
  widgets: Iterable<unknown> | null = null
  running = false
  starting = false
  error: string | null = null
  doors: DoorTarget[] = []
  selectedDoorId = ''
  interaction: InteractionState | null = null
  scriptMessage: ScriptMessageState | null = null
  containers: ContainerTarget[] = []
  selectedContainerId = ''
  containerInteraction: InteractionState | null = null
  checkpoint: CheckpointState | null = null
  checkpointSupported = false
  pause: PauseState | null = null
  pauseSupported = false
  inventory: InventoryState | null = null
  equipmentPending: object | null = null
  transferPending: { kind: 'take' | 'take-all' | 'put'; targetId: string; itemId?: string } | null = null
  groundItems: ItemRow[] = []
  groundSupported = false
  selectedGroundId = ''
  ground: GroundState | null = null
  groundPending: { action: 'pickup' | 'drop'; itemId: string } | null = null
  conversationTargets: DisplayTarget[] = []
  conversationSupported = false
  selectedConversationId = ''
  conversation: ConversationState | null = null
  conversationPending: { action: 'begin' | 'reply' | 'close'; value: string } | null = null
  journal: JournalState | null = null
  journalPending: object | null = null
  creation: CreationState | null = null
  creationName = ''
  creationChoiceId = ''
  creationPortraitId = ''
  creationAllocation = Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, 0])) as CreationBuild['allocation']
  creationPending: object | null = null
  character: CharacterState | null = null
  characterPending: object | null = null
  companions: CompanionState | null = null
  selectedCompanionId = ''
  companionPending: object | null = null
  combat: CombatState | null = null
  selectedCombatId = ''
  combatPending: object | null = null
  travel: TravelState | null = null
  selectedTravelId = ''
  travelPending: object | null = null

  @computed('creation', 'creationPending')
  get creationRequired() { return this.creation?.supported === true && this.creation.required }

  @computed('creation.status', 'creationPending')
  get creationBusy() { return !!this.creationPending || this.creation?.status === 'pending' }

  @computed('creation', 'creationChoiceId')
  get creationChoices() { return this.creation?.supported ? this.creation.choices.map(choice => ({ ...choice, id: `${choice.race}:${choice.gender}`, selected: `${choice.race}:${choice.gender}` === this.creationChoiceId })) : [] }

  @computed('creationChoices', 'creationChoiceId')
  get selectedCreationChoice() { return this.creationChoices.find(choice => choice.id === this.creationChoiceId) }

  @computed('selectedCreationChoice', 'creationPortraitId')
  get creationPortraits() { return this.selectedCreationChoice?.portraits.map(portrait => ({ ...portrait, selected: portrait.id === this.creationPortraitId })) || [] }

  @computed('creationPortraits', 'creationPortraitId')
  get creationPortraitUrl() { const portrait = this.creationPortraits.find(portrait => portrait.id === this.creationPortraitId); return portrait ? getAGate()?.getAppUrl(portrait.path) : undefined }

  @computed('creationAllocation')
  get creationUnspent() { return 5 - ATTRIBUTE_IDS.reduce((sum, id) => sum + this.creationAllocation[id], 0) }

  @computed('creationName', 'selectedCreationChoice', 'creationPortraitId', 'creationAllocation')
  get creationBuild(): CreationBuild | null {
    const choice = this.selectedCreationChoice, name = this.creationName.trim()
    if (!choice || !name || name.length > 40 || /[\x00-\x1f\x7f]/.test(name) || !choice.portraits.some(portrait => portrait.id === this.creationPortraitId)) return null
    return { name, race: choice.race, gender: choice.gender, portraitId: this.creationPortraitId, backgroundId: 0, allocation: { ...this.creationAllocation } }
  }

  @computed('creation.preview', 'creationBuild')
  get creationPreview() { return this.creation?.preview && this.creationBuild && JSON.stringify(this.creation.preview.build) === JSON.stringify(this.creationBuild) ? this.creation.preview : null }

  @computed('creationBusy', 'creationBuild')
  get creationPreviewDisabled() { return this.creationBusy || !this.creationBuild }

  @computed('creationBusy', 'creationPreview')
  get creationAcceptDisabled() { return this.creationBusy || !this.creationPreview }

  @computed('selectedCreationChoice', 'creationAllocation', 'creationUnspent', 'creationBusy', 'creationPreview')
  get creationAttributes() { return ATTRIBUTE_IDS.map(id => ({ id, label: ATTRIBUTES.find(row => row.id === id)!.label,
    base: this.selectedCreationChoice?.attributes[id], maximum: this.selectedCreationChoice?.maximums[id], allocated: this.creationAllocation[id],
    effective: this.creationPreview?.attributes[id], increaseDisabled: this.creationBusy || this.creationUnspent <= 0 || !this.selectedCreationChoice || this.selectedCreationChoice.attributes[id] + this.creationAllocation[id] >= this.selectedCreationChoice.maximums[id],
    decreaseDisabled: this.creationBusy || this.creationAllocation[id] <= 0 })) }

  @computed('creationPreview')
  get creationTraitSkills() {
    const labels: Record<string, string> = { repair: 'Repair', firearms: 'Firearms', picklock: 'Pick locks', armtrap: 'Disarm traps', haggle: 'Haggle', prowling: 'Prowling', dodge: 'Dodge', melee: 'Melee' }
    return Object.entries(this.creationPreview?.traits.skills || {}).map(([id, value]) => ({ id, label: labels[id] || id, value }))
  }

  @computed('checkpointBusy', 'creationBusy')
  get creationLoadDisabled() { return this.checkpointBusy || this.creationBusy }

  @computed('travel.status', 'travelPending')
  get travelBusy() { return !!this.travelPending || this.travel?.status === 'loading' || this.travel?.status === 'pending' }

  @computed('travel.status')
  get mapLoading() { return this.travel?.status === 'loading' }

  @computed('travel', 'selectedTravelId')
  get travelChoices() { return (this.travel?.targets || []).map(target => ({ ...target, selected: target.id === this.selectedTravelId })) }

  @computed('controlsBusy', 'pause.moving', 'selectedTravelId')
  get travelDisabled() { return this.controlsBusy || this.pause?.moving === true || !this.selectedTravelId }

  @computed('combat.status', 'combatPending')
  get combatBusy() { return this.combat?.status === 'pending' || !!this.combatPending }

  @computed('combat.supported')
  get combatAvailable() { return this.combat?.supported === true }

  @computed('combat')
  get combatPlayer() { return this.combat?.supported ? this.combat.actor : null }

  @computed('combatPlayer.life')
  get combatUnable() { return !!this.combatPlayer && this.combatPlayer.life !== 'conscious' }

  @computed('combatPlayer.action')
  get combatActing() { return !!this.combatPlayer?.action }

  @computed('combatPlayer.life')
  get defeatHeading() { return this.combatPlayer?.life === 'dead' ? 'You have died' : 'You are unconscious' }

  @computed('combatPlayer.life')
  get defeatExplanation() { return this.combatPlayer?.life === 'unconscious' ?
    'Wait for fatigue recovery, or load a checkpoint to return to its saved encounter state.' :
    'Load a checkpoint to return to its saved encounter state.' }

  @computed('combat', 'selectedCombatId')
  get combatTargets() {
    return this.combat?.supported ? this.combat.targets.map(target => {
      const actor = this.client?.authorityState?.combat?.actors.find(row => row.id === target.id)
      return { ...target, selected: target.id === this.selectedCombatId, health: actor?.health, maxHealth: actor?.maxHealth, life: actor?.life }
    }) : []
  }

  @computed('combatTargets', 'selectedCombatId')
  get selectedCombatTarget() { return this.combatTargets.find(target => target.id === this.selectedCombatId) }

  @computed('creationRequired', 'creationBusy', 'checkpointBusy', 'interactionBusy', 'pauseBusy', 'inventoryBusy', 'groundBusy', 'conversationBusy', 'journalBusy', 'characterBusy', 'companionBusy', 'combatBusy', 'travelBusy')
  get combatControlsBusy() { return this.creationRequired || this.creationBusy || this.checkpointBusy || this.interactionBusy || this.pauseBusy || this.inventoryBusy || this.groundBusy || this.conversationBusy || this.journalBusy || this.characterBusy || this.companionBusy || this.combatBusy || this.travelBusy }

  @computed('combatControlsBusy', 'combatUnable', 'combatActing', 'pause.paused', 'pause.moving', 'selectedCombatTarget.attackable')
  get attackDisabled() { return this.combatControlsBusy || this.combatUnable || this.combatActing || this.pause?.paused === true || this.pause?.moving === true || !this.selectedCombatTarget?.attackable }

  @computed('combatControlsBusy', 'combat.canCancel', 'pause.paused')
  get cancelAttackDisabled() { return this.combatControlsBusy || this.pause?.paused === true || !this.combat?.supported || !this.combat.canCancel }

  @computed('companions.status', 'companionPending')
  get companionBusy() { return this.companions?.status === 'pending' || !!this.companionPending }

  @computed('companions.companions', 'selectedCompanionId')
  get companionChoices() { return (this.companions?.companions || []).map(row => ({ id: row.id, label: row.label, selected: row.id === this.selectedCompanionId })) }

  @computed('companions.companions', 'selectedCompanionId')
  get selectedCompanion() { return this.companions?.companions.find(row => row.id === this.selectedCompanionId) }

  @computed('selectedCompanion', 'companions.status', 'controlsBusy', 'pause.moving')
  get companionActions() {
    const labels: Record<CompanionOrder, string> = { follow: 'Follow me', wait: 'Wait here', patrol: 'Resume patrol' }
    return (this.selectedCompanion?.actions || []).map(value => ({ ...value, label: labels[value.order],
      disabled: this.controlsBusy || this.pause?.moving === true || this.companions?.status !== 'ready' || !value.available }))
  }

  @computed('selectedCompanion.order')
  get companionOrderLabel() { return this.selectedCompanion?.order === 'follow' ? 'Following you' : this.selectedCompanion?.order === 'wait' ? 'Waiting here' : 'Patrolling' }

  @computed('checkpointControlsBusy', 'companionBusy')
  get companionRefreshBusy() { return this.checkpointControlsBusy || this.companionBusy }

  @computed('doors.length', 'containers.length', 'conversationSupported', 'journal', 'companions.companions.length', 'combatAvailable', 'travel')
  get interactionStackAvailable() { return this.doors.length > 0 || this.containers.length > 0 || this.conversationSupported || !!this.journal || !!this.companions?.companions.length || this.combatAvailable || !!this.travel }

  @computed('conversationTargets', 'selectedConversationId')
  get conversationChoices() {
    return this.conversationTargets.map((target, index) => ({ id: target.id,
      choiceLabel: `${target.label || 'Character'} ${index + 1}`, selected: target.id === this.selectedConversationId }))
  }

  @computed('conversation.status')
  get conversationReady() { return this.conversation?.status === 'ready' }

  @computed('conversation.status', 'conversation.targetId')
  get conversationCanClose() { return !!this.conversation?.targetId && this.conversation.status !== 'closed' }

  @computed('conversation.status', 'conversationPending')
  get conversationBusy() { return this.conversation?.status === 'pending' || !!this.conversationPending }

  @computed('journal.status', 'journalPending')
  get journalBusy() { return this.journal?.status === 'pending' || !!this.journalPending }

  @computed('character.status', 'characterPending')
  get characterBusy() { return this.character?.status === 'pending' || !!this.characterPending }

  @computed('character.status', 'character.supported')
  get characterValuesAvailable() { return this.character?.status === 'ready' && this.character?.supported === true }

  @computed('characterValuesAvailable', 'character.attributes')
  get characterAttributes() { return this.character?.status === 'ready' && this.character.supported ? this.character.attributes || [] : [] }

  @computed('creationRequired', 'creationBusy', 'checkpointBusy', 'interactionBusy', 'pauseBusy', 'pause.moving', 'inventoryBusy', 'groundBusy', 'conversationBusy', 'journalBusy', 'characterBusy', 'companionBusy', 'combatBusy', 'travelBusy')
  get journalControlsBusy() { return this.creationRequired || this.creationBusy || this.checkpointBusy || this.interactionBusy || this.pauseBusy || this.pause?.moving === true || this.inventoryBusy || this.groundBusy || this.conversationBusy || this.journalBusy || this.characterBusy || this.companionBusy || this.combatBusy || this.travelBusy }

  @computed('doors', 'selectedDoorId')
  get doorChoices() {
    return this.doors.map((door, index) => ({ ...door,
      choiceLabel: `${door.label || 'Door'} ${index + 1} — ${door.open ? 'open' : 'closed'}${door.locked ? ' (locked)' : ''}`,
      selected: door.id === this.selectedDoorId }))
  }

  @computed('doors', 'selectedDoorId')
  get selectedDoor() { return this.doors.find(door => door.id === this.selectedDoorId) }

  @computed('interaction.targetId', 'interaction.status', 'interaction.open', 'interaction.message', 'selectedDoor.id', 'selectedDoor.open')
  get doorStatusMessage() {
    const interaction = this.interaction, door = this.selectedDoor
    if (!interaction) return 'The character will approach the door before using it.'
    if (interaction.status === 'completed' && interaction.targetId === door?.id &&
        typeof interaction.open === 'boolean' && typeof door.open === 'boolean' && interaction.open !== door.open) {
      return door.open ? 'Door is now open.' : 'Door is now closed.'
    }
    return interaction.message
  }

  @computed('containers', 'selectedContainerId')
  get containerChoices() {
    return this.containers.map((container, index) => ({ ...container,
      choiceLabel: `${container.label || 'Container'} ${index + 1}${container.locked ? ' (locked)' : ''}`,
      selected: container.id === this.selectedContainerId }))
  }

  @computed('containers', 'selectedContainerId')
  get selectedContainer() { return this.containers.find(container => container.id === this.selectedContainerId) }

  @computed('groundItems', 'selectedGroundId')
  get groundChoices() {
    return this.groundItems.map((item, index) => ({ ...item,
      choiceLabel: `${item.label} ${index + 1}`, selected: item.id === this.selectedGroundId }))
  }

  @computed('inventory', 'groundSupported', 'character')
  get inventoryPanelAvailable() { return !!this.inventory || this.groundSupported || !!this.character }

  @computed('containerInteraction.items', 'containerInteraction.canTake')
  get containerItems() {
    return (this.containerInteraction?.items || []).map(item => ({ ...item,
      displayLabel: `${item.label}${item.quantity > 1 ? ` × ${item.quantity}` : ''}`,
      takeAvailable: this.containerInteraction?.canTake === true && transferableItem(item) }))
  }

  @computed('inventory.status', 'inventory.known', 'containerInteraction.status', 'containerInteraction.inspected',
    'containerInteraction.canTake', 'containerInteraction.targetId', 'containerInteraction.items.length', 'selectedContainerId')
  get canTakeAllFromSelectedContainer() {
    return this.inventory?.known === true && this.inventory?.status === 'ready' &&
      this.containerInteraction?.status === 'completed' && this.containerInteraction?.inspected === true &&
      this.containerInteraction?.canTake === true && this.containerInteraction.targetId === this.selectedContainerId &&
      (this.containerInteraction.items?.length || 0) > 0
  }

  @computed('inventory.status', 'inventory.known', 'containerInteraction.status', 'containerInteraction.inspected',
    'containerInteraction.canPut', 'containerInteraction.targetId', 'selectedContainerId')
  get canPutInSelectedContainer() {
    return this.inventory?.known === true && this.inventory?.status === 'ready' &&
      this.containerInteraction?.status === 'completed' && this.containerInteraction?.inspected === true &&
      this.containerInteraction?.canPut === true && this.containerInteraction.targetId === this.selectedContainerId
  }

  @computed('inventory.status', 'inventory.known', 'inventory.carrying')
  get carrying() {
    return this.inventory?.known && this.inventory.status === 'ready' && this.inventory.carrying?.supported ? this.inventory.carrying : null
  }

  @computed('inventory.equipment', 'inventory.known')
  get equipment() { return this.inventory?.known && this.inventory.equipment?.supported ? this.inventory.equipment : null }

  @computed('equipment', 'inventory.items')
  get equipmentSlots() {
    return (this.equipment?.slots || []).map(row => ({ ...row, label: EQUIPMENT_LABELS[row.slot],
      itemLabel: this.inventory?.items.find(item => item.id === row.itemId)?.label || 'Empty', occupied: row.itemId !== null }))
  }

  @computed('equipment.weapon')
  get equippedWeapon() {
    const weapon = this.equipment?.weapon
    return weapon ? { ...weapon, damageLabel: weapon.damage.join('–'), fatigueLabel: weapon.fatigue.join('–') } : null
  }

  @computed('inventory.items', 'inventory.known', 'canPutInSelectedContainer', 'carrying', 'equipment')
  get inventoryItems() {
    return this.inventory?.known === true ? (this.inventory.items || []).map(item => ({ ...item,
      displayLabel: `${item.label}${item.quantity > 1 ? ` × ${item.quantity}` : ''}`,
      putAvailable: this.canPutInSelectedContainer && transferableItem(item) && item.equippedSlot === undefined,
      equipAvailable: !!this.equipment && !!item.equipSlots?.length && item.equippedSlot === undefined,
      equippedLabel: item.equippedSlot ? EQUIPMENT_LABELS[item.equippedSlot] : null,
      dropAvailable: item.canDrop === true && item.type === 'Generic',
      weightAvailable: !!this.carrying && item.weight !== undefined })) : []
  }

  @computed('inventory.status', 'transferPending', 'groundPending', 'equipmentPending')
  get inventoryBusy() { return this.inventory?.status === 'pending' || !!this.transferPending || !!this.groundPending || !!this.equipmentPending }

  @computed('ground.status', 'groundPending')
  get groundBusy() { return this.ground?.status === 'pending' || !!this.groundPending }

  @computed('interactionBusy', 'transferPending')
  get containerBusy() { return this.interactionBusy || !!this.transferPending }

  @computed('controlsBusy', 'inventory.known', 'inventory.status')
  get transferControlsBusy() { return this.controlsBusy || this.inventory?.known !== true || this.inventory?.status !== 'ready' }

  @computed('interaction.status', 'containerInteraction.status')
  get interactionBusy() { return ['pending', 'approaching'].includes(this.interaction?.status || '') ||
    ['pending', 'approaching'].includes(this.containerInteraction?.status || '') }

  @computed('checkpoint.status')
  get checkpointBusy() { return this.checkpoint?.status === 'pending' }

  @computed('pause.status')
  get pauseBusy() { return this.pause?.status === 'pending' }

  @computed('creationRequired', 'creationBusy', 'checkpointBusy', 'interactionBusy', 'pauseBusy', 'pause.paused', 'inventoryBusy', 'groundBusy', 'conversationBusy', 'journalBusy', 'characterBusy', 'companionBusy', 'combatBusy', 'combatUnable', 'combatActing', 'travelBusy')
  get controlsBusy() { return this.creationRequired || this.creationBusy || this.checkpointBusy || this.interactionBusy || this.pauseBusy || this.pause?.paused === true || this.inventoryBusy || this.groundBusy || this.conversationBusy || this.journalBusy || this.characterBusy || this.companionBusy || this.combatBusy || this.combatUnable || this.combatActing || this.travelBusy }

  @computed('creationBusy', 'checkpointBusy', 'interactionBusy', 'pauseBusy', 'pause.moving', 'inventoryBusy', 'groundBusy', 'conversationBusy', 'journalBusy', 'characterBusy', 'companionBusy', 'combatBusy', 'travelBusy')
  get checkpointControlsBusy() { return this.creationBusy || this.checkpointBusy || this.interactionBusy || this.pauseBusy || this.pause?.moving === true || this.inventoryBusy || this.groundBusy || this.conversationBusy || this.journalBusy || this.characterBusy || this.companionBusy || this.combatBusy || this.travelBusy }

  @computed('creationRequired', 'creationBusy', 'checkpointBusy', 'pauseBusy', 'inventoryBusy', 'groundBusy', 'conversationBusy', 'journalBusy', 'characterBusy', 'companionBusy', 'combatBusy', 'travelBusy')
  get pauseControlsBusy() { return this.creationRequired || this.creationBusy || this.checkpointBusy || this.pauseBusy || this.inventoryBusy || this.groundBusy || this.conversationBusy || this.journalBusy || this.characterBusy || this.companionBusy || this.combatBusy || this.travelBusy }

  dataStatus: DataStatus
  declare client: GameClient
  declare gameEngine: GameEngine
  declare startupAbort: AbortController
  declare stopLocalServer: (() => Promise<unknown> | undefined) | undefined
  declare onBeforeUnload: (() => void) | undefined
  declare onWindowResize: (() => void) | undefined
  declare onRuntimeError: ((error: Error) => void) | undefined
  declare onInteractionsUpdated: (doors: ClientEvents['World:InteractionsUpdated']) => void
  declare onScriptMessage: (message: ClientEvents['Player:ScriptMessage']) => void
  declare onInteractionUpdated: (interaction: ClientEvents['Player:InteractionUpdated']) => void
  declare onContainersUpdated: (containers: ClientEvents['World:ContainersUpdated']) => void
  declare onCheckpointUpdated: (checkpoint: ClientEvents['Player:CheckpointUpdated']) => void
  declare onPauseUpdated: (pause: ClientEvents['Player:PauseUpdated']) => void
  declare onInventoryUpdated: (inventory: ClientEvents['Player:InventoryUpdated']) => void
  declare onGroundItemsUpdated: (items: ClientEvents['World:GroundItemsUpdated'] | undefined) => void
  declare onGroundUpdated: (ground: ClientEvents['Player:GroundUpdated']) => void
  declare onConversationTargetsUpdated: (targets: ClientEvents['World:ConversationTargetsUpdated'] | undefined) => void
  declare onConversationUpdated: (conversation: ClientEvents['Player:ConversationUpdated']) => void
  declare onJournalUpdated: (journal: ClientEvents['Player:JournalUpdated']) => void
  declare onCreationUpdated: (state: ClientEvents['Player:CreationUpdated']) => void
  declare onCharacterUpdated: (character: ClientEvents['Player:CharacterUpdated']) => void
  declare onCompanionsUpdated: (state: ClientEvents['Player:CompanionsUpdated']) => void
  declare onCombatUpdated: (state: ClientEvents['Player:CombatUpdated']) => void
  declare onTravelUpdated: (state: ClientEvents['World:TravelUpdated']) => void

  constructor(owner?: Owner) {
    super(owner)
    this.dataStatus = getDataStatus()
  }

  getElement() { return this.element }
  getManager() { return this.client.guiManager }

  @action
  refreshDataStatus() {
    this.set('dataStatus', getDataStatus())
  }

  @action
  async startGame() {
    if (this.starting || this.running || !this.dataStatus.ready) return
    this.setProperties({ starting: true, error: null })
    this.removeBeforeUnloadListener()
    const startupAbort = this.startupAbort = new AbortController()
    this.onBeforeUnload = () => {
      startupAbort.abort()
      // Close the replica before navigation invalidates its local host lease.
      // Ember element teardown may run after that host has already exited.
      const client = this.gameEngine?.client || this.client
      client?.stop()
    }
    window.addEventListener('beforeunload', this.onBeforeUnload)
    const desktop = window.openArcanumDesktop
    const requestId = crypto.randomUUID()
    this.stopLocalServer = () => desktop?.stopLocalServer?.(requestId)
    try {
      const runtime = getAGate()
      if (!runtime) throw new Error('The desktop game runtime is unavailable')
      const ownedModule = this.dataStatus.ownedModule === true
      const widgets = ownedModule ? [] : await this.store.query('gui-widget', { filter: { type: 'window' } })
      const canvas = this.element?.querySelector('canvas')
      if (!canvas) throw new Error('The game canvas is unavailable')
      if (!ownedModule) await loadGuiStylesheet(runtime.getAppUrl('gui/gui-images.css'))
      if (startupAbort.signal.aborted || this.isDestroying || this.isDestroyed) return
      if (!desktop?.startLocalServer) throw new Error('The desktop local server bridge is unavailable')
      const authoritySession = await desktop.startLocalServer(requestId)
      if (startupAbort.signal.aborted || this.isDestroying || this.isDestroyed) {
        await this.stopLocalServer?.()
        return
      }
      this.gameEngine = runtime.createEngine()
      this.client = await this.gameEngine.createClient(canvas, {
        standaloneMode: true,
        ...(ownedModule ? { moduleId: this.dataStatus.moduleId === 'perception-workshop' ? 'perception-workshop' : this.dataStatus.moduleId === 'combat-workshop' ? 'combat-workshop' : this.dataStatus.moduleId === 'travel-workshop' ? 'travel-workshop' : this.dataStatus.moduleId === 'creation-workshop' ? 'creation-workshop' : 'inventory-workshop', authoredGui: false } : {}),
        mapId: this.dataStatus.mapId,
        authoritySession,
        scriptManifestPath: desktop.config.scriptManifestPath,
        signal: startupAbort.signal
      })
      if (startupAbort.signal.aborted || this.isDestroying || this.isDestroyed) {
        this.client.stop()
        await this.stopLocalServer?.()
        return
      }
      this.onRuntimeError = error => {
        this.removeBeforeUnloadListener()
        this.removeInteractionListeners()
        if (!this.isDestroying && !this.isDestroyed) this.setProperties({ error: errorMessage(error), running: false })
        desktop?.stopLocalServer(requestId).catch(error => console.error('Local server shutdown failed', error))
      }
      this.client.events.on('Game:Error', this.onRuntimeError)
      this.onInteractionsUpdated = doors => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('doors', doors || [])
        if (!this.doors.some(door => door.id === this.selectedDoorId)) this.set('selectedDoorId', this.doors[0]?.id || '')
      }
      this.onInteractionUpdated = interaction => {
        if (this.isDestroying || this.isDestroyed) return
        if (!interaction) { this.setProperties({ interaction: null, containerInteraction: null }); return }
        if (interaction.kind === 'container') {
          this.setProperties({ interaction: null, containerInteraction: interaction, selectedContainerId: interaction.targetId })
        } else if (interaction.kind === 'ground' || interaction.kind === 'conversation') {
          this.setProperties({ interaction: null, containerInteraction: null })
        } else this.setProperties({ interaction, ...(interaction.kind === 'script' ? {} : { selectedDoorId: interaction.targetId }), containerInteraction: null })
      }
      this.onContainersUpdated = containers => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('containers', containers || [])
        if (!this.containers.some(container => container.id === this.selectedContainerId)) {
          this.setProperties({ selectedContainerId: this.containers[0]?.id || '', containerInteraction: null })
        }
      }
      this.client.events.on('World:InteractionsUpdated', this.onInteractionsUpdated)
      this.client.events.on('Player:InteractionUpdated', this.onInteractionUpdated)
      this.onScriptMessage = message => {
        if (!this.isDestroying && !this.isDestroyed) this.set('scriptMessage', message)
      }
      this.client.events.on('Player:ScriptMessage', this.onScriptMessage)
      if (this.client.scriptMessage) this.onScriptMessage(this.client.scriptMessage)
      this.client.events.on('World:ContainersUpdated', this.onContainersUpdated)
      this.onCheckpointUpdated = checkpoint => {
        if (this.isDestroying || this.isDestroyed || !checkpoint) return
        this.set('checkpoint', checkpoint)
      }
      this.client.events.on('Player:CheckpointUpdated', this.onCheckpointUpdated)
      this.onPauseUpdated = pause => {
        if (this.isDestroying || this.isDestroyed || !pause) return
        this.setProperties({ pause, pauseSupported: pause.supported === true })
      }
      this.client.events.on('Player:PauseUpdated', this.onPauseUpdated)
      this.onInventoryUpdated = inventory => {
        if (this.isDestroying || this.isDestroyed) return
        // Each event is a new view snapshot, even if a client reuses its
        // object. Keeping that mutable reference leaves Ember's derived rows
        // cached when equipment or carrying fields change in place.
        this.set('inventory', inventory ? { ...inventory,
          items: inventory.items.map(item => ({ ...item, ...(item.equipSlots ? { equipSlots: [...item.equipSlots] } : {}) })),
          ...(inventory.carrying ? { carrying: { ...inventory.carrying } } : {}),
          ...(inventory.equipment ? { equipment: structuredClone(inventory.equipment) } : {}) } : null)
      }
      this.client.events.on('Player:InventoryUpdated', this.onInventoryUpdated)
      if (this.client.inventoryState) this.onInventoryUpdated(this.client.inventoryState)
      this.onGroundItemsUpdated = items => {
        if (this.isDestroying || this.isDestroyed || !Array.isArray(items)) return
        this.setProperties({ groundItems: items, groundSupported: true })
        if (!items.some(item => item.id === this.selectedGroundId)) this.set('selectedGroundId', items[0]?.id || '')
      }
      this.onGroundUpdated = ground => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('ground', ground || null)
        if (ground?.targetId && this.groundItems.some(item => item.id === ground.targetId)) this.set('selectedGroundId', ground.targetId)
      }
      this.client.events.on('World:GroundItemsUpdated', this.onGroundItemsUpdated)
      this.client.events.on('Player:GroundUpdated', this.onGroundUpdated)
      this.onGroundItemsUpdated(this.client.authorityState?.groundItems)
      if (this.client.groundState) this.onGroundUpdated(this.client.groundState)
      this.onConversationTargetsUpdated = targets => {
        if (this.isDestroying || this.isDestroyed || !Array.isArray(targets)) return
        this.setProperties({ conversationTargets: targets, conversationSupported: true })
        if (!targets.some(target => target.id === this.selectedConversationId)) this.set('selectedConversationId', targets[0]?.id || '')
      }
      this.onConversationUpdated = conversation => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('conversation', conversation || null)
        if (conversation?.targetId && this.conversationTargets.some(target => target.id === conversation.targetId)) {
          this.set('selectedConversationId', conversation.targetId)
        }
        if (conversation?.status === 'ready') scheduleOnce('afterRender', this, this.focusConversation)
      }
      this.onJournalUpdated = journal => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('journal', journal || null)
      }
      this.client.events.on('World:ConversationTargetsUpdated', this.onConversationTargetsUpdated)
      this.client.events.on('Player:ConversationUpdated', this.onConversationUpdated)
      this.client.events.on('Player:JournalUpdated', this.onJournalUpdated)
      this.onConversationTargetsUpdated(this.client.authorityState?.conversationTargets)
      if (this.client.conversationState) this.onConversationUpdated(this.client.conversationState)
      if (this.client.journalState) this.onJournalUpdated(this.client.journalState)
      this.onCreationUpdated = state => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('creation', state ? structuredClone(state) : null)
        if (state?.supported && state.required && !this.creationChoices.some(choice => choice.id === this.creationChoiceId)) {
          const choice = state.choices[0]
          this.setProperties({ creationChoiceId: choice ? `${choice.race}:${choice.gender}` : '', creationPortraitId: choice?.portraits[0]?.id || '' })
        }
      }
      this.client.events.on('Player:CreationUpdated', this.onCreationUpdated)
      if (this.client.creationState) this.onCreationUpdated(this.client.creationState)
      this.onCharacterUpdated = character => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('character', character || null)
      }
      this.client.events.on('Player:CharacterUpdated', this.onCharacterUpdated)
      if (this.client.characterState) this.onCharacterUpdated(this.client.characterState)
      this.onCompanionsUpdated = state => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('companions', state || null)
        if (!state?.companions.some(row => row.id === this.selectedCompanionId)) this.set('selectedCompanionId', state?.companions[0]?.id || '')
      }
      this.client.events.on('Player:CompanionsUpdated', this.onCompanionsUpdated)
      if (this.client.companionState) this.onCompanionsUpdated(this.client.companionState)
      this.onCombatUpdated = state => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('combat', state ? structuredClone(state) : null)
        if (!this.combatTargets.some(target => target.id === this.selectedCombatId)) this.set('selectedCombatId', this.combatTargets[0]?.id || '')
      }
      this.client.events.on('Player:CombatUpdated', this.onCombatUpdated)
      if (this.client.combatState) this.onCombatUpdated(this.client.combatState)
      this.onTravelUpdated = state => {
        if (this.isDestroying || this.isDestroyed) return
        this.set('travel', state ? structuredClone(state) : null)
        if (!state?.targets.some(target => target.id === this.selectedTravelId)) this.set('selectedTravelId', state?.targets[0]?.id || '')
      }
      this.client.events.on('World:TravelUpdated', this.onTravelUpdated)
      if (this.client.travelState) this.onTravelUpdated(this.client.travelState)
      this.onPauseUpdated(this.client.pauseState || { ...this.client.authorityState?.pause,
        moving: !!this.client.authorityState?.actors?.find(actor => actor.id === this.client.player?.id)?.movement,
        status: 'idle', message: this.client.authorityState?.pause?.paused ? 'Local game paused.' : 'Local game running.' })
      this.set('checkpointSupported', this.client.authorityState?.checkpoint?.supported === true)
      if (this.client.checkpointState) this.onCheckpointUpdated(this.client.checkpointState)
      this.onInteractionsUpdated(this.client.authorityState?.doors || [])
      this.onContainersUpdated(this.client.authorityState?.containers || [])
      if (this.client.interactionState) this.onInteractionUpdated(this.client.interactionState)
      const manager = this.getManager()
      manager.setRootWidget(this)
      if (!ownedModule) manager.setMouseSprite('cursor')
      this.setProperties({ widgets, running: true })
      this.onWindowResize = () => this.client.emitUI('window.resize')
      window.addEventListener('resize', this.onWindowResize)
    } catch (error) {
      this.removeBeforeUnloadListener()
      this.gameEngine?.client?.stop()
      await this.stopLocalServer?.()?.catch(error => console.error('Local server shutdown failed', error))
      if (startupAbort.signal.aborted || this.isDestroying || this.isDestroyed) return
      console.error('Game startup failed', error)
      if (error instanceof Error && error.stack) console.debug('Game startup stack', error.stack)
      if (!this.isDestroying && !this.isDestroyed) this.set('error', errorMessage(error))
    } finally {
      if (!this.isDestroying && !this.isDestroyed) this.set('starting', false)
    }
  }

  @action
  editCreationName(event: Event) { this.set('creationName', (event.target as HTMLInputElement).value) }

  @action
  selectCreationChoice(event: Event) {
    const id = (event.target as HTMLSelectElement).value, choice = this.creationChoices.find(choice => choice.id === id)
    if (!choice || this.creationBusy) return
    this.setProperties({ creationChoiceId: id, creationPortraitId: choice.portraits[0]?.id || '', creationAllocation: Object.fromEntries(ATTRIBUTE_IDS.map(id => [id, 0])) as CreationBuild['allocation'] })
  }

  @action
  selectCreationPortrait(event: Event) { this.set('creationPortraitId', (event.target as HTMLSelectElement).value) }

  @action
  adjustCreationAttribute(id: AttributeId, delta: number) {
    const row = this.creationAttributes.find(row => row.id === id)
    if (!row || delta === 1 && row.increaseDisabled || delta === -1 && row.decreaseDisabled || ![-1, 1].includes(delta)) return
    this.set('creationAllocation', { ...this.creationAllocation, [id]: this.creationAllocation[id] + delta })
  }

  @action
  async previewCharacter() { return this.submitCreation('preview') }

  @action
  async acceptCharacter() { return this.submitCreation('create') }

  private async submitCreation(action: 'preview' | 'create') {
    const build = this.creationBuild
    if (!this.running || !build || (action === 'preview' ? this.creationPreviewDisabled : this.creationAcceptDisabled)) return
    const request = {}; this.set('creationPending', request)
    try { await (action === 'preview' ? this.client.previewCharacter(build) : this.client.createCharacter(build)) }
    catch (error) { if (!this.isDestroying && !this.isDestroyed && this.running && this.creation) this.set('creation', { ...this.creation, status: 'rejected', message: errorMessage(error), preview: undefined }) }
    finally { if (!this.isDestroying && !this.isDestroyed && this.creationPending === request) this.set('creationPending', null) }
  }

  @action
  selectCompanion(event: Event) { this.set('selectedCompanionId', (event.target as HTMLSelectElement).value) }

  @action
  async refreshCompanions() {
    if (!this.running || this.companionRefreshBusy) return
    const request = {}
    this.set('companionPending', request)
    try { await this.client.refreshCompanions() }
    catch (error) { if (!this.isDestroying && !this.isDestroyed && this.running) this.set('companions', { ...this.companions, companions: this.companions?.companions || [], status: 'rejected', message: errorMessage(error) }) }
    finally { if (!this.isDestroying && !this.isDestroyed && this.companionPending === request) this.set('companionPending', null) }
  }

  @action
  async orderCompanion(order: CompanionOrder) {
    if (!this.running || !this.selectedCompanionId || !this.companionActions.some(value => value.order === order && !value.disabled)) return
    const request = {}
    this.set('companionPending', request)
    try { await this.client.orderCompanion(this.selectedCompanionId, order) }
    catch (error) { if (!this.isDestroying && !this.isDestroyed && this.running) this.set('companions', { ...this.companions, companions: this.companions?.companions || [], status: 'rejected', message: errorMessage(error) }) }
    finally { if (!this.isDestroying && !this.isDestroyed && this.companionPending === request) this.set('companionPending', null) }
  }

  @action
  selectDoor(event: Event) {
    this.setProperties({ selectedDoorId: (event.target as HTMLSelectElement).value, interaction: null })
  }

  @action
  selectCombatTarget(event: Event) { this.set('selectedCombatId', (event.target as HTMLSelectElement).value) }

  @action
  selectTravelTarget(event: Event) { this.set('selectedTravelId', (event.target as HTMLSelectElement).value) }

  @action
  async travelToExit() {
    if (!this.running || this.travelDisabled) return
    const request = {}, targetId = this.selectedTravelId
    this.set('travelPending', request)
    try { await this.client.travelToExit(targetId) }
    catch (error) { if (!this.isDestroying && !this.isDestroyed && this.running && this.travel) this.set('travel', { ...this.travel, status: 'rejected', message: errorMessage(error) }) }
    finally { if (!this.isDestroying && !this.isDestroyed && this.travelPending === request) this.set('travelPending', null) }
  }

  @action
  refreshCombat() { return this.runCombatCommand('refresh') }

  @action
  attackSelectedTarget() { return this.runCombatCommand('attack') }

  @action
  cancelAttack() { return this.runCombatCommand('cancel') }

  async runCombatCommand(action: 'refresh' | 'attack' | 'cancel') {
    if (!this.running || this.combatControlsBusy || action === 'attack' && this.attackDisabled || action === 'cancel' && this.cancelAttackDisabled) return
    const request = {}, targetId = this.selectedCombatId
    this.set('combatPending', request)
    try {
      if (action === 'refresh') await this.client.refreshCombat()
      else if (action === 'attack') await this.client.attackTarget(targetId)
      else await this.client.cancelAttack()
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running && this.combat) this.set('combat', { ...this.combat, message: errorMessage(error) })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.combatPending === request) this.set('combatPending', null)
    }
  }

  @action
  async useSelectedDoor() {
    if (!this.selectedDoorId || this.controlsBusy || !this.running) return
    const targetId = this.selectedDoorId
    try { await this.client.useTarget(targetId) }
    catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('interaction', { targetId, status: 'rejected', message: errorMessage(error) })
      }
    }
  }

  @action
  selectContainer(event: Event) {
    this.setProperties({ selectedContainerId: (event.target as HTMLSelectElement).value, containerInteraction: null })
  }

  @action
  async inspectSelectedContainer() {
    if (!this.selectedContainerId || this.controlsBusy || !this.running) return
    const targetId = this.selectedContainerId
    this.set('containerInteraction', { targetId, kind: 'container', status: 'pending', message: 'Inspecting container…' })
    try { await this.client.useTarget(targetId) }
    catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('containerInteraction', { targetId, kind: 'container', status: 'rejected', message: errorMessage(error) })
      }
    }
  }

  @action
  takeContainerItem(itemId: string) { return this.runItemTransfer('take', itemId) }

  @action
  takeAllContainerItems() { return this.runItemTransfer('take-all') }

  @action
  putInventoryItem(itemId: string) { return this.runItemTransfer('put', itemId) }

  @action
  equipItem(itemId: string) { return this.runEquipmentCommand('equip', itemId) }

  @action
  unequipSlot(slot: EquipmentSlot) { return this.runEquipmentCommand('unequip', undefined, slot) }

  @action
  toggleCombatMode() { return this.runEquipmentCommand('combat-mode') }

  async runEquipmentCommand(action: 'equip' | 'unequip' | 'combat-mode', itemId?: string, slot?: EquipmentSlot) {
    if (!this.running || this.transferControlsBusy || !this.equipment) return
    if (action === 'equip' && !this.inventory?.items.some(item => item.id === itemId && item.equippedSlot === undefined && item.equipSlots?.length)) return
    if (action === 'unequip' && !this.equipment.slots.some(row => row.slot === slot && row.itemId !== null)) return
    const request = {}, enabled = !this.equipment.combatMode
    this.set('equipmentPending', request)
    try {
      if (action === 'equip') await this.client.equipInventoryItem(itemId!)
      else if (action === 'unequip') await this.client.unequipInventorySlot(slot!)
      else await this.client.setCombatMode(enabled)
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running && this.inventory) this.set('inventory', { ...this.inventory, message: errorMessage(error) })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.equipmentPending === request) this.set('equipmentPending', null)
    }
  }

  async runItemTransfer(kind: 'take' | 'take-all' | 'put', itemId?: string) {
    const interaction = this.containerInteraction
    const taking = kind !== 'put', batch = kind === 'take-all'
    const sourceItems = taking ? interaction?.items : this.inventory?.items
    const supported = batch ? this.canTakeAllFromSelectedContainer :
      taking ? interaction?.canTake === true : this.canPutInSelectedContainer
    if (!this.running || this.transferControlsBusy || !supported || interaction?.inspected !== true ||
        interaction?.status !== 'completed' || interaction?.targetId !== this.selectedContainerId ||
      !(batch ? (sourceItems?.length || 0) > 0 : sourceItems?.some(item => item.id === itemId && transferableItem(item) && item.equippedSlot === undefined))) return
    const request = { kind, targetId: interaction.targetId, itemId }
    this.set('transferPending', request)
    try {
      if (batch) await this.client.takeAllItems(request.targetId)
      else if (itemId) await this.client[taking ? 'takeItem' : 'putItem'](request.targetId, itemId)
      // Both owner lists come from the client's private, validated response.
      // The button never removes a row or creates an inventory entry itself.
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('containerInteraction', { targetId: request.targetId, kind: 'container',
          status: 'rejected', message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.transferPending === request) this.set('transferPending', null)
    }
  }

  @action
  selectGroundItem(event: Event) { this.set('selectedGroundId', (event.target as HTMLSelectElement).value) }

  @action
  pickupGroundItem() { return this.runGroundCommand('pickup', this.selectedGroundId) }

  @action
  dropInventoryItem(itemId: string) { return this.runGroundCommand('drop', itemId) }

  async runGroundCommand(action: 'pickup' | 'drop', itemId: string) {
    if (!this.running || this.transferControlsBusy ||
        (action === 'pickup' ? !this.groundItems.some(item => item.id === itemId) :
          !this.inventory?.items?.some(item => item.id === itemId && item.type === 'Generic' && item.canDrop === true))) return
    const request = { action, itemId }
    this.setProperties({ groundPending: request, ground: { action, status: 'pending',
      message: action === 'pickup' ? 'Picking up item…' : 'Dropping item…' } })
    try {
      await this.client[action === 'pickup' ? 'pickupGroundItem' : 'dropItem'](itemId)
      // Public floor state and private inventory rows arrive through client
      // events. The view never moves an item before those validated updates.
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('ground', { action, status: 'rejected', message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.groundPending === request) this.set('groundPending', null)
    }
  }

  focusConversation() {
    if (this.isDestroying || this.isDestroyed || !this.running || !this.conversationReady) return
    const content = this.element?.querySelector<HTMLElement>('[data-conversation-content]')
    content?.scrollIntoView({ block: 'nearest' })
    content?.focus({ preventScroll: true })
  }

  @action
  selectConversation(event: Event) { this.set('selectedConversationId', (event.target as HTMLSelectElement).value) }

  @action
  beginConversation() { return this.runConversationCommand('begin', this.selectedConversationId) }

  @action
  replyConversation(optionId: string) { return this.runConversationCommand('reply', optionId) }

  async runConversationCommand(action: 'begin' | 'reply', value: string) {
    if (!this.running || this.controlsBusy || (action === 'begin'
      ? !this.conversationTargets.some(target => target.id === value)
      : !this.conversationReady || !this.conversation?.options?.some(option => option.id === value))) return
    const request = { action, value }
    this.setProperties({ conversationPending: request, conversation: { ...this.conversation, options: this.conversation?.options || [], status: 'pending',
      message: action === 'begin' ? 'Approaching character…' : 'Sending reply…' } })
    try {
      await this.client[action === 'begin' ? 'beginConversation' : 'replyConversation'](value)
      // Dialogue choices and quest progress arrive only through private client
      // events. The component never infers them from inventory or button intent.
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('conversation', { ...this.conversation, status: 'rejected', message: errorMessage(error), options: [] })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.conversationPending === request) this.set('conversationPending', null)
    }
  }

  @action
  async closeConversation() {
    if (!this.running || this.conversationBusy) return
    const request = { action: 'close' as const, value: this.conversation?.targetId || '' }
    this.setProperties({ conversationPending: request, conversation: { ...this.conversation, options: [], status: 'pending', message: 'Closing conversation…' } })
    try { await this.client.closeConversation() }
    catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) this.set('conversation', {
        ...this.conversation, status: 'rejected', message: errorMessage(error), options: [] })
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.conversationPending === request) this.set('conversationPending', null)
    }
  }

  @action
  async refreshJournal() {
    if (!this.running || this.journalControlsBusy) return
    const request = {}
    this.setProperties({ journalPending: request, journal: { ...this.journal, entries: this.journal?.entries || [], status: 'pending', message: 'Refreshing journal…' } })
    try { await this.client.refreshJournal() }
    catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('journal', { ...this.journal, entries: this.journal?.entries || [], status: 'rejected', message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.journalPending === request) this.set('journalPending', null)
    }
  }

  @action
  async refreshCharacter() {
    if (!this.running || this.journalControlsBusy) return
    const request = {}
    this.setProperties({ characterPending: request, character: { supported: false, status: 'pending', message: 'Refreshing character…' } })
    try { await this.client.refreshCharacter() }
    catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('character', { supported: false, status: 'rejected', message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.characterPending === request) this.set('characterPending', null)
    }
  }

  @action
  async increaseAttribute(statId: string) {
    if (!this.running || this.controlsBusy || !this.characterValuesAvailable ||
        !this.characterAttributes.some(attribute => attribute.id === statId && attribute.canIncrease === true)) return
    const request = { statId }
    this.setProperties({ characterPending: request, character: { supported: false, status: 'pending', message: 'Increasing attribute…' } })
    try { await this.client.spendCharacterPoint(statId) }
    catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running && this.character?.status !== 'ready') {
        this.set('character', { supported: false, status: 'rejected', message: errorMessage(error) })
      }
    } finally {
      if (!this.isDestroying && !this.isDestroyed && this.characterPending === request) this.set('characterPending', null)
    }
  }

  @action
  saveCheckpoint() { return this.runCheckpoint('save') }

  @action
  loadCheckpoint() { return this.runCheckpoint('load') }

  @action
  async togglePause() {
    if (!this.running || !this.pauseSupported || this.pauseControlsBusy) return
    const paused = !this.pause?.paused
    this.set('pause', { ...this.pause, status: 'pending', message: paused ? 'Pausing local game…' : 'Resuming local game…' })
    try {
      await this.client.setPaused(paused)
      // The client publishes completed state only after its ACK and matching
      // snapshot. The component never derives server state from button intent.
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('pause', { ...this.pause, status: 'rejected', message: errorMessage(error) })
      }
    }
  }

  async runCheckpoint(action: 'save' | 'load') {
    if (!this.running || !this.checkpointSupported || this.checkpointControlsBusy) return
    this.set('checkpoint', { action, status: 'pending',
      message: action === 'save' ? 'Saving checkpoint…' : 'Loading checkpoint…' })
    try {
      const result = await this.client[action === 'save' ? 'saveCheckpoint' : 'loadCheckpoint']()
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('checkpoint', { action, status: 'completed', savedAt: result.savedAt,
          message: action === 'save' ? 'Checkpoint saved.' : 'Checkpoint loaded.' })
      }
    } catch (error) {
      if (!this.isDestroying && !this.isDestroyed && this.running) {
        this.set('checkpoint', { action, status: 'rejected', message: errorMessage(error) })
      }
    }
  }

  removeInteractionListeners() {
    if (!this.client) return
    if (this.onInteractionsUpdated) this.client.events.off('World:InteractionsUpdated', this.onInteractionsUpdated)
    if (this.onInteractionUpdated) this.client.events.off('Player:InteractionUpdated', this.onInteractionUpdated)
    if (this.onScriptMessage) this.client.events.off('Player:ScriptMessage', this.onScriptMessage)
    if (this.onContainersUpdated) this.client.events.off('World:ContainersUpdated', this.onContainersUpdated)
    if (this.onCheckpointUpdated) this.client.events.off('Player:CheckpointUpdated', this.onCheckpointUpdated)
    if (this.onPauseUpdated) this.client.events.off('Player:PauseUpdated', this.onPauseUpdated)
    if (this.onInventoryUpdated) this.client.events.off('Player:InventoryUpdated', this.onInventoryUpdated)
    if (this.onGroundItemsUpdated) this.client.events.off('World:GroundItemsUpdated', this.onGroundItemsUpdated)
    if (this.onGroundUpdated) this.client.events.off('Player:GroundUpdated', this.onGroundUpdated)
    if (this.onConversationTargetsUpdated) this.client.events.off('World:ConversationTargetsUpdated', this.onConversationTargetsUpdated)
    if (this.onConversationUpdated) this.client.events.off('Player:ConversationUpdated', this.onConversationUpdated)
    if (this.onJournalUpdated) this.client.events.off('Player:JournalUpdated', this.onJournalUpdated)
    if (this.onCreationUpdated) this.client.events.off('Player:CreationUpdated', this.onCreationUpdated)
    if (this.onCharacterUpdated) this.client.events.off('Player:CharacterUpdated', this.onCharacterUpdated)
    if (this.onCompanionsUpdated) this.client.events.off('Player:CompanionsUpdated', this.onCompanionsUpdated)
    if (this.onCombatUpdated) this.client.events.off('Player:CombatUpdated', this.onCombatUpdated)
    if (this.onTravelUpdated) this.client.events.off('World:TravelUpdated', this.onTravelUpdated)
  }

  removeBeforeUnloadListener() {
    if (this.onBeforeUnload) window.removeEventListener('beforeunload', this.onBeforeUnload)
    this.onBeforeUnload = undefined
  }

  willDestroyElement() {
    this.startupAbort?.abort()
    this.removeBeforeUnloadListener()
    if (this.onWindowResize) window.removeEventListener('resize', this.onWindowResize)
    const client = this.client || this.gameEngine?.client
    this.removeInteractionListeners()
    if (client) {
      if (this.onRuntimeError) client.events.off('Game:Error', this.onRuntimeError)
      client.stop()
    }
    this.stopLocalServer?.()?.catch(error => console.error('Local server shutdown failed', error))
    return super.willDestroyElement()
  }
}

setComponentTemplate(template, GameRender)
export default GameRender
