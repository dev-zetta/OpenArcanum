// SPDX-License-Identifier: GPL-3.0-or-later
import { scheduleOnce } from '@ember/runloop'
import { isActorMoving } from '../../../../@openarcanum/agate/src/client/SessionTypes'
import {
  hasPrivateItemUse,
  isPrivateItemDroppable,
  isPrivateItemTransferable as transferableItem,
  isPrivateReadAction,
  privateItemUseAllowsTarget,
} from '../../../../@openarcanum/agate/src/client/PrivateInventoryTypes'
import { getAGate, getDataStatus, getDesktopBridge, loadGuiStylesheet } from 'open-arcanum/lib/runtime'
import { AUTHORITY_PROTOCOL_VERSION } from '@openarcanum/agate/browser'
import { AuthoritativeGuiBridge, type SelectedHeroIdentity } from '../../../lib/authoritative-gui-bridge'
import type GameRender from './component'
import type {
  ClientEvents,
  CompanionOrder,
  EquipmentSlot,
  LocalAuthoritySession,
  RemoteAuthoritySession,
} from '../../../types/runtime'
import type { NewspaperReading } from '../../../../@openarcanum/agate/src/client/NewspaperReading'
import type { WrittenReading } from '../../../../@openarcanum/agate/src/client/WrittenReading'

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error))

export async function startGame(c: GameRender) {
  if (c.starting || c.running || !c.dataStatus.ready) return
  c.setProperties({ starting: true, error: null, interactionPanelsCollapsed: false })
  c.removeBeforeUnloadListener()
  const startupAbort = (c.startupAbort = new AbortController())
  c.onBeforeUnload = () => {
    startupAbort.abort()
    // Close the replica before navigation invalidates its local host lease.
    // Ember element teardown may run after that host has already exited.
    const client = c.gameEngine?.client || c.client
    client?.stop()
  }
  window.addEventListener('beforeunload', c.onBeforeUnload)
  const desktop = getDesktopBridge()
  const requestId = crypto.randomUUID()
  c.stopLocalServer = () => desktop?.stopLocalServer?.(requestId)
  try {
    const runtime = getAGate()
    if (!runtime) throw new Error('The desktop game runtime is unavailable')
    const ownedModule = c.dataStatus.ownedModule === true
    const alphaWorld = c.dataStatus.alphaWorld === true
    const oamodModule = c.dataStatus.oamodModule === true
    const hasGuiSprites =
      !ownedModule &&
      !alphaWorld &&
      (desktop?.assets
        ? Boolean(await desktop.assets.exists('gui/gui-images.json'))
        : desktop?.config?.authoredGui !== false)
    const hasLegacyGuiCss =
      hasGuiSprites && (desktop?.assets ? Boolean(await desktop.assets.exists('gui/gui-images.css')) : !oamodModule)
    const authoredGui = hasGuiSprites
    const widgets = authoredGui ? await c.store.query('gui-widget', { filter: { type: 'window' } }) : []
    const canvas = c.element?.querySelector('canvas')
    if (!canvas) throw new Error('The game canvas is unavailable')
    if (hasLegacyGuiCss) await loadGuiStylesheet(runtime.getAppUrl('gui/gui-images.css'))
    if (startupAbort.signal.aborted || c.isDestroying || c.isDestroyed) return
    const remoteSession = c.pendingRemoteSession
    c.pendingRemoteSession = undefined
    let authoritySession: LocalAuthoritySession | RemoteAuthoritySession
    if (remoteSession) {
      c.stopLocalServer = undefined
      authoritySession = remoteSession
    } else {
      if (!desktop?.startLocalServer) throw new Error('The desktop local server bridge is unavailable')
      const hostOptions = c.pendingHostOptions
      c.pendingHostOptions = undefined
      authoritySession = await desktop.startLocalServer(requestId, hostOptions)
    }
    if (startupAbort.signal.aborted || c.isDestroying || c.isDestroyed) {
      await c.stopLocalServer?.()
      return
    }
    c.gameEngine = runtime.createEngine()
    c.client = await c.gameEngine.createClient(canvas, {
      standaloneMode: true,
      ...(!authoredGui ? { authoredGui: false as const } : {}),
      ...(alphaWorld || (oamodModule && !ownedModule)
        ? {
            regionalGroundAtlases: true as const,
            ...(desktop?.legacyFloorSprites || window.location?.search?.includes('legacyFloorSprites=1')
              ? { instancedGroundMesh: false }
              : {}),
          }
        : {}),
      ...(ownedModule
        ? {
            moduleId: c.potionExpedition
              ? 'potion-expedition'
              : c.dataStatus.moduleId === 'perception-workshop'
                ? 'perception-workshop'
                : c.dataStatus.moduleId === 'combat-workshop'
                  ? 'combat-workshop'
                  : c.dataStatus.moduleId === 'travel-workshop'
                    ? 'travel-workshop'
                    : c.dataStatus.moduleId === 'creation-workshop'
                      ? 'creation-workshop'
                      : 'inventory-workshop',
          }
        : {}),
      mapId: c.dataStatus.mapId,
      authoritySession,
      scriptManifestPath: desktop?.config.scriptManifestPath,
      signal: startupAbort.signal,
    })
    if (startupAbort.signal.aborted || c.isDestroying || c.isDestroyed) {
      c.client.stop()
      await c.stopLocalServer?.()
      return
    }
    const heroSelection = c.pendingHeroSelection
    c.pendingHeroSelection = null
    if (heroSelection) {
      // The world is ready but the HUD is not yet attached: commit the hero
      // on the authority before the first frame the player can act in.
      await c.commitHeroSelection(heroSelection)
      if (startupAbort.signal.aborted || c.isDestroying || c.isDestroyed) {
        c.client.stop()
        await c.stopLocalServer?.()
        return
      }
    }
    c.onRuntimeError = error => {
      c.removeBeforeUnloadListener()
      c.removeInteractionListeners()
      if (!c.isDestroying && !c.isDestroyed) c.setProperties({ error: errorMessage(error), running: false })
      desktop?.stopLocalServer(requestId).catch(error => console.error('Local server shutdown failed', error))
    }
    c.client.events.on('Game:Error', c.onRuntimeError)
    c.onInteractionsUpdated = doors => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('doors', doors || [])
      if (!c.doors.some(door => door.id === c.selectedDoorId)) c.set('selectedDoorId', c.doors[0]?.id || '')
    }
    c.onInteractionUpdated = interaction => {
      if (c.isDestroying || c.isDestroyed) return
      if (!interaction) {
        c.setProperties({ interaction: null, containerInteraction: null })
        return
      }
      if (interaction.kind === 'container' || interaction.kind === 'corpse') {
        const nextContainer = {
          ...interaction,
          ...(interaction.items
            ? {
                items: interaction.items.map(item => ({
                  ...item,
                  ...(item.ammunition ? { ammunition: { ...item.ammunition } } : {}),
                  ...(item.transfer ? { transfer: { ...item.transfer } } : {}),
                })),
              }
            : {}),
        }
        c.setProperties({
          interaction: null,
          containerInteraction: nextContainer,
          selectedContainerId: interaction.targetId,
        })
        c.guiBridge?.applyContainerInteraction(nextContainer)
      } else if (interaction.kind === 'ground' || interaction.kind === 'conversation') {
        c.setProperties({ interaction: null, containerInteraction: null })
        c.guiBridge?.applyContainerInteraction(null)
      } else {
        c.setProperties({
          interaction,
          ...(interaction.kind === 'script' ? {} : { selectedDoorId: interaction.targetId }),
          containerInteraction: null,
        })
        c.guiBridge?.applyContainerInteraction(null)
      }
    }
    c.onContainersUpdated = containers => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('containers', containers || [])
      if (!c.containers.some(container => container.id === c.selectedContainerId)) {
        c.setProperties({ selectedContainerId: c.containers[0]?.id || '', containerInteraction: null })
      }
    }
    c.client.events.on('World:InteractionsUpdated', c.onInteractionsUpdated)
    c.client.events.on('Player:InteractionUpdated', c.onInteractionUpdated)
    c.onScriptMessage = message => {
      if (!c.isDestroying && !c.isDestroyed) c.set('scriptMessage', message)
    }
    c.client.events.on('Player:ScriptMessage', c.onScriptMessage)
    const paginateWrittenBody = (rawBody: string, maxCharsPerPage = 850): string[] => {
      const cleaned = rawBody.trim()
      if (!cleaned) return ['']
      if (cleaned.length <= maxCharsPerPage) return [cleaned]
      const paragraphs = cleaned.split(/\n\s*\n/)
      const pages: string[] = []
      let current = ''
      for (const p of paragraphs) {
        const para = p.trim()
        if (!para) continue
        const candidate = current ? `${current}\n\n${para}` : para
        if (candidate.length <= maxCharsPerPage) {
          current = candidate
        } else {
          if (current) pages.push(current)
          if (para.length <= maxCharsPerPage) {
            current = para
          } else {
            let offset = 0
            while (offset < para.length) {
              pages.push(para.slice(offset, offset + maxCharsPerPage))
              offset += maxCharsPerPage
            }
            current = ''
          }
        }
      }
      if (current) pages.push(current)
      return pages.length > 0 ? pages : [cleaned]
    }
    c.onNewspaperUpdated = reading => {
      if (!c.isDestroying && !c.isDestroyed) {
        c.set('newspaperReading', reading)
        if (c.authoredGuiActive && reading) {
          const title =
            reading.document.headline?.text ||
            (reading.document.edition === 'vendigroth' ? 'Vendigroth Daily' : 'The Tarantian')
          const body = reading.document.paragraphs.map(p => p.text).join('\n\n')
          if (body) {
            c.guiBridge?.openWrittenDocument({ title, kind: 'newspaper', pages: paginateWrittenBody(body, 850) })
          }
        }
      }
    }
    c.client.events.on('Player:NewspaperUpdated', c.onNewspaperUpdated)
    if (c.client.newspaperReading) c.onNewspaperUpdated(c.client.newspaperReading)
    c.onWrittenUpdated = reading => {
      if (!c.isDestroying && !c.isDestroyed) {
        c.set('writtenReading', reading)
        if (c.authoredGuiActive && reading && reading.text) {
          const rawKind = reading.document.kind
          const kind = rawKind === 'telegram' ? 'telegram' : rawKind === 'note' ? 'note' : 'book'
          const maxLen = kind === 'note' ? 420 : 850
          c.guiBridge?.openWrittenDocument({
            title: 'Written Document',
            kind,
            pages: paginateWrittenBody(reading.text, maxLen),
          })
        }
      }
    }
    c.client.events.on('Player:WrittenUpdated', c.onWrittenUpdated)
    if (c.client.writtenReading) c.onWrittenUpdated(c.client.writtenReading)
    if (c.client.scriptMessage) c.onScriptMessage(c.client.scriptMessage)
    c.onExamineUpdated = examine => {
      if (!c.isDestroying && !c.isDestroyed) c.set('examine', examine)
    }
    c.client.events.on('Player:ExamineUpdated', c.onExamineUpdated)
    if (c.client.examineState) c.onExamineUpdated(c.client.examineState)
    c.client.events.on('World:ContainersUpdated', c.onContainersUpdated)
    c.onCheckpointUpdated = checkpoint => {
      if (c.isDestroying || c.isDestroyed || !checkpoint) return
      c.set('checkpoint', checkpoint)
    }
    c.client.events.on('Player:CheckpointUpdated', c.onCheckpointUpdated)
    c.onPauseUpdated = pause => {
      if (c.isDestroying || c.isDestroyed || !pause) return
      c.setProperties({ pause, pauseSupported: pause.supported === true })
    }
    c.client.events.on('Player:PauseUpdated', c.onPauseUpdated)
    c.onMovementModeUpdated = state => {
      if (c.isDestroying || c.isDestroyed) return
      c.setProperties({ movementMode: state, movementModeError: null })
    }
    c.client.events.on('Player:MovementModeUpdated', c.onMovementModeUpdated)
    c.onMovementModeUpdated(c.client.movementModeState ?? null)
    c.onInventoryUpdated = inventory => {
      if (c.isDestroying || c.isDestroyed) return
      // Each event is a new view snapshot, even if a client reuses its
      // object. Keeping that mutable reference leaves Ember's derived rows
      // cached when equipment or carrying fields change in place.
      c.set(
        'inventory',
        inventory
          ? {
              ...inventory,
              items: inventory.items.map(item => ({
                ...item,
                ...(item.ammunition ? { ammunition: { ...item.ammunition } } : {}),
                ...(item.equipSlots ? { equipSlots: [...item.equipSlots] } : {}),
                ...(item.use
                  ? {
                      use:
                        item.use.profile === 'original-item-spell-use-v1'
                          ? { ...item.use, targetIds: [...item.use.targetIds] }
                          : { ...item.use },
                    }
                  : {}),
                ...(item.transfer ? { transfer: { ...item.transfer } } : {}),
              })),
              ...(inventory.useTargets ? { useTargets: inventory.useTargets.map(target => ({ ...target })) } : {}),
              ...(inventory.expertise
                ? { expertise: { ...inventory.expertise, values: [...inventory.expertise.values] } }
                : {}),
              ...(inventory.carrying ? { carrying: { ...inventory.carrying } } : {}),
              ...(inventory.equipment ? { equipment: structuredClone(inventory.equipment) } : {}),
            }
          : null,
      )
      const selected = c.selectedUseTargetContext,
        authority = c.client.authorityState
      const sameWorld =
        !!authority &&
        !!selected &&
        selected.client === c.client &&
        selected.scriptEpoch === authority.scriptEpoch &&
        selected.mapEpoch === authority.mapEpoch &&
        selected.mapId === authority.mapId
      // Unknown refresh data cannot revoke the user's choice or authorize Use.
      // The ready private reply must independently retain this target/owner.
      const pendingRefresh = inventory?.status === 'pending' && inventory.known === false
      const retained =
        inventory?.status === 'ready' &&
        inventory.known === true &&
        inventory.ownerId === selected?.ownerId &&
        inventory.useTargets?.some(target => target.id === c.selectedUseTargetId)
      if (!sameWorld || (!pendingRefresh && !retained))
        c.setProperties({ selectedUseTargetId: '', selectedUseTargetContext: null })
      if (!inventory) c.set('itemUsePending', null)
    }
    c.onSchematicsUpdated = state => {
      if (!c.isDestroying && !c.isDestroyed) c.set('schematics', state)
    }
    c.client.events.on('Player:SchematicsUpdated', c.onSchematicsUpdated)
    if (c.client.schematicState) c.onSchematicsUpdated(c.client.schematicState)
    c.client.events.on('Player:InventoryUpdated', c.onInventoryUpdated)
    if (c.client.inventoryState) c.onInventoryUpdated(c.client.inventoryState)
    c.onGroundItemsUpdated = items => {
      if (c.isDestroying || c.isDestroyed || !Array.isArray(items)) return
      c.setProperties({ groundItems: items, groundSupported: true })
      if (!items.some(item => item.id === c.selectedGroundId)) c.set('selectedGroundId', items[0]?.id || '')
    }
    c.onGroundUpdated = ground => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('ground', ground || null)
      if (ground?.targetId && c.groundItems.some(item => item.id === ground.targetId))
        c.set('selectedGroundId', ground.targetId)
    }
    c.client.events.on('World:GroundItemsUpdated', c.onGroundItemsUpdated)
    c.client.events.on('Player:GroundUpdated', c.onGroundUpdated)
    c.onGroundItemsUpdated(c.client.getGroundInteractionTargets?.() ?? c.client.authorityState?.groundItems)
    if (c.client.groundState) c.onGroundUpdated(c.client.groundState)
    c.onConversationTargetsUpdated = targets => {
      if (c.isDestroying || c.isDestroyed || !Array.isArray(targets)) return
      c.setProperties({ conversationTargets: targets, conversationSupported: true })
      if (!targets.some(target => target.id === c.selectedConversationId))
        c.set('selectedConversationId', targets[0]?.id || '')
    }
    c.onConversationUpdated = conversation => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('conversation', conversation || null)
      if (conversation?.targetId && c.conversationTargets.some(target => target.id === conversation.targetId)) {
        c.set('selectedConversationId', conversation.targetId)
      }
      if (conversation?.status === 'ready') scheduleOnce('afterRender', c, c.focusConversation)
    }
    c.onJournalUpdated = journal => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('journal', journal || null)
    }
    c.onTownmapUpdated = townmap => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('townmap', townmap ? structuredClone(townmap) : null)
      if (!townmap) c.set('townmapOpen', false)
    }
    c.onMerchantUpdated = merchant => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('merchant', merchant || null)
      if (merchant?.status === 'ready') scheduleOnce('afterRender', c, c.focusMerchant)
    }
    c.client.events.on('World:ConversationTargetsUpdated', c.onConversationTargetsUpdated)
    c.client.events.on('Player:ConversationUpdated', c.onConversationUpdated)
    c.client.events.on('Player:MerchantUpdated', c.onMerchantUpdated)
    c.client.events.on('Player:JournalUpdated', c.onJournalUpdated)
    c.client.events.on('Player:TownmapUpdated', c.onTownmapUpdated)
    c.onConversationTargetsUpdated(c.client.authorityState?.conversationTargets)
    if (c.client.conversationState) c.onConversationUpdated(c.client.conversationState)
    if (c.client.merchantState) c.onMerchantUpdated(c.client.merchantState)
    if (c.client.journalState) c.onJournalUpdated(c.client.journalState)
    if (c.client.townmapState) c.onTownmapUpdated(c.client.townmapState)
    c.onCreationUpdated = state => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('creation', state ? structuredClone(state) : null)
      if (state?.supported && state.required && !c.creationChoices.some(choice => choice.id === c.creationChoiceId)) {
        const choice = state.choices[0]
        c.setProperties({
          creationChoiceId: choice ? `${choice.race}:${choice.gender}` : '',
          creationPortraitId: choice?.portraits[0]?.id || '',
        })
      }
    }
    c.client.events.on('Player:CreationUpdated', c.onCreationUpdated)
    if (c.client.creationState) c.onCreationUpdated(c.client.creationState)
    c.onCharacterUpdated = character => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('character', character || null)
    }
    c.client.events.on('Player:CharacterUpdated', c.onCharacterUpdated)
    if (c.client.characterState) c.onCharacterUpdated(c.client.characterState)
    c.onCompanionsUpdated = state => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('companions', state || null)
      if (!state?.companions.some(row => row.id === c.selectedCompanionId))
        c.set('selectedCompanionId', state?.companions[0]?.id || '')
    }
    c.client.events.on('Player:CompanionsUpdated', c.onCompanionsUpdated)
    if (c.client.companionState) c.onCompanionsUpdated(c.client.companionState)
    c.onCombatUpdated = state => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('combat', state ? structuredClone(state) : null)
      if (!c.combatTargets.some(target => target.id === c.selectedCombatId))
        c.set('selectedCombatId', c.combatTargets[0]?.id || '')
    }
    c.client.events.on('Player:CombatUpdated', c.onCombatUpdated)
    if (c.client.combatState) c.onCombatUpdated(c.client.combatState)
    c.onResourcesUpdated = state => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('resources', state ? structuredClone(state) : null)
    }
    c.client.events.on('Player:ResourcesUpdated', c.onResourcesUpdated)
    c.onResourcesUpdated(c.client.resourceState ?? c.client.authorityState?.resources ?? null)
    c.onTravelUpdated = state => {
      if (c.isDestroying || c.isDestroyed) return
      c.set('travel', state ? structuredClone(state) : null)
      if (!state?.targets.some(target => target.id === c.selectedTravelId))
        c.set('selectedTravelId', state?.targets[0]?.id || '')
    }
    c.client.events.on('World:TravelUpdated', c.onTravelUpdated)
    if (c.client.travelState) c.onTravelUpdated(c.client.travelState)
    c.onBetaSnapshot = snapshot => {
      if (!c.isDestroying && !c.isDestroyed) {
        c.set('betaSnapshot', snapshot)
        c.guiBridge?.applyBetaSnapshot(snapshot)
      }
    }
    c.onAudioCue = cue => {
      if (!c.isDestroying && !c.isDestroyed) {
        c.set('latestAudioCue', cue)
        c.guiBridge?.applyAudioCue(cue)
      }
    }
    c.onEnding = epilogue => {
      if (!c.isDestroying && !c.isDestroyed) {
        c.set('latestEpilogue', epilogue)
        c.guiBridge?.applyEpilogue(epilogue)
      }
    }
    c.onBetaChat = message => {
      if (!c.isDestroying && !c.isDestroyed) {
        c.set('betaChatMessages', [...c.betaChatMessages.slice(-49), message])
      }
    }
    c.onKicked = event => {
      if (!c.isDestroying && !c.isDestroyed) {
        c.setProperties({ error: `Disconnected by host (${event.reason})`, running: false })
      }
    }
    c.onTargetSelected = target => {
      if (!c.isDestroying && !c.isDestroyed) {
        c.set('selectedWorldTarget', target)
        c.guiBridge?.applySelectedTarget(target)
      }
    }
    c.client.events.on('Game:BetaSnapshot', c.onBetaSnapshot)
    c.client.events.on('Game:AudioCue', c.onAudioCue)
    c.client.events.on('Game:Ending', c.onEnding)
    c.client.events.on('Game:Chat', c.onBetaChat)
    c.client.events.on('Game:Kicked', c.onKicked)
    c.client.events.on('Game:TargetSelected', c.onTargetSelected)
    c.onPauseUpdated(
      c.client.pauseState || {
        ...c.client.authorityState?.pause,
        moving: isActorMoving(c.client.authorityState?.actors?.find(actor => actor.id === c.client.player?.id)),
        status: 'idle',
        message: c.client.authorityState?.pause?.paused ? 'Local game paused.' : 'Local game running.',
      },
    )
    c.set('checkpointSupported', c.client.authorityState?.checkpoint?.supported === true)
    if (c.client.checkpointState) c.onCheckpointUpdated(c.client.checkpointState)
    c.onInteractionsUpdated(c.client.authorityState?.doors || [])
    c.onContainersUpdated(c.client.authorityState?.containers || [])
    if (c.client.interactionState) c.onInteractionUpdated(c.client.interactionState)
    const manager = c.getManager()
    manager.setRootWidget(c)
    if (!ownedModule) manager.setMouseSprite('cursor')
    const canRunAuthoredGui =
      authoredGui &&
      typeof (manager as { findWidget?: unknown } | null | undefined)?.findWidget === 'function' &&
      typeof (manager as { getSprite?: unknown } | null | undefined)?.getSprite === 'function'
    c.setProperties({ widgets, running: true, authoredGuiActive: canRunAuthoredGui })
    if (canRunAuthoredGui) {
      c.guiBridge?.dispose()
      c.guiBridge = new AuthoritativeGuiBridge(c.client, {
        sendBetaCommand: (type, payload) => c.sendBetaCommand(type, payload),
        sendChat: (channel, text) => c.sendBetaChat(channel, text),
        saveSlot: slot => c.saveBetaSlot(slot),
        loadSlot: slot => c.loadBetaSlot(slot),
        deleteSlot: slot => c.deleteBetaSlot(slot),
        quitToMenu: () => c.quitToLauncher(),
        toggleTownmap: () => {
          if (c.townmapOpen) c.closeTownmap()
          else if (c.townmapAvailable) c.openTownmap()
        },
        openModManager: () => c.openModManager(),
        getSaveSlots: () => c.betaSaveSlots,
      })
      if (heroSelection) {
        c.guiBridge.heroSelectionMeta = {
          ...(heroSelection.customBigPortraitUrl ? { customBigPortraitUrl: heroSelection.customBigPortraitUrl } : {}),
          ...(heroSelection.customSmallPortraitUrl
            ? { customSmallPortraitUrl: heroSelection.customSmallPortraitUrl }
            : {}),
          ...(heroSelection.autoLevelSteps ? { autoLevelSteps: heroSelection.autoLevelSteps } : {}),
        }
      }
      const parsePct = (raw: string | undefined, fallback: number): number => {
        const n = Number(String(raw ?? '').replace('%', ''))
        return Number.isFinite(n) ? Math.max(0, Math.min(1, n / 100)) : fallback
      }
      c.guiBridge.gameOptions.module = c.menuOptions.module || c.guiBridge.gameOptions.module
      c.guiBridge.gameOptions.difficulty = c.menuOptions.difficulty || c.guiBridge.gameOptions.difficulty
      c.guiBridge.gameOptions.alwaysRun = c.menuOptions.alwaysRun || c.guiBridge.gameOptions.alwaysRun
      c.guiBridge.gameOptions.resolution = c.menuOptions.resolution || c.guiBridge.gameOptions.resolution
      c.guiBridge.gameOptions.displayMode = c.menuOptions.displayMode || c.guiBridge.gameOptions.displayMode
      c.guiBridge.controller.updateAudioMixer({
        masterVolume: parsePct(c.menuOptions.masterVol, 0.8),
        categories: {
          music: parsePct(c.menuOptions.musicVol, 0.8),
          sfx: parsePct(c.menuOptions.sfxVol, 0.8),
          voice: parsePct(c.menuOptions.voiceVol, 0.8),
        },
      })
      c.guiBridge.coopChatMessages = [...c.betaChatMessages]
      c.guiBridge.attach()
      c.guiBridge.applyGameAndVideoOptions()
      if (c.menuOptions.alwaysRun === 'On') {
        void c.guiBridge.setPlayerRunMode(true)
      }
    }
    c.onWindowResize = () => c.client.emitUI('window.resize')
    window.addEventListener('resize', c.onWindowResize)
    void c.sendBetaCommand('beta-state').catch(() => {})
    void c.sendBetaCommand('list-saves').catch(() => {})
  } catch (error) {
    c.removeBeforeUnloadListener()
    c.gameEngine?.client?.stop()
    await c.stopLocalServer?.()?.catch(error => console.error('Local server shutdown failed', error))
    if (startupAbort.signal.aborted || c.isDestroying || c.isDestroyed) return
    console.error('Game startup failed', error)
    if (error instanceof Error && error.stack) console.debug('Game startup stack', error.stack)
    if (!c.isDestroying && !c.isDestroyed) c.set('error', errorMessage(error))
  } finally {
    c.pendingHeroSelection = null
    if (!c.isDestroying && !c.isDestroyed) c.set('starting', false)
  }
}

export async function commitHeroSelection(c: GameRender, hero: SelectedHeroIdentity) {
  try {
    const reply = (await c.sendBetaCommand('select-hero', {
      name: hero.name,
      race: hero.race,
      gender: hero.gender,
      age: hero.age,
      portraitId: hero.portraitBase,
      backgroundId: hero.backgroundId,
      ...(hero.applyBackgroundGold ? { applyBackgroundGold: true } : {}),
    })) as { ok?: boolean; code?: string; message?: string } | undefined
    if (reply && reply.ok === false) {
      console.warn(`Hero selection rejected (${reply.code ?? 'unknown'}): ${reply.message ?? ''}`)
      return
    }
    if (Array.isArray(hero.chargenPointSteps) && hero.chargenPointSteps.length > 0) {
      for (const step of hero.chargenPointSteps.slice(0, 5)) {
        if (step.kind === 'attribute' && typeof step.id === 'string') {
          await c.sendBetaCommand('allocate-attribute', { statId: step.id, delta: 1 })
        } else if (step.kind === 'skill' && typeof step.id === 'string') {
          await c.sendBetaCommand('allocate-skill', { skillId: step.id, delta: 1 })
        } else if (step.kind === 'spell' && typeof step.id === 'number') {
          await c.sendBetaCommand('learn-spell', { spellId: step.id })
        } else if (step.kind === 'discipline' && typeof step.id === 'string') {
          await c.sendBetaCommand('learn-tech-degree', { discipline: step.id })
        }
      }
    }
    if (hero.applyBackgroundGold || (Array.isArray(hero.shopItemIds) && hero.shopItemIds.length > 0)) {
      const shopReply = (await c.sendBetaCommand('starting-shop', {
        itemIds: Array.isArray(hero.shopItemIds) ? [...hero.shopItemIds] : [],
        ...(hero.applyBackgroundGold ? { fromCustomChargen: true } : {}),
      })) as { ok?: boolean; code?: string; message?: string } | undefined
      if (shopReply && shopReply.ok === false) {
        console.warn(`Starting shop rejected (${shopReply.code ?? 'unknown'}): ${shopReply.message ?? ''}`)
      }
    }
  } catch (error) {
    console.warn('Hero selection failed', error)
  }
}

export async function refreshCompanions(c: GameRender) {
  if (!c.running || c.companionRefreshBusy) return
  const request = { action: 'read' as const },
    client = c.client,
    player = client.player,
    actorId = player?.id,
    { mapId, mapEpoch, scriptEpoch } = client.authorityState || {},
    current = () =>
      !c.isDestroying &&
      !c.isDestroyed &&
      c.running &&
      c.client === client &&
      c.companionPending === request &&
      client.player === player &&
      player?.id === actorId &&
      client.authorityState?.mapId === mapId &&
      client.authorityState?.mapEpoch === mapEpoch &&
      client.authorityState?.scriptEpoch === scriptEpoch
  c.set('companionPending', request)
  try {
    if (current()) await client.refreshCompanions()
  } catch (error) {
    if (current() && Object.getOwnPropertyDescriptor(Object(error), 'code')?.value !== 'COMPANIONS_SUPERSEDED')
      c.set('companions', {
        ...c.companions,
        companions: c.companions?.companions || [],
        status: 'rejected',
        message: errorMessage(error),
      })
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.companionPending === request) c.set('companionPending', null)
  }
}

export async function orderCompanion(c: GameRender, order: CompanionOrder) {
  if (
    !c.running ||
    !c.selectedCompanionId ||
    !c.companionActions.some(value => value.order === order && !value.disabled)
  )
    return
  const request = { action: 'order' as const },
    client = c.client,
    player = client.player,
    actorId = player?.id,
    { mapId, mapEpoch, scriptEpoch } = client.authorityState || {},
    current = () =>
      !c.isDestroying &&
      !c.isDestroyed &&
      c.running &&
      c.client === client &&
      c.companionPending === request &&
      client.player === player &&
      player?.id === actorId &&
      client.authorityState?.mapId === mapId &&
      client.authorityState?.mapEpoch === mapEpoch &&
      client.authorityState?.scriptEpoch === scriptEpoch
  c.set('companionPending', request)
  try {
    if (current()) await client.orderCompanion(c.selectedCompanionId, order)
  } catch (error) {
    if (current() && Object.getOwnPropertyDescriptor(Object(error), 'code')?.value !== 'COMPANIONS_SUPERSEDED')
      c.set('companions', {
        ...c.companions,
        companions: c.companions?.companions || [],
        status: 'rejected',
        message: errorMessage(error),
      })
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.companionPending === request) c.set('companionPending', null)
  }
}

export async function runCombatCommand(c: GameRender, action: 'refresh' | 'attack' | 'cancel') {
  if (
    !c.running ||
    c.combatControlsBusy ||
    (action === 'attack' && c.attackDisabled) ||
    (action === 'cancel' && c.cancelAttackDisabled)
  )
    return
  const request = {},
    targetId = c.selectedCombatId
  c.set('combatPending', request)
  try {
    if (action === 'refresh') await c.client.refreshCombat()
    else if (action === 'attack') await c.client.attackTarget(targetId)
    else await c.client.cancelAttack()
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running && c.combat)
      c.set('combat', { ...c.combat, message: errorMessage(error) })
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.combatPending === request) c.set('combatPending', null)
  }
}

export async function inspectSelectedContainer(c: GameRender) {
  if (!c.selectedContainerId || c.controlsBusy || !c.running) return
  const targetId = c.selectedContainerId
  c.set('containerInteraction', {
    targetId,
    kind: 'container',
    status: 'pending',
    message: 'Inspecting container…',
  })
  try {
    await c.client.useTarget(targetId)
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running) {
      c.set('containerInteraction', {
        targetId,
        kind: 'container',
        status: 'rejected',
        message: errorMessage(error),
      })
    }
  }
}

export async function useInventoryItem(c: GameRender, itemId: string) {
  const selected = c.inventory?.items.find(item => item.id === itemId)
  const targetId = isPrivateReadAction(selected?.use) ? selected.use.targetIds[0] : c.selectedUseTargetId,
    client = c.client,
    state = client.authorityState
  if (
    !c.running ||
    c.transferControlsBusy ||
    !c.inventory?.items.some(
      item =>
        item.id === itemId &&
        hasPrivateItemUse(item) &&
        privateItemUseAllowsTarget(item, c.inventory?.useTargets, targetId),
    )
  )
    return
  const request = {
    itemId,
    targetId,
    client,
    scriptEpoch: state?.scriptEpoch,
    mapEpoch: state?.mapEpoch,
    mapId: state?.mapId,
  }
  c.set('itemUsePending', request)
  try {
    await client.useInventoryItem(itemId, targetId)
  } catch (error) {
    const current = c.client.authorityState
    if (
      !c.isDestroying &&
      !c.isDestroyed &&
      c.running &&
      c.itemUsePending === request &&
      c.client === client &&
      current?.scriptEpoch === request.scriptEpoch &&
      current?.mapEpoch === request.mapEpoch &&
      current?.mapId === request.mapId &&
      c.inventory
    ) {
      c.set('inventory', { ...c.inventory, message: errorMessage(error) })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.itemUsePending === request) c.set('itemUsePending', null)
  }
}

export async function runEquipmentCommand(
  c: GameRender,
  action: 'equip' | 'unequip' | 'combat-mode',
  itemId?: string,
  slot?: EquipmentSlot,
) {
  if (!c.running || c.transferControlsBusy || !(c.equipment || (action === 'combat-mode' && c.nativeCombatMode))) return
  if (
    action === 'equip' &&
    !c.inventory?.items.some(item => item.id === itemId && item.equippedSlot === undefined && item.equipSlots?.length)
  )
    return
  if (action === 'unequip' && !c.equipment!.slots.some(row => row.slot === slot && row.itemId !== null)) return
  const client = c.client,
    state = client.authorityState
  const request = { client, mapId: state?.mapId, mapEpoch: state?.mapEpoch, scriptEpoch: state?.scriptEpoch },
    enabled = !(c.nativeCombatMode?.enabled ?? c.equipment!.combatMode)
  c.set('equipmentPending', request)
  try {
    if (action === 'equip') await c.client.equipInventoryItem(itemId!)
    else if (action === 'unequip') await c.client.unequipInventorySlot(slot!)
    else await c.client.setCombatMode(enabled)
  } catch (error) {
    const current = c.client.authorityState
    if (
      !c.isDestroying &&
      !c.isDestroyed &&
      c.running &&
      c.inventory &&
      c.equipmentPending === request &&
      c.client === client &&
      current?.mapId === request.mapId &&
      current?.mapEpoch === request.mapEpoch &&
      current?.scriptEpoch === request.scriptEpoch
    )
      c.set('inventory', { ...c.inventory, message: errorMessage(error) })
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.equipmentPending === request) c.set('equipmentPending', null)
  }
}

export async function runItemTransfer(c: GameRender, kind: 'take' | 'take-all' | 'put', itemId?: string) {
  const interaction = c.containerInteraction
  const taking = kind !== 'put',
    batch = kind === 'take-all'
  const sourceItems = taking ? interaction?.items : c.inventory?.items
  const supported = batch
    ? c.canTakeAllFromSelectedContainer
    : taking
      ? interaction?.canTake === true
      : c.canPutInSelectedContainer
  if (
    !c.running ||
    c.transferControlsBusy ||
    !supported ||
    interaction?.inspected !== true ||
    interaction?.status !== 'completed' ||
    interaction?.targetId !== c.selectedContainerId ||
    !(batch
      ? (sourceItems?.length || 0) > 0
      : sourceItems?.some(item => item.id === itemId && transferableItem(item) && item.equippedSlot === undefined))
  )
    return
  const client = c.client,
    state = client.authorityState
  const request = {
    kind,
    targetId: interaction.targetId,
    itemId,
    client,
    mapId: state?.mapId,
    mapEpoch: state?.mapEpoch,
    scriptEpoch: state?.scriptEpoch,
  }
  c.set('transferPending', request)
  try {
    if (batch) await client.takeAllItems(request.targetId)
    else if (itemId) await client[taking ? 'takeItem' : 'putItem'](request.targetId, itemId)
    // Both owner lists come from the client's private, validated response.
    // The button never removes a row or creates an inventory entry itself.
  } catch (error) {
    const current = c.client.authorityState
    if (
      !c.isDestroying &&
      !c.isDestroyed &&
      c.running &&
      c.transferPending === request &&
      c.client === client &&
      current?.mapId === request.mapId &&
      current?.mapEpoch === request.mapEpoch &&
      current?.scriptEpoch === request.scriptEpoch
    ) {
      c.set('containerInteraction', {
        targetId: request.targetId,
        kind: 'container',
        status: 'rejected',
        message: errorMessage(error),
      })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.transferPending === request) c.set('transferPending', null)
  }
}

export async function runGroundCommand(c: GameRender, action: 'pickup' | 'drop', itemId: string, quantity?: number) {
  if (
    !c.running ||
    c.transferControlsBusy ||
    (action === 'pickup'
      ? !c.groundItems.some(item => item.id === itemId)
      : !c.inventory?.items?.some(item => item.id === itemId && isPrivateItemDroppable(item)))
  )
    return
  if (
    quantity !== undefined &&
    (action !== 'drop' ||
      !c.inventory?.items.some(item => item.id === itemId && c.validGoldDropAmount(item, String(quantity))))
  )
    return
  const request = { action, itemId, quantity }
  c.setProperties({
    groundPending: request,
    ground: { action, status: 'pending', message: action === 'pickup' ? 'Picking up item…' : 'Dropping item…' },
  })
  try {
    if (action === 'pickup') await c.client.pickupGroundItem(itemId)
    else await c.client.dropItem(itemId, quantity)
    // Public floor state and private inventory rows arrive through client
    // events. The view never moves an item before those validated updates.
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running) {
      c.set('ground', { action, status: 'rejected', message: errorMessage(error) })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.groundPending === request) c.set('groundPending', null)
  }
}

export async function runConversationCommand(c: GameRender, action: 'begin' | 'reply', value: string) {
  if (
    !c.running ||
    c.controlsBusy ||
    (action === 'begin'
      ? !c.conversationTargets.some(target => target.id === value)
      : !c.conversationReady || !c.conversation?.options?.some(option => option.id === value))
  )
    return
  const request = { action, value }
  c.setProperties({
    conversationPending: request,
    conversation: {
      ...c.conversation,
      options: c.conversation?.options || [],
      status: 'pending',
      message: action === 'begin' ? 'Approaching character…' : 'Sending reply…',
    },
  })
  try {
    await c.client[action === 'begin' ? 'beginConversation' : 'replyConversation'](value)
    // Dialogue choices and quest progress arrive only through private client
    // events. The component never infers them from inventory or button intent.
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running) {
      c.set('conversation', {
        ...c.conversation,
        status: 'rejected',
        message: errorMessage(error),
        options: [],
      })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.conversationPending === request) c.set('conversationPending', null)
  }
}

export async function closeConversation(c: GameRender) {
  if (!c.running || c.conversationBusy) return
  const request = { action: 'close' as const, value: c.conversation?.targetId || '' }
  c.setProperties({
    conversationPending: request,
    conversation: { ...c.conversation, options: [], status: 'pending', message: 'Closing conversation…' },
  })
  try {
    await c.client.closeConversation()
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running)
      c.set('conversation', {
        ...c.conversation,
        status: 'rejected',
        message: errorMessage(error),
        options: [],
      })
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.conversationPending === request) c.set('conversationPending', null)
  }
}

export async function closeMerchant(c: GameRender) {
  if (!c.running || c.merchantBusy || !c.merchantCanClose) return
  const request = {},
    targetId = c.merchant?.targetId,
    sessionId = c.merchant?.sessionId
  c.setProperties({
    merchantPending: request,
    merchant: { status: 'pending', targetId, sessionId, items: [], message: 'Closing merchant…' },
  })
  try {
    await c.client.closeMerchant()
  } catch (error) {
    if (
      !c.isDestroying &&
      !c.isDestroyed &&
      c.running &&
      c.merchantPending === request &&
      c.merchant?.targetId === targetId &&
      c.merchant?.sessionId === sessionId &&
      c.merchant?.status === 'pending'
    ) {
      c.set('merchant', { status: 'rejected', targetId, sessionId, items: [], message: errorMessage(error) })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.merchantPending === request) c.set('merchantPending', null)
  }
}

export async function buyMerchant(c: GameRender, offerId: string) {
  if (
    !c.running ||
    c.merchantTradeBusy ||
    !c.merchantReady ||
    !c.merchantHasOffers ||
    !c.merchant?.offers?.some(offer => offer.offerId === offerId) ||
    typeof c.client.buyMerchant !== 'function'
  )
    return
  const request = {},
    targetId = c.merchant.targetId,
    sessionId = c.merchant.sessionId
  c.setProperties({
    merchantPending: request,
    merchant: { status: 'pending', targetId, sessionId, items: [], message: 'Buying item…' },
  })
  try {
    await c.client.buyMerchant(offerId)
  } catch (error) {
    if (
      !c.isDestroying &&
      !c.isDestroyed &&
      c.running &&
      c.merchantPending === request &&
      c.merchant?.targetId === targetId &&
      c.merchant?.sessionId === sessionId &&
      c.merchant?.status === 'pending'
    ) {
      c.set('merchant', { status: 'rejected', targetId, sessionId, items: [], message: errorMessage(error) })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.merchantPending === request) c.set('merchantPending', null)
  }
}

export async function sellMerchant(c: GameRender, offerId: string) {
  if (
    !c.running ||
    c.merchantTradeBusy ||
    !c.merchantReady ||
    !c.merchantHasSales ||
    !c.merchant?.sellOffers?.some(offer => offer.offerId === offerId) ||
    typeof c.client.sellMerchant !== 'function'
  )
    return
  const request = {},
    targetId = c.merchant.targetId,
    sessionId = c.merchant.sessionId
  c.setProperties({
    merchantPending: request,
    merchant: { status: 'pending', targetId, sessionId, items: [], message: 'Selling item…' },
  })
  try {
    await c.client.sellMerchant(offerId)
  } catch (error) {
    if (
      !c.isDestroying &&
      !c.isDestroyed &&
      c.running &&
      c.merchantPending === request &&
      c.merchant?.targetId === targetId &&
      c.merchant?.sessionId === sessionId &&
      c.merchant?.status === 'pending'
    ) {
      c.set('merchant', { status: 'rejected', targetId, sessionId, items: [], message: errorMessage(error) })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.merchantPending === request) c.set('merchantPending', null)
  }
}

export async function refreshJournal(c: GameRender) {
  if (!c.running || c.journalControlsBusy) return
  const request = {}
  c.setProperties({
    journalPending: request,
    journal: {
      ...c.journal,
      entries: c.journal?.entries || [],
      status: 'pending',
      message: 'Refreshing journal…',
    },
  })
  try {
    await c.client.refreshJournal()
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running) {
      c.set('journal', {
        ...c.journal,
        entries: c.journal?.entries || [],
        status: 'rejected',
        message: errorMessage(error),
      })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.journalPending === request) c.set('journalPending', null)
  }
}

export async function craftSchematic(c: GameRender, id: number) {
  if (
    !c.running ||
    c.controlsBusy ||
    !c.client?.craftSchematic ||
    !c.schematicGroups.some(g => g.rows.some(r => r.id === id && !r.combineDisabled))
  )
    return
  const request = {}
  c.set('schematicPending', request)
  try {
    await c.client.craftSchematic(id)
  } catch (error) {
    if (c.running && !c.isDestroying && !c.isDestroyed && c.schematics?.status !== 'ready')
      c.set('schematics', { status: 'rejected', view: null, message: errorMessage(error) })
  } finally {
    if (c.schematicPending === request) c.set('schematicPending', null)
  }
}

export async function refreshCharacter(c: GameRender) {
  if (!c.running || c.journalControlsBusy) return
  const request = {}
  c.setProperties({
    characterPending: request,
    character: { supported: false, status: 'pending', message: 'Refreshing character…' },
  })
  try {
    await c.client.refreshCharacter()
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running) {
      c.set('character', { supported: false, status: 'rejected', message: errorMessage(error) })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.characterPending === request) c.set('characterPending', null)
  }
}

export async function increaseAttribute(c: GameRender, statId: string) {
  if (
    !c.running ||
    c.controlsBusy ||
    !c.characterValuesAvailable ||
    !c.characterAttributes.some(attribute => attribute.id === statId && attribute.canIncrease === true)
  )
    return
  const request = { statId }
  c.setProperties({
    characterPending: request,
    character: { supported: false, status: 'pending', message: 'Increasing attribute…' },
  })
  try {
    await c.client.spendCharacterPoint(statId)
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running && c.character?.status !== 'ready') {
      c.set('character', { supported: false, status: 'rejected', message: errorMessage(error) })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.characterPending === request) c.set('characterPending', null)
  }
}

export async function increaseSkill(c: GameRender, skillId: string) {
  if (
    !c.running ||
    c.controlsBusy ||
    !c.characterValuesAvailable ||
    !c.characterSkills.some(skill => skill.id === skillId && skill.canIncrease === true)
  )
    return
  const request = { skillId }
  c.setProperties({
    characterPending: request,
    character: { supported: false, status: 'pending', message: 'Increasing skill…' },
  })
  try {
    await c.client.spendSkillPoint(skillId)
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running && c.character?.status !== 'ready') {
      c.set('character', { supported: false, status: 'rejected', message: errorMessage(error) })
    }
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.characterPending === request) c.set('characterPending', null)
  }
}

export async function learnDiscipline(c: GameRender, disciplineId: string) {
  if (
    !c.running ||
    c.controlsBusy ||
    !c.client?.learnDiscipline ||
    !c.characterValuesAvailable ||
    !c.characterDisciplines.some(row => row.id === disciplineId && row.canIncrease)
  )
    return
  const request = { disciplineId }
  c.setProperties({
    characterPending: request,
    character: { supported: false, status: 'pending', message: 'Learning discipline…' },
  })
  try {
    await c.client.learnDiscipline?.(disciplineId)
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running && c.character?.status !== 'ready')
      c.set('character', { supported: false, status: 'rejected', message: errorMessage(error) })
  } finally {
    if (!c.isDestroying && !c.isDestroyed && c.characterPending === request) c.set('characterPending', null)
  }
}

export async function runCheckpoint(c: GameRender, action: 'save' | 'load') {
  if (!c.running || !c.checkpointSupported || c.checkpointControlsBusy) return
  c.set('checkpoint', {
    action,
    status: 'pending',
    message: action === 'save' ? 'Saving checkpoint…' : 'Loading checkpoint…',
  })
  try {
    const result = await c.client[action === 'save' ? 'saveCheckpoint' : 'loadCheckpoint']()
    if (!c.isDestroying && !c.isDestroyed && c.running) {
      c.set('checkpoint', {
        action,
        status: 'completed',
        savedAt: result.savedAt,
        message: action === 'save' ? 'Checkpoint saved.' : 'Checkpoint loaded.',
      })
    }
  } catch (error) {
    if (!c.isDestroying && !c.isDestroyed && c.running) {
      c.set('checkpoint', { action, status: 'rejected', message: errorMessage(error) })
    }
  }
}

export function removeInteractionListeners(c: GameRender) {
  c.guiBridge?.dispose()
  c.guiBridge = null
  c.setProperties({
    itemUsePending: null,
    selectedUseTargetId: '',
    selectedUseTargetContext: null,
    schematics: null,
    schematicPending: null,
  })
  if (!c.client) return
  if (c.onInteractionsUpdated) c.client.events.off('World:InteractionsUpdated', c.onInteractionsUpdated)
  if (c.onInteractionUpdated) c.client.events.off('Player:InteractionUpdated', c.onInteractionUpdated)
  if (c.onScriptMessage) c.client.events.off('Player:ScriptMessage', c.onScriptMessage)
  if (c.onNewspaperUpdated) c.client.events.off('Player:NewspaperUpdated', c.onNewspaperUpdated)
  if (c.onWrittenUpdated) c.client.events.off('Player:WrittenUpdated', c.onWrittenUpdated)
  if (c.onContainersUpdated) c.client.events.off('World:ContainersUpdated', c.onContainersUpdated)
  if (c.onCheckpointUpdated) c.client.events.off('Player:CheckpointUpdated', c.onCheckpointUpdated)
  if (c.onPauseUpdated) c.client.events.off('Player:PauseUpdated', c.onPauseUpdated)
  if (c.onMovementModeUpdated) c.client.events.off('Player:MovementModeUpdated', c.onMovementModeUpdated)
  c.setProperties({ movementMode: null, movementModeError: null })
  if (c.onSchematicsUpdated) c.client.events.off('Player:SchematicsUpdated', c.onSchematicsUpdated)
  if (c.onInventoryUpdated) c.client.events.off('Player:InventoryUpdated', c.onInventoryUpdated)
  if (c.onGroundItemsUpdated) c.client.events.off('World:GroundItemsUpdated', c.onGroundItemsUpdated)
  if (c.onGroundUpdated) c.client.events.off('Player:GroundUpdated', c.onGroundUpdated)
  if (c.onConversationTargetsUpdated)
    c.client.events.off('World:ConversationTargetsUpdated', c.onConversationTargetsUpdated)
  if (c.onConversationUpdated) c.client.events.off('Player:ConversationUpdated', c.onConversationUpdated)
  if (c.onMerchantUpdated) c.client.events.off('Player:MerchantUpdated', c.onMerchantUpdated)
  if (c.onJournalUpdated) c.client.events.off('Player:JournalUpdated', c.onJournalUpdated)
  if (c.onTownmapUpdated) c.client.events.off('Player:TownmapUpdated', c.onTownmapUpdated)
  if (c.onExamineUpdated) c.client.events.off('Player:ExamineUpdated', c.onExamineUpdated)
  void c.client.setTownmapOpen?.(false).catch(() => {})
  if (c.onCreationUpdated) c.client.events.off('Player:CreationUpdated', c.onCreationUpdated)
  if (c.onCharacterUpdated) c.client.events.off('Player:CharacterUpdated', c.onCharacterUpdated)
  if (c.onCompanionsUpdated) c.client.events.off('Player:CompanionsUpdated', c.onCompanionsUpdated)
  if (c.onCombatUpdated) c.client.events.off('Player:CombatUpdated', c.onCombatUpdated)
  if (c.onResourcesUpdated) c.client.events.off('Player:ResourcesUpdated', c.onResourcesUpdated)
  if (c.onTravelUpdated) c.client.events.off('World:TravelUpdated', c.onTravelUpdated)
  if (c.onBetaSnapshot) c.client.events.off('Game:BetaSnapshot', c.onBetaSnapshot)
  if (c.onAudioCue) c.client.events.off('Game:AudioCue', c.onAudioCue)
  if (c.onEnding) c.client.events.off('Game:Ending', c.onEnding)
  if (c.onBetaChat) c.client.events.off('Game:Chat', c.onBetaChat)
  if (c.onKicked) c.client.events.off('Game:Kicked', c.onKicked)
  if (c.onTargetSelected) c.client.events.off('Game:TargetSelected', c.onTargetSelected)
}
