// SPDX-License-Identifier: GPL-3.0-or-later
import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import { htmlSafe } from '@ember/template'
import {
  ArcanumHudController,
  resolveHotkeyAction,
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
  assignSlotIndex = 0
  hudTick = 0

  #lastAudioCue: BetaAudioCueEvent | null = null
  #lastEpilogue: BetaEpilogueSnapshot | null = null
  #onKeyDown?: (event: KeyboardEvent) => void

  didInsertElement() {
    super.didInsertElement()
    this.#onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const tag = target?.tagName?.toUpperCase()
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return
      const act = resolveHotkeyAction(event.key, {
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        metaKey: event.metaKey,
        inTurnBasedCombat: this.vm.inTurnBasedCombat,
      })
      if (!act) return
      event.preventDefault()
      switch (act.kind) {
        case 'hotbar':
          void this.triggerHotbarSlot(act.slotIndex)
          break
        case 'cycle-combat-mode':
          void this.cycleCombatMode()
          break
        case 'end-turn':
          void this.endTurn()
          break
        case 'toggle-window':
          this.toggleWindow(act.windowId)
          break
        case 'quicksave':
          void this.onSaveSlot?.('quicksave')
          break
        case 'quickload':
          void this.onLoadSlot?.('quicksave')
          break
        case 'close-window':
          this.closeWindow()
          break
      }
    }
    window.addEventListener('keydown', this.#onKeyDown)
    return super.didInsertElement()
  }

  willDestroyElement() {
    if (this.#onKeyDown) {
      window.removeEventListener('keydown', this.#onKeyDown)
      this.#onKeyDown = undefined
    }
    return super.willDestroyElement()
  }

  didReceiveAttrs() {
    super.didReceiveAttrs()
    if (this.snapshot) {
      this.controller.applySnapshot(this.snapshot)
    }
    if (this.selectedTarget !== undefined) {
      this.controller.setSelectedTarget(this.selectedTarget ?? null)
    }
    if (this.audioCue && this.audioCue !== this.#lastAudioCue) {
      this.#lastAudioCue = this.audioCue
      void this.controller.receiveAudioCue(this.audioCue)
    }
    if (this.epilogueEvent && this.epilogueEvent !== this.#lastEpilogue) {
      this.#lastEpilogue = this.epilogueEvent
      this.controller.applyEpilogue(this.epilogueEvent)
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
  @computed('vm.activeWindow') get isDialogueOpen() { return this.vm.activeWindow === 'dialogue' }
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
  @action lockpickNearest() {
    const targetId = this.vm.selectedTarget?.id || 'workshop-chest'
    return this.#dispatch('lockpick', { targetId })
  }
  @action spotTraps() { return this.#dispatch('spot-traps') }
  @action disarmTrap(trapId: string) { return this.#dispatch('disarm-trap', { trapId }) }
  @action selectWorldNpc(npc: { readonly id: string; readonly name: string; readonly hp: number; readonly maxHp: number; readonly hostile: boolean; readonly lootableCorpseId: string | null }) {
    this.controller.setSelectedTarget({
      id: npc.id,
      name: npc.name,
      kind: npc.lootableCorpseId ? 'corpse' : 'npc',
      hp: npc.hp,
      maxHp: npc.maxHp,
      hostile: npc.hostile,
      corpseId: npc.lootableCorpseId,
    })
    this.#bump()
  }
  @action attackSelectedTarget() {
    const target = this.vm.selectedTarget
    if (!target) return
    if (this.vm.calledShot !== 'none') {
      return this.#dispatch('called-shot', { targetId: target.id, zone: this.vm.calledShot })
    }
    return this.#dispatch('npc-attack', { targetNpcId: target.id })
  }
  @action lootSelectedCorpse() {
    const corpseId = this.vm.selectedTarget?.corpseId || this.vm.selectedTarget?.id
    if (!corpseId) return
    return this.#dispatch('loot-corpse', { corpseId })
  }
  @action pickpocketSelectedTarget() {
    const targetId = this.vm.selectedTarget?.id
    if (!targetId) return
    return this.#dispatch('pickpocket', { targetId })
  }
  @action openCoopDialogueSelected() {
    const npcId = this.vm.selectedTarget?.id || 'npc:shrouded-guard'
    return this.#dispatch('coop-dialogue-open', {
      npcId,
      prompt: `Negotiating with ${this.vm.selectedTarget?.name || npcId}`,
      options: ['Offer alliance', 'Demand tribute', 'Depart peacefully'],
    })
  }
  @action voteCoopDialogue(option: string) {
    const npcId = this.vm.snapshot?.activeDialogue?.npcId
    if (!npcId) return
    return this.#dispatch('coop-dialogue-vote', { npcId, choiceId: option })
  }
  @action closeCoopDialogue() {
    const npcId = this.vm.snapshot?.activeDialogue?.npcId
    if (!npcId) {
      this.closeWindow()
      return
    }
    return this.#dispatch('coop-dialogue-close', { npcId })
  }
  @action bookFastTravel(routeId: string) {
    return this.#dispatch('fast-travel', { routeId })
  }
  @action resolveEncounter(actionKind: 'fight' | 'flee') {
    return this.#dispatch('resolve-encounter', { action: actionKind })
  }
  @action assignSpellToHotbar(spellId: number, spellName: string) {
    const idx = this.assignSlotIndex
    this.controller.assignHotbarSlot(idx, { kind: 'spell', targetId: String(spellId), label: spellName.slice(0, 6) })
    this.set('assignSlotIndex', (idx + 1) % 10)
    this.controller.setStatus(`Bound ${spellName} to Quickslot ${(idx + 1) % 10}.`)
    this.#bump()
  }
  @action assignSchematicToHotbar(schematicId: string, name: string) {
    const idx = this.assignSlotIndex
    this.controller.assignHotbarSlot(idx, { kind: 'schematic', targetId: schematicId, label: name.slice(0, 6) })
    this.set('assignSlotIndex', (idx + 1) % 10)
    this.controller.setStatus(`Bound ${name} to Quickslot ${(idx + 1) % 10}.`)
    this.#bump()
  }
  @action triggerHotbarSlot(slotIndex: number) {
    const slot = this.vm.hotbar[slotIndex]
    if (!slot || slot.kind === 'empty' || !slot.targetId) return
    if (slot.kind === 'spell') return this.#dispatch('cast-spell', { spellId: Number(slot.targetId), ...(this.vm.selectedTarget ? { targetId: this.vm.selectedTarget.id } : {}) })
    if (slot.kind === 'schematic') return this.#dispatch('craft-beta-schematic', { schematicId: slot.targetId })
    if (slot.kind === 'skill' && slot.targetId === 'prowl') return this.#dispatch('toggle-prowl')
    if (slot.kind === 'skill' && slot.targetId === 'spot-traps') return this.#dispatch('spot-traps')
  }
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
