// SPDX-License-Identifier: GPL-3.0-or-later
import { syncSummonedAllySprites } from '../data/retail-entity-helpers'
import type { AuthoritativeGuiBridge } from '../../authoritative-gui-bridge'
import {
  ArcanumHudController,
  resolveHotkeyAction,
  type GameplaySnapshot,
  type CalledShotZoneKind,
} from '@openarcanum/agate/browser'
import type { GameClient, PortholeFrameInfo } from '../../../types/runtime'
import type GuiWidget from '../../../pods/components/gui-widget/component'
import type GuiButton from '../../../pods/components/gui-button/component'
import type GuiPropertyGauge from '../../../pods/components/gui-property-gauge/component'
import { renderBitmapTextHtml } from '../../arcanum-bitmap-font'
import { t } from '../../i18n'
import { preloadDynamicIconUrls } from '../../ui-sprite-cache'
import {
  arcanumXpProgress,
  ensureOverlayHost,
  escapeHtml,
  isSpellKnownInSet,
  setOverlayHtml,
} from '../dom-helpers'
import {
  ACTIVE_SKILL_META,
  ALL_BOTTOM_DRUMS,
  ALL_MODAL_WINDOWS,
  COLLEGE_BUTTON_SPRITES,
  COLLEGE_ID_MAP,
  COLLEGE_ORDER,
  DISCIPLINE_ID_MAP,
  DISCIPLINE_ORDER,
  SKILL_CATEGORIES,
  TROIKA_SKILL_BY_INDEX,
} from '../data/hud-constants'
import { SCHEMATIC_DISCIPLINE_FALLBACK } from '../data/archive-schematic-catalog'
import { buildArchiveNewspaperIssuePages } from '../data/archive-lore-catalog'
import { guiPortraitBase, type BottomDrumId, type ExtendedWindowId } from '../types'
import { annotateHtmlWithLoreCodex } from '../data/lore-codex-and-tags'
import { resurrectFallenPlayer } from '../actions/oracle-death-resurrection'

export function bindKeyboard(b: AuthoritativeGuiBridge): void {
  b.keyListener = (event: KeyboardEvent) => {
    if (b.disposed) return
    const target = event.target instanceof HTMLElement ? event.target : null
    const tag = target?.tagName?.toUpperCase()
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target?.isContentEditable ||
      target?.closest('[data-oa-tool-panel]')
    ) {
      return
    }

    if (b.activeRetailDialogue) {
      if (event.key >= '1' && event.key <= '9' && !event.ctrlKey && !event.altKey && !event.metaKey) {
        const opts = document.querySelectorAll<HTMLButtonElement>(
          '.oa-world-dialogue-box--retail [data-retail-dlg-target]',
        )
        const btn = opts[Number(event.key) - 1]
        if (btn) {
          event.preventDefault()
          btn.click()
          return
        }
      }
    } else if (b.latestConversation?.status === 'ready' && b.latestConversation.options?.length) {
      if (event.key >= '1' && event.key <= '9' && !event.ctrlKey && !event.altKey && !event.metaKey) {
        const opt = b.latestConversation.options[Number(event.key) - 1]
        if (opt) {
          event.preventDefault()
          void b.client.replyConversation(opt.id)
          return
        }
      }
    }

      if (event.key.toLowerCase() === 'x' && !event.ctrlKey && !event.altKey && !event.metaKey) {
        if (b.activeWindow === 'none' && !b.activeRetailDialogue && b.getEffectiveClientPresentation().hudLayout === 'enhanced-widescreen') {
          event.preventDefault()
          void b.swapWeaponLoadoutSet()
          return
        }
      }

    const vm = b.controller.viewModel
    const act = resolveHotkeyAction(event.key, {
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      metaKey: event.metaKey,
      inTurnBasedCombat: vm.inTurnBasedCombat,
    })
    if (!act) return
    event.preventDefault()
    switch (act.kind) {
      case 'hotbar':
        void b.triggerHotbarSlot(act.slotIndex)
        break
      case 'cycle-combat-mode':
        void b.cycleCombatMode()
        break
      case 'end-turn':
        void b.endTurnBasedRound()
        break
      case 'toggle-run':
        void b.setPlayerRunMode(b.gameOptions.alwaysRun !== 'On')
        break
      case 'toggle-window':
        b.toggleWindow(act.windowId)
        break
      case 'quicksave':
        void b.saveCampaignSlot('quicksave')
        break
      case 'quickload':
        void b.loadCampaignSlot('quicksave')
        break
      case 'toggle-presentation-preset':
        b.togglePresentationPresetLive()
        break
      case 'close-window':
        if (b.activeRetailDialogue) {
          b.lastPlayedDialogueVoiceKey = ''
          b.controller.audio.stopVoice()
          b.activeRetailDialogue = null
          b.scheduleSync(0)
        } else if (b.latestConversation?.status === 'ready') {
          void b.client.closeConversation()
        } else if (b.activeWindow === 'options') {
          b.openWindow('pause')
        } else if (b.activeWindow !== 'none') {
          b.closeAllModalWindows()
        } else if (b.activeBottomDrum !== 'dialogPanel') {
          b.switchBottomDrum('dialogPanel')
        } else {
          b.openWindow('pause')
        }
        break
    }
  }
  window.addEventListener('keydown', b.keyListener)
  window.addEventListener(
    'pointerdown',
    e => {
      if (!b.disposed) b.lastPointerAltKey = Boolean(e.altKey)
    },
    { capture: true },
  )
}

export function bindUiEvents(b: AuthoritativeGuiBridge): void {
  b.client.listenUI('oa:ui:toggleWindow', (winId: unknown) => {
    if (typeof winId === 'string') {
      if (winId === 'inventory' || winId === 'character' || winId === 'spells') {
        b.inspectedCompanionName = null
      }
      b.toggleWindow(winId as ExtendedWindowId)
    }
  })
  b.client.listenUI('oa:ui:closeWindows', () => b.closeAllModalWindows())
  b.client.listenUI('oa:ui:switchBottomDrum', (drumId: unknown) => {
    if (typeof drumId === 'string') b.switchBottomDrum(drumId as BottomDrumId)
  })
  b.client.listenUI('oa:ui:cycleCombatMode', () => {
    void b.cycleCombatMode()
  })
  b.client.listenUI('oa:ui:endTurn', () => {
    void b.endTurnBasedRound()
  })
  b.client.listenUI('oa:ui:toggleProwl', () => {
    void b.toggleProwl()
  })
  b.client.listenUI('oa:ui:cycleCalledShot', () => {
    const zones: readonly CalledShotZoneKind[] = ['none', 'head', 'arms', 'legs']
    const cur = b.controller.viewModel.calledShot
    const next = zones[(zones.indexOf(cur) + 1) % zones.length]!
    b.controller.setCalledShot(next)
    b.pushLog(`Called-shot target set to: ${next === 'none' ? 'Body (Normal)' : next.toUpperCase()}.`)
    b.syncCursorSprite()
    b.scheduleSync(0)
  })
  b.client.listenUI('oa:ui:toggleMessageLog', () => {
    b.showMessageLogInDrum = !b.showMessageLogInDrum
    b.switchBottomDrum('dialogPanel')
  })
  b.client.listenUI('oa:ui:toggleHudCollapse', () => {
    b.hudCollapsed = !b.hudCollapsed
    document.body.classList.toggle('oa-hud-collapsed', b.hudCollapsed)
  })
  b.client.listenUI('oa:ui:toggleFollowerStack', () => {
    b.followersCollapsed = !b.followersCollapsed
    const btn = b.client.guiManager.findWidget('bottomWin.collapseTabBtn')
    btn?.setSprite(b.followersCollapsed ? 'FollowerArrowUp' : 'FollowerArrowDwn')
    b.scheduleSync(0)
  })
  b.client.listenUI('oa:ui:useActiveSkill', (skillAction: unknown) => {
    if (typeof skillAction !== 'string') return
    if (ACTIVE_SKILL_META[skillAction] && b.recentActiveSkills[0] !== skillAction) {
      b.recentActiveSkills = [skillAction, b.recentActiveSkills[0]]
      b.syncRecentSkillButtons()
    }
    const targetId = b.controller.viewModel.selectedTarget?.id
    switch (skillAction) {
      case 'prowl':
        void b.toggleProwl()
        break
      case 'lockpick':
        void b.pickLockWorldTarget(targetId)
        break
      case 'pickpocket':
        if (targetId) void b.pickPocketWorldNpc(targetId)
        else b.pushLog('Select an NPC target first to Pick Pocket.')
        break
      case 'spot-traps':
        void b.spotAndDisarmWorldTraps('spot')
        break
      case 'heal':
        void b.useMedicalHealSkill({ neutralizePoison: true })
        break
      case 'repair':
        void b.repairInventoryItem()
        break
    }
  })
  b.client.listenUI('oa:ui:autoLevelScheme', () => {
    void b.applyHeroAutoLevelScheme(undefined, {
      cycleNext: (b.controller.viewModel.snapshot?.actor.unspentPoints ?? 0) === 0,
    })
  })
  b.client.listenUI('oa:ui:cycleSpellCollege', (step: unknown) => {
    const delta = typeof step === 'number' ? step : 1
    const idx = Math.max(0, COLLEGE_ORDER.indexOf(b.selectedCollege as (typeof COLLEGE_ORDER)[number]))
    b.selectedCollege = COLLEGE_ORDER[(idx + delta + COLLEGE_ORDER.length) % COLLEGE_ORDER.length]!
    b.scheduleSync(0)
  })
  b.client.listenUI('oa:ui:cycleTechDiscipline', (step: unknown) => {
    const delta = typeof step === 'number' ? step : 1
    const idx = Math.max(0, DISCIPLINE_ORDER.indexOf(b.selectedDiscipline as (typeof DISCIPLINE_ORDER)[number]))
    b.selectedDiscipline = DISCIPLINE_ORDER[(idx + delta + DISCIPLINE_ORDER.length) % DISCIPLINE_ORDER.length]!
    b.schematicPageIndex = 0
    b.scheduleSync(0)
  })

  // Character Sheet Stat / Skill / Tab Events
  b.client.listenUI('oa:ui:charMainTabChanged', (tabId: unknown) => {
    if (tabId === 'skillsTab' || tabId === 'disciplinesTab' || tabId === 'spellsTab' || tabId === 'schemeTab') {
      b.selectedCharMainTab = tabId
      b.scheduleSync(0)
    }
  })
  b.client.listenUI('oa:ui:statAdjust', (statId: unknown, amount: unknown) => {
    if (typeof statId !== 'string' || typeof amount !== 'number' || amount === 0) return
    if (b.inspectedCompanionName !== null) {
      b.pushLog(`${b.inspectedCompanionName} allocates stats automatically via their level-up scheme.`)
      b.scheduleSync(0)
      return
    }
    const heroSelected = b.controller.viewModel.snapshot?.actor.heroSelected === true
    if (b.latestCharacter?.supported && !heroSelected) {
      if (amount < 0) return
      if (b.latestCharacter.unspentPoints <= 0) {
        b.pushLog('No unspent Character Points available.')
        b.scheduleSync(0)
        return
      }
      void b.client
        .spendCharacterPoint(statId)
        .then(() => {
          b.pushLog(`Allocated Character Point to ${statId}.`)
          b.scheduleSync(0)
        })
        .catch(err => {
          b.pushLog(`Stat allocation refused: ${err instanceof Error ? err.message : String(err)}`)
          b.scheduleSync(0)
        })
    } else {
      void b.allocateAttribute(statId, amount)
    }
  })
  b.client.listenUI('oa:ui:skillCategory', (catId: unknown) => {
    if (typeof catId === 'string' && SKILL_CATEGORIES[catId]) {
      b.selectedSkillCategory = catId
      b.scheduleSync(0)
    }
  })
  b.client.listenUI('oa:ui:skillAdjust', (skillId: unknown, amount: unknown) => {
    if (typeof skillId !== 'string' || typeof amount !== 'number' || amount === 0) return
    if (b.inspectedCompanionName !== null) {
      b.pushLog(`${b.inspectedCompanionName} trains skills automatically via their level-up scheme.`)
      b.scheduleSync(0)
      return
    }
    const heroSelected = b.controller.viewModel.snapshot?.actor.heroSelected === true
    if (b.latestCharacter?.supported && !heroSelected) {
      if (amount < 0) return
      if (b.latestCharacter.unspentPoints <= 0) {
        b.pushLog('No unspent Character Points available.')
        b.scheduleSync(0)
        return
      }
      void b.client
        .spendSkillPoint(skillId)
        .then(() => {
          b.pushLog(`Trained skill: ${skillId}.`)
          b.scheduleSync(0)
        })
        .catch(err => {
          b.pushLog(`Skill training refused: ${err instanceof Error ? err.message : String(err)}`)
          b.scheduleSync(0)
        })
    } else {
      void b.allocateSkill(skillId, amount)
    }
  })
  b.client.listenUI('oa:ui:charSelectDiscipline', (discId: unknown) => {
    if (typeof discId === 'string') {
      b.selectedDiscipline = discId
      b.scheduleSync(0)
    }
  })

  // Inventory, Loot & Barter Events
  b.client.listenUI('oa:ui:inventorySort', () => {
    b.inventoryAutoSort = true
    b.pushLog('Sorted backpack items.')
    b.scheduleSync(0)
  })
  b.client.listenUI('oa:ui:inventoryUse', () => {
    const itemId = b.selectedInventoryItemId
    if (!itemId) return
    void b.useOrEquipInventoryItem(itemId)
  })
  b.client.listenUI('oa:ui:inventoryDrop', () => {
    if (b.selectedInventoryItemId) {
      void b.dropInventoryItemToGround(b.selectedInventoryItemId)
    }
  })
  b.client.listenUI('oa:ui:lootTakeAll', () => {
    void b.lootCurrentContainer('take-all')
  })
  b.client.listenUI('oa:ui:lootScroll', (delta: unknown) => {
    const step = typeof delta === 'number' ? delta : 1
    b.lootScrollRow = Math.max(0, b.lootScrollRow + step)
    b.scheduleSync(0)
  })
  b.client.listenUI('oa:ui:barterScroll', (delta: unknown) => {
    const step = typeof delta === 'number' ? delta : 1
    b.barterScrollRow = Math.max(0, b.barterScrollRow + step)
    b.scheduleSync(0)
  })
  b.client.listenUI('oa:ui:barterAccept', () => {
    const selId = b.selectedInventoryItemId
    if (selId) {
      if (b.activeRetailMerchant) {
        void b.barterRetailMerchant('sell', selId)
        return
      }
      const sell = b.latestMerchant?.sellOffers?.find(o => o.itemId === selId)
      if (sell && b.client.sellMerchant) {
        void b.client.sellMerchant(sell.offerId)
        return
      }
    }
    b.pushLog('Select an item in your backpack or click a merchant item to trade.')
  })

  // Logbook Events
  b.client.listenUI('oa:ui:bookTab', (tabName: unknown) => {
    if (typeof tabName === 'string') {
      b.selectedBookTab = tabName
      b.bookPageIndex = 0
      b.scheduleSync(0)
    }
  })
  b.client.listenUI('oa:ui:bookPage', (delta: unknown) => {
    const step = typeof delta === 'number' ? delta : 1
    b.bookPageIndex = Math.max(0, b.bookPageIndex + step)
    b.scheduleSync(0)
  })

  // Spells & Schematics Events
  b.client.listenUI('oa:ui:collegeSelect', (collegeName: unknown) => {
    if (typeof collegeName === 'string') {
      b.selectedCollege = COLLEGE_ID_MAP[collegeName] ?? collegeName.toLowerCase()
      b.scheduleSync(0)
    }
  })
  b.client.listenUI('oa:ui:spellClick', (collegeName: unknown, rankIndex: unknown) => {
    if (b.inspectedCompanionName !== null) return
    const collegeId =
      typeof collegeName === 'string'
        ? (COLLEGE_ID_MAP[collegeName] ?? collegeName.toLowerCase())
        : b.selectedCollege
    const rank = typeof rankIndex === 'number' ? rankIndex : 1
    const spells = ArcanumHudController.catalogs.spells.filter(s => s.college === collegeId)
    const spell = spells[rank - 1]
    if (!spell) return
    const known = new Set(b.controller.viewModel.snapshot?.actor.knownSpells ?? [])
    if (isSpellKnownInSet(known, spell)) {
      void b.castSpellOnWorldTarget(spell.spellId)
    } else {
      void b.learnSpell(spell.spellId)
    }
  })
  b.client.listenUI('oa:ui:schemaDiscipline', (name: unknown, type: unknown) => {
    if (typeof name === 'string') {
      b.selectedDiscipline = DISCIPLINE_ID_MAP[name] ?? name.toLowerCase()
      const schemaWidget = b.client.guiManager.findWidget('schemaWin') as { currentDiscipline?: string } | undefined
      if (schemaWidget) schemaWidget.currentDiscipline = name
    }
    if (type === 'learned' || type === 'found') {
      b.selectedSchematicType = type
    }
    b.schematicPageIndex = 0
    b.scheduleSync(0)
  })
  b.client.listenUI('oa:ui:schemaStep', (delta: unknown) => {
    const list = b.currentDisciplineSchematics()
    if (list.length === 0) return
    const step = typeof delta === 'number' ? delta : 1
    b.schematicPageIndex = (b.schematicPageIndex + step + list.length) % list.length
    b.scheduleSync(0)
  })
  b.client.listenUI('oa:ui:schemaCraft', () => {
    const list = b.currentDisciplineSchematics()
    const current = list[b.schematicPageIndex]
    if (current) void b.craftRetailOrBetaSchematic(current.id)
  })

  // Map Events
  b.client.listenUI('oa:ui:mapSetZoomMode', (mode: unknown) => {
    if (mode === 'zoomed' || mode === 'whole') {
      b.mapViewMode = 'world'
      b.mapZoomMode = mode
      b.scheduleSync(0)
    }
  })
  b.client.listenUI('oa:ui:mapTravel', () => {
    const dest = b.selectedDestinationId ?? b.controller.viewModel.snapshot?.overland.availableLocations[0]?.id
    if (dest) void b.travelToOverlandArea(dest)
  })
  b.client.listenUI('oa:ui:mapToggleLocal', () => {
    if (b.client.townmapState?.view) {
      b.closeAllModalWindows()
      b.callbacks.toggleTownmap()
      return
    }
    b.mapViewMode = b.mapViewMode === 'local' ? 'world' : 'local'
    b.recordCurrentLocalSector()
    b.scheduleSync(0)
  })
  b.client.listenUI('oa:ui:writtenPage', (delta: unknown) => {
    const step = typeof delta === 'number' ? delta : 1
    const maxPage = Math.max(0, b.activeWrittenDoc.pages.length - 1)
    b.writtenPageIndex = Math.min(maxPage, Math.max(0, b.writtenPageIndex + step))
    b.scheduleSync(0)
  })
  b.client.listenUI('oa:ui:writtenBookmark', () => {
    b.writtenBookmarked = !b.writtenBookmarked
    b.client.guiManager
      .findWidget('writtenWin.bookmarkBtn')
      ?.setSprite(b.writtenBookmarked ? 'unbookmarkbutt' : 'bookmarkbutt')
    b.scheduleSync(0)
  })
}

export async function applyHeroAutoLevelScheme(b: AuthoritativeGuiBridge, 
  schemeIdOrQuery?: string,
  options?: { readonly grantXp?: number; readonly cycleNext?: boolean },
): Promise<{
  ok: boolean
  schemeId: string
  schemeName: string
  level: number
  spentPoints: number
  remainingPoints: number
  error?: string
}> {
  if (typeof options?.grantXp === 'number' && Number.isFinite(options.grantXp) && options.grantXp > 0) {
    await b.dispatchGameplay('adjust-gold', { delta: 0, xpDelta: Math.trunc(options.grantXp) })
  }
  // If the selected pre-generated hero carries an explicit `.mpc` `autoLevelSteps` build order
  // (e.g. `["Bow 4", "picklock 4", "dx 9", "mechanical 1", ...]`), allocate available CP directly along those steps!
  const mpcSteps = b.heroIdentity.autoLevelSteps
  if (!schemeIdOrQuery && !options?.cycleNext && Array.isArray(mpcSteps) && mpcSteps.length > 0) {
    const ATTR_MAP: Readonly<Record<string, string>> = {
      st: 'strength',
      dx: 'dexterity',
      cn: 'constitution',
      be: 'beauty',
      in: 'intelligence',
      pe: 'perception',
      wp: 'willpower',
      ch: 'charisma',
    }
    const SKILL_MAP: Readonly<Record<string, string>> = {
      bow: 'bow',
      dodge: 'dodge',
      melee: 'melee',
      throwing: 'throwing',
      backstab: 'backstab',
      pickpocket: 'pick-pocket',
      prowling: 'prowling',
      spottrap: 'spot-trap',
      gambling: 'gambling',
      haggle: 'haggle',
      heal: 'heal',
      persuasion: 'persuasion',
      repair: 'repair',
      firearms: 'firearms',
      picklock: 'pick-locks',
      disarmtrap: 'disarm-traps',
    }
    const TECH_MAP: Readonly<Record<string, string>> = {
      herbology: 'herbology',
      chemistry: 'chemistry',
      electric: 'electric',
      explosives: 'explosives',
      gun_smithy: 'gun-smithy',
      mechanical: 'mechanical',
      smithy: 'smithy',
      therapeutics: 'therapeutics',
    }
    let mpcSpent = 0
    for (const rawStep of mpcSteps) {
      const curPts = b.controller.viewModel.snapshot?.actor.unspentPoints ?? 0
      if (curPts <= 0) break
      const m = /^([a-z_]+)\s+(\d+)$/i.exec(rawStep.trim())
      if (!m) continue
      const key = m[1]!.toLowerCase()
      const targetVal = Number(m[2])
      if (ATTR_MAP[key]) {
        const attrId = ATTR_MAP[key]!
        const curVal =
          (b.controller.viewModel.snapshot?.actor.attributes as Record<string, number> | undefined)?.[attrId] ?? 8
        if (curVal < targetVal) {
          await b.allocateAttribute(attrId as Parameters<AuthoritativeGuiBridge['allocateAttribute']>[0], 1)
          mpcSpent++
        }
      } else if (SKILL_MAP[key]) {
        const skId = SKILL_MAP[key]!
        const curQ =
          ((b.controller.viewModel.snapshot?.actor.skills as Record<string, { ranks?: number }> | undefined)?.[skId]
            ?.ranks ?? 0) * 4
        if (curQ < targetVal) {
          await b.allocateSkill(skId as Parameters<AuthoritativeGuiBridge['allocateSkill']>[0], 1)
          mpcSpent++
        }
      } else if (TECH_MAP[key]) {
        const discId = TECH_MAP[key]!
        const resTech = await b.learnTechDiscipline(discId)
        if (resTech.ok) mpcSpent++
      }
    }
    if (mpcSpent > 0) {
      const snapNow = b.controller.viewModel.snapshot
      const remNow = snapNow?.actor.unspentPoints ?? 0
      const lvNow = snapNow?.actor.level ?? 1
      b.pushLog(
        `Pregen Build [${b.heroIdentity.name}] allocated ${mpcSpent} CP (Level ${lvNow}, ${remNow} CP remaining)!`,
      )
      b.scheduleSync(0)
      return {
        ok: true,
        schemeId: 'pregen-mpc',
        schemeName: `${b.heroIdentity.name} (.mpc)`,
        level: lvNow,
        spentPoints: mpcSpent,
        remainingPoints: remNow,
      }
    }
  }

  const schemes = ArcanumHudController.catalogs.autoLevelSchemes
  let chosen = schemes.find(s => s.id === b.selectedSchemeId) ?? schemes[0]!
  if (options?.cycleNext) {
    const curIdx = Math.max(
      0,
      schemes.findIndex(s => s.id === b.selectedSchemeId),
    )
    chosen = schemes[(curIdx + 1) % schemes.length]!
  } else if (schemeIdOrQuery && schemeIdOrQuery.trim()) {
    const q = schemeIdOrQuery.trim().toLowerCase()
    const hit = schemes.find(
      s => s.id.toLowerCase() === q || s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q),
    )
    if (!hit) {
      return {
        ok: false,
        schemeId: b.selectedSchemeId,
        schemeName: chosen.name,
        level: b.controller.viewModel.snapshot?.actor.level ?? 1,
        spentPoints: 0,
        remainingPoints: b.controller.viewModel.snapshot?.actor.unspentPoints ?? 0,
        error: `Unknown Auto-Level Scheme "${schemeIdOrQuery}"`,
      }
    }
    chosen = hit
  }
  b.selectedSchemeId = chosen.id
  const res = (await b.dispatchGameplay('auto-level', { schemeId: chosen.id })) as {
    spent?: number
    remainingPoints?: number
  } | null
  const snap = b.controller.viewModel.snapshot
  const spent = res?.spent ?? 0
  const remaining = res?.remainingPoints ?? snap?.actor.unspentPoints ?? 0
  const lv = snap?.actor.level ?? 1
  b.pushLog(
    spent > 0
      ? `Auto-Level Scheme [${chosen.name}] allocated ${spent} CP (Level ${lv}, ${remaining} CP remaining)!`
      : `Selected Auto-Level Scheme: ${chosen.name} (Level ${lv}, ${remaining} CP available).`,
  )
  b.scheduleSync(0)
  return {
    ok: true,
    schemeId: chosen.id,
    schemeName: chosen.name,
    level: lv,
    spentPoints: spent,
    remainingPoints: remaining,
  }
}

export function syncDayNightLighting(b: AuthoritativeGuiBridge, snap: GameplaySnapshot | null): void {
  if (snap?.actor) {
    const str = Math.max(1, snap.actor.attributes?.strength ?? 8)
    const maxCarry = Math.max(100, str * 250)
    const carriedWeight = b
      .getUnifiedInventoryItems()
      .reduce((sum, item) => sum + Math.max(0, item.weight ?? 0) * Math.max(1, item.quantity ?? 1), 0)
    const prowlTraining = snap.actor.skills?.prowling?.training ?? 'none'
    ;(
      b.client as unknown as {
        setBetaLocomotionContext?: (ctx: {
          prowling?: boolean
          prowlTraining?: 'none' | 'apprentice' | 'expert' | 'master'
          dexterity?: number
          strength?: number
          carriedWeight?: number
          maxCarry?: number
          race?: string
        }) => void
      }
    ).setBetaLocomotionContext?.({
      prowling: Boolean(snap.actor.prowling),
      prowlTraining,
      dexterity: b.getEffectiveAttribute('dexterity'),
      strength: b.getEffectiveAttribute('strength'),
      carriedWeight,
      maxCarry,
      race: snap.actor.race ?? b.heroIdentity?.race ?? 'Human',
    })
  }
  if (typeof document === 'undefined') return
  const canvas = document.getElementById('render2d')
  const hostParent = canvas?.parentElement
  if (!hostParent) return
  let layer = hostParent.querySelector<HTMLElement>('[data-oa-daynight-lighting="true"]')
  if (!layer) {
    layer = document.createElement('div')
    layer.setAttribute('data-oa-daynight-lighting', 'true')
    layer.className = 'oa-daynight-lighting'
    hostParent.appendChild(layer)
  }
  const hour = snap?.worldClock.hour ?? 10
  const minute = snap?.worldClock.minute ?? 0
  const day = snap?.worldClock.day ?? 1
  const mapId = String((b.client as unknown as { map?: { id?: string } }).map?.id ?? '')
  const isUnderground =
    mapId !== '' &&
    mapId !== 'Arcanum1-024-fixed' &&
    /mine|cave|crypt|dungeon|sewer|clan|temple|void|dredge|pit/i.test(mapId)
  const phase: 'dawn' | 'day' | 'dusk' | 'night' | 'dungeon' = isUnderground
    ? 'dungeon'
    : hour >= 5 && hour < 7
      ? 'dawn'
      : hour >= 7 && hour < 18
        ? 'day'
        : hour >= 18 && hour < 20
          ? 'dusk'
          : 'night'
  if (layer.getAttribute('data-daynight-phase') !== phase) {
    layer.setAttribute('data-daynight-phase', phase)
    b.syncAreaSoundScheme()
  }
  const hourStr = String(hour)
  if (layer.getAttribute('data-clock-hour') !== hourStr) {
    layer.setAttribute('data-clock-hour', hourStr)
    syncWorldNpcDayNightSchedules(b, hour, isUnderground)
  }
  const hasTorchItem = b.getUnifiedInventoryItems().some(item => /torch|lantern|lamp/i.test(item.label))
  const torchActive = (b.torchLit || hasTorchItem) && (phase === 'night' || phase === 'dusk' || phase === 'dungeon')
  const torchAttr = torchActive ? 'true' : 'false'
  if (layer.getAttribute('data-torch-active') !== torchAttr) {
    layer.setAttribute('data-torch-active', torchAttr)
  }

  let weatherLayer = hostParent.querySelector<HTMLElement>('[data-oa-weather-layer="true"]')
  if (!weatherLayer) {
    weatherLayer = document.createElement('div')
    weatherLayer.setAttribute('data-oa-weather-layer', 'true')
    weatherLayer.className = 'oa-weather-layer'
    hostParent.appendChild(weatherLayer)
  }
  // Natural outdoor weather progression across 4-hour blocks when not explicitly overridden
  const weatherSlot = ((day - 1) * 6 + Math.floor(hour / 4)) % 12
  const autoWeather: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog' = isUnderground
    ? 'clear'
    : weatherSlot === 2
      ? 'fog'
      : weatherSlot === 5
        ? 'overcast'
        : weatherSlot === 8
          ? 'rain'
          : weatherSlot === 11
            ? 'overcast'
            : 'clear'
  const weather = b.currentWeather !== 'clear' ? b.currentWeather : autoWeather
  if (weatherLayer.getAttribute('data-weather') !== weather) {
    weatherLayer.setAttribute('data-weather', weather)
  }

  // Drive BOTH the native WebGPU dual-ambient LightLayer (retail Lighting Default.mes RGB +
  // hourly street lamps/torches) AND the Weather & Atmosphere GPU shader overlay.
  try {
    const sceneAny = (
      b.client as unknown as {
        scene?: {
          pixi?: { screen?: { width: number; height: number } }
          renderer?: { viewport?: { toScreen?: (x: number, y: number) => { x: number; y: number } } }
          syncWorldClockLighting?: (opts: {
            hour: number
            minute: number
            weather?: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog'
            isUnderground?: boolean
            torchActive?: boolean
          }) => void
          ensureWeatherOverlay?: () => {
            configure: (opts: {
              phase: 'dawn' | 'day' | 'dusk' | 'night' | 'dungeon'
              weather: 'clear' | 'overcast' | 'rain' | 'storm' | 'fog'
              torchActive: boolean
              screenWidth: number
              screenHeight: number
              heroScreenX?: number
              heroScreenY?: number
              tiltShiftStrength?: number
              interferenceSigned?: number
            }) => void
          } | null
        }
        player?: { base?: { location?: { x?: number; y?: number } } }
      }
    ).scene
    sceneAny?.syncWorldClockLighting?.({
      hour,
      minute,
      weather,
      isUnderground,
      torchActive,
    })
    const hasSceneLightLayer = Boolean(
      (sceneAny as { getDynamicLightingDiagnostics?: () => { active?: boolean } } | undefined)
        ?.getDynamicLightingDiagnostics?.()?.active,
    )
    const overlay = sceneAny?.ensureWeatherOverlay?.()
    if (overlay) {
      const scrW = sceneAny?.pixi?.screen?.width ?? window.innerWidth
      const scrH = sceneAny?.pixi?.screen?.height ?? window.innerHeight
      const loc = (b.client as unknown as { player?: { base?: { location?: { x?: number; y?: number } } } }).player
        ?.base?.location
      let heroScreenX = scrW * 0.5
      let heroScreenY = scrH * 0.5
      if (loc && sceneAny?.renderer?.viewport?.toScreen) {
        const pt = sceneAny.renderer.viewport.toScreen(((loc.x ?? 0) - (loc.y ?? 0)) * 40, ((loc.x ?? 0) + (loc.y ?? 0)) * 20 - 24)
        if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) {
          heroScreenX = pt.x
          heroScreenY = pt.y
        }
      }
      // When Scene.lightLayer owns retail day/night ambient + point lights, pass phase='day'
      // (zero fullscreen dark veil) to WeatherAtmosphereOverlay so it renders ONLY weather
      // particles (rain/storm/fog) without double-darkening the world or tinting street lamps!
      const pres = b.getEffectiveClientPresentation()
      const heroApt = b.controller.viewModel.snapshot?.actor.aptitude ?? 0
      ;(sceneAny as { setHeroAptitude?: (apt: number) => void } | undefined)?.setHeroAptitude?.(heroApt)
      const interferenceSigned =
        pres.steampunkParticles && Math.abs(heroApt) >= 60 ? (heroApt > 0 ? heroApt / 100 : heroApt / 100) : 0
      overlay.configure({
        phase: hasSceneLightLayer ? 'day' : phase,
        weather,
        torchActive: hasSceneLightLayer ? false : torchActive,
        screenWidth: scrW,
        screenHeight: scrH,
        heroScreenX,
        heroScreenY,
        tiltShiftStrength: pres.tiltShiftDof ? 0.34 : 0,
        interferenceSigned,
      })
      // Keep DOM layers invisible while preserving data-* attributes for telemetry/tests
      layer.style.opacity = '0'
      weatherLayer.style.opacity = '0'
    }
  } catch {
    // Fallback gracefully to DOM lighting layers in headless tests
  }
}

function extractStandpointTile(raw: unknown): readonly [number, number] | null {
  if (!raw || typeof raw !== 'object') return null
  const sp = raw as {
    location?: { x?: number; y?: number }
    x?: number
    y?: number
  }
  const x = sp.location?.x ?? sp.x
  const y = sp.location?.y ?? sp.y
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null
  if (x <= 0 && y <= 0) return null
  return [Math.round(x), Math.round(y)]
}

/**
 * Applies `.oamod` `npc.standpointDay` (07:00..20:59) and `npc.standpointNight` (21:00..06:59)
 * schedules to unengaged, living, non-follower map NPCs, and flags nocturnal bed-standpoint
 * sleepers (`__oaSleepingAtNight`) for reduced stealth/pickpocket perception.
 */
export function syncWorldNpcDayNightSchedules(
  b: AuthoritativeGuiBridge,
  hour: number,
  isUnderground: boolean,
): void {
  if (isUnderground || b.inCombatMusicActive || b.controller.viewModel.snapshot?.combat.active) return
  const clientAny = b.client as unknown as {
    map?: { isTileBlocked?: (x: number, y: number) => boolean }
    world?: { entityManager?: { entities?: Map<string, unknown> } }
    scene?: { sortIsoEntities?: () => void }
  }
  const entities = clientAny.world?.entityManager?.entities
  if (!entities || typeof entities.values !== 'function') return
  const isNight = hour >= 21 || hour < 7
  const followers = new Set<unknown>(b.recruitedFollowerEntities.values())
  for (const rawEnt of entities.values()) {
    const rec = rawEnt as Record<string, unknown>
    if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
    if (followers.has(rec)) continue
    const base = rec.base as
      | {
          type?: string
          location?: { x?: number; y?: number }
          health?: { damage?: number }
          flags?: { has?: (f: string) => boolean }
        }
      | undefined
    if (!base || base.type !== 'Npc' || !base.location) continue
    if (base.flags?.has?.('Off') || base.flags?.has?.('Destroyed') || (base.health?.damage ?? 0) >= 1000) continue
    const critter = rec.critter as { deathTime?: number } | undefined
    if ((critter?.deathTime ?? 0) > 0) continue
    const disp = b.resolveEntityDisplayName(rec)
    if (b.recruitedNpcNames.has(disp)) continue
    const npcMeta = rec.npc as { standpointDay?: unknown; standpointNight?: unknown } | undefined
    const dayTile = extractStandpointTile(npcMeta?.standpointDay)
    const nightTile = extractStandpointTile(npcMeta?.standpointNight)
    if (!dayTile && !nightTile) continue
    const hasDistinctNight =
      Boolean(dayTile && nightTile) && (dayTile![0] !== nightTile![0] || dayTile![1] !== nightTile![1])
    rec.__oaSleepingAtNight = Boolean(isNight && hasDistinctNight)
    const targetTile = isNight ? (nightTile ?? dayTile) : (dayTile ?? nightTile)
    if (!targetTile) continue
    const curX = Math.round(base.location.x ?? 0)
    const curY = Math.round(base.location.y ?? 0)
    if ((curX === targetTile[0] && curY === targetTile[1]) || Math.hypot(targetTile[0] - curX, targetTile[1] - curY) > 64) {
      continue
    }
    if (clientAny.map?.isTileBlocked?.(targetTile[0], targetTile[1])) continue
    base.location.x = targetTile[0]
    base.location.y = targetTile[1]
    const iso = (
      rec.visual as
        | { classes?: { current?: { sprite?: { iso?: { position?: { set?: (x: number, y: number) => void } } } } } }
        | undefined
    )?.classes?.current?.sprite?.iso
    iso?.position?.set?.((targetTile[0] - targetTile[1]) * 40, (targetTile[0] + targetTile[1]) * 20)
  }
  clientAny.scene?.sortIsoEntities?.()
}

export function syncWindowChrome(b: AuthoritativeGuiBridge, mgr: GameClient['guiManager']): void {
  if (typeof document === 'undefined') return
  const guiRoot = document.querySelector('#gui page') ?? document.getElementById('gui')
  if (!guiRoot) return

  let chromeEl = guiRoot.querySelector<HTMLElement>('[data-oa-window-chrome="true"]')
  const win = b.activeWindow

  let sizeMode: '400' | '600' | null = null
  let title = ''
  let portholeSpec: { readonly left: number; readonly top: number; readonly bezelSprite: string } | null = null
  if (win === 'character' || win === 'spells') {
    sizeMode = '400'
    portholeSpec = { left: 12, top: 10, bezelSprite: 'charpcc' }
    const baseSheetTitle =
      b.selectedCharMainTab === 'spellsTab'
        ? t('win.magickalColleges')
        : b.selectedCharMainTab === 'disciplinesTab'
          ? t('win.techDisciplines')
          : t('win.characterSheet')
    title = b.inspectedCompanionName ? `${b.inspectedCompanionName} — ${baseSheetTitle}` : baseSheetTitle
  } else if (win === 'inventory') {
    sizeMode = '400'
    portholeSpec = { left: 11, top: 9, bezelSprite: 'lnspapr' }
    title = b.inspectedCompanionName
      ? `${b.inspectedCompanionName} — ${t('win.inventoryGear')}`
      : t('win.inventory')
  } else if (win === 'loot') {
    sizeMode = '400'
    portholeSpec = { left: 16, top: 17, bezelSprite: 'lnsloot' }
    title = t('win.container')
  } else if (win === 'merchant') {
    sizeMode = '400'
    portholeSpec = { left: 16, top: 17, bezelSprite: 'lnsbart' }
    title = t('win.merchantBarter')
  } else if (win === 'records') {
    sizeMode = '400'
    portholeSpec = { left: 25, top: 24, bezelSprite: 'pcwincvr' }
    title = t('win.logbook')
  } else if (win === 'schematics') {
    sizeMode = '400'
    portholeSpec = { left: 50, top: 26, bezelSprite: 'schmpclens' }
    title = t('win.schematics')
  } else if (win === 'overland') {
    sizeMode = '400'
    portholeSpec = { left: 25, top: 24, bezelSprite: 'pcwincvr' }
    title = b.mapViewMode === 'local' ? t('win.localTownMap') : t('win.worldMap')
  } else if (win === 'written') {
    sizeMode = '400'
    portholeSpec = { left: 25, top: 24, bezelSprite: 'pcwincvr' }
    const rawTitle = b.activeWrittenDoc.title || t('win.writtenDocument')
    const baseTitle = (rawTitle.split(/\s*[—–]\s*/)[0] ?? rawTitle).trim()
    title = baseTitle.length <= 30 ? baseTitle : `${baseTitle.slice(0, 27).replace(/\s+\S*$/, '')}…`
  } else if (win === 'options') {
    sizeMode = '600'
    title = t('win.gameOptions')
  } else if (win === 'saves') {
    sizeMode = '600'
    portholeSpec = null
    title = b.saveLoadMode === 'load' ? t('win.loadGame') : t('win.saveGame')
  } else if (win === 'party') {
    sizeMode = '600'
    title = t('win.coopParty')
  } else if (win === 'audio') {
    sizeMode = '600'
    title = t('win.audioMixer')
  } else if (win === 'pause') {
    sizeMode = '600'
    title = ''
  }

  const hadPorthole = b.activePortholeSpec !== null
  b.activePortholeSpec = portholeSpec

  if (!sizeMode) {
    if (chromeEl) {
      chromeEl.style.display = 'none'
    }
    return
  }

  if (!chromeEl) {
    chromeEl = document.createElement('div')
    chromeEl.setAttribute('data-oa-window-chrome', 'true')
    chromeEl.innerHTML = `
      <div class="oa-window-bezel">
        <span class="oa-window-rivet oa-window-rivet--tl"></span>
        <span class="oa-window-rivet oa-window-rivet--tr"></span>
        <span class="oa-window-rivet oa-window-rivet--ml"></span>
        <span class="oa-window-rivet oa-window-rivet--mr"></span>
        <span class="oa-window-rivet oa-window-rivet--bl"></span>
        <span class="oa-window-rivet oa-window-rivet--br"></span>
      </div>
      <div class="oa-porthole-viewport" data-oa-porthole="true" style="display:none">
        <canvas class="oa-porthole-canvas" width="178" height="178"></canvas>
        <div class="oa-porthole-bezel" data-oa-porthole-bezel="true"></div>
      </div>
      <div class="oa-window-crown" data-oa-window-crown="true">
        <div class="oa-window-crown-title" data-oa-window-title="true"></div>
        <button type="button" class="oa-window-close-btn" data-oa-window-close="true" title="Close Window (Esc)" aria-label="Close Window"></button>
      </div>`
    chromeEl.querySelector<HTMLButtonElement>('[data-oa-window-close="true"]')?.addEventListener('click', e => {
      e.stopPropagation()
      b.closeAllModalWindows()
    })
    b.portholeCanvas = chromeEl.querySelector<HTMLCanvasElement>('.oa-porthole-canvas')
    b.portholeCtx = b.portholeCanvas?.getContext('2d', { alpha: false }) ?? null
    if (b.portholeCtx) {
      b.portholeCtx.imageSmoothingEnabled = false
    }
    guiRoot.appendChild(chromeEl)
  }

  chromeEl.className = `oa-modal-window-chrome oa-modal-window-chrome--${sizeMode}`
  chromeEl.style.display = 'block'

  const topBarUrl = sizeMode === '400' ? (mgr.getSprite('charcreatetopbar')?.url ?? null) : null
  const cancelUrl = mgr.getSprite('lilcancel')?.url ?? null
  const crownSig = `${sizeMode}|${title}|${topBarUrl ?? ''}|${cancelUrl ?? ''}`
  if (chromeEl.dataset.oaChromeSig !== crownSig) {
    chromeEl.dataset.oaChromeSig = crownSig
    const crownEl = chromeEl.querySelector<HTMLElement>('[data-oa-window-crown="true"]')
    const titleEl = chromeEl.querySelector<HTMLElement>('[data-oa-window-title="true"]')
    const closeBtn = chromeEl.querySelector<HTMLButtonElement>('[data-oa-window-close="true"]')
    if (crownEl) {
      crownEl.className = `oa-window-crown${sizeMode === '400' ? ' oa-window-crown--raised' : ' oa-window-crown--inline'}`
      crownEl.style.backgroundImage = topBarUrl ? `url("${topBarUrl.replaceAll('"', '\\"')}")` : ''
    }
    if (titleEl) {
      titleEl.style.display = title ? 'flex' : 'none'
      titleEl.innerHTML = title
        ? renderBitmapTextHtml(mgr, 'morph15font', title, { color: '#f4d258', align: 'center' })
        : ''
    }
    if (closeBtn) {
      closeBtn.className = `oa-window-close-btn${cancelUrl ? ' has-sprite' : ''}`
      closeBtn.style.backgroundImage = cancelUrl ? `url("${cancelUrl.replaceAll('"', '\\"')}")` : ''
      closeBtn.innerHTML = cancelUrl ? '' : '<span class="oa-window-close-fallback" aria-hidden="true">&times;</span>'
    }
  }

  const portholeEl = chromeEl.querySelector<HTMLElement>('[data-oa-porthole="true"]')
  const portholeBezelEl = chromeEl.querySelector<HTMLElement>('[data-oa-porthole-bezel="true"]')
  if (portholeEl && portholeBezelEl) {
    if (!portholeSpec) {
      portholeEl.style.display = 'none'
    } else {
      portholeEl.style.display = 'block'
      portholeEl.style.left = `${portholeSpec.left}px`
      portholeEl.style.top = `${portholeSpec.top}px`
      const bezelUrl = mgr.getSprite(portholeSpec.bezelSprite)?.url ?? null
      const bezelSig = `${portholeSpec.bezelSprite}|${bezelUrl ?? ''}`
      if (portholeBezelEl.dataset.oaBezelSig !== bezelSig) {
        portholeBezelEl.dataset.oaBezelSig = bezelSig
        portholeBezelEl.className = `oa-porthole-bezel${bezelUrl ? '' : ' is-fallback'}`
        portholeBezelEl.style.backgroundImage = bezelUrl ? `url("${bezelUrl.replaceAll('"', '\\"')}")` : ''
      }
      if (!hadPorthole) {
        b.client.requestImmediatePostRender?.(true)
      }
    }
  }
}

export function drawPortholeFrame(b: AuthoritativeGuiBridge, info: PortholeFrameInfo): void {
  if (b.disposed || !b.activePortholeSpec) return
  const dstCanvas = b.portholeCanvas
  const ctx = b.portholeCtx
  const srcCanvas = info.canvas
  if (!dstCanvas || !ctx || !srcCanvas || srcCanvas.width <= 0 || srcCanvas.height <= 0) return

  // Original Arcanum.exe ui_pclens (0x00550da0 / 0x00551080) captures a 178x178
  // world-pixel viewport centered on the PC (shifted 48px above ground contact so
  // the full character body + selection ring + surrounding room/actors fit inside)
  // and blits it into the 89x89 circular porthole beneath the brass lens mask.
  const dpr = Math.max(1, Math.min(2, info.resolution || 1))
  const targetSize = Math.round(178 * dpr)
  if (dstCanvas.width !== targetSize || dstCanvas.height !== targetSize) {
    dstCanvas.width = targetSize
    dstCanvas.height = targetSize
    ctx.imageSmoothingEnabled = false
  }

  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, targetSize, targetSize)

  const zoom = info.zoom > 0 ? info.zoom : 1
  const cropScreenSize = 178 * zoom
  const halfCrop = cropScreenSize * 0.5
  const centerX = info.hasPlayer ? info.playerScreenX : info.screenWidth * 0.5
  const centerY = info.hasPlayer ? info.playerScreenY - 48 * zoom : info.screenHeight * 0.5

  const res = info.resolution || 1
  const srcLeft = Math.round((centerX - halfCrop) * res)
  const srcTop = Math.round((centerY - halfCrop) * res)
  const srcSpan = Math.max(1, Math.round(cropScreenSize * res))

  const clampLeft = Math.max(0, srcLeft)
  const clampTop = Math.max(0, srcTop)
  const clampRight = Math.min(srcCanvas.width, srcLeft + srcSpan)
  const clampBottom = Math.min(srcCanvas.height, srcTop + srcSpan)
  const clampW = clampRight - clampLeft
  const clampH = clampBottom - clampTop
  if (clampW <= 0 || clampH <= 0) return

  const scale = targetSize / srcSpan
  const dstX = Math.round((clampLeft - srcLeft) * scale)
  const dstY = Math.round((clampTop - srcTop) * scale)
  const dstW = Math.max(1, Math.round(clampW * scale))
  const dstH = Math.max(1, Math.round(clampH * scale))

  ctx.drawImage(srcCanvas, clampLeft, clampTop, clampW, clampH, dstX, dstY, dstW, dstH)
}

export function syncTopBar(b: AuthoritativeGuiBridge, 
  mgr: GameClient['guiManager'],
  vm: ReturnType<ArcanumHudController['viewModel']['valueOf']> extends never
    ? never
    : ArcanumHudController['viewModel'],
  snap: GameplaySnapshot | null,
): void {
  const topWin = mgr.findWidget('topWin')
  if (!(topWin?.element instanceof HTMLElement)) return
  topWin.element.setAttribute('data-arcanum-top-bar', 'true')
  const isFullScreenMenu =
    b.activeWindow === 'pause' || b.activeWindow === 'options' || b.activeWindow === 'saves'
  topWin.element.style.visibility = isFullScreenMenu ? 'hidden' : ''
  b.syncTopBarActiveButtons()

  mgr.findWidget('topWin.fatePoints')?.setValue(String(snap?.actor.fatePoints ?? 0).padStart(2, '0'))
  const hour = snap?.worldClock.hour ?? 10
  const minute = snap?.worldClock.minute ?? 0
  const timePercent = Math.round(((hour * 60 + minute) / 1440) * 100)
  const timeGauge = mgr.findWidget('topWin.timeGauge')
  timeGauge?.setValue(timePercent)
  if (timeGauge?.element instanceof HTMLElement) {
    timeGauge.element.setAttribute('data-arcanum-clock', 'true')
    timeGauge.element.title = `${vm.clockText} · ${vm.daylightLabel}`
  }

  // Middle 5 Maintained-Spell Sockets (`[280, 2]`, 235x35, 50px pitch):
  // Retail Arcanum.exe renders `splslt1..5` (32x32 at [281+i*50, 3]) for open slots (i < floor(IN / 4))
  // and `spplugged1..5` (35x35 at [280+i*50, 2]) for plugged wood covers (i >= floor(IN / 4)).
  const plugHost = ensureOverlayHost(topWin, 'followers-and-maintained', {
    left: 280,
    top: 2,
    width: 235,
    height: 35,
  })
  if (plugHost) {
    const maintained = snap?.actor.maintainedSpells ?? []
    if (b.summonedAllies.length > 0) {
      const activeMaintIds = new Set(maintained.map(m => Number(m.spellId)))
      let removedAnySummon = false
      for (let si = b.summonedAllies.length - 1; si >= 0; si--) {
        const ally = b.summonedAllies[si]!
        if (typeof ally.spellId === 'number' && !activeMaintIds.has(ally.spellId)) {
          b.summonedAllies.splice(si, 1)
          removedAnySummon = true
        }
      }
      if (removedAnySummon) {
        syncSummonedAllySprites(b)
      }
    }
    const intel = snap?.actor.attributes.intelligence ?? 8
    const openSlots = Math.min(5, Math.max(0, Math.floor(intel / 4)))
    plugHost.style.pointerEvents = maintained.length > 0 ? 'auto' : 'none'
    const slotNodes: string[] = []
    for (let idx = 0; idx < 5; idx++) {
      if (idx < openSlots) {
        const openBg = mgr.getSprite(`splslt${idx + 1}`)?.url ?? null
        const m = maintained[idx]
        const sp = m
          ? ArcanumHudController.catalogs.spells.find(s => String(s.spellId) === String(m.spellId))
          : undefined
        const collegeSpells = sp ? ArcanumHudController.catalogs.spells.filter(s => s.college === sp.college) : []
        const rank = sp ? Math.max(1, collegeSpells.findIndex(s => s.spellId === sp.spellId) + 1) : 1
        const spellIcon = sp ? b.resolveSpellIconUrl(sp.college, rank) : null
        const title = m
          ? `${sp?.name ?? `Maintained Spell #${m.spellId}`} (${m.fatiguePerTick} FT/tick) — Click to Cancel`
          : `Maintained Spell Slot ${idx + 1} (Open)`
        if (m) {
          slotNodes.push(`<button type="button" class="oa-top-plug-slot oa-top-plug-slot--open is-maintained" data-cancel-maintained="${escapeHtml(m.instanceId ?? String(m.spellId))}" style="left:${1 + idx * 50}px;top:1px;${openBg ? `background-image:url('${escapeHtml(openBg)}')` : ''}" title="${escapeHtml(title)}">
            ${spellIcon ? `<img src="${escapeHtml(spellIcon)}" alt="${escapeHtml(sp?.name ?? '')}" />` : ''}
            <span class="oa-top-maint-cancel-x" aria-hidden="true">×</span>
          </button>`)
        } else {
          slotNodes.push(
            `<div class="oa-top-plug-slot oa-top-plug-slot--open" style="left:${1 + idx * 50}px;top:1px;${openBg ? `background-image:url('${escapeHtml(openBg)}')` : ''}" title="${escapeHtml(title)}"></div>`,
          )
        }
      } else {
        const plugBg = mgr.getSprite(`spplugged${idx + 1}`)?.url ?? null
        slotNodes.push(
          `<div class="oa-top-plug-slot oa-top-plug-slot--plugged" style="left:${idx * 50}px;top:0px;${plugBg ? `background-image:url('${escapeHtml(plugBg)}')` : ''}"></div>`,
        )
      }
    }
    setOverlayHtml(plugHost, `<div class="oa-top-plug-strip">${slotNodes.join('')}</div>`, () => {
      plugHost.querySelectorAll<HTMLButtonElement>('[data-cancel-maintained]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const instId = btn.getAttribute('data-cancel-maintained')
          if (instId) void b.cancelMaintainedSpell(instId)
        }
      })
    })
  }

  // Vertical Follower Portrait Stack hanging below IntTop on the left viewport edge (`x=10, y=49`, FollowerFrame 40x49)
  const guiRoot = document.getElementById('gui')
  if (guiRoot) {
    let folHost = guiRoot.querySelector<HTMLElement>('[data-oa-follower-stack]')
    if (!folHost) {
      folHost = document.createElement('div')
      folHost.setAttribute('data-oa-follower-stack', 'true')
      folHost.className = 'oa-follower-stack'
      guiRoot.appendChild(folHost)
    }
    const frameUrl = mgr.getSprite('FollowerFrame')?.url ?? null
    const hpBarUrl = mgr.getSprite('FollowerFrameHP')?.url ?? null
    const ftBarUrl = mgr.getSprite('FollowerFrameFT')?.url ?? null
    const companions = b.latestCompanions?.companions ?? []
    // Original Arcanum 1.0.7.4 top-left portrait stack shows only followers / other party members, never the local player.
    const partyPeers = (snap?.partyActors ?? []).filter(peer => peer.actorId !== snap?.actor.actorId)
    const cards: string[] = []
    for (const comp of companions.slice(0, 5)) {
      const res = b.latestResources?.actors.find(a => a.id === comp.id)
      const hpPct =
        res && res.maxHitPoints > 0
          ? Math.min(100, Math.max(0, Math.round((res.hitPoints / res.maxHitPoints) * 100)))
          : 100
      const ftPct =
        res && res.maxFatigue > 0
          ? Math.min(100, Math.max(0, Math.round((res.fatiguePoints / res.maxFatigue) * 100)))
          : 100
      const portUrl = b.resolveNpcPortraitUrl(comp.label, 'npcvirg')
      const menuOpen = b.selectedFollowerMenuId === comp.id
      cards.push(`<div class="oa-follower-slot">
        <button type="button" class="oa-follower-card${menuOpen ? ' is-selected' : ''}" data-comp-menu="${escapeHtml(comp.id)}" style="${frameUrl ? `background-image:url('${escapeHtml(frameUrl)}')` : ''}" title="${escapeHtml(comp.label)} (${comp.order})">
          <span class="oa-follower-port-box">
            ${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="" />` : `<span class="oa-follower-initials">${escapeHtml(comp.label.slice(0, 2).toUpperCase())}</span>`}
          </span>
          <span class="oa-follower-bar oa-follower-bar--hp"><span style="width:${hpPct}%;${hpBarUrl ? `background-image:url('${escapeHtml(hpBarUrl)}')` : ''}"></span></span>
          <span class="oa-follower-bar oa-follower-bar--ft"><span style="width:${ftPct}%;${ftBarUrl ? `background-image:url('${escapeHtml(ftBarUrl)}')` : ''}"></span></span>
        </button>
        ${
          menuOpen
            ? `<div class="oa-follower-cmd-menu" data-oa-follower-menu="${escapeHtml(comp.id)}">
          <button type="button" data-fcmd="follow" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Follow</button>
          <button type="button" data-fcmd="wait" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Wait</button>
          <button type="button" data-fcmd="back-off" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Back Off</button>
          <button type="button" data-fcmd="attack" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Attack</button>
          <button type="button" data-fcmd="inventory" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Inventory</button>
          <button type="button" data-fcmd="character" data-fid="${escapeHtml(comp.id)}" data-fname="${escapeHtml(comp.label)}">Character</button>
        </div>`
            : ''
        }
      </div>`)
    }
    for (const peer of partyPeers.slice(0, Math.max(0, 6 - cards.length))) {
      const peerDead = peer.hp <= 0 || (peer as { alive?: boolean }).alive === false
      const hpPctPeer = peer.maxHp > 0 ? Math.min(100, Math.max(0, Math.round((peer.hp / peer.maxHp) * 100))) : 100
      const peerPortrait =
        peer.actorId === snap?.actor.actorId ? b.selectedPortraitBase : guiPortraitBase(peer.portraitId)
      const portUrl =
        mgr.getPortrait?.(peerPortrait)?.assetUrl ?? mgr.getSprite(`portrait${peerPortrait}`)?.url ?? null
      const menuOpen = b.selectedFollowerMenuId === peer.actorId
      cards.push(`<div class="oa-follower-slot">
        <button type="button" class="oa-follower-card${menuOpen ? ' is-selected' : ''}" data-comp-menu="${escapeHtml(peer.actorId)}" data-party-portrait="${escapeHtml(peerPortrait)}" style="${frameUrl ? `background-image:url('${escapeHtml(frameUrl)}')` : ''}${peerDead ? ';filter:grayscale(0.9) brightness(0.65)' : ''}" title="${escapeHtml(peer.displayName)} (Co-op Player${peerDead ? ' · FALLEN' : ''} · ${peer.hp}/${peer.maxHp} HP)">
          <span class="oa-follower-port-box">
            ${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="" />` : `<span class="oa-follower-initials">${escapeHtml(peer.displayName.slice(0, 2).toUpperCase())}</span>`}
          </span>
          <span class="oa-follower-bar oa-follower-bar--hp"><span style="width:${hpPctPeer}%;${hpBarUrl ? `background-image:url('${escapeHtml(hpBarUrl)}')` : ''}"></span></span>
          <span class="oa-follower-bar oa-follower-bar--ft"><span style="width:100%;${ftBarUrl ? `background-image:url('${escapeHtml(ftBarUrl)}')` : ''}"></span></span>
        </button>
        ${
          menuOpen
            ? `<div class="oa-follower-cmd-menu" data-oa-follower-menu="${escapeHtml(peer.actorId)}">
          ${peerDead ? `<button type="button" data-peer-cmd="resurrect" data-pid="${escapeHtml(peer.actorId)}" data-pname="${escapeHtml(peer.displayName)}">Resurrect</button>` : `<button type="button" data-peer-cmd="trade" data-pid="${escapeHtml(peer.actorId)}" data-pname="${escapeHtml(peer.displayName)}">Trade</button>`}
          <button type="button" data-peer-cmd="ping" data-pid="${escapeHtml(peer.actorId)}" data-pname="${escapeHtml(peer.displayName)}">Ping</button>
          <button type="button" data-peer-cmd="gift-gold" data-pid="${escapeHtml(peer.actorId)}" data-pname="${escapeHtml(peer.displayName)}">Gift 50g</button>
          <button type="button" data-peer-cmd="party" data-pid="${escapeHtml(peer.actorId)}" data-pname="${escapeHtml(peer.displayName)}">Party &amp; Chat</button>
        </div>`
            : ''
        }
      </div>`)
    }
    for (const recName of b.recruitedNpcNames) {
      if (cards.length >= 5) break
      if (companions.some(c => c.label.toLowerCase() === recName.toLowerCase())) continue
      const fid = `recruited:${recName}`
      const order = b.recruitedFollowerOrders.get(recName) ?? 'follow'
      const fStat = b.retailCombatStats.get(`follower:${recName}`)
      const fHp = fStat ? fStat.hp : 38
      const fMaxHp = fStat ? fStat.maxHp : 38
      const fHpPct = fMaxHp > 0 ? Math.min(100, Math.max(0, Math.round((fHp / fMaxHp) * 100))) : 100
      const fDowned = fHp <= 0
      const fallbackPort = recName.toLowerCase().includes('sogg')
        ? 'npcsogg'
        : recName.toLowerCase().includes('magnus')
          ? 'npcmag'
          : recName.toLowerCase().includes('chukka')
            ? 'npcchukk'
            : recName === 'Virgil'
              ? 'npcvirg'
              : 'hum1'
      const portUrl = b.resolveNpcPortraitUrl(recName, fallbackPort)
      const menuOpen = b.selectedFollowerMenuId === fid
      cards.push(`<div class="oa-follower-slot">
        <button type="button" class="oa-follower-card${fDowned ? ' is-downed' : ''}${menuOpen ? ' is-selected' : ''}" data-comp-menu="${escapeHtml(fid)}" data-follower-name="${escapeHtml(recName)}" style="${frameUrl ? `background-image:url('${escapeHtml(frameUrl)}')` : ''}" title="${escapeHtml(recName)} (${fHp}/${fMaxHp} HP · ${fDowned ? 'FALLEN' : order})">
          <span class="oa-follower-port-box">
            ${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="${escapeHtml(recName)}" />` : `<span class="oa-follower-initials">${escapeHtml(recName.slice(0, 2).toUpperCase())}</span>`}
          </span>
          <span class="oa-follower-bar oa-follower-bar--hp"><span style="width:${fHpPct}%;${hpBarUrl ? `background-image:url('${escapeHtml(hpBarUrl)}')` : ''}"></span></span>
          <span class="oa-follower-bar oa-follower-bar--ft"><span style="width:${fDowned ? 0 : 100}%;${ftBarUrl ? `background-image:url('${escapeHtml(ftBarUrl)}')` : ''}"></span></span>
        </button>
        ${
          menuOpen
            ? `<div class="oa-follower-cmd-menu" data-oa-follower-menu="${escapeHtml(fid)}">
          ${fDowned ? `<button type="button" data-fcmd="revive" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Revive</button>` : `<button type="button" data-fcmd="follow" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Follow</button><button type="button" data-fcmd="wait" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Wait</button><button type="button" data-fcmd="back-off" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Back Off</button>`}
          <button type="button" data-fcmd="inventory" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Inventory</button>
          <button type="button" data-fcmd="character" data-fid="${escapeHtml(fid)}" data-fname="${escapeHtml(recName)}">Character</button>
        </div>`
            : ''
        }
      </div>`)
    }
    for (const ally of b.summonedAllies) {
      if (cards.length >= 6) break
      const hpPct = ally.maxHp > 0 ? Math.min(100, Math.max(0, Math.round((ally.hp / ally.maxHp) * 100))) : 100
      const portUrl =
        mgr.getPortrait?.(ally.portraitSprite)?.assetUrl ??
        mgr.getSprite(`portrait${ally.portraitSprite}`)?.url ??
        null
      const menuOpen = b.selectedFollowerMenuId === ally.id
      const isTech = ally.kind === 'automaton' || ally.kind === 'arachnid'
      cards.push(`<div class="oa-follower-slot">
        <button type="button" class="oa-follower-card oa-follower-card--summon${isTech ? ' is-construct' : ''}${menuOpen ? ' is-selected' : ''}" data-comp-menu="${escapeHtml(ally.id)}" data-summon-kind="${escapeHtml(ally.kind)}" style="${frameUrl ? `background-image:url('${escapeHtml(frameUrl)}')` : ''}" title="${escapeHtml(ally.name)} (${ally.hp}/${ally.maxHp} HP · +${ally.attackDamage} dmg · ${ally.order})">
          <span class="oa-follower-port-box">
            ${portUrl ? `<img src="${escapeHtml(portUrl)}" alt="${escapeHtml(ally.name)}" />` : `<span class="oa-follower-initials">${escapeHtml(ally.name.slice(0, 2).toUpperCase())}</span>`}
            <span class="oa-summon-tag">${isTech ? '⚙' : '✦'}</span>
          </span>
          <span class="oa-follower-bar oa-follower-bar--hp"><span style="width:${hpPct}%;${hpBarUrl ? `background-image:url('${escapeHtml(hpBarUrl)}')` : ''}"></span></span>
          <span class="oa-follower-bar oa-follower-bar--ft"><span style="width:100%;${ftBarUrl ? `background-image:url('${escapeHtml(ftBarUrl)}')` : ''}"></span></span>
        </button>
        ${
          menuOpen
            ? `<div class="oa-follower-cmd-menu" data-oa-follower-menu="${escapeHtml(ally.id)}">
          <button type="button" data-fcmd="summon-follow" data-fid="${escapeHtml(ally.id)}">Follow</button>
          <button type="button" data-fcmd="summon-wait" data-fid="${escapeHtml(ally.id)}">Stand Guard</button>
          <button type="button" data-fcmd="summon-dismiss" data-fid="${escapeHtml(ally.id)}">${isTech ? 'Fold to Pack' : 'Banish'}</button>
        </div>`
            : ''
        }
      </div>`)
    }
    const collapseTab = mgr.findWidget('bottomWin.collapseTabBtn')
    if (collapseTab) {
      if (cards.length > 0 && b.activeWindow === 'none') {
        collapseTab.setSprite(b.followersCollapsed ? 'FollowerArrowUp' : 'FollowerArrowDwn')
        collapseTab.show()
      } else {
        collapseTab.hide()
      }
    }
    folHost.style.display = cards.length > 0 && !b.followersCollapsed && b.activeWindow === 'none' ? 'flex' : 'none'
    setOverlayHtml(folHost, cards.join(''), () => {
      folHost.querySelectorAll<HTMLButtonElement>('[data-comp-menu]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const id = btn.getAttribute('data-comp-menu')
          b.selectedFollowerMenuId = b.selectedFollowerMenuId === id ? null : id
          b.scheduleSync(0)
        }
      })
      folHost.querySelectorAll<HTMLButtonElement>('[data-peer-cmd]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const cmd = btn.getAttribute('data-peer-cmd')
          const pid = btn.getAttribute('data-pid') ?? ''
          const pname = btn.getAttribute('data-pname') || pid
          b.selectedFollowerMenuId = null
          if (cmd === 'resurrect' && pid) {
            void resurrectFallenPlayer(b, pid, 'spell:resurrect')
          } else if (cmd === 'trade' && pid) {
            void b
              .dispatchGameplay('trade-propose', { partnerActorId: pid })
              .then(() => {
                b.pushLog(`Opened player trade desk with ${pname}.`)
                b.openWindow('party')
              })
              .catch(() => {})
          } else if (cmd === 'party') {
            b.openWindow('party')
          } else if (cmd === 'ping') {
            b.pushLog(`Pinged co-op party member ${pname}.`)
            b.scheduleSync(0)
          } else if (cmd === 'gift-gold') {
            const curGold = b.controller.viewModel.snapshot?.actor.gold ?? 0
            if (curGold < 50) {
              b.pushLog(`Need at least 50 gold to gift ${pname} (you have ${curGold}g).`)
            } else {
              void b.dispatchGameplay('trade-gift', { partnerActorId: pid, gold: 50 }).catch(() => {})
              b.pushLog(`Transferred 50 gold directly to co-op teammate ${pname}!`)
            }
            b.scheduleSync(0)
          }
        }
      })
      folHost.querySelectorAll<HTMLButtonElement>('[data-fcmd]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const cmd = btn.getAttribute('data-fcmd')
          const fid = btn.getAttribute('data-fid')
          const fname =
            btn.getAttribute('data-fname') ?? (fid?.startsWith('recruited:') ? fid.slice('recruited:'.length) : null)
          b.selectedFollowerMenuId = null
          if (cmd === 'summon-dismiss' && fid) {
            void b.dismissSummonedAlly(fid)
          } else if ((cmd === 'summon-follow' || cmd === 'summon-wait') && fid) {
            const foundAlly = b.summonedAllies.find(a => a.id === fid)
            if (foundAlly) {
              foundAlly.order = cmd === 'summon-wait' ? 'wait' : 'follow'
              b.pushLog(`Ordered ${foundAlly.name} to ${foundAlly.order === 'wait' ? 'stand guard' : 'follow'}.`)
            }
          } else if (cmd === 'inventory') {
            b.inspectedCompanionName = fname
            b.openWindow('inventory')
          } else if (cmd === 'character') {
            b.inspectedCompanionName = fname
            b.openWindow('character')
          } else if (fid && fid.startsWith('recruited:') && cmd === 'revive') {
            const rName = fid.slice('recruited:'.length)
            const fStat = b.retailCombatStats.get(`follower:${rName}`)
            if (fStat) {
              fStat.hp = Math.max(1, Math.round(fStat.maxHp * 0.5))
            }
            const fEnt = b.recruitedFollowerEntities.get(rName)
            const fVis = (
              fEnt?.visual as
                | { classes?: { current?: { animation?: string; sprite?: { change?: (v: unknown) => Promise<void> } } } }
                | undefined
            )?.classes?.current
            if (fVis) {
              fVis.animation = 'Stand'
              void fVis.sprite?.change?.(fVis)?.catch?.(() => {})
            }
            b.pushLog(`Revived ${rName} (${fStat?.hp ?? 19}/${fStat?.maxHp ?? 38} HP)!`)
          } else if (fid && fid.startsWith('recruited:') && (cmd === 'follow' || cmd === 'wait' || cmd === 'back-off')) {
            const rName = fid.slice('recruited:'.length)
            b.recruitedFollowerOrders.set(rName, cmd)
            if (cmd === 'wait' || cmd === 'back-off') b.cancelFollowerTween(rName)
            b.pushLog(
              cmd === 'back-off'
                ? `Ordered ${rName} to back off (non-aggressive support).`
                : `Ordered ${rName} to ${cmd}.`,
            )
          } else if (fid && (cmd === 'follow' || cmd === 'wait')) {
            void b.client.orderCompanion(fid, cmd)
            b.pushLog(`Ordered follower to ${cmd}.`)
          } else if (cmd) {
            b.pushLog(`Follower command: ${cmd}.`)
          }
          b.scheduleSync(0)
        }
      })
    })
  }
}

export function syncBottomBar(b: AuthoritativeGuiBridge, 
  mgr: GameClient['guiManager'],
  vm: ArcanumHudController['viewModel'],
  snap: GameplaySnapshot | null,
): void {
  const bottomWin = mgr.findWidget('bottomWin')
  if (!(bottomWin?.element instanceof HTMLElement)) return
  bottomWin.element.setAttribute('data-arcanum-bottom-bar', 'true')

  const resActor = b.latestResources?.actors.find(a => a.id === b.client.player?.id)
  const preferBetaVitals = Boolean(
    snap &&
      (snap.actor.heroSelected ||
        snap.actor.unconscious ||
        snap.actor.level > 1 ||
        (snap.actor.autoLevelSchemeId && snap.actor.autoLevelSchemeId !== 'none') ||
        vm.healthVial.max !== (resActor?.maxHitPoints ?? vm.healthVial.max) ||
        vm.fatigueVial.current !== (resActor?.fatiguePoints ?? vm.fatigueVial.current) ||
        vm.healthVial.current !== (resActor?.hitPoints ?? vm.healthVial.current)),
  )
  const hp = preferBetaVitals ? vm.healthVial.current : (resActor?.hitPoints ?? vm.healthVial.current)
  const maxHp = preferBetaVitals ? vm.healthVial.max : (resActor?.maxHitPoints ?? vm.healthVial.max)
  const ft = preferBetaVitals ? vm.fatigueVial.current : (resActor?.fatiguePoints ?? vm.fatigueVial.current)
  const maxFt = preferBetaVitals ? vm.fatigueVial.max : (resActor?.maxFatigue ?? vm.fatigueVial.max)
  const hpPct = maxHp > 0 ? Math.min(100, Math.max(0, Math.round((hp / maxHp) * 100))) : 100
  const ftPct = maxFt > 0 ? Math.min(100, Math.max(0, Math.round((ft / maxFt) * 100))) : 100

  mgr.findWidget('bottomWin.healthBar')?.setValue(hpPct)
  mgr.findWidget('bottomWin.healthPoints')?.setValue(String(hp).padStart(3, '0'))
  mgr.findWidget('bottomWin.fatigueBar')?.setValue(ftPct)
  mgr.findWidget('bottomWin.fatiguePoints')?.setValue(String(ft).padStart(3, '0'))

  // Authentic Arcanum Unconscious / Exhaustion Banner above bottom drum when Fatigue reaches 0
  const uncHost = ensureOverlayHost(bottomWin, 'unconscious-banner', { left: 196, top: -38, width: 408, height: 32 })
  if (uncHost) {
    if (snap?.actor.unconscious) {
      uncHost.style.display = 'block'
      uncHost.style.pointerEvents = 'auto'
      setOverlayHtml(
        uncHost,
        `<div class="oa-unconscious-banner" data-unconscious="true">
          <span>💤 UNCONSCIOUS — Exhausted (0/${maxFt} FT)</span>
          <button type="button" class="oa-coop-btn" data-wake-recover="1">Recover &amp; Wake</button>
        </div>`,
        () => {
          uncHost.querySelector<HTMLButtonElement>('[data-wake-recover]')?.addEventListener('click', e => {
            e.stopPropagation()
            void b.drainRunningFatigue({ recover: true })
          })
        },
      )
    } else {
      uncHost.style.display = 'none'
      uncHost.innerHTML = ''
    }
  }

  const gold = snap?.actor.gold ?? 0
  mgr.findWidget('bottomWin.goldNumber')?.setValue(String(gold).padStart(6, '0'))
  const xp = snap?.actor.experiencePoints ?? 0
  const lv = snap?.actor.level ?? 1
  const { percent: xpPct } = arcanumXpProgress(xp, lv)
  const xpWidget = mgr.findWidget('bottomWin.xpGauge') ?? mgr.findWidget('xpGauge')
  xpWidget?.setValue(xpPct)
  if (xpWidget?.element instanceof HTMLElement) {
    xpWidget.element.style.clipPath = `inset(0 ${100 - xpPct}% 0 0)`
  }
  const litXpPips = Math.floor(xpPct / 10)
  for (let i = 0; i < 10; i++) {
    const pip = mgr.findWidget(`bottomWin.xpPipes.xp${i}`) ?? mgr.findWidget(`xp${i}`)
    if (i < litXpPips) pip?.show()
    else pip?.hide()
  }
  // Combat Button active glow & AP Bar strict turn-based visibility
  ;(mgr.findWidget('bottomWin.combatBtn') as GuiButton | undefined)?.setActiveState(vm.combatMode !== 'realtime')
  b.syncRecentSkillButtons()

  const apBar = mgr.findWidget('bottomWin.apBar')
  if (apBar) {
    if (vm.inTurnBasedCombat || vm.combatMode !== 'realtime') {
      apBar.show()
      const maxAp = vm.maxAp > 0 ? vm.maxAp : 10
      const remAp = vm.inTurnBasedCombat ? vm.remainingAp : maxAp
      for (let i = 0; i < 20; i++) {
        const pip = mgr.findWidget(`ap${i}`) ?? mgr.findWidget(`bottomWin.apBar.ap${i}`)
        if (!pip) continue
        if (i < remAp) pip.setSprite('APGreen')
        else if (i < maxAp) pip.setSprite('APRed')
        else pip.setSprite('APOrange')
      }
    } else {
      apBar.hide()
    }
  }

  // 10 Quickslots (`[197, 4]`, 406x32): clean empty brass recesses (no non-retail 1..9,0 key text!)
  const hotSlotOffsets = [0, 39, 77, 117, 155, 219, 257, 297, 335, 375]
  const hotbarHost = ensureOverlayHost(bottomWin, 'hotbar', { left: 197, top: 4, width: 406, height: 32 })
  if (hotbarHost) {
    const unifiedInv = b.getUnifiedInventoryItems()
    const hotbarHtml = hotSlotOffsets
      .map((left, idx) => {
        const entry = vm.hotbar[idx]
        const keyNum = idx === 9 ? '0' : String(idx + 1)
        const label = entry && entry.kind !== 'empty' ? entry.label : ''
        const iconUrl = entry && entry.kind !== 'empty' ? b.resolveHotbarIconUrl(entry) : null
        const scaleToFit = entry?.kind === 'item' || entry?.kind === 'schematic'
        const invMatch =
          entry?.kind === 'item' && entry.targetId
            ? (unifiedInv.find(it => it.id === entry.targetId) ??
              unifiedInv.find(it => it.label.toLowerCase() === label.toLowerCase()))
            : undefined
        const itemQty = entry?.kind === 'item' ? (invMatch?.quantity ?? 0) : 0
        const shortText = label.slice(0, 6)
        return `<button type="button" class="oa-hotslot-btn${iconUrl ? ' has-icon' : ''}${entry?.kind === 'item' && itemQty === 0 ? ' is-depleted' : ''}" data-hotbar-slot="${idx}" style="left:${left}px${entry?.kind === 'item' && itemQty === 0 ? ';opacity:0.45' : ''}" title="Quickslot ${keyNum}${label ? `: ${escapeHtml(label)}${entry?.kind === 'item' && itemQty > 1 ? ` (×${itemQty})` : ''} (Right-click to clear)` : ''}">
        ${iconUrl ? `<span class="oa-hotslot-sprite${scaleToFit ? ' is-scaled' : ''}" style="background-image:url('${escapeHtml(iconUrl)}')"></span>` : ''}
        ${entry?.kind === 'item' && itemQty > 1 ? `<span class="oa-spatial-qty">${itemQty}</span>` : ''}
        ${label ? `<span class="${iconUrl ? 'oa-sr-only' : 'oa-hotslot-label'}">${escapeHtml(iconUrl ? label : shortText)}</span>` : ''}
      </button>`
      })
      .join('')
    setOverlayHtml(hotbarHost, hotbarHtml, () => {
      hotbarHost.querySelectorAll<HTMLButtonElement>('[data-hotbar-slot]').forEach(btn => {
        const slotIdx = Number(btn.getAttribute('data-hotbar-slot') ?? '0')
        btn.onclick = e => {
          e.stopPropagation()
          void b.triggerHotbarSlot(slotIdx)
        }
        btn.oncontextmenu = e => {
          e.preventDefault()
          e.stopPropagation()
          b.controller.assignHotbarSlot(slotIdx, { kind: 'empty', targetId: null, label: '' })
          b.scheduleSync(0)
        }
      })
    })
  }

  // Sync active drum button frames on IntBotom (SkillsButton, SpellsButton, SchematicsButton)
  if (b.activeBottomDrum === 'schematicsPanel') {
    b.switchBottomDrum('dialogPanel')
  }
  ;(mgr.findWidget('bottomWin.skillsBtn') as GuiButton | undefined)?.setActiveState(
    b.activeBottomDrum === 'skillsPanel',
  )
  ;(mgr.findWidget('bottomWin.spellBtn') as GuiButton | undefined)?.setActiveState(
    b.activeBottomDrum === 'spellsPanel',
  )
  ;(mgr.findWidget('bottomWin.schemaBtn') as GuiButton | undefined)?.setActiveState(
    b.activeWindow === 'schematics',
  )

  // Render active rotating 410x107 bottom drum content
  if (b.activeBottomDrum === 'dialogPanel') {
    b.renderDialogDrum(bottomWin, hp, maxHp, ft, maxFt)
  } else if (b.activeBottomDrum === 'spellsPanel') {
    b.renderSpellsDrum()
  } else if (b.activeBottomDrum === 'schematicsPanel') {
    b.renderSchematicsDrum()
  } else if (b.activeBottomDrum === 'skillsPanel') {
    b.renderSkillsDrum()
  }

  syncWidescreenTacticalDock(b)
}

function syncWidescreenTacticalDock(b: AuthoritativeGuiBridge): void {
  if (typeof document === 'undefined') return
  const dockId = 'oa-widescreen-tactical-dock'
  const pres = b.getEffectiveClientPresentation()
  const showDock =
    pres.hudLayout === 'enhanced-widescreen' &&
    b.activeWindow === 'none' &&
    (typeof window === 'undefined' || window.innerWidth >= 920)
  let dock = document.getElementById(dockId)
  if (!showDock) {
    dock?.remove()
    return
  }
  if (!dock) {
    dock = document.createElement('div')
    dock.id = dockId
    dock.className = 'oa-widescreen-tactical-dock'
    ;(document.getElementById('gui') ?? document.body).appendChild(dock)
  }
  const vm = b.controller.viewModel
  const curWeapon = b.localEquippedSlots.get('weapon')?.label ?? 'Unarmed'
  const setLabel = b.weaponLoadoutSetIndex === 0 ? 'Set I' : 'Set II'
  const zone = vm.calledShot
  const pinnedQuest = b.pinnedQuestTitle
  const pinnedSchems = [...b.pinnedSchematicIds]
  const trackerHtml =
    pinnedQuest || pinnedSchems.length > 0
      ? `<div style="border-top:1px solid #4e3b1f;padding-top:4px;font:600 10px Georgia,serif;color:#dfd0a8;line-height:1.3">
          ${pinnedQuest ? `<div title="Pinned Quest">📌 ${escapeHtml(pinnedQuest.slice(0, 30))}</div>` : ''}
          ${pinnedSchems
            .slice(0, 2)
            .map(sid => `<div title="Pinned Schematic">⚙ ${escapeHtml(sid.slice(0, 28))}</div>`)
            .join('')}
        </div>`
      : ''

  const ruleset = vm.snapshot?.hostRules?.ruleset
  const allowSlowMo = ruleset?.tacticalSlowMoAndAutoPause !== false && (vm.snapshot?.partyActors?.length ?? 1) <= 1
  const allowManeuvers = ruleset?.enhancedTechScaling !== false

  setOverlayHtml(
    dock,
    `<div class="oa-dock-row">
      <button type="button" class="oa-dock-btn" data-dock-swap-weapon="1" title="Swap Weapon Set I / II (Hotkey: X) — Current: ${escapeHtml(curWeapon)}">⚔ ${setLabel}: ${escapeHtml(curWeapon.slice(0, 14))}</button>
      <button type="button" class="oa-dock-btn" data-dock-area-loot="1" title="Consolidate &amp; loot all corpses/items within 3 tiles">🎒 Area Loot</button>
      ${
        allowSlowMo && !vm.inTurnBasedCombat
          ? `<button type="button" class="oa-dock-btn${b.tacticalSlowMoActive ? ' is-active' : ''}" data-dock-slowmo="1" title="Toggle 0.5x RTWP Tactical Slow-Motion">${b.tacticalSlowMoActive ? '⏱ 0.5× ON' : '⏱ 0.5×'}</button>`
          : ''
      }
    </div>
    <div class="oa-dock-row">
      <span style="font:600 9.5px Georgia,serif;color:#bfa66e">Aim:</span>
      ${(['none', 'head', 'arms', 'legs'] as const)
        .map(
          z =>
            `<button type="button" class="oa-dock-btn${zone === z ? ' is-active' : ''}" style="padding:1px 5px;font-size:9.5px" data-dock-called-shot="${z}">${
              z === 'none' ? 'Torso' : z[0]!.toUpperCase() + z.slice(1)
            }</button>`,
        )
        .join('')}
    </div>
    ${
      allowManeuvers
        ? `<div class="oa-dock-row">
            <span style="font:600 9.5px Georgia,serif;color:#bfa66e">Tech/Martial:</span>
            <button type="button" class="oa-dock-btn" style="padding:1px 5px;font-size:9.5px" data-dock-maneuver="disarm" title="Disarming Strike (-25% enemy attack)">Disarm</button>
            <button type="button" class="oa-dock-btn" style="padding:1px 5px;font-size:9.5px" data-dock-maneuver="pommel-daze" title="Pommel Daze (+14 Fatigue stun)">Daze</button>
            <button type="button" class="oa-dock-btn" style="padding:1px 5px;font-size:9.5px" data-dock-maneuver="suppressing-shot" title="Suppressing Shot (Pin target)">Suppress</button>
          </div>`
        : ''
    }
    ${trackerHtml}`,
    () => {
      dock?.querySelector<HTMLButtonElement>('[data-dock-swap-weapon]')?.addEventListener('click', e => {
        e.stopPropagation()
        void b.swapWeaponLoadoutSet()
      })
      dock?.querySelector<HTMLButtonElement>('[data-dock-area-loot]')?.addEventListener('click', e => {
        e.stopPropagation()
        b.openConsolidatedAreaLoot()
      })
      dock?.querySelector<HTMLButtonElement>('[data-dock-slowmo]')?.addEventListener('click', e => {
        e.stopPropagation()
        b.toggleTacticalSlowMo()
      })
      dock?.querySelectorAll<HTMLButtonElement>('[data-dock-maneuver]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const m = btn.getAttribute('data-dock-maneuver') as 'disarm' | 'pommel-daze' | 'suppressing-shot' | null
          if (m) void b.executeMartialManeuverOnSelected(m)
        }
      })
      dock?.querySelectorAll<HTMLButtonElement>('[data-dock-called-shot]').forEach(btn => {
        btn.onclick = e => {
          e.stopPropagation()
          const z = (btn.getAttribute('data-dock-called-shot') ?? 'none') as CalledShotZoneKind
          b.controller.setCalledShot(z)
          b.scheduleSync(0)
        }
      })
    },
  )
}

export function renderDialogDrum(b: AuthoritativeGuiBridge, bottomWin: GuiWidget, pcHp: number, pcMaxHp: number, pcFt: number, pcMaxFt: number): void {
  const vm = b.controller.viewModel
  const snap = vm.snapshot
  const mgr = b.client.guiManager
  const coopDlg = snap?.activeDialogue
  const npcConv = b.latestConversation?.status === 'ready' ? b.latestConversation : null
  const target = vm.selectedTarget

  const isNonLivingTarget = Boolean(
    target &&
      !npcConv &&
      !coopDlg?.pendingVote &&
      (target.kind === 'container' || target.kind === 'corpse' || target.kind === 'door' || target.kind === 'object'),
  )
  const showTargetBars = Boolean((target && !isNonLivingTarget) || npcConv || coopDlg?.pendingVote)
  for (const barId of [
    'healthBarBg2',
    'healthBarFill2',
    'fatigueBarBg2',
    'fatigueBarFill2',
    'level',
    'healthPoints2',
    'fatiguePoints2',
  ]) {
    const w = mgr.findWidget(`dialogPanel.${barId}`)
    if (showTargetBars) w?.show()
    else w?.hide()
  }

  if (target || npcConv || coopDlg?.pendingVote) {
    const speakerName = npcConv?.speaker || coopDlg?.npcId || target?.name || 'Stranger'
    const targetRes = target?.id ? b.latestResources?.actors.find(a => a.id === target.id) : undefined
    const dispHp = targetRes?.hitPoints ?? target?.hp ?? pcHp
    const dispMaxHp = targetRes?.maxHitPoints ?? target?.maxHp ?? target?.hp ?? pcMaxHp
    const dispFt = targetRes?.fatiguePoints ?? pcFt
    const dispMaxFt = targetRes?.maxFatigue ?? pcMaxFt
    const hpPctNum = dispMaxHp > 0 ? Math.round((Math.min(dispMaxHp, Math.max(0, dispHp)) / dispMaxHp) * 100) : 100
    const ftPctNum = dispMaxFt > 0 ? Math.round((Math.min(dispMaxFt, Math.max(0, dispFt)) / dispMaxFt) * 100) : 100
    const hpBarWidth = Math.round((hpPctNum / 100) * 235)
    const ftBarWidth = Math.round((ftPctNum / 100) * 235)

    const nameWidget = mgr.findWidget('dialogPanel.name')
    nameWidget?.setValue(speakerName)
    mgr
      .findWidget('dialogPanel.reaction')
      ?.setValue(
        isNonLivingTarget
          ? target?.kind === 'corpse'
            ? 'Corpse (Dead)'
            : target?.kind === 'container'
              ? 'Container'
              : ''
          : target?.hostile
            ? 'Reaction: 15 (Hostile)'
            : 'Reaction: 53 (Neutral)',
      )
    mgr.findWidget('dialogPanel.level')?.setValue(isNonLivingTarget ? '' : 'Level: 1')
    mgr.findWidget('dialogPanel.healthPoints2')?.setValue(`${dispHp}/${dispMaxHp}`)
    mgr.findWidget('dialogPanel.fatiguePoints2')?.setValue(`${dispFt}/${dispMaxFt}`)

    const hpFillEl = mgr.findWidget('dialogPanel.healthBarFill2')?.element
    if (hpFillEl instanceof HTMLElement) hpFillEl.style.width = `${hpBarWidth}px`
    const ftFillEl = mgr.findWidget('dialogPanel.fatigueBarFill2')?.element
    if (ftFillEl instanceof HTMLElement) ftFillEl.style.width = `${ftBarWidth}px`

    const iconWidget = mgr.findWidget('dialogPanel.currentIcon')
    let portraitUrl: string | null = null
    const isItemOrContainer = Boolean(isNonLivingTarget && target && target.kind !== 'corpse')
    if (isItemOrContainer && target) {
      const itemVis = b.resolveItemVisual({ label: target.name })
      portraitUrl = itemVis.url || null
    } else {
      const fallbackPort = /wolf|hound|dog/i.test(speakerName) ? 'npcdog' : 'hum1'
      portraitUrl = b.resolveNpcPortraitUrl(speakerName, fallbackPort) ?? `asset://gui/portraits/${fallbackPort}.png`
    }
    if (portraitUrl && iconWidget?.element instanceof HTMLElement) {
      iconWidget.element.style.backgroundImage = `url("${encodeURI(portraitUrl)}")`
      iconWidget.element.style.backgroundSize = isItemOrContainer ? 'contain' : '64px 64px'
      iconWidget.element.style.backgroundRepeat = 'no-repeat'
      iconWidget.element.style.backgroundPosition = isItemOrContainer ? 'center center' : '0px 0px'
    } else if (isNonLivingTarget && target?.kind === 'container') {
      iconWidget?.setSprite('ContainerIcon')
    } else {
      iconWidget?.setSprite('RaceHumanIcon')
    }
  } else {
    const latestMsg = b.latestExamine?.text || b.actionLog[b.actionLog.length - 1] || ''
    const nameWidget = mgr.findWidget('dialogPanel.name')
    nameWidget?.setValue(coopDlg?.npcId || latestMsg)
    const showModeLine =
      (coopDlg?.npcId || latestMsg).length <= 36 &&
      (vm.combatMode !== 'realtime' || vm.prowling || vm.calledShot !== 'none')
    mgr
      .findWidget('dialogPanel.reaction')
      ?.setValue(
        showModeLine
          ? `Mode: ${vm.combatMode}${vm.prowling ? ' · Prowling' : ''}${vm.calledShot !== 'none' ? ` · Aim: ${vm.calledShot}` : ''}`
          : '',
      )
    const iconWidget = mgr.findWidget('dialogPanel.currentIcon')
    if (iconWidget) {
      if (!iconWidget.setSprite('ExclaimationIcon')) {
        iconWidget.setSprite('questionicon')
      }
      if (iconWidget.element instanceof HTMLElement) {
        iconWidget.element.style.backgroundSize = ''
      }
    }
  }

  const drumPanel = mgr.findWidget('dialogPanel') ?? bottomWin
  const drumHost = ensureOverlayHost(
    drumPanel,
    'drum-dialogue',
    drumPanel === bottomWin
      ? { left: 196, top: 52, width: 410, height: 105 }
      : { left: 0, top: 0, width: 410, height: 105 },
  )
  if (!drumHost) return

  const floatDlgHost = ensureOverlayHost(bottomWin, 'world-dialogue-responses', {
    left: 196,
    top: -102,
    width: 408,
    height: 98,
  })
  if (floatDlgHost) {
    floatDlgHost.style.overflow = 'visible'
  }
  b.maybeTriggerCrashSiteOpeningDialogue()
  const retailDlg =
    b.activeWindow === 'none' && !b.showMessageLogInDrum && b.activeBottomDrum === 'dialogPanel'
      ? b.resolveRetailDialogueNode()
      : null
  if (retailDlg && floatDlgHost) {
    const reactLabel =
      retailDlg.reaction >= 80
        ? 'Friendly'
        : retailDlg.reaction >= 60
          ? 'Courteous'
          : retailDlg.reaction >= 40
            ? 'Neutral'
            : 'Suspicious'
    const dlgPortraitUrl =
      b.resolveNpcPortraitUrl(retailDlg.npcName, '') ??
      b.resolveNpcPortraitUrl(retailDlg.npcName, 'hum1') ??
      'asset://gui/portraits/hum1.png'
    // Populate dialogPanel's native sprite widgets directly so DialogueWindow.png's gold border,
    // unclipped 64x64 portrait socket, and beveled MesHealthBar*/MesFatigueBar* sprites render 1:1!
    for (const barId of [
      'healthBarBg2',
      'healthBarFill2',
      'fatigueBarBg2',
      'fatigueBarFill2',
      'level',
      'healthPoints2',
      'fatiguePoints2',
    ]) {
      mgr.findWidget(`dialogPanel.${barId}`)?.show()
    }
    mgr.findWidget('dialogPanel.name')?.setValue(retailDlg.npcName)
    mgr.findWidget('dialogPanel.reaction')?.setValue(`Reaction: ${retailDlg.reaction} (${reactLabel})`)
    mgr.findWidget('dialogPanel.level')?.setValue(`Level: ${retailDlg.level}`)
    mgr.findWidget('dialogPanel.healthPoints2')?.setValue('100%')
    mgr.findWidget('dialogPanel.fatiguePoints2')?.setValue('100%')
    const hpFillEl = mgr.findWidget('dialogPanel.healthBarFill2')?.element
    if (hpFillEl instanceof HTMLElement) hpFillEl.style.width = '235px'
    const ftFillEl = mgr.findWidget('dialogPanel.fatigueBarFill2')?.element
    if (ftFillEl instanceof HTMLElement) ftFillEl.style.width = '235px'
    const iconWidget = mgr.findWidget('dialogPanel.currentIcon')
    if (dlgPortraitUrl && iconWidget?.element instanceof HTMLElement) {
      iconWidget.element.style.backgroundImage = `url("${encodeURI(dlgPortraitUrl)}")`
      iconWidget.element.style.backgroundSize = '64px 64px'
      iconWidget.element.style.backgroundRepeat = 'no-repeat'
      iconWidget.element.style.backgroundPosition = '0px 0px'
    }
    drumHost.innerHTML = `<div data-arcanum-dialogue-target="true" style="display:none"></div>`
    floatDlgHost.style.display = 'block'
    floatDlgHost.setAttribute('data-arcanum-window', 'dialogue')
    // Project speaking NPC's head in world view so NPC speech floats centered overhead
    // just like Arcanum.exe 1.0.7.4 (2026-12-24-oracle-virgil-node1-live.png), while PC
    // response lines sit inside the translucent bottom box with #ffff00 yellow hover.
    let overheadCenterPct = 50
    let overheadBottomPx = 152
    const activeDlg = b.activeRetailDialogue
    if (activeDlg && typeof window !== 'undefined') {
      const entities = (
        b.client as unknown as {
          map?: unknown
          world?: { entityManager?: { entities?: Map<string, unknown> } }
          scene?: { renderer?: { viewport?: { toScreen?: (wx: number, wy: number) => { x: number; y: number } }; canvas?: HTMLCanvasElement } }
        }
      )?.world?.entityManager?.entities
      const clientAny = b.client as unknown as {
        map?: unknown
        scene?: { renderer?: { viewport?: { toScreen?: (wx: number, wy: number) => { x: number; y: number } }; canvas?: HTMLCanvasElement } }
      }
      if (entities && clientAny.scene?.renderer?.viewport?.toScreen) {
        for (const ent of entities.values()) {
          const rec = ent as Record<string, unknown>
          if (clientAny.map && rec.map && rec.map !== clientAny.map) continue
          const sp = String(rec.sourcePath ?? rec.id ?? '')
          const matched =
            (activeDlg.npcSourceId && (sp === activeDlg.npcSourceId || sp.includes(activeDlg.npcSourceId))) ||
            (!activeDlg.npcSourceId && b.resolveEntityDisplayName(rec).toLowerCase() === activeDlg.npcName.toLowerCase())
          if (!matched) continue
          const loc = (rec.base as { location?: { x?: number; y?: number } } | undefined)?.location
          if (loc && typeof loc.x === 'number' && typeof loc.y === 'number') {
            const pt = clientAny.scene.renderer.viewport.toScreen((loc.x - loc.y) * 40, (loc.x + loc.y) * 20)
            const hostRect = floatDlgHost.getBoundingClientRect()
            const canvasRect = clientAny.scene.renderer.canvas?.getBoundingClientRect()
            if (pt && hostRect.width > 10) {
              const canvasLeft = canvasRect?.left ?? 0
              const canvasTop = canvasRect?.top ?? 0
              const canvasRight = canvasRect?.right ?? window.innerWidth
              const screenX = Math.max(canvasLeft + 110, Math.min(canvasRight - 110, canvasLeft + pt.x))
              const screenY = Math.max(canvasTop + 56, Math.min(hostRect.top - 16, canvasTop + pt.y - 96))
              const pct = ((screenX - hostRect.left) / hostRect.width) * 100
              overheadCenterPct = Math.round(pct)
              const scaleY = hostRect.height / 98
              const rawBottom = (hostRect.top - screenY) / Math.max(0.5, scaleY)
              overheadBottomPx = Math.max(16, Math.round(rawBottom))
            }
          }
          break
        }
      }
    }
    const showLoreAndTags = b.getEffectiveClientPresentation().dialogueSkillTags
    const npcSpeechHtml = annotateHtmlWithLoreCodex(escapeHtml(retailDlg.npcText), showLoreAndTags)
    floatDlgHost.innerHTML = `
      <div class="oa-world-dialogue-npc oa-world-dialogue-npc--overhead" data-retail-dialogue-npc="true" style="left:${overheadCenterPct}%;bottom:calc(100% + ${overheadBottomPx}px);">${npcSpeechHtml}</div>
      <div class="oa-world-dialogue-box oa-world-dialogue-box--retail">
        <div class="oa-world-dialogue-opts">
          ${retailDlg.options
            .map(opt => {
              const badgesHtml =
                showLoreAndTags && opt.checkTags && opt.checkTags.length > 0
                  ? opt.checkTags.map(t => `<span class="oa-dlg-skill-badge">[${escapeHtml(t)}]</span>`).join('')
                  : ''
              const optBodyHtml = annotateHtmlWithLoreCodex(escapeHtml(opt.text), showLoreAndTags)
              return `<button type="button" class="oa-world-dialogue-opt" data-retail-dlg-target="${opt.target}" data-retail-dlg-barter="${opt.barter ? '1' : '0'}" data-retail-dlg-newspaper="${opt.newspaper ? '1' : '0'}" data-retail-dlg-heal="${opt.healService ? '1' : '0'}" data-retail-dlg-identify="${opt.identifyService ? '1' : '0'}" data-retail-dlg-effects="${escapeHtml(opt.effects ?? '')}">${badgesHtml}${optBodyHtml}</button>`
            })
            .join('')}
          ${retailDlg.options.length === 0 ? `<button type="button" class="oa-world-dialogue-opt" data-retail-dlg-target="0" data-retail-dlg-barter="0" data-retail-dlg-heal="0" data-retail-dlg-identify="0" data-retail-dlg-effects="">Farewell.</button>` : ''}
        </div>
      </div>`
    floatDlgHost.querySelectorAll<HTMLButtonElement>('[data-retail-dlg-target]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const curDlg = b.activeRetailDialogue
        if (curDlg) b.metDialoguePaths.add(curDlg.dlgPath)
        const eff = btn.getAttribute('data-retail-dlg-effects') ?? ''
        if (eff) b.applyRetailDialogueEffects(eff)
        if (!b.activeRetailDialogue) {
          b.scheduleSync(0)
          return
        }
        if (btn.getAttribute('data-retail-dlg-newspaper') === '1') {
          b.lastPlayedDialogueVoiceKey = ''
          b.controller.audio.stopVoice()
          b.activeRetailDialogue = null
          const curGold = b.controller.viewModel.snapshot?.actor.gold ?? 0
          if (curGold < 2) {
            b.pushLog(`You need 2 gold to buy The Tarantian (you have ${curGold}g).`)
            b.scheduleSync(0)
            return
          }
          void b.dispatchGameplay('merchant-service', { service: 'newspaper' }).catch(() => {})
          b.lootedRetailItems.push({
            id: `tarantian-${Date.now()}`,
            label: 'The Tarantian',
            quantity: 1,
            type: 'Written',
          })
          const pages = buildArchiveNewspaperIssuePages()
          b.openWrittenDocument({ title: 'The Tarantian', kind: 'newspaper', pages })
          b.pushLog('Bought a copy of The Tarantian (-2g).')
          b.scheduleSync(0)
          return
        }
        if (btn.getAttribute('data-retail-dlg-barter') === '1') {
          const dlgSnap = b.activeRetailDialogue
          b.lastPlayedDialogueVoiceKey = ''
          b.controller.audio.stopVoice()
          b.activeRetailDialogue = null
          b.openRetailBarter(dlgSnap.npcName, dlgSnap.npcSourceId ?? '', dlgSnap.npcNameIndex)
          return
        }
        if (btn.getAttribute('data-retail-dlg-heal') === '1') {
          const dlgSnap = b.activeRetailDialogue
          void b.useNpcService('heal', { npcName: dlgSnap.npcName })
        }
        if (btn.getAttribute('data-retail-dlg-identify') === '1') {
          const dlgSnap = b.activeRetailDialogue
          void b.useNpcService('identify', { npcName: dlgSnap.npcName, spawnUnidentifiedIfNone: false })
        }
        let target = Number(btn.getAttribute('data-retail-dlg-target') ?? '0')
        const joSuccessM = /\bjo\s*\d+\s+(\d+)\b/i.exec(eff)
        if (joSuccessM && b.lastDialogueJoinSucceeded) {
          const joNode = Number(joSuccessM[1])
          if (b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === joNode)) {
            target = joNode
          }
        }
        const etBranchM = /\b(et|mt)\s*(\d+)\s+(\d+)\b/i.exec(eff)
        if (etBranchM) {
          const opKind = etBranchM[1]!.toLowerCase()
          const skIdx = Number(etBranchM[2])
          const eligibleNode = Number(etBranchM[3])
          const skMeta = TROIKA_SKILL_BY_INDEX[skIdx]
          if (skMeta) {
            const skState = b.getEffectiveSkillState(skMeta.id)
            const reqRanks = opKind === 'mt' ? 5 : 3
            const reqTier = opKind === 'mt' ? 2 : 1
            if (skState.ranks >= reqRanks && skState.tierNum >= reqTier) {
              if (b.activeRetailDialogue.records.some(r => r.kind === 'npc' && r.id === eligibleNode)) {
                target = eligibleNode
              }
            } else {
              b.pushLog(
                `${b.activeRetailDialogue.npcName}: "${opKind === 'mt' ? 'Master' : 'Expert'} training in ${skMeta.label} requires ${opKind === 'mt' ? 'Expert' : 'Apprentice'} status and Rank ${reqRanks} (currently Rank ${skState.ranks})."`,
              )
            }
          }
        }
        if (!Number.isFinite(target) || target === 0) {
          b.lastPlayedDialogueVoiceKey = ''
          b.controller.audio.stopVoice()
          b.activeRetailDialogue = null
        } else if (target < 0) {
          const p = b.resolveNegativeDialogueScriptTarget(b.activeRetailDialogue.dlgPath, Math.abs(target))
          b.pendingDialogueScriptPromise = p
          void p.finally(() => {
            if (b.pendingDialogueScriptPromise === p) b.pendingDialogueScriptPromise = null
          })
          return
        } else {
          b.activeRetailDialogue.nodeId = target
        }
        b.scheduleSync(0)
      }
    })
    return
  }
  if (coopDlg?.pendingVote && floatDlgHost) {
    drumHost.innerHTML = ''
    floatDlgHost.style.display = 'block'
    floatDlgHost.setAttribute('data-arcanum-window', 'dialogue')
    floatDlgHost.innerHTML = `
      <div class="oa-world-dialogue-box">
        <div class="oa-world-dialogue-npc" data-coop-dialogue-prompt="true">${escapeHtml(coopDlg.pendingVote.prompt)}</div>
        <div class="oa-world-dialogue-opts">
          ${coopDlg.pendingVote.options
            .map(
              (opt, idx) =>
                `<button type="button" class="oa-world-dialogue-opt" data-coop-vote="${escapeHtml(opt)}">${idx + 1}. ${escapeHtml(opt)}</button>`,
            )
            .join('')}
          <button type="button" class="oa-world-dialogue-opt" data-action="arcanum-end-dialogue">Farewell.</button>
        </div>
      </div>`
    floatDlgHost.querySelectorAll<HTMLButtonElement>('[data-coop-vote]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const choice = btn.getAttribute('data-coop-vote')
        if (choice) void b.dispatchGameplay('coop-dialogue-vote', { npcId: coopDlg.npcId, choiceId: choice })
      }
    })
    floatDlgHost
      .querySelector<HTMLButtonElement>('[data-action="arcanum-end-dialogue"]')
      ?.addEventListener('click', e => {
        e.stopPropagation()
        void b.dispatchGameplay('coop-dialogue-close', { npcId: coopDlg.npcId })
        if (b.activeWindow === 'dialogue') b.activeWindow = 'none'
      })
    return
  }

  if (npcConv && floatDlgHost) {
    drumHost.innerHTML = ''
    floatDlgHost.style.display = 'block'
    floatDlgHost.setAttribute('data-arcanum-window', 'dialogue')
    const lines = npcConv.text ?? npcConv.message ?? ''
    const opts = npcConv.options ?? []
    floatDlgHost.innerHTML = `
      <div class="oa-world-dialogue-box">
        <div class="oa-world-dialogue-npc">${escapeHtml(lines)}</div>
        <div class="oa-world-dialogue-opts">
          ${opts
            .map(
              (opt, idx) =>
                `<button type="button" class="oa-world-dialogue-opt" data-conv-opt="${escapeHtml(opt.id)}">${idx + 1}. ${escapeHtml(opt.text)}</button>`,
            )
            .join('')}
          <button type="button" class="oa-world-dialogue-opt" data-action="arcanum-end-dialogue">Farewell.</button>
        </div>
      </div>`
    floatDlgHost.querySelectorAll<HTMLButtonElement>('[data-conv-opt]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation()
        const id = btn.getAttribute('data-conv-opt')
        if (id) void b.client.replyConversation(id)
      }
    })
    floatDlgHost
      .querySelector<HTMLButtonElement>('[data-action="arcanum-end-dialogue"]')
      ?.addEventListener('click', e => {
        e.stopPropagation()
        void b.client.closeConversation()
      })
    return
  }

  if (floatDlgHost) {
    floatDlgHost.style.display = 'none'
    floatDlgHost.removeAttribute('data-arcanum-window')
    floatDlgHost.innerHTML = ''
  }

  drumHost.removeAttribute('data-arcanum-window')
  if (b.showMessageLogInDrum) {
    drumHost.innerHTML = `
      <div class="oa-drum-dialogue oa-drum-log">
        ${b.actionLog
          .slice(-6)
          .map(line => `<div class="oa-log-line">• ${escapeHtml(line)}</div>`)
          .join('')}
      </div>`
    return
  }

  if (target) {
    const livingTarget =
      target.kind !== 'container' && target.kind !== 'corpse' && target.kind !== 'door' && target.kind !== 'object'
    drumHost.innerHTML = `
      <div class="oa-drum-target" data-arcanum-target-bar="true">
        <div class="oa-drum-target-actions">
          ${livingTarget ? `<button type="button" class="oa-sprite-mini-btn" data-action="arcanum-talk-coop">Talk</button>` : ''}
          ${livingTarget ? `<button type="button" class="oa-sprite-mini-btn" data-action="arcanum-attack-target">Attack</button>` : ''}
          ${target.corpseId || target.kind === 'corpse' || target.kind === 'container' ? `<button type="button" class="oa-sprite-mini-btn" data-action="arcanum-loot-target">Loot</button>` : ''}
          <button type="button" class="oa-sprite-mini-btn" data-action="arcanum-clear-target">×</button>
        </div>
      </div>`
    drumHost.querySelector<HTMLButtonElement>('[data-action="arcanum-talk-coop"]')?.addEventListener('click', e => {
      e.stopPropagation()
      const snapObj = b.controller.viewModel.snapshot as { mapId?: string } | null | undefined
      const clientMap = (b.client as unknown as { map?: { id?: string; name?: string } }).map
      const mapName = snapObj?.mapId || clientMap?.id || clientMap?.name || ''
      const dlgPath = b.resolveNpcDialoguePath(mapName, target.id, target.name || '')
      if (dlgPath) {
        void b.openRetailDialogue(dlgPath, target.name || 'Human Villager', target.hostile ? 15 : 63, 1)
        return
      }
      void b.dispatchGameplay('coop-dialogue-open', {
        npcId: target.id,
        prompt: `Negotiating with ${target.name}`,
        options: ['Inquire about rumours', 'Offer assistance', 'Take my leave'],
      })
    })
    drumHost
      .querySelector<HTMLButtonElement>('[data-action="arcanum-attack-target"]')
      ?.addEventListener('click', e => {
        e.stopPropagation()
        if (target.id.includes('/Sector/')) {
          void b.attackWorldEntity(target.id)
        } else if (vm.calledShot !== 'none') {
          void b.dispatchGameplay('called-shot', { targetId: target.id, zone: vm.calledShot })
        } else {
          void b.dispatchGameplay('npc-attack', { targetNpcId: target.id })
        }
      })
    drumHost.querySelector<HTMLButtonElement>('[data-action="arcanum-loot-target"]')?.addEventListener('click', e => {
      e.stopPropagation()
      if (target.id.includes('/Sector/')) {
        void b.interactWithWorldEntity(target.id)
      } else {
        void b.dispatchGameplay('loot-corpse', { corpseId: target.corpseId || target.id })
      }
    })
    drumHost
      .querySelector<HTMLButtonElement>('[data-action="arcanum-clear-target"]')
      ?.addEventListener('click', e => {
        e.stopPropagation()
        b.controller.setSelectedTarget(null)
        b.scheduleSync(0)
      })
  } else {
    drumHost.innerHTML = ''
  }
}

export function renderSkillsDrum(b: AuthoritativeGuiBridge): void {
  const mgr = b.client.guiManager
  const panel = mgr.findWidget('skillsPanel')
  const host = ensureOverlayHost(panel, 'skills-drum-labels', { left: 10, top: 73, width: 390, height: 22 })
  if (!host) return
  host.innerHTML = `<div class="oa-drum-caption-box">${escapeHtml(b.hoveredDrumCaption)}</div>`
  const btnMap: ReadonlyArray<readonly [string, string, string]> = [
    ['pickLockSkillBtn', 'lockpick', 'Pick Locks'],
    ['pickPocketSkillBtn', 'pickpocket', 'Pick Pocket'],
    ['prowlSkillBtn', 'prowl', 'Prowl'],
    ['trapsSkillBtn', 'spot-traps', 'Spot & Disarm Traps'],
    ['healSkillBtn', 'heal', 'Heal'],
    ['repairSkillBtn', 'repair', 'Repair'],
  ]
  for (const [wid, skillId, label] of btnMap) {
    const btn = (mgr.findWidget(`skillsPanel.${wid}`) ?? mgr.findWidget(wid))?.element
    if (btn instanceof HTMLElement) {
      btn.onmouseenter = () => {
        const cap = host.querySelector<HTMLElement>('.oa-drum-caption-box')
        if (cap) cap.textContent = label
      }
      btn.onmouseleave = () => {
        const cap = host.querySelector<HTMLElement>('.oa-drum-caption-box')
        if (cap) cap.textContent = ''
      }
      btn.oncontextmenu = e => {
        e.preventDefault()
        e.stopPropagation()
        b.bindEntryToQuickslot('skill', skillId, label)
      }
    }
  }
}

export function resolveSpellIconUrl(b: AuthoritativeGuiBridge, college: string, rankIndex: number): string | null {
  const prefixMap: Record<string, string> = {
    conveyance: 'sconveyance',
    divination: 'sdivination',
    air: 'sair',
    earth: 'searth',
    fire: 'sfire',
    water: 'swater',
    force: 'sforce',
    mental: 'smental',
    meta: 'smeta',
    morph: 'smorph',
    nature: 'snature',
    'necromantic-white': 'sgoodnecro',
    'necromantic-black': 'sevilnecro',
    phantasm: 'sphantasm',
    summoning: 'ssummoning',
    temporal: 'stemporal',
  }
  const prefix = prefixMap[college] ?? 'sconveyance'
  const rank = Math.min(5, Math.max(1, rankIndex))
  return b.client.guiManager.getSprite(`${prefix}${rank}`)?.url ?? null
}

export function resolveHotbarIconUrl(b: AuthoritativeGuiBridge, entry: { kind: string; targetId: string | null; label: string }): string | null {
  const mgr = b.client.guiManager
  if (entry.kind === 'spell' && entry.targetId) {
    const sp = ArcanumHudController.catalogs.spells.find(s => String(s.spellId) === entry.targetId)
    if (sp) {
      const collegeSpells = ArcanumHudController.catalogs.spells.filter(s => s.college === sp.college)
      const rank = Math.max(1, collegeSpells.findIndex(s => s.spellId === sp.spellId) + 1)
      return b.resolveSpellIconUrl(sp.college, rank)
    }
    return mgr.getSprite('sconveyance1')?.url ?? null
  }
  if (entry.kind === 'skill') {
    const meta = (entry.targetId && ACTIVE_SKILL_META[entry.targetId]) || ACTIVE_SKILL_META.prowl!
    return mgr.getSprite(meta.sprite)?.url ?? null
  }
  if (entry.kind === 'schematic') {
    const sc = ArcanumHudController.catalogs.schematics.find(s => s.id === entry.targetId)
    return (
      b.resolveItemIconUrl({ label: sc?.name ?? entry.label }) ??
      b.resolveSchematicThumbUrl(sc?.name ?? entry.label)
    )
  }
  if (entry.kind === 'item') {
    return b.resolveItemIconUrl({ label: entry.label })
  }
  return null
}

export function resolveSchematicThumbUrl(b: AuthoritativeGuiBridge, name: string): string | null {
  const sprite =
    b.archiveSchematics?.blueprintSpriteByName[name.toLowerCase()] ??
    SCHEMATIC_DISCIPLINE_FALLBACK[b.selectedDiscipline] ??
    'Blankscheme'
  const url = b.client.guiManager.getSprite(sprite)?.url ?? null
  if (url) preloadDynamicIconUrls([url])
  return url
}

export function renderSpellsDrum(b: AuthoritativeGuiBridge): void {
  const mgr = b.client.guiManager
  const panel = mgr.findWidget('spellsPanel')
  const host = ensureOverlayHost(panel, 'spells-drum-slots', { left: 0, top: 0, width: 410, height: 107 })
  if (!host) return
  const known = new Set(b.controller.viewModel.snapshot?.actor.knownSpells ?? [])
  const collegesHtml = COLLEGE_ORDER.map((colId, idx) => {
    const colSpells = ArcanumHudController.catalogs.spells.filter(s => s.college === colId)
    const hasKnownInCol = colSpells.some(s => isSpellKnownInSet(known, s))
    const isSelected = colId === b.selectedCollege
    const runeSprite = mgr.getSprite(COLLEGE_BUTTON_SPRITES[colId] ?? 'sconveyance')
    const runeUrl = runeSprite?.url ?? null
    const frame = runeSprite?.getFrame(isSelected ? 1 : 0)
    const colLabel = colId.replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase())
    return `<button type="button" class="oa-spellro-college${isSelected ? ' is-selected' : ''}${hasKnownInCol ? ' has-known' : ''}" data-drum-col="${colId}" data-drum-cap="${escapeHtml(colLabel)}" style="left:${5 + idx * 25}px;top:6px;${runeUrl && hasKnownInCol ? `background-image:url('${escapeHtml(runeUrl)}');background-position:-${frame?.left ?? 0}px -${frame?.top ?? 0}px` : ''}" title="${escapeHtml(colLabel)}"></button>`
  }).join('')

  const spells = ArcanumHudController.catalogs.spells.filter(s => s.college === b.selectedCollege)
  const slotsHtml = spells
    .slice(0, 5)
    .map((sp, i) => {
      const isKnown = isSpellKnownInSet(known, sp)
      const iconUrl = b.resolveSpellIconUrl(sp.college, i + 1)
      return `<button type="button" class="oa-spellro-slot${isKnown ? ' is-known' : ''}" data-qspell="${sp.spellId}" data-qspell-name="${escapeHtml(sp.name)}" data-qspell-known="${isKnown ? '1' : '0'}" data-drum-cap="${escapeHtml(`${sp.name} (${sp.fatigueCost} FT)`)}" style="left:${88 + i * 50}px;top:36px;${iconUrl && isKnown ? `background-image:url('${escapeHtml(iconUrl)}')` : ''}" title="${escapeHtml(sp.name)} (${sp.fatigueCost} FT)">
    </button>`
    })
    .join('')

  host.innerHTML = `${collegesHtml}${slotsHtml}<div class="oa-drum-caption-box oa-drum-caption-box--spellro"></div>`

  const capEl = host.querySelector<HTMLElement>('.oa-drum-caption-box--spellro')
  host.querySelectorAll<HTMLElement>('[data-drum-cap]').forEach(el => {
    el.onmouseenter = () => {
      if (capEl) capEl.textContent = el.getAttribute('data-drum-cap') ?? ''
    }
    el.onmouseleave = () => {
      if (capEl) capEl.textContent = ''
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-drum-col]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation()
      const col = btn.getAttribute('data-drum-col')
      if (col) {
        b.selectedCollege = col
        b.scheduleSync(0)
      }
    }
  })
  host.querySelectorAll<HTMLButtonElement>('[data-qspell]').forEach(btn => {
    const id = Number(btn.getAttribute('data-qspell'))
    const name = btn.getAttribute('data-qspell-name') ?? 'Spell'
    const isKnown = btn.getAttribute('data-qspell-known') === '1'
    btn.onclick = e => {
      e.stopPropagation()
      void (isKnown ? b.castSpellOnWorldTarget(id) : b.learnSpell(id))
    }
    btn.oncontextmenu = e => {
      e.preventDefault()
      e.stopPropagation()
      b.bindEntryToQuickslot('spell', String(id), name)
    }
  })
}

export function renderSchematicsDrum(b: AuthoritativeGuiBridge): void {
  const panel = b.client.guiManager.findWidget('schematicsPanel')
  const host = ensureOverlayHost(panel, 'schematics-drum-slots', { left: 48, top: 10, width: 310, height: 88 })
  if (!host) return
  const list = b.currentDisciplineSchematics().slice(0, 4)
  host.innerHTML = `
    <div class="oa-drum-quick-title">${escapeHtml(b.selectedDiscipline.replace('-', ' ').toUpperCase())}</div>
    <div class="oa-drum-quick-row">
      ${list
        .map(sc => {
          const iconUrl = b.resolveSchematicThumbUrl(sc.name)
          return `<button type="button" class="oa-drum-quick-card oa-drum-quick-card--icon" data-qschem="${escapeHtml(sc.id)}" data-qschem-name="${escapeHtml(sc.name)}" title="${escapeHtml(sc.name)} — Left-click: Assemble · Right-click: Bind to Quickslot">
          ${iconUrl ? `<img src="${escapeHtml(iconUrl)}" alt="${escapeHtml(sc.name)}" />` : ''}
        </button>`
        })
        .join('')}
    </div>`
  host.querySelectorAll<HTMLButtonElement>('[data-qschem]').forEach(btn => {
    const id = btn.getAttribute('data-qschem') ?? ''
    const name = btn.getAttribute('data-qschem-name') ?? 'Craft'
    btn.onclick = e => {
      e.stopPropagation()
      void b.craftRetailOrBetaSchematic(id)
    }
    btn.oncontextmenu = e => {
      e.preventDefault()
      e.stopPropagation()
      b.bindEntryToQuickslot('schematic', id, name)
    }
  })
}
