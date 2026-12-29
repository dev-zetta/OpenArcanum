// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import type { EquipmentSlot, ItemRow } from '../../../types/runtime'
import type { CustomMapNote } from '../types'
import { PAGAN_GOD_ALTARS } from '../data/hud-constants'
import { resolveRetailStoryStateText } from '../data/archive-lore-catalog'
import { cancelActiveJourneyRaf } from './animated-world-travel'
import { stopLiveCombatLoop } from './live-combat-loop'
import { dismissPlayerDeathOverlay } from './oracle-death-resurrection'

export const CAMPAIGN_SAVE_SCHEMA_VERSION = 2

export function isCompatibleCampaignSave(payload: unknown): payload is Record<string, unknown> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return false
  const rec = payload as Record<string, unknown>
  if (rec.version !== CAMPAIGN_SAVE_SCHEMA_VERSION) return false
  if (typeof rec.mapId !== 'string' || !rec.mapId.trim()) return false
  if (!Array.isArray(rec.tile) || rec.tile.length < 2) return false
  if (typeof rec.tile[0] !== 'number' || typeof rec.tile[1] !== 'number') return false
  return Number.isFinite(rec.tile[0]) && Number.isFinite(rec.tile[1])
}

export function describeStoryStateSummary(b: AuthoritativeGuiBridge, storyState: number, mapId: string): string {
  const fromArchive = resolveRetailStoryStateText(storyState)
  if (fromArchive) return fromArchive
  const fromTable = b.retailQuestLog.storyStates[String(storyState)]
  if (fromTable && fromTable.trim()) return fromTable.trim()
  if (storyState >= 24)
    return 'Kerghan the Terrible has been defeated in the Void, and the fate of Arcanum is sealed in legend.'
  if (storyState >= 20 || mapId === 'Void')
    return 'Banished beyond the Ring of Brodgar into the Void, you seek Arronax and confront Kerghan the Terrible.'
  if (storyState >= 18)
    return "Armed with Nasrudin's counsel on Thanatos, you cross the Vendigroth Wastes toward Tulla and the Void."
  if (storyState >= 13)
    return "Uncovering the Dark Elf conspiracy in T'sen-Ang and Caladon, you pursue the truth of Nasrudin and Arronax."
  if (storyState >= 9)
    return 'Guided by the Elves of Qintarra and the Dwarves of the Stonewall Range, you trace the fate of the Black Mountain Clan.'
  if (storyState >= 5)
    return 'Serving Gilbert Bates in Tarant, you investigate the disappearance of the Black Mountain Clan.'
  return 'Having been given the strange ring by Preston Radcliffe at the Zephyr crash site, you seek its owner across Arcanum.'
}

export function getSavedCampaignSlots(b: AuthoritativeGuiBridge): readonly {
  readonly slot: string
  readonly savedAt: string
  readonly mapId?: string
  readonly locationLabel?: string
  readonly storyState?: number
  readonly level?: number
  readonly heroName?: string
  readonly portraitBase?: string
}[] {
  const merged = new Map<
    string,
    {
      slot: string
      savedAt: string
      mapId?: string
      locationLabel?: string
      storyState?: number
      level?: number
      heroName?: string
      portraitBase?: string
    }
  >()
  for (const s of b.callbacks.getSaveSlots()) {
    merged.set(s.slot, { slot: s.slot, savedAt: s.savedAt })
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const idxRaw = localStorage.getItem('oa:campaign-saves:index')
      if (idxRaw) {
        const names = JSON.parse(idxRaw) as unknown
        if (Array.isArray(names)) {
          const validNames: string[] = []
          for (const rawName of names) {
            if (typeof rawName !== 'string' || !rawName) continue
            const rawPayload = localStorage.getItem(`oa:campaign-save:${rawName}`)
            if (rawPayload) {
              const parsed = JSON.parse(rawPayload) as Record<string, unknown>
              if (isCompatibleCampaignSave(parsed)) {
                b.campaignSlotMemory.set(rawName, parsed)
                validNames.push(rawName)
              } else {
                // Invalidate incompatible pre-v2 save payloads
                localStorage.removeItem(`oa:campaign-save:${rawName}`)
                b.campaignSlotMemory.delete(rawName)
              }
            }
          }
          if (validNames.length !== names.length) {
            localStorage.setItem('oa:campaign-saves:index', JSON.stringify(validNames))
          }
        }
      }
    } catch {}
  }
  for (const [slot, rec] of b.campaignSlotMemory.entries()) {
    merged.set(slot, {
      slot,
      savedAt:
        typeof rec.savedAt === 'string' ? rec.savedAt : (merged.get(slot)?.savedAt ?? new Date().toISOString()),
      ...(typeof rec.mapId === 'string' ? { mapId: rec.mapId } : {}),
      ...(typeof rec.locationLabel === 'string' ? { locationLabel: rec.locationLabel } : {}),
      ...(typeof rec.retailStoryState === 'number' ? { storyState: rec.retailStoryState } : {}),
      ...(typeof rec.level === 'number' ? { level: rec.level } : {}),
      ...(typeof rec.heroName === 'string' ? { heroName: rec.heroName } : {}),
      ...(typeof rec.portraitBase === 'string' && rec.portraitBase ? { portraitBase: rec.portraitBase } : {}),
    })
  }
  return [...merged.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt))
}

export async function saveCampaignSlot(b: AuthoritativeGuiBridge, rawSlot: string): Promise<{
  ok: boolean
  slot: string
  savedAt: string
  mapId: string
  tile: readonly [number, number]
  storyState: number
  companions: readonly string[]
}> {
  const slot = (rawSlot || b.saveSlotName || 'campaign-1').trim() || 'campaign-1'
  b.saveSlotName = slot
  const clientAny = b.client as unknown as {
    map?: { id?: string; name?: string }
    player?: { base?: { location?: { x?: number; y?: number } } }
  }
  const snap = b.controller.viewModel.snapshot
  const mapId = String(clientAny.map?.id ?? (snap as { mapId?: string } | null)?.mapId ?? 'Arcanum1-024-fixed')
  const snapActorLoc = (snap?.actor as { location?: readonly [number, number] } | undefined)?.location
  const px = Math.round(clientAny.player?.base?.location?.x ?? snapActorLoc?.[0] ?? 82592)
  const py = Math.round(clientAny.player?.base?.location?.y ?? snapActorLoc?.[1] ?? 92960)
  const areaMeta = b.retailGameAreas[String(b.currentOverlandAreaId)]
  const locationLabel =
    mapId === 'Arcanum1-024-fixed'
      ? (areaMeta?.name ?? (snap?.overland.currentLocationId ?? 'Crash Site').replace(/^loc:/, '').replace(/-/g, ' '))
      : mapId
  const savedAt = new Date().toISOString()
  const localFlagsObj: Record<string, [number, number][]> = {}
  for (const [dlgPath, fmap] of b.dialogueLocalFlags.entries()) {
    localFlagsObj[dlgPath] = [...fmap.entries()]
  }
  const payload: Record<string, unknown> = {
    version: CAMPAIGN_SAVE_SCHEMA_VERSION,
    slot,
    savedAt,
    heroName: b.heroIdentity.name,
    portraitBase: b.selectedPortraitBase || 'hum1',
    storySummary: describeStoryStateSummary(b, b.retailStoryState, mapId),
    level: snap?.actor.level ?? 1,
    mapId,
    tile: [px, py],
    locationLabel,
    currentOverlandAreaId: b.currentOverlandAreaId,
    discoveredAreaIds: [...b.discoveredAreaIds],
    retailStoryState: b.retailStoryState,
    retailQuestStates: [...b.retailQuestStates.entries()],
    dialogueGlobalFlags: [...b.dialogueGlobalFlags.entries()],
    dialogueGlobalVariables: [...b.dialogueGlobalVariables.entries()],
    dialogueLocalFlags: localFlagsObj,
    metDialoguePaths: [...b.metDialoguePaths],
    recruitedNpcNames: [...b.recruitedNpcNames],
    recruitedFollowerOrders: [...b.recruitedFollowerOrders.entries()],
    lootedRetailItems: b.lootedRetailItems.map(it => ({ ...it })),
    localEquippedSlots: [...b.localEquippedSlots.entries()].map(([eqSlot, it]) => [eqSlot, { ...it }]),
    knownRumorIds: [...b.knownRumorIds],
    recordedRumors: [...b.recordedRumors],
    persuasionQuarterRanks: b.persuasionQuarterRanks,
    allocatedAttributeBonuses: [...b.allocatedAttributeBonuses.entries()],
    localSkillRanks: [...b.localSkillRanks.entries()],
    localSkillTraining: [...b.localSkillTraining.entries()],
    completedPaganAltars: [...b.completedPaganAltars],
    activePaganBlessings: [...b.activePaganBlessings.entries()],
    learnedSpellIds: [...b.learnedSpellIds],
    learnedFoundSchematicIds: [...b.learnedFoundSchematicIds],
    consumedShopQuantities: [...b.consumedShopQuantities.entries()],
    unlockedWorldLockIds: [...b.unlockedWorldLockIds],
    jammedWorldLockIds: [...b.jammedWorldLockIds],
    spottedWorldTrapIds: [...b.spottedWorldTrapIds],
    disarmedWorldTrapIds: [...b.disarmedWorldTrapIds],
    pickpocketedWorldNpcIds: [...b.pickpocketedWorldNpcIds],
    mapViewMode: b.mapViewMode,
    visitedLocalSectors: [...b.visitedLocalSectors],
    customMapNotes: b.customMapNotes.map(n => ({ ...n, tile: [n.tile[0], n.tile[1]] })),
    itemDurability: [...b.itemDurability.entries()].map(([id, d]) => [id, { ...d }]),
    companionInventories: [...b.companionInventories.entries()].map(([name, rows]) => [
      name,
      rows.map(r => ({ ...r })),
    ]),
    companionEquippedSlots: [...b.companionEquippedSlots.entries()].map(([name, eqMap]) => [
      name,
      [...eqMap.entries()].map(([slot, r]) => [slot, { ...r }]),
    ]),
    combatMode: b.controller.viewModel.combatMode,
    calledShot: b.controller.viewModel.calledShot,
    retailKills: b.retailKills,
    retailXpEarned: b.retailXpEarned,
    epilogueCompleted: b.epilogueCompleted,
    epilogueEndingId: b.epilogueEndingId,
    openingVirgilTriggered: b.openingVirgilTriggered,
    pcAlignment: b.pcAlignment,
    portraitOverride: b.portraitOverride,
    hotbar: b.controller.viewModel.hotbar.map(slot => ({
      kind: slot.kind,
      targetId: slot.targetId,
      label: slot.label,
    })),
    npcReactions: [...b.npcReactions.entries()],
    droppedInventoryItemIds: [...b.droppedInventoryItemIds],
    droppedWorldItems: [...b.droppedWorldItems.entries()].map(([id, entry]) => [
      id,
      { id: entry.id, item: { ...entry.item }, weight: entry.weight, tile: [entry.tile[0], entry.tile[1]] },
    ]),
    customFieldNotes: [...b.customFieldNotes],
    activeInjuries: b.activeInjuries.map(inj => ({ ...inj })),
    recordedScars: [...b.recordedScars],
    poisonLevel: b.poisonLevel,
    activeTimedBuffs: b.activeTimedBuffs.map(tb => ({ ...tb })),
    activeTonicBuffs: b.activeTonicBuffs.map(tb => ({ ...tb })),
    summonedAllies: b.summonedAllies.map(ally => ({ ...ally })),
    retailCombatStats: [...b.retailCombatStats.entries()].map(([id, st]) => [id, { hp: st.hp, maxHp: st.maxHp }]),
    retailLootInventories: [...b.retailLootInventories.entries()].map(([srcId, rows]) => [
      srcId,
      rows.map(r => ({ ...r })),
    ]),
    revealedWorldCells: [...b.revealedWorldCells],
  }
  b.campaignSlotMemory.set(slot, payload)
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(`oa:campaign-save:${slot}`, JSON.stringify(payload))
      const existingRaw = localStorage.getItem('oa:campaign-saves:index')
      const existing = existingRaw ? (JSON.parse(existingRaw) as string[]) : []
      const nextIdx = [slot, ...existing.filter(s => s !== slot)]
      localStorage.setItem('oa:campaign-saves:index', JSON.stringify(nextIdx))
    } catch {}
  }
  await b.callbacks.saveSlot(slot).catch(() => {})
  b.pushLog(`Saved campaign slot "${slot}" at ${locationLabel} ([${px}, ${py}], story #${b.retailStoryState}).`)
  b.scheduleSync(0)
  return {
    ok: true,
    slot,
    savedAt,
    mapId,
    tile: [px, py],
    storyState: b.retailStoryState,
    companions: [...b.recruitedNpcNames],
  }
}

export function resetCampaignClientState(b: AuthoritativeGuiBridge): void {
  cancelActiveJourneyRaf(b)
  b.activeOverlandJourney = null
  b.activeOverlandEncounter = null
  b.plottedWaypoints.splice(0, b.plottedWaypoints.length)
  b.revealedWorldCells.clear()
  b.retailLootInventories.clear()
  b.lootedRetailItems.splice(0, b.lootedRetailItems.length)
  b.localEquippedSlots.clear()
  b.groundDroppedItems.clear()
  b.droppedInventoryItemIds.clear()
  b.droppedWorldItems.clear()
  b.retailEnemyStatuses.clear()
  b.retailCombatStats.clear()
  b.recruitedFollowerEntities.clear()
  b.recruitedNpcNames.clear()
  b.recruitedFollowerOrders.clear()
  b.companionInventories.clear()
  b.companionEquippedSlots.clear()
  b.summonedAllies.splice(0, b.summonedAllies.length)
  b.activeInjuries.splice(0, b.activeInjuries.length)
  b.recordedScars.splice(0, b.recordedScars.length)
  b.activeTimedBuffs = []
  b.activeTonicBuffs.splice(0, b.activeTonicBuffs.length)
  b.poisonLevel = 0
  b.activeRetailMerchant = null
  b.activeRetailDialogue = null
  b.inspectedCompanionName = null
  b.inCombatMusicActive = false
  stopLiveCombatLoop(b)
  dismissPlayerDeathOverlay()
  if (typeof document !== 'undefined') {
    document.querySelector('[data-oa-epilogue-slideshow="true"]')?.remove()
  }
}

export async function loadCampaignSlot(b: AuthoritativeGuiBridge, rawSlot: string): Promise<{
  ok: boolean
  slot: string
  mapId?: string
  tile?: readonly [number, number]
  storyState?: number
  companions?: readonly string[]
  error?: string
}> {
  const slot = (rawSlot || b.saveSlotName || 'campaign-1').trim() || 'campaign-1'
  let payload = b.campaignSlotMemory.get(slot) ?? null
  if (!payload && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(`oa:campaign-save:${slot}`)
      if (raw) {
        payload = JSON.parse(raw) as Record<string, unknown>
        b.campaignSlotMemory.set(slot, payload)
      }
    } catch {}
  }
  if (!payload) {
    b.openingVirgilTriggered = true
    b.activeRetailDialogue = null
    b.closeAllModalWindows()
    await b.callbacks.loadSlot(slot).catch(() => {})
    b.pushLog(`Loaded authority slot "${slot}".`)
    b.scheduleSync(0)
    return { ok: true, slot }
  }
  if (!isCompatibleCampaignSave(payload)) {
    const rawVer = (payload as Record<string, unknown>).version
    const foundVer = typeof rawVer === 'number' ? `v${rawVer}` : 'unversioned'
    const msg = `Save slot "${slot}" is from an incompatible older version (${foundVer}; requires v${CAMPAIGN_SAVE_SCHEMA_VERSION}) and was invalidated.`
    b.pushLog(msg)
    b.scheduleSync(0)
    return { ok: false, slot, error: msg }
  }
  // Suppress opening Crash Site Virgil dialogue and scrub stale runtime session state before restore
  resetCampaignClientState(b)
  b.openingVirgilTriggered = true
  b.activeRetailDialogue = null
  b.closeAllModalWindows()
  await b.callbacks.loadSlot(slot).catch(() => {})
  if (b.controller.viewModel.snapshot?.actor.alive === false) {
    await b
      .dispatchGameplay('resurrect', {
        targetId: b.controller.viewModel.snapshot.actor.actorId,
        source: 'host:respawn',
      })
      .catch(() => {})
  }
  b.saveSlotName = slot
  b.activeRetailDialogue = null
  b.closeAllModalWindows()

  if (typeof payload.currentOverlandAreaId === 'number') b.currentOverlandAreaId = payload.currentOverlandAreaId
  if (Array.isArray(payload.discoveredAreaIds)) {
    b.discoveredAreaIds.clear()
    for (const id of payload.discoveredAreaIds) if (typeof id === 'number') b.discoveredAreaIds.add(id)
  }
  if (typeof payload.retailStoryState === 'number') b.retailStoryState = payload.retailStoryState
  if (Array.isArray(payload.retailQuestStates)) {
    b.retailQuestStates.clear()
    for (const pair of payload.retailQuestStates) {
      if (Array.isArray(pair) && typeof pair[0] === 'number' && typeof pair[1] === 'number') {
        b.retailQuestStates.set(pair[0], pair[1])
      }
    }
  }
  if (Array.isArray(payload.dialogueGlobalFlags)) {
    b.dialogueGlobalFlags.clear()
    for (const pair of payload.dialogueGlobalFlags) {
      if (Array.isArray(pair) && typeof pair[0] === 'number' && typeof pair[1] === 'number') {
        b.dialogueGlobalFlags.set(pair[0], pair[1])
      }
    }
  }
  if (Array.isArray(payload.dialogueGlobalVariables)) {
    b.dialogueGlobalVariables.clear()
    for (const pair of payload.dialogueGlobalVariables) {
      if (Array.isArray(pair) && typeof pair[0] === 'number' && typeof pair[1] === 'number') {
        b.dialogueGlobalVariables.set(pair[0], pair[1])
      }
    }
  }
  if (payload.dialogueLocalFlags && typeof payload.dialogueLocalFlags === 'object') {
    b.dialogueLocalFlags.clear()
    for (const [k, entries] of Object.entries(payload.dialogueLocalFlags as Record<string, unknown>)) {
      if (Array.isArray(entries)) {
        const m = new Map<number, number>()
        for (const pair of entries) {
          if (Array.isArray(pair) && typeof pair[0] === 'number' && typeof pair[1] === 'number')
            m.set(pair[0], pair[1])
        }
        b.dialogueLocalFlags.set(k, m)
      }
    }
  }
  if (Array.isArray(payload.metDialoguePaths)) {
    b.metDialoguePaths.clear()
    for (const p of payload.metDialoguePaths) if (typeof p === 'string') b.metDialoguePaths.add(p)
  }
  b.recruitedFollowerEntities.clear()
  if (Array.isArray(payload.recruitedNpcNames)) {
    b.recruitedNpcNames.clear()
    for (const n of payload.recruitedNpcNames) if (typeof n === 'string') b.recruitedNpcNames.add(n)
  }
  if (Array.isArray(payload.recruitedFollowerOrders)) {
    b.recruitedFollowerOrders.clear()
    for (const pair of payload.recruitedFollowerOrders) {
      if (
        Array.isArray(pair) &&
        typeof pair[0] === 'string' &&
        (pair[1] === 'follow' || pair[1] === 'wait' || pair[1] === 'back-off')
      ) {
        b.recruitedFollowerOrders.set(pair[0], pair[1])
      }
    }
  }
  if (Array.isArray(payload.lootedRetailItems)) {
    b.lootedRetailItems.splice(
      0,
      b.lootedRetailItems.length,
      ...(payload.lootedRetailItems as ItemRow[]).map(it => ({ ...it })),
    )
  }
  if (Array.isArray(payload.localEquippedSlots)) {
    b.startingEquipmentApplied = true
    b.localEquippedSlots.clear()
    for (const pair of payload.localEquippedSlots) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && pair[1] && typeof pair[1] === 'object') {
        b.localEquippedSlots.set(pair[0] as EquipmentSlot, { ...(pair[1] as ItemRow) })
      }
    }
  }
  if (Array.isArray(payload.knownRumorIds)) {
    b.knownRumorIds.clear()
    for (const rId of payload.knownRumorIds) if (typeof rId === 'number') b.knownRumorIds.add(rId)
  }
  if (Array.isArray(payload.recordedRumors)) {
    b.recordedRumors.splice(
      0,
      b.recordedRumors.length,
      ...payload.recordedRumors.filter((x): x is string => typeof x === 'string'),
    )
  }
  if (typeof payload.persuasionQuarterRanks === 'number') b.persuasionQuarterRanks = payload.persuasionQuarterRanks
  if (Array.isArray(payload.allocatedAttributeBonuses)) {
    b.allocatedAttributeBonuses.clear()
    for (const pair of payload.allocatedAttributeBonuses) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'number') {
        b.allocatedAttributeBonuses.set(pair[0], pair[1])
      }
    }
  }
  if (Array.isArray(payload.localSkillRanks)) {
    b.localSkillRanks.clear()
    for (const pair of payload.localSkillRanks) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'number') {
        b.localSkillRanks.set(pair[0], pair[1])
      }
    }
  }
  if (Array.isArray(payload.localSkillTraining)) {
    b.localSkillTraining.clear()
    for (const pair of payload.localSkillTraining) {
      if (
        Array.isArray(pair) &&
        typeof pair[0] === 'string' &&
        (pair[1] === 'none' || pair[1] === 'apprentice' || pair[1] === 'expert' || pair[1] === 'master')
      ) {
        b.localSkillTraining.set(pair[0], pair[1])
      }
    }
  }
  if (Array.isArray(payload.completedPaganAltars)) {
    b.completedPaganAltars.clear()
    for (const k of payload.completedPaganAltars) if (typeof k === 'string') b.completedPaganAltars.add(k)
  }
  if (Array.isArray(payload.activePaganBlessings)) {
    b.activePaganBlessings.clear()
    for (const pair of payload.activePaganBlessings) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'string') {
        b.activePaganBlessings.set(pair[0], pair[1])
      }
    }
    const existingServerBlessings = new Set(b.controller.viewModel.snapshot?.actor.blessings ?? [])
    for (const [bId, bName] of b.activePaganBlessings.entries()) {
      if (!existingServerBlessings.has(bName)) {
        const spec = PAGAN_GOD_ALTARS.find(a => a.blessingId === bId)
        if (spec) {
          await b.dispatchGameplay('grant-blessing', {
            blessingId: spec.blessingId,
            name: spec.blessingName,
            kind: 'blessing',
            removeIds: [...spec.supersedes],
            attributeDeltas: spec.attributeDeltas,
            skillDeltas: spec.skillDeltas,
            ...(spec.maxHpDelta ? { maxHpDelta: spec.maxHpDelta } : {}),
            ...(spec.maxFatigueDelta ? { maxFatigueDelta: spec.maxFatigueDelta } : {}),
          })
        }
      }
    }
  }
  if (Array.isArray(payload.learnedSpellIds)) {
    b.learnedSpellIds.clear()
    for (const id of payload.learnedSpellIds) if (typeof id === 'number') b.learnedSpellIds.add(id)
  }
  if (Array.isArray(payload.learnedFoundSchematicIds)) {
    b.learnedFoundSchematicIds.clear()
    for (const id of payload.learnedFoundSchematicIds)
      if (typeof id === 'string') b.learnedFoundSchematicIds.add(id)
  }
  if (Array.isArray(payload.consumedShopQuantities)) {
    b.consumedShopQuantities.clear()
    for (const pair of payload.consumedShopQuantities) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'number') {
        b.consumedShopQuantities.set(pair[0], pair[1])
      }
    }
  }
  if (Array.isArray(payload.unlockedWorldLockIds)) {
    b.unlockedWorldLockIds.clear()
    for (const id of payload.unlockedWorldLockIds) if (typeof id === 'string') b.unlockedWorldLockIds.add(id)
  }
  if (Array.isArray(payload.jammedWorldLockIds)) {
    b.jammedWorldLockIds.clear()
    for (const id of payload.jammedWorldLockIds) if (typeof id === 'string') b.jammedWorldLockIds.add(id)
  }
  if (Array.isArray(payload.spottedWorldTrapIds)) {
    b.spottedWorldTrapIds.clear()
    for (const id of payload.spottedWorldTrapIds) if (typeof id === 'string') b.spottedWorldTrapIds.add(id)
  }
  if (Array.isArray(payload.disarmedWorldTrapIds)) {
    b.disarmedWorldTrapIds.clear()
    for (const id of payload.disarmedWorldTrapIds) if (typeof id === 'string') b.disarmedWorldTrapIds.add(id)
  }
  if (Array.isArray(payload.pickpocketedWorldNpcIds)) {
    b.pickpocketedWorldNpcIds.clear()
    for (const id of payload.pickpocketedWorldNpcIds) if (typeof id === 'string') b.pickpocketedWorldNpcIds.add(id)
  }
  if (payload.mapViewMode === 'world' || payload.mapViewMode === 'local') {
    b.mapViewMode = payload.mapViewMode
  }
  if (Array.isArray(payload.visitedLocalSectors)) {
    b.visitedLocalSectors.clear()
    for (const k of payload.visitedLocalSectors) if (typeof k === 'string') b.visitedLocalSectors.add(k)
  }
  if (Array.isArray(payload.customMapNotes)) {
    b.customMapNotes.splice(
      0,
      b.customMapNotes.length,
      ...(payload.customMapNotes as CustomMapNote[])
        .filter(n => n && typeof n === 'object' && typeof n.title === 'string' && Array.isArray(n.tile))
        .map(n => ({
          id: String(n.id || `note-${Date.now()}`),
          mapId: String(n.mapId || 'Arcanum1-024-fixed'),
          areaName: String(n.areaName || 'Arcanum'),
          tile: [Number(n.tile[0]) || 0, Number(n.tile[1]) || 0] as const,
          title: String(n.title),
          text: String(n.text || ''),
          createdAt: String(n.createdAt || new Date().toISOString()),
        })),
    )
  }
  if (Array.isArray(payload.itemDurability)) {
    b.itemDurability.clear()
    for (const pair of payload.itemDurability) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && pair[1] && typeof pair[1] === 'object') {
        const d = pair[1] as { condition?: number; maxCondition?: number }
        if (typeof d.condition === 'number' && typeof d.maxCondition === 'number') {
          b.itemDurability.set(pair[0], { condition: d.condition, maxCondition: d.maxCondition })
        }
      }
    }
  }
  if (Array.isArray(payload.companionInventories)) {
    b.companionInventories.clear()
    for (const pair of payload.companionInventories) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && Array.isArray(pair[1])) {
        b.companionInventories.set(
          pair[0],
          (pair[1] as ItemRow[]).map(r => ({ ...r })),
        )
      }
    }
  }
  if (Array.isArray(payload.companionEquippedSlots)) {
    b.companionEquippedSlots.clear()
    for (const pair of payload.companionEquippedSlots) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && Array.isArray(pair[1])) {
        const m = new Map<EquipmentSlot, ItemRow>()
        for (const slotPair of pair[1]) {
          if (
            Array.isArray(slotPair) &&
            typeof slotPair[0] === 'string' &&
            slotPair[1] &&
            typeof slotPair[1] === 'object'
          ) {
            m.set(slotPair[0] as EquipmentSlot, { ...(slotPair[1] as ItemRow) })
          }
        }
        b.companionEquippedSlots.set(pair[0], m)
      }
    }
  }
  if (
    payload.combatMode === 'realtime' ||
    payload.combatMode === 'turn-based' ||
    payload.combatMode === 'fast-turn-based'
  ) {
    await b.dispatchGameplay('set-combat-mode', { mode: payload.combatMode })
  }
  if (
    payload.calledShot === 'none' ||
    payload.calledShot === 'head' ||
    payload.calledShot === 'arms' ||
    payload.calledShot === 'legs'
  ) {
    b.controller.setCalledShot(payload.calledShot)
  }
  if (typeof payload.retailKills === 'number') b.retailKills = payload.retailKills
  if (typeof payload.retailXpEarned === 'number') b.retailXpEarned = payload.retailXpEarned
  if (typeof payload.epilogueCompleted === 'boolean') b.epilogueCompleted = payload.epilogueCompleted
  b.epilogueEndingId = typeof payload.epilogueEndingId === 'string' ? payload.epilogueEndingId : null
  if (typeof payload.pcAlignment === 'number' && Number.isFinite(payload.pcAlignment)) {
    b.pcAlignment = Math.max(-100, Math.min(100, Math.round(payload.pcAlignment)))
  }
  if (payload.portraitOverride === null || typeof payload.portraitOverride === 'string') {
    b.portraitOverride = payload.portraitOverride
  }
  if (Array.isArray(payload.hotbar)) {
    for (let i = 0; i < 10; i++) {
      const rawSlot = payload.hotbar[i] as { kind?: string; targetId?: string | null; label?: string } | undefined
      const kind =
        rawSlot?.kind === 'spell' ||
        rawSlot?.kind === 'schematic' ||
        rawSlot?.kind === 'item' ||
        rawSlot?.kind === 'skill'
          ? rawSlot.kind
          : 'empty'
      b.controller.assignHotbarSlot(i, {
        kind,
        targetId: kind === 'empty' ? null : (typeof rawSlot?.targetId === 'string' ? rawSlot.targetId : null),
        label: kind === 'empty' ? '' : (typeof rawSlot?.label === 'string' ? rawSlot.label : ''),
      })
    }
  }
  if (Array.isArray(payload.npcReactions)) {
    b.npcReactions.clear()
    for (const pair of payload.npcReactions) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'number') {
        b.npcReactions.set(pair[0], pair[1])
      }
    }
  }
  if (Array.isArray(payload.droppedInventoryItemIds)) {
    b.droppedInventoryItemIds.clear()
    for (const id of payload.droppedInventoryItemIds) {
      if (typeof id === 'string') b.droppedInventoryItemIds.add(id)
    }
  }
  if (Array.isArray(payload.droppedWorldItems)) {
    b.droppedWorldItems.clear()
    for (const pair of payload.droppedWorldItems) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && pair[1] && typeof pair[1] === 'object') {
        const d = pair[1] as { id?: string; item?: ItemRow; weight?: number; tile?: readonly [number, number] }
        if (d.item && Array.isArray(d.tile) && typeof d.tile[0] === 'number' && typeof d.tile[1] === 'number') {
          b.droppedWorldItems.set(pair[0], {
            id: String(d.id ?? pair[0]),
            item: { ...d.item },
            weight: typeof d.weight === 'number' ? d.weight : 10,
            tile: [d.tile[0], d.tile[1]],
          })
        }
      }
    }
  }
  if (Array.isArray(payload.customFieldNotes)) {
    b.customFieldNotes.splice(
      0,
      b.customFieldNotes.length,
      ...payload.customFieldNotes.filter((x): x is string => typeof x === 'string'),
    )
  }
  if (Array.isArray(payload.activeInjuries)) {
    b.activeInjuries.splice(0, b.activeInjuries.length, ...(payload.activeInjuries as typeof b.activeInjuries))
  }
  if (Array.isArray(payload.recordedScars)) {
    b.recordedScars.splice(
      0,
      b.recordedScars.length,
      ...payload.recordedScars.filter((x): x is string => typeof x === 'string'),
    )
  }
  if (typeof payload.poisonLevel === 'number' && Number.isFinite(payload.poisonLevel)) {
    b.poisonLevel = Math.max(0, Math.round(payload.poisonLevel))
  }
  if (Array.isArray(payload.activeTimedBuffs)) {
    b.activeTimedBuffs = (payload.activeTimedBuffs as typeof b.activeTimedBuffs).map(tb => ({ ...tb }))
  }
  if (Array.isArray(payload.activeTonicBuffs)) {
    b.activeTonicBuffs.splice(
      0,
      b.activeTonicBuffs.length,
      ...(payload.activeTonicBuffs as typeof b.activeTonicBuffs).map(tb => ({ ...tb })),
    )
  }
  if (Array.isArray(payload.summonedAllies)) {
    b.summonedAllies.splice(
      0,
      b.summonedAllies.length,
      ...(payload.summonedAllies as typeof b.summonedAllies).map(a => ({ ...a })),
    )
  }
  if (Array.isArray(payload.retailCombatStats)) {
    b.retailCombatStats.clear()
    for (const pair of payload.retailCombatStats) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && pair[1] && typeof pair[1] === 'object') {
        const st = pair[1] as { hp?: number; maxHp?: number }
        if (typeof st.hp === 'number' && typeof st.maxHp === 'number') {
          b.retailCombatStats.set(pair[0], { hp: st.hp, maxHp: st.maxHp })
        }
      }
    }
  }
  if (Array.isArray(payload.retailLootInventories)) {
    b.retailLootInventories.clear()
    for (const pair of payload.retailLootInventories) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && Array.isArray(pair[1])) {
        b.retailLootInventories.set(
          pair[0],
          (pair[1] as ItemRow[]).map(r => ({ ...r })),
        )
      }
    }
  }
  if (Array.isArray(payload.revealedWorldCells)) {
    b.revealedWorldCells.clear()
    for (const cell of payload.revealedWorldCells) {
      if (typeof cell === 'string') b.revealedWorldCells.add(cell)
    }
  }
  // Never replay the new-game Crash Site opening Virgil cutscene after loading a saved game
  b.openingVirgilTriggered = true
  b.activeRetailDialogue = null

  const targetMapId = typeof payload.mapId === 'string' ? payload.mapId : 'Arcanum1-024-fixed'
  const rawTile = Array.isArray(payload.tile) ? payload.tile : [82592, 92960]
  const tx = typeof rawTile[0] === 'number' ? rawTile[0] : 82592
  const ty = typeof rawTile[1] === 'number' ? rawTile[1] : 92960
  const locLabel = typeof payload.locationLabel === 'string' ? payload.locationLabel : targetMapId

  await b.transitionToSubMap(targetMapId, tx, ty, locLabel)
  for (const compName of b.recruitedNpcNames) {
    b.bindRecruitedFollowerEntity(compName)
  }
  b.syncPlayerEquipmentAppearance()
  b.syncStoryDrivenWorldEntities()
  b.syncFollowerPositions([tx, ty])
  b.activeRetailDialogue = null
  b.pushLog(`Restored campaign slot "${slot}" (v${CAMPAIGN_SAVE_SCHEMA_VERSION}) at ${locLabel} ([${tx}, ${ty}], story #${b.retailStoryState}).`)
  b.scheduleSync(0)
  return {
    ok: true,
    slot,
    mapId: targetMapId,
    tile: [tx, ty],
    storyState: b.retailStoryState,
    companions: [...b.recruitedNpcNames],
  }
}

export async function deleteCampaignSlot(b: AuthoritativeGuiBridge, rawSlot: string): Promise<{ ok: boolean; slot: string }> {
  const slot = rawSlot.trim()
  if (!slot) return { ok: false, slot }
  b.campaignSlotMemory.delete(slot)
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(`oa:campaign-save:${slot}`)
      const existingRaw = localStorage.getItem('oa:campaign-saves:index')
      if (existingRaw) {
        const existing = (JSON.parse(existingRaw) as string[]).filter(s => s !== slot)
        localStorage.setItem('oa:campaign-saves:index', JSON.stringify(existing))
      }
    } catch {}
  }
  await b.callbacks.deleteSlot(slot).catch(() => {})
  b.pushLog(`Deleted campaign slot "${slot}".`)
  b.scheduleSync(0)
  return { ok: true, slot }
}
