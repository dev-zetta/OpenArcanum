// SPDX-License-Identifier: GPL-3.0-or-later
import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import { htmlSafe } from '@ember/template'
import {
  ArcanumHudController,
  type ArcanumHudViewModel,
  type ArcanumWindowId,
  type BetaAudioCueEvent,
  type BetaEpilogueSnapshot,
  type BetaGameplaySnapshot,
  type BetaWorldTargetInfo,
  type CalledShotZoneKind,
  type CombatModeKind,
} from '@openarcanum/agate/browser'
import template from './layout.hbs'

class ArcanumHud extends Component {
  tagName = 'section'
  classNames = ['arcanum-hud-root']
  attributeBindings = ['ariaLabel:aria-label', 'dataArcanumHud:data-arcanum-hud']
  ariaLabel = 'Arcanum Interface'
  dataArcanumHud = 'true'

  declare snapshot: BetaGameplaySnapshot | null
  declare audioCue: BetaAudioCueEvent | null
  declare epilogueEvent: BetaEpilogueSnapshot | null
  declare selectedTarget: BetaWorldTargetInfo | null
  declare onBetaCommand: (type: string, payload?: Record<string, unknown>) => Promise<unknown>
  declare onSendChat: (channel: 'party' | 'global', text: string) => Promise<unknown>
  declare onSaveSlot: (slot: string) => Promise<unknown>
  declare onLoadSlot: (slot: string) => Promise<unknown>
  declare onDeleteSlot: (slot: string) => Promise<unknown>
  declare chatMessages: readonly { readonly id: string; readonly senderName: string; readonly channel: string; readonly text: string }[]
  declare saveSlots: readonly { readonly slot: string; readonly savedAt: string }[]

  controller = new ArcanumHudController()
  selectedCollege = 'conveyance'
  selectedDiscipline = 'herbology'
  selectedBackgroundId = 'child-of-a-hero'
  selectedSchemeId = 'melee-dodge'
  chatInput = ''
  chatChannel: 'party' | 'global' = 'party'
  saveSlotInput = 'campaign-1'
  hudTick = 0

  #lastAudioCue: BetaAudioCueEvent | null = null
  #lastEpilogue: BetaEpilogueSnapshot | null = null

  didReceiveAttrs() {
    super.didReceiveAttrs()
    if (this.snapshot) {
      this.controller.applySnapshot(this.snapshot)
    }
    if (this.audioCue && this.audioCue !== this.#lastAudioCue) {
      this.#lastAudioCue = this.audioCue
      void this.controller.receiveAudioCue(this.audioCue)
    }
    if (this.epilogueEvent && this.epilogueEvent !== this.#lastEpilogue) {
      this.#lastEpilogue = this.epilogueEvent
      this.controller.openWindow('epilogue')
    }
  }

  @computed('snapshot', 'hudTick')
  get vm(): ArcanumHudViewModel {
    return this.controller.viewModel
  }

  @computed('vm.healthVial.fillPercent')
  get healthVialStyle() {
    return htmlSafe(`height:${this.vm.healthVial.fillPercent}%;`)
  }

  @computed('vm.fatigueVial.fillPercent')
  get fatigueVialStyle() {
    return htmlSafe(`height:${this.vm.fatigueVial.fillPercent}%;`)
  }

  @computed('vm.aptitudeDialPercent')
  get aptitudeNeedleStyle() {
    return htmlSafe(`left:${this.vm.aptitudeDialPercent}%;`)
  }

  get catalogs() {
    return ArcanumHudController.catalogs
  }

  @computed('selectedCollege')
  get visibleCollegeSpells() {
    return this.catalogs.spells.filter(s => s.college === this.selectedCollege)
  }

  @computed('selectedDiscipline')
  get visibleDisciplineSchematics() {
    return this.catalogs.schematics.filter(s => s.primaryDiscipline === this.selectedDiscipline)
  }

  @computed('vm.activeWindow') get isCharacterOpen() { return this.vm.activeWindow === 'character' }
  @computed('vm.activeWindow') get isSpellsOpen() { return this.vm.activeWindow === 'spells' }
  @computed('vm.activeWindow') get isSchematicsOpen() { return this.vm.activeWindow === 'schematics' }
  @computed('vm.activeWindow') get isRecordsOpen() { return this.vm.activeWindow === 'records' }
  @computed('vm.activeWindow') get isMerchantOpen() { return this.vm.activeWindow === 'merchant' }
  @computed('vm.activeWindow') get isOverlandOpen() { return this.vm.activeWindow === 'overland' }
  @computed('vm.activeWindow') get isRestOpen() { return this.vm.activeWindow === 'rest' }
  @computed('vm.activeWindow') get isSavesOpen() { return this.vm.activeWindow === 'saves' }
  @computed('vm.activeWindow') get isPartyOpen() { return this.vm.activeWindow === 'party' }
  @computed('vm.activeWindow') get isAudioOpen() { return this.vm.activeWindow === 'audio' }
  @computed('vm.activeWindow') get isEpilogueOpen() { return this.vm.activeWindow === 'epilogue' }

  #bump() {
    this.set('hudTick', this.hudTick + 1)
  }

  async #dispatch(type: string, payload: Record<string, unknown> = {}) {
    if (!this.onBetaCommand) return
    try {
      await this.controller.audio.unlock()
      const res = await this.onBetaCommand(type, payload) as { result?: { snapshot?: BetaGameplaySnapshot } } | undefined
      if (res?.result?.snapshot) {
        this.controller.applySnapshot(res.result.snapshot, `Completed ${type}.`)
      }
    } catch (error) {
      this.controller.setStatus(error instanceof Error ? error.message : String(error))
    }
    this.#bump()
  }

  @action toggleWindow(windowId: ArcanumWindowId) {
    this.controller.toggleWindow(windowId)
    this.#bump()
  }

  @action closeWindow() {
    this.controller.closeWindows()
    this.#bump()
  }

  @action refreshBetaState() { return this.#dispatch('beta-state') }
  @action cycleCombatMode() {
    const order: readonly CombatModeKind[] = ['realtime', 'turn-based', 'fast-turn-based']
    const next = order[(order.indexOf(this.vm.combatMode) + 1) % order.length]!
    return this.#dispatch('set-combat-mode', { mode: next })
  }
  @action endTurn() { return this.#dispatch('end-turn') }
  @action selectCalledShot(event: Event) {
    const zone = (event.target as HTMLSelectElement).value as CalledShotZoneKind
    this.controller.setCalledShot(zone)
    this.#bump()
  }
  @action toggleProwl() { return this.#dispatch('toggle-prowl') }
  @action lockpickNearest() { return this.#dispatch('lockpick', { targetId: 'workshop-chest' }) }
  @action spotTraps() { return this.#dispatch('spot-traps') }
  @action disarmTrap(trapId: string) { return this.#dispatch('disarm-trap', { trapId }) }
  @action selectCollege(event: Event) { this.set('selectedCollege', (event.target as HTMLSelectElement).value) }
  @action selectDiscipline(event: Event) { this.set('selectedDiscipline', (event.target as HTMLSelectElement).value) }
  @action selectBackground(event: Event) { this.set('selectedBackgroundId', (event.target as HTMLSelectElement).value) }
  @action selectScheme(event: Event) { this.set('selectedSchemeId', (event.target as HTMLSelectElement).value) }
  @action applyBackground() { return this.#dispatch('apply-background', { backgroundId: this.selectedBackgroundId }) }
  @action applyAutoLevel() { return this.#dispatch('auto-level', { schemeId: this.selectedSchemeId }) }
  @action queueFate(actionKind: string) { return this.#dispatch('fate-queue', { action: actionKind }) }
  @action cancelFate() { return this.#dispatch('fate-cancel') }
  @action learnSpell(spellId: number) { return this.#dispatch('learn-spell', { spellId }) }
  @action castSpell(spellId: number) { return this.#dispatch('cast-spell', { spellId }) }
  @action learnTechDegree() { return this.#dispatch('learn-tech-degree', { discipline: this.selectedDiscipline }) }
  @action craftSchematic(schematicId: string) { return this.#dispatch('craft-beta-schematic', { schematicId }) }
  @action merchantService(service: 'repair' | 'identify' | 'heal') { return this.#dispatch('merchant-service', { service }) }
  @action gambleGold() { return this.#dispatch('gamble', { wagerGold: 25 }) }
  @action requestRest(kind: string) { return this.#dispatch('rest', { kind }) }
  @action confirmCoopRest() { return this.#dispatch('rest-ready') }
  @action travelOverland(destinationId: string) { return this.#dispatch('overland-travel', { destinationId }) }
  @action editChatInput(event: Event) { this.set('chatInput', (event.target as HTMLInputElement).value) }
  @action editSaveSlot(event: Event) { this.set('saveSlotInput', (event.target as HTMLInputElement).value) }

  @action async submitChat(event: Event) {
    event.preventDefault()
    const text = this.chatInput.trim()
    if (!text || !this.onSendChat) return
    await this.onSendChat(this.chatChannel, text)
    this.set('chatInput', '')
  }

  @action saveNamedSlot() {
    const slot = this.saveSlotInput.trim() || 'quicksave'
    return this.onSaveSlot?.(slot)
  }
  @action loadNamedSlot(slot: string) { return this.onLoadSlot?.(slot) }
  @action deleteNamedSlot(slot: string) { return this.onDeleteSlot?.(slot) }

  @action adjustMasterVolume(event: Event) {
    const val = Number((event.target as HTMLInputElement).value)
    this.controller.updateAudioMixer({ masterVolume: val })
    this.#bump()
  }
  @action adjustCategoryVolume(category: 'music' | 'ambient' | 'sfx' | 'voice', event: Event) {
    const val = Number((event.target as HTMLInputElement).value)
    this.controller.updateAudioMixer({ categories: { [category]: val } })
    this.#bump()
  }
  @action toggleMute() {
    this.controller.updateAudioMixer({ muted: !this.vm.audioMixer.muted })
    this.#bump()
  }
}

setComponentTemplate(template, ArcanumHud)
export default ArcanumHud
